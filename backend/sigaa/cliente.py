"""Login no CAS da UnB e navegação no SIGAA, só na memória, para uma importação.

Adaptado do `sigaa_client/private/session.py` do Followw (MIT, ver LICENSE nesta pasta).
Diferenças: nada de sessão longa nem relogin automático; todo redirecionamento é seguido à mão
e validado (HTTPS, só domínios da UnB, sem porta nem usuário na URL, só GET), e a senha só é
lida (`get_secret_value`) no instante de montar o formulário do CAS.
"""
from __future__ import annotations

from urllib.parse import urlencode, urljoin

import httpx
from bs4 import BeautifulSoup
from pydantic import SecretStr

from .texto import chave, limpo

CAS_BASE = 'https://autenticacao.unb.br'
CAS_LOGIN = f'{CAS_BASE}/sso-server/login'
CAS_SERVICE = 'https://sig.unb.br/sigaa/login/cas'
SIGAA = 'https://sigaa.unb.br'
LOGOUT = '/sigaa/logar.do?dispatch=logOff'
HOSTS = frozenset({'autenticacao.unb.br', 'sig.unb.br', 'sigaa.unb.br'})
CHARSET = 'iso-8859-1'          # formulários do SIGAA, sem accept-charset
MAX_REDIRECTS = 8
LIMITE_RESPOSTA = 6 * 1024 * 1024
USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'

_TELAS_DE_LOGIN = ('/sigaa/logar.do', '/sigaa/verTelaLogin.do')
_SENHA_ERRADA = ('credenciais invalidas', 'senha invalida', 'usuario ou senha', 'matricula ou senha')


class SenhaInvalida(Exception):
    """O CAS recusou matrícula e senha."""


class SigaaIndisponivel(Exception):
    """Fora do ar, lento, layout mudou ou algo fora do esperado. A mensagem é só para o log interno."""


def url_permitida(url: httpx.URL) -> bool:
    return url.scheme == 'https' and url.host in HOSTS and url.port is None and not url.userinfo


def _sem_sessao(resposta: httpx.Response) -> bool:
    url = resposta.url
    caminho = url.path.partition(';jsessionid=')[0]
    if url.host == 'autenticacao.unb.br':
        return caminho == '/sso-server/login'
    return url.host in HOSTS and caminho in _TELAS_DE_LOGIN


def montar_login(html: str, base: str, matricula: str, senha: SecretStr) -> tuple[str, dict[str, str]]:
    """Preenche o formulário do CAS. Recusa se ele mandar a senha para fora do CAS."""
    form = BeautifulSoup(html, 'html.parser').find('form')
    if form is None:
        raise SigaaIndisponivel('formulário do CAS não encontrado')
    campos: dict[str, str] = {}
    tem_usuario = tem_senha = False
    for campo in form.find_all('input'):
        nome = campo.get('name')
        if not nome:
            continue
        tipo = (campo.get('type') or 'text').lower()
        if tipo == 'password':
            campos[nome] = senha.get_secret_value()
            tem_senha = True
        elif tipo == 'text':
            campos[nome] = matricula
            tem_usuario = True
        elif tipo not in ('submit', 'button', 'image', 'reset'):
            campos[nome] = campo.get('value', '')
    if not (tem_usuario and tem_senha):
        raise SigaaIndisponivel('campos do CAS mudaram')
    acao = urljoin(base, form.get('action') or base)
    if not acao.startswith(f'{CAS_BASE}/'):
        raise SigaaIndisponivel('formulário do CAS aponta para fora')
    return acao, campos


def _erro_do_cas(html: str) -> Exception:
    erro = BeautifulSoup(html, 'html.parser').select_one('#errors, .errors, #msg.errors, .login-error, .alert-danger')
    texto = chave(limpo(erro)) if erro else ''
    if any(t in texto for t in _SENHA_ERRADA):
        return SenhaInvalida()
    return SigaaIndisponivel('o CAS não liberou o login')


class Sessao:
    """Uma importação: entra, lê, sai. Usar com `async with`; a saída sempre faz logout."""

    def __init__(self, transport: httpx.AsyncBaseTransport | None = None, timeout: float = 12):
        self._http = httpx.AsyncClient(
            headers={'User-Agent': USER_AGENT, 'Accept-Language': 'pt-BR,pt;q=0.9'},
            follow_redirects=False, timeout=httpx.Timeout(timeout, connect=6), transport=transport,
            verify=True, trust_env=False,
        )
        self.logado = False

    async def __aenter__(self) -> 'Sessao':
        return self

    async def __aexit__(self, *_):
        await self.sair()

    async def _enviar(self, metodo: str, url: str, **kw) -> httpx.Response:
        pedido = self._http.build_request(metodo, url, **kw)
        for _ in range(MAX_REDIRECTS + 1):
            if not url_permitida(pedido.url):
                raise SigaaIndisponivel('destino fora da UnB')
            try:
                resposta = await self._http.send(pedido)
            except httpx.HTTPError as e:
                raise SigaaIndisponivel(type(e).__name__) from None
            if len(resposta.content) > LIMITE_RESPOSTA:
                raise SigaaIndisponivel('resposta grande demais')
            if not resposta.is_redirect:
                return resposta
            proximo = resposta.next_request
            # 307/308 reenviariam o formulário (e a senha) para o destino.
            if proximo is None or proximo.method != 'GET':
                raise SigaaIndisponivel('redirecionamento inesperado')
            pedido = self._http.build_request('GET', proximo.url)
        raise SigaaIndisponivel('redirecionamentos demais')

    async def entrar(self, matricula: str, senha: SecretStr) -> None:
        pagina = await self._enviar('GET', f"{CAS_LOGIN}?{urlencode({'service': CAS_SERVICE})}")
        if pagina.status_code != 200:
            raise SigaaIndisponivel(f'CAS respondeu {pagina.status_code}')
        acao, campos = montar_login(pagina.text, str(pagina.url), matricula, senha)
        try:
            resposta = await self._enviar('POST', acao, data=campos)
        finally:
            campos.clear()
        if resposta.url.host == 'autenticacao.unb.br':
            raise _erro_do_cas(resposta.text)
        if resposta.status_code >= 400 or _sem_sessao(resposta):
            raise SigaaIndisponivel('o SIGAA não abriu a sessão')
        self.logado = True

    async def get(self, caminho: str) -> httpx.Response:
        resposta = await self._enviar('GET', urljoin(SIGAA, caminho))
        return self._conferir(resposta)

    async def post(self, url: str, dados: dict[str, str]) -> httpx.Response:
        corpo = urlencode(dados, encoding=CHARSET, errors='xmlcharrefreplace')
        resposta = await self._enviar('POST', urljoin(SIGAA, url), content=corpo,
                                      headers={'Content-Type': 'application/x-www-form-urlencoded'})
        return self._conferir(resposta)

    def _conferir(self, resposta: httpx.Response) -> httpx.Response:
        if _sem_sessao(resposta):
            raise SigaaIndisponivel('a sessão do SIGAA caiu')
        if resposta.status_code >= 400:
            raise SigaaIndisponivel(f'SIGAA respondeu {resposta.status_code}')
        return resposta

    async def sair(self) -> None:
        try:
            if self.logado:
                await self._enviar('GET', urljoin(SIGAA, LOGOUT))
        except Exception:   # sair é melhor esforço; a sessão morre sozinha no SIGAA
            pass
        finally:
            self.logado = False
            self._http.cookies.clear()
            await self._http.aclose()
