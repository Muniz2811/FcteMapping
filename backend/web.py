"""Entrega o frontend (build do Vite em frontend/dist), na mesma origem da API para o deploy simples.

- /static/...  JS e CSS com hash no nome: cache longo e imutável.
- /assets/...  dados (GeoJSON, relevo), ícones, fonte e os scripts de tema/teclado
               (frontend/public/assets), sem hash: revalidam a cada uso.
- /: a página HTML do build; /ru, /planta, /coleta e /entrar (retiradas) redirecionam para ela.

Sem `npm run build`, as páginas caem no HTML-fonte (frontend/*.html), que só funciona pelo
`npm run dev` do Vite; o servidor avisa no log. Dados e API continuam funcionando.
"""
import gzip
from hashlib import sha1
import logging
import mimetypes
from pathlib import Path
import re

from fastapi import FastAPI
from fastapi.responses import FileResponse, RedirectResponse, Response
from fastapi.staticfiles import StaticFiles
from starlette.concurrency import run_in_threadpool
from starlette.datastructures import Headers
from starlette.middleware.gzip import GZipMiddleware

from .config import Settings

log = logging.getLogger(__name__)

FRONTEND = Path(__file__).resolve().parents[1] / 'frontend'
# Rota -> HTML do build (vite.config.ts, rolldownOptions.input).
HTML = {'/': 'index.html',
        # Apresentação do Grupo 04 (link no Perfil; noindex no HTML).
        '/apresentacao': 'apresentacao.html'}
# Refeições com tela própria na aba RU (frontend/src/app/telas/Ru.tsx).
REFEICOES = frozenset({'desjejum', 'almoco', 'jantar'})
# Páginas do app: o navegador pode guardar, mas confere com o servidor antes de usar.
PAGINAS = frozenset({*HTML, '/manifest.webmanifest'})
# Já comprimidos (foto, mosaico, planilha) ou binários: gzip só gastaria CPU.
SEM_GZIP = re.compile(r'^/tiles/|/photo$|/fundos/|\.(png|jpe?g|webp|gif|ico|woff2?|xlsx|pdf)$')


def cache_control(path: str) -> str:
    """JS/CSS com hash (/static) ficam um ano; o resto do app revalida (ETag → 304); a API não fica guardada."""
    if path.startswith('/static/'):
        return 'public, max-age=31536000, immutable'
    return 'no-cache' if path.startswith('/assets/') or path in PAGINAS else 'no-store'


def versao_frontend(base: str) -> str:
    """Versão do service worker: APP_VERSION + impressão dos arquivos do frontend.

    Com build, a impressão é a do frontend/dist; sem build, a dos fontes (sem node_modules).
    Qualquer arquivo mudado no deploy muda o sw.js; o navegador instala o novo,
    que apaga os caches antigos.
    """
    dist = FRONTEND / 'dist'
    raiz = dist if dist.is_dir() else FRONTEND
    digest = sha1()
    for arquivo in sorted(raiz.rglob('*')):
        relativo = arquivo.relative_to(raiz)
        if 'node_modules' in relativo.parts or (raiz == FRONTEND and relativo.parts[:1] == ('dist',)):
            continue
        if arquivo.is_file():
            info = arquivo.stat()
            digest.update(f'{relativo}:{info.st_size}:{info.st_mtime_ns}\n'.encode())
    return f'{base}-{digest.hexdigest()[:10]}'


class GZipSeletivo:
    """GZip para HTML, JS, CSS, JSON e GeoJSON (os mapas têm mais de 1 MB); imagens passam direto."""

    def __init__(self, app):
        self.app = app
        self.gzip = GZipMiddleware(app, minimum_size=1024, compresslevel=6)

    async def __call__(self, scope, receive, send):
        if scope['type'] == 'http' and not SEM_GZIP.search(scope.get('path', '')):
            await self.gzip(scope, receive, send)
        else:
            await self.app(scope, receive, send)


