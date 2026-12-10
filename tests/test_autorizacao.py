"""Login Google obrigatório para gravar: quem pode criar, editar, revisar, apagar e exportar
coletas, e de onde vem o IP usado nos limites (backend/identidade.py)."""
import httpx
import pytest
from fastapi.testclient import TestClient
from starlette.requests import Request

from backend.identidade import Identidade, ip_real
from backend.main import create_app

from .conftest import CONTAS_TESTE, login, make_settings, save

pytestmark = pytest.mark.sem_login_padrao


@pytest.fixture
def client(tmp_path):
    with TestClient(create_app(make_settings(tmp_path, face_blur='off'))) as c:
        yield c


def criar(client, conta='usuario-a'):
    client.headers.update(login(conta))
    try:
        r = save(client)
    finally:
        client.headers.pop('Authorization', None)
    assert r.status_code == 201, r.text
    return r.json()


def test_sem_login_nao_grava_nada(client):
    r = save(client)
    assert r.status_code == 401 and r.headers['www-authenticate'] == 'Bearer'
    rid = criar(client)['id']
    assert client.patch(f'/api/records/{rid}', json={'name': 'X'}).status_code == 401
    assert client.delete(f'/api/records/{rid}').status_code == 401
    assert client.post(f'/api/records/{rid}/review', json={'decision': 'approve'}).status_code == 401
    for caminho in ('/api/export.csv', '/api/export.xlsx', '/api/export.geojson'):
        assert client.get(caminho).status_code == 401, caminho
    assert client.post('/api/analyze', files={'image': ('f.jpg', b'x', 'image/jpeg')}, data={'consent': 'true'}).status_code == 401
    # ler continua aberto, e sem o id de quem enviou
    lista = client.get('/api/records')
    assert lista.status_code == 200 and 'owner_id' not in lista.text
    assert 'owner_id' not in client.get(f'/api/records/{rid}').json()


def test_so_o_autor_ou_a_equipe_editam_e_apagam(client):
    rid = criar(client, 'usuario-a')['id']
    assert client.patch(f'/api/records/{rid}', headers=login('usuario-b'), json={'name': 'Invadido'}).status_code == 403
    assert client.delete(f'/api/records/{rid}', headers=login('usuario-b')).status_code == 403
    assert client.patch(f'/api/records/{rid}', headers=login('usuario-a'), json={'name': 'Sala nova'}).json()['name'] == 'Sala nova'
    assert client.patch(f'/api/records/{rid}', headers=login('admin'), json={'name': 'Sala da equipe'}).status_code == 200
    assert client.delete(f'/api/records/{rid}', headers=login('usuario-a')).status_code == 204


def test_revisar_e_so_da_equipe(client):
    rid = criar(client, 'usuario-a')['id']
    revisao = {'decision': 'return', 'comment': 'Foto tremida, refaça.'}
    assert client.post(f'/api/records/{rid}/review', headers=login('usuario-a'), json=revisao).status_code == 403
    assert client.post(f'/api/records/{rid}/review', headers=login('admin'), json=revisao).status_code == 200


def test_exportar_e_erros_do_celular(client):
    criar(client)
    assert client.get('/api/export.csv', headers=login('usuario-b')).status_code == 200
    assert client.get('/api/client-errors', headers=login('usuario-b')).status_code == 403
    assert client.get('/api/client-errors', headers=login('admin')).status_code == 200


def test_coleta_antiga_sem_dono_so_a_equipe_mexe():
    from fastapi import HTTPException
    from backend.identidade import dono_ou_admin
    # Coletas salvas antes do login obrigatório não têm owner_id: só a equipe pode mudar.
    with pytest.raises(HTTPException):
        dono_ou_admin(CONTAS_TESTE['usuario-a'], None)
    dono_ou_admin(CONTAS_TESTE['admin'], None)


def _request(headers: dict, cliente=('10.0.0.1', 1234)) -> Request:
    return Request({'type': 'http', 'headers': [(k.lower().encode(), v.encode()) for k, v in headers.items()], 'client': cliente})


def test_ip_real_ignora_o_que_o_cliente_inventa():
    # Cloudflare sobrescreve CF-Connecting-IP: vale ele.
    assert ip_real(_request({'cf-connecting-ip': '200.1.1.1', 'x-forwarded-for': '1.2.3.4'})) == '200.1.1.1'
    # Sem Cloudflare: o ÚLTIMO do X-Forwarded-For (o que o proxy acrescentou), nunca o primeiro.
    assert ip_real(_request({'x-forwarded-for': '6.6.6.6, 200.2.2.2'})) == '200.2.2.2'
    assert ip_real(_request({})) == '10.0.0.1'


def test_limite_por_ip_nao_cai_com_x_forwarded_for_trocado(tmp_path):
    with TestClient(create_app(make_settings(tmp_path, face_blur='off', rate_limit_records=2))) as c:
        codigos = []
        for i in range(3):
            c.headers.update(login('usuario-a') | {'x-forwarded-for': f'9.9.9.{i}, 200.3.3.3'})
            codigos.append(save(c, client_id=None).status_code)
    assert codigos == [201, 201, 429]


async def _consultar(transport_handler, token):
    from backend.config import Settings
    s = Settings(_env_file=None, supabase_url='https://proj.supabase.co', supabase_secret_key='sb_secret_x', admin_emails='Equipe@Teste')
    ident = Identidade(s, httpx.MockTransport(transport_handler))
    return await Identidade._consultar(ident, token)


@pytest.mark.anyio
async def test_identidade_confere_o_token_no_supabase():
    vistos = []

    def supabase(request):
        vistos.append(request)
        if request.headers['authorization'] == 'Bearer bom':
            return httpx.Response(200, json={'id': 'u1', 'email': 'equipe@teste'})
        return httpx.Response(401, json={'msg': 'invalid JWT'})
    assert await _consultar(supabase, 'bom') == {'id': 'u1', 'email': 'equipe@teste', 'admin': True}
    assert await _consultar(supabase, 'ruim') is None
    assert vistos[0].url.path == '/auth/v1/user' and vistos[0].headers['apikey'] == 'sb_secret_x'
