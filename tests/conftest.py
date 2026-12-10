from io import BytesIO
import base64
import json
from uuid import uuid4

from fastapi.testclient import TestClient
from PIL import Image
import pytest

from backend.config import Settings
from backend.main import create_app


def photo(color='blue'):
    stream = BytesIO()
    exif = Image.Exif()
    exif[270] = 'privado'
    Image.new('RGB', (64, 48), color).save(stream, 'JPEG', exif=exif)
    return stream.getvalue()


def make_settings(tmp_path, **fields):
    return Settings(_env_file=None, vision_provider='mock', data_dir=tmp_path, **fields)


def record(**fields):
    """Coleta mínima válida: ponto manual confirmado."""
    return {'name': 'Sala fictícia 101', 'photo_source': 'gallery',
            'location': {'latitude': -15.99, 'longitude': -48.04},
            'location_source': 'manual', 'location_confirmed': True,
            'client_id': str(uuid4())} | fields


def save(client, image=None, **fields):
    return client.post('/api/records', files={'image': ('foto.jpg', image or photo(), 'image/jpeg')},
                       data={'data': json.dumps(record(**fields))})


def basic(user, password):
    return {'Authorization': 'Basic ' + base64.b64encode(f'{user}:{password}'.encode()).decode()}


@pytest.fixture
def client(tmp_path):
    with TestClient(create_app(make_settings(tmp_path))) as test_client:
        yield test_client


# Páginas do Vite: com build (frontend/dist) o HTML aponta para /static/<entrada>-<hash>.js;
# sem build, para o fonte em /src/. Os testes aceitam os dois.
ENTRADAS = {'campus': ('/src/campus/main.ts', '/static/campus-'), 'coleta': ('/src/coleta/main.ts', '/static/coleta-'), 'entrar': ('/src/entrar/main.ts', '/static/entrar-'),
            'planta': ('/src/planta/main-planta.ts', '/static/planta-'), 'editor': ('/src/planta/main-editor.ts', '/static/editor-'),
            'ru': ('/src/ru/main.ts', '/static/ru-')}


def script_da_pagina(html: str) -> str:
    """Endereço do script de entrada (type=module) da página."""
    import re
    achado = re.search(r'<script type="module"[^>]*src="([^"]+)"', html)
    assert achado, 'página sem script de entrada'
    return achado.group(1)


def pagina_de(html: str) -> str | None:
    """Qual página do frontend (campus, coleta, planta, editor) este HTML carrega."""
    script = script_da_pagina(html)
    return next((nome for nome, (fonte, build) in ENTRADAS.items() if script == fonte or script.startswith(build)), None)


# ---------- login Google simulado (backend/identidade.py) ----------
# Tokens de teste: 'usuario-a', 'usuario-b' (comuns) e 'admin' (ADMIN_EMAILS). Sem cabeçalho,
# os testes antigos rodam como admin; os marcados com `sem_login_padrao` ficam sem ninguém.
CONTAS_TESTE = {
    'usuario-a': {'id': '00000000-0000-0000-0000-00000000000a', 'email': 'a@teste', 'admin': False},
    'usuario-b': {'id': '00000000-0000-0000-0000-00000000000b', 'email': 'b@teste', 'admin': False},
    'admin': {'id': '00000000-0000-0000-0000-0000000000ad', 'email': 'equipe@teste', 'admin': True},
}


def login(conta: str) -> dict:
    return {'Authorization': f'Bearer {conta}'}


@pytest.fixture(autouse=True)
def login_de_teste(request, monkeypatch):
    from backend.identidade import Identidade
    sem_padrao = request.node.get_closest_marker('sem_login_padrao') is not None

    async def usuario(self, req):
        cabecalho = req.headers.get('authorization') or ''
        if cabecalho.lower().startswith('bearer '):
            return CONTAS_TESTE.get(cabecalho[7:].strip())
        return None if sem_padrao else CONTAS_TESTE['admin']

    monkeypatch.setattr(Identidade, 'usuario', usuario)
    monkeypatch.setattr(Identidade, 'disponivel', property(lambda self: True))


def pytest_configure(config):
    config.addinivalue_line('markers', 'sem_login_padrao: o teste não recebe o login de admin automático')
