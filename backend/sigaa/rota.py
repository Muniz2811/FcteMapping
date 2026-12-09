"""Rotas da importação do SIGAA (plano login sigaa.md):

  GET  /api/sigaa/importacao  ligado? Turnstile? já conectado (cookie válido)?
  POST /api/sigaa/importar    matrícula + senha -> grade, curso, fluxo, faltas
  POST /api/sigaa/atualizar   usa o cookie cifrado (modo "manter conectado", como no Followw)
  POST /api/sigaa/sair        apaga o cookie

A senha chega como SecretStr e vai ao CAS. Com "manter conectado", volta ao navegador só dentro
do cookie cifrado (cofre.py); nunca vai para banco, cache, log nem para o corpo das respostas.
Antes de chamar o CAS: limites por IP, por matrícula (chave = HMAC da matrícula, nunca o número)
e global, e o Turnstile se TURNSTILE_SECRET_KEY estiver configurada (opcional).
"""
from __future__ import annotations

import asyncio
import hashlib
import hmac
import logging
import secrets
import time
from collections import deque
from threading import Lock
from typing import Literal

import httpx
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, ConfigDict, Field, SecretStr

from ..config import Settings
from .cliente import SenhaInvalida, SigaaIndisponivel
from .cofre import CAMINHO, COOKIE, Cofre
from .importar import importar

log = logging.getLogger('coleta.sigaa')
TURNSTILE_VERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
SEM_CACHE = {'Cache-Control': 'no-store', 'Pragma': 'no-cache'}


class Janela:
    """No máximo `maximo` usos por chave em `segundos`, em memória."""

    def __init__(self, maximo: int, segundos: float, relogio=time.monotonic):
        self.maximo, self.segundos, self.relogio = maximo, segundos, relogio
        self.usos: dict[str, deque] = {}
        self.trava = Lock()

    def usar(self, chave: str) -> int:
        """0 libera e conta o uso. Acima de 0, segundos até liberar."""
        agora = self.relogio()
        with self.trava:
            usos = self.usos.setdefault(chave, deque())
            while usos and agora - usos[0] >= self.segundos:
                usos.popleft()
            if len(usos) >= self.maximo:
                return max(1, int(self.segundos - (agora - usos[0])) + 1)
            usos.append(agora)
            if len(self.usos) > 5000:
                for velha in [k for k, v in self.usos.items() if not v or agora - v[-1] >= self.segundos]:
                    del self.usos[velha]
            return 0


class Pedido(BaseModel):
    model_config = ConfigDict(extra='forbid', hide_input_in_errors=True, str_strip_whitespace=True)
    matricula: str = Field(pattern=r'^\d{9}$')
    senha: SecretStr = Field(min_length=6, max_length=64)
    consentimento: Literal[True]
    faltas: bool = False
    historico: bool = True
    lembrar: bool = False
    turnstile: str = Field(default='', max_length=2048)


class PedidoAtualizar(BaseModel):
    model_config = ConfigDict(extra='forbid')
    faltas: bool = True
    historico: bool = False


def _erro(status: int, mensagem: str, espera: int | None = None) -> HTTPException:
    cabecalhos = dict(SEM_CACHE)
    if espera:
        cabecalhos['Retry-After'] = str(espera)
    return HTTPException(status, mensagem, headers=cabecalhos)


async def turnstile_ok(segredo: str, token: str, ip: str, transport=None) -> bool:
    if not token:
        return False
    try:
        async with httpx.AsyncClient(timeout=8, transport=transport, follow_redirects=False) as c:
            r = await c.post(TURNSTILE_VERIFY, data={'secret': segredo, 'response': token, 'remoteip': ip})
        return bool(r.is_success and r.json().get('success') is True)
    except (httpx.HTTPError, ValueError):
        return False


def _https(request: Request) -> bool:
    return request.headers.get('x-forwarded-proto', request.url.scheme).split(',')[0].strip() == 'https'


