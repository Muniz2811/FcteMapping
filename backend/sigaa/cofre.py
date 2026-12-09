"""Credenciais do SIGAA num cookie do navegador, cifradas, como no Followw (MIT, ver LICENSE).

JWE compacto `dir` + `A256GCM`: a chave vem por HKDF-SHA256 de SIGAA_COOKIE_SECRET (>= 32
caracteres), com `info` próprio deste cookie. O cookie é HttpOnly, SameSite=Lax, Secure em HTTPS,
só para /api/sigaa, sem Max-Age (cookie de sessão: some quando o navegador fecha) e com `exp`
de 24 horas dentro do conteúdo cifrado, para valer no máximo um dia mesmo com o navegador aberto. Sem a chave do servidor o
cookie não abre; o banco não guarda nada disso. Sem SIGAA_COOKIE_SECRET, a chave é sorteada a
cada início do servidor (os cookies antigos param de abrir e a pessoa entra de novo).
"""
from __future__ import annotations

import base64
import json
import os
import time

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from pydantic import SecretStr

COOKIE = 'coleta_sigaa'
CAMINHO = '/api/sigaa'
VALIDADE_S = 24 * 3600
_CABECALHO = {'alg': 'dir', 'enc': 'A256GCM'}


def _b64(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).rstrip(b'=').decode()


def _d64(s: str) -> bytes:
    return base64.urlsafe_b64decode(s + '=' * (-len(s) % 4))


class Cofre:
    def __init__(self, segredo: str = ''):
        material = segredo.encode() if segredo else os.urandom(32)
        self._chave = HKDF(algorithm=hashes.SHA256(), length=32, salt=None,
                           info=b'coleta-fcte/sigaa-credenciais/v1').derive(material)

    def fechar(self, matricula: str, senha: SecretStr, agora: float | None = None) -> str:
        cab = _b64(json.dumps(_CABECALHO, separators=(',', ':')).encode())
        iv = os.urandom(12)
        corpo = json.dumps({'m': matricula, 's': senha.get_secret_value(),
                            'exp': int((agora or time.time()) + VALIDADE_S)}).encode()
        cifrado = AESGCM(self._chave).encrypt(iv, corpo, cab.encode())
        return '.'.join([cab, '', _b64(iv), _b64(cifrado[:-16]), _b64(cifrado[-16:])])

    def abrir(self, token: str | None, agora: float | None = None) -> tuple[str, SecretStr] | None:
        """Matrícula e senha, ou None se faltar, estiver adulterado, for de outra chave ou vencido."""
        if not token or len(token) > 4096:
            return None
        try:
            cab, chave_cifrada, iv, texto, tag = token.split('.')
            if chave_cifrada or json.loads(_d64(cab)) != _CABECALHO:
                return None
            dados = json.loads(AESGCM(self._chave).decrypt(_d64(iv), _d64(texto) + _d64(tag), cab.encode()))
            if not isinstance(dados, dict) or int(dados['exp']) < (agora or time.time()):
                return None
            return str(dados['m']), SecretStr(str(dados['s']))
        except Exception:
            return None
