"""Quem está chamando: o IP real (atrás do Render/Cloudflare) e a conta Google (Supabase Auth).

IP: com `--proxy-headers --forwarded-allow-ips '*'` o uvicorn usa o PRIMEIRO endereço do
X-Forwarded-For, que o próprio cliente escreve. Aqui vale, nesta ordem: CF-Connecting-IP (a
Cloudflare do Render sobrescreve), True-Client-IP, o ÚLTIMO endereço do X-Forwarded-For (o que o
proxy do Render acrescentou) e, sem proxy, o socket.

Conta: o app manda `Authorization: Bearer <access_token>` da sessão do Supabase. O backend confere
em GET /auth/v1/user (o Supabase valida assinatura e validade) e guarda o resultado por 2 min.
Admins: e-mails em ADMIN_EMAILS (separados por vírgula). Sem Supabase configurado, nenhuma rota
que exige login funciona (503), em vez de deixar passar.
"""
from __future__ import annotations

import hashlib
import logging
import time
from threading import Lock

import httpx
from fastapi import HTTPException, Request

from .config import Settings

log = logging.getLogger('coleta.identidade')
VALIDADE_CACHE_S = 120


def ip_real(request: Request) -> str:
    h = request.headers
    for nome in ('cf-connecting-ip', 'true-client-ip'):
        valor = (h.get(nome) or '').strip()
        if valor:
            return valor[:64]
    encaminhado = [p.strip() for p in (h.get('x-forwarded-for') or '').split(',') if p.strip()]
    if encaminhado:
        return encaminhado[-1][:64]
    return request.client.host if request.client else 'desconhecido'


class Identidade:
    def __init__(self, settings: Settings, transport: httpx.AsyncBaseTransport | None = None):
        self.url = settings.supabase_url.rstrip('/')
        self.chave = settings.supabase_secret_key.get_secret_value().strip()
        self.admins = {e.strip().lower() for e in settings.admin_emails.split(',') if e.strip()}
        self.transport = transport
        self.cache: dict[str, tuple[float, dict | None]] = {}
        self.trava = Lock()

    @property
    def disponivel(self) -> bool:
        return bool(self.url and self.chave)

    async def _consultar(self, token: str) -> dict | None:
        try:
            async with httpx.AsyncClient(timeout=8, transport=self.transport, follow_redirects=False) as c:
                r = await c.get(f'{self.url}/auth/v1/user', headers={'apikey': self.chave, 'Authorization': f'Bearer {token}'})
        except httpx.HTTPError as e:
            log.warning('auth: Supabase indisponível (%s)', type(e).__name__)
            raise HTTPException(503, 'Não consegui confirmar seu login agora. Tente de novo.') from None
        if r.status_code in (401, 403):
            return None
        if not r.is_success:
            raise HTTPException(503, 'Não consegui confirmar seu login agora. Tente de novo.')
        dados = r.json()
        if not dados.get('id'):
            return None
        email = str(dados.get('email') or '').lower()
        return {'id': str(dados['id']), 'email': email, 'admin': email in self.admins}

    async def usuario(self, request: Request) -> dict | None:
        """A conta de quem chamou, ou None (sem token ou token inválido)."""
        cabecalho = request.headers.get('authorization') or ''
        if not cabecalho.lower().startswith('bearer ') or not self.disponivel:
            return None
        token = cabecalho[7:].strip()
        if not token or len(token) > 4096:
            return None
        chave = hashlib.sha256(token.encode()).hexdigest()
        agora = time.monotonic()
        with self.trava:
            guardado = self.cache.get(chave)
        if guardado and guardado[0] > agora:
            return guardado[1]
        usuario = await self._consultar(token)
        with self.trava:
            if len(self.cache) > 2000:
                self.cache = {k: v for k, v in self.cache.items() if v[0] > agora}
            self.cache[chave] = (agora + VALIDADE_CACHE_S, usuario)
        return usuario

    async def exigir(self, request: Request) -> dict:
        if not self.disponivel:
            raise HTTPException(503, 'O login com Google não está configurado neste servidor.')
        usuario = await self.usuario(request)
        if usuario is None:
            raise HTTPException(401, 'Entre com sua conta Google para continuar.', headers={'WWW-Authenticate': 'Bearer'})
        request.state.user = usuario['id']
        return usuario

    async def exigir_admin(self, request: Request) -> dict:
        usuario = await self.exigir(request)
        if not usuario['admin']:
            raise HTTPException(403, 'Só a equipe do levantamento pode fazer isso.')
        return usuario


def dono_ou_admin(usuario: dict, dono: str | None) -> None:
    if usuario['admin'] or (dono and dono == usuario['id']):
        return
    raise HTTPException(403, 'Só quem enviou (ou a equipe) pode mudar isso.')