def registrar(app: FastAPI, settings: Settings, transport=None, turnstile_transport=None):
    por_ip = Janela(settings.sigaa_limite_ip, 600)
    por_matricula = Janela(10, 600)
    geral = Janela(settings.sigaa_limite_global, 600)
    simultaneas = asyncio.Semaphore(4)
    sal = secrets.token_bytes(32)          # por processo: a chave do limite não identifica ninguém
    segredo_turnstile = settings.turnstile_secret_key.get_secret_value().strip()
    cofre = Cofre(settings.sigaa_cookie_secret.get_secret_value().strip())

    def ligado():
        if not settings.sigaa_importacao:
            raise _erro(404, 'A importação do SIGAA não está ligada neste servidor.')

    def limitar(request: Request, matricula: str):
        ip = request.client.host if request.client else '?'
        if espera := por_ip.usar(ip):
            raise _erro(429, f'Muitas tentativas. Tente de novo em {max(1, espera // 60)} min.', espera)
        chave = hmac.new(sal, matricula.encode(), hashlib.sha256).hexdigest()
        if espera := por_matricula.usar(chave):
            raise _erro(429, f'Muitas tentativas com essa matrícula. Tente de novo em {max(1, espera // 60)} min.', espera)
        if espera := geral.usar('*'):
            raise _erro(503, 'Muita gente importando agora. Tente de novo em alguns minutos.', espera)

    async def rodar(matricula: str, senha: SecretStr, faltas: bool, historico: bool) -> dict:
        if simultaneas.locked():
            raise _erro(503, 'Muita gente importando agora. Tente de novo em instantes.', 20)
        async with simultaneas:
            try:
                dados = await importar(matricula, senha, com_faltas=faltas, com_historico=historico, transport=transport)
            except SenhaInvalida:
                raise
            except SigaaIndisponivel as e:
                log.warning('sigaa: importação falhou (%s)', e)
                raise _erro(503, 'O SIGAA não respondeu como esperado. Tente mais tarde.') from None
            except Exception as e:       # nada de stack trace com o corpo do pedido
                log.error('sigaa: erro inesperado (%s)', type(e).__name__)
                raise _erro(502, 'Não consegui importar agora. Tente mais tarde.') from None
        if not dados['grade']['turmas'] and not (dados['fluxo'] or {}).get('aprovadas'):
            raise _erro(422, 'Entrei no SIGAA, mas não achei turmas deste semestre.')
        return dados

    def sem_cookie(resposta: Response) -> Response:
        resposta.delete_cookie(COOKIE, path=CAMINHO)
        return resposta

    @app.get('/api/sigaa/importacao')
    def estado(request: Request):
        return JSONResponse({'ativo': settings.sigaa_importacao, 'turnstile': settings.turnstile_site_key or None,
                             'conectado': settings.sigaa_importacao and cofre.abrir(request.cookies.get(COOKIE)) is not None},
                            headers=SEM_CACHE)

    @app.post('/api/sigaa/importar')
    async def importar_do_sigaa(request: Request, pedido: Pedido):
        ligado()
        ip = request.client.host if request.client else '?'
        if segredo_turnstile and not await turnstile_ok(segredo_turnstile, pedido.turnstile, ip, turnstile_transport):
            raise _erro(400, 'Confirme que você não é um robô e tente de novo.')
        limitar(request, pedido.matricula)
        try:
            dados = await rodar(pedido.matricula, pedido.senha, pedido.faltas, pedido.historico)
        except SenhaInvalida:
            raise _erro(401, 'Matrícula ou senha inválida.') from None
        resposta = JSONResponse(dados | {'conectado': pedido.lembrar}, headers=SEM_CACHE)
        if pedido.lembrar:
            resposta.set_cookie(COOKIE, cofre.fechar(pedido.matricula, pedido.senha), path=CAMINHO,   # sessão: sem max_age
                                httponly=True, secure=_https(request), samesite='lax')
        else:
            resposta.delete_cookie(COOKIE, path=CAMINHO)
        return resposta

    @app.post('/api/sigaa/atualizar')
    async def atualizar(request: Request, pedido: PedidoAtualizar = PedidoAtualizar()):
        ligado()
        credenciais = cofre.abrir(request.cookies.get(COOKIE))
        if credenciais is None:
            return sem_cookie(JSONResponse({'detail': 'Entre com o SIGAA de novo.'}, status_code=401, headers=SEM_CACHE))
        matricula, senha = credenciais
        limitar(request, matricula)
        try:
            dados = await rodar(matricula, senha, pedido.faltas, pedido.historico)
        except SenhaInvalida:
            return sem_cookie(JSONResponse({'detail': 'Sua senha do SIGAA mudou. Entre de novo.'}, status_code=401, headers=SEM_CACHE))
        return JSONResponse(dados | {'conectado': True}, headers=SEM_CACHE)

    @app.post('/api/sigaa/sair', status_code=204)
    def sair():
        return sem_cookie(Response(status_code=204, headers=SEM_CACHE))