class EstaticosProntos(StaticFiles):
    """/static com o gzip guardado na memória. Os nomes têm hash do conteúdo (nunca mudam), então basta
    comprimir uma vez: refazer em toda visita custava caro na CPU pequena do Render."""

    def __init__(self, **kw):
        super().__init__(**kw)
        self.prontos: dict[str, tuple[bytes, str]] = {}

    async def get_response(self, path: str, scope):
        if scope['method'] != 'GET' or 'gzip' not in Headers(scope=scope).get('accept-encoding', '') or not path.endswith(('.js', '.css', '.svg')):
            return await super().get_response(path, scope)
        pronto = self.prontos.get(path)
        if pronto is None:
            caminho, info = self.lookup_path(path)
            if info is None or not Path(caminho).is_file():
                return await super().get_response(path, scope)
            corpo = await run_in_threadpool(lambda: gzip.compress(Path(caminho).read_bytes(), 9, mtime=0))
            pronto = self.prontos[path] = (corpo, mimetypes.guess_type(path)[0] or 'application/octet-stream')
        return Response(pronto[0], media_type=pronto[1], headers={'Content-Encoding': 'gzip', 'Vary': 'Accept-Encoding'})


def mount_frontend(app: FastAPI, settings: Settings | None = None):
    version = (settings or Settings()).app_version
    dist = FRONTEND / 'dist'
    construido = (dist / 'index.html').is_file()
    if not construido:
        log.warning('frontend/dist não existe: rode "npm ci && npm run build" em frontend/ (ou use "npm run dev").')
    paginas = dist if construido else FRONTEND

    app.add_middleware(GZipSeletivo)
    app.mount('/assets', StaticFiles(directory=FRONTEND / 'public' / 'assets'), name='assets')
    if (dist / 'static').is_dir():
        app.mount('/static', EstaticosProntos(directory=dist / 'static'), name='static')

    def pagina(rota: str) -> FileResponse:
        return FileResponse(paginas / HTML[rota], media_type='text/html')

    @app.get('/', include_in_schema=False)
    def home():
        """Mapa do campus com as telas do app (?tela=). /?pergunta=... abre o assistente já
        perguntando e /?clima=chuva (prévia do tempo) fica no mapa."""
        return pagina('/')

    # Páginas antigas, retiradas em 12/12/2026: links guardados caem no app.
    @app.get('/ru', include_in_schema=False)
    def ru(refeicao: str | None = None):
        """/ru?refeicao=almoco abre a aba RU já na refeição; sem ela, a aba RU."""
        destino = f'ru/{refeicao}' if refeicao in REFEICOES else 'ru'
        return RedirectResponse(f'/?tela={destino}', status_code=301)

    @app.get('/planta', include_in_schema=False)
    @app.get('/coleta', include_in_schema=False)
    @app.get('/entrar', include_in_schema=False)
    def pagina_retirada():
        return RedirectResponse('/', status_code=301)

    @app.get('/apresentacao', include_in_schema=False)
    def apresentacao():
        """Apresentação do Grupo 04 (link no Perfil). Fora dos buscadores."""
        resposta = pagina('/apresentacao')
        resposta.headers['X-Robots-Tag'] = 'noindex, nofollow'
        return resposta

    # Endereços antigos da apresentação (o do Grupo 09 e o do arquivo) levam ao novo.
    @app.get('/palco-g09-7q2m', include_in_schema=False)
    @app.get('/apresentacao.html', include_in_schema=False)
    def apresentacao_antiga():
        return RedirectResponse('/apresentacao', status_code=301)

    @app.get('/manifest.webmanifest', include_in_schema=False)
    def manifest():
        return FileResponse(FRONTEND / 'public' / 'manifest.webmanifest', media_type='application/manifest+json')

    @app.get('/sw.js', include_in_schema=False)
    def service_worker():
        """Precisa ficar na raiz para controlar todo o app, inclusive offline.
        O build (src/sw.ts) traz a lista de arquivos; a versão muda a cada deploy."""
        arquivo = dist / 'sw.js'
        versao = versao_frontend(version)
        if arquivo.is_file():
            source = arquivo.read_text(encoding='utf-8').replace('__APP_VERSION__', versao)
        else:
            source = f"// Sem build do frontend: nada para guardar offline.\nconst VERSION = '{versao}';\n"
        return Response(source, media_type='text/javascript', headers={'Service-Worker-Allowed': '/'})
