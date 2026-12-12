"""Mapas internos editáveis: prédios iniciais, edição com controle de versão e planta de fundo."""
from io import BytesIO
import json

import httpx
from fastapi.testclient import TestClient
from PIL import Image

from backend.cloud_store import SupabaseStore
from backend.config import Settings
from backend import plantas
from backend.main import create_app
from backend.plantas import PlantaStoreSupabase

from .conftest import basic, make_settings


def sala(sid='T-900', nome='Sala nova', andar=0, x=-48.044):
    return {'type': 'Feature', 'id': sid,
            'properties': {'tipo': 'ambiente', 'id': sid, 'nome': nome, 'categoria': 'sala', 'andar': andar,
                           'area_m2': 20.0, 'rotulo': [x + 0.00002, -15.98922], 'nomeado': True},
            'geometry': {'type': 'Polygon', 'coordinates': [[[x, -15.9892], [x + 0.00004, -15.9892],
                                                             [x + 0.00004, -15.98924], [x, -15.98924], [x, -15.9892]]]}}


def edicao(doc, **mudancas):
    p = doc['properties']
    return {'versao': p['versao'], 'nome': p['nome'], 'titulo': p['titulo'], 'andares': p['andares'],
            'fundos': p.get('fundos', {}), 'features': doc['features']} | mudancas


def png(w=300, h=150):
    stream = BytesIO()
    Image.new('RGBA', (w, h), (10, 20, 30, 128)).save(stream, 'PNG')
    return stream.getvalue()


def test_lista_tem_os_predios_iniciais_e_a_ued_ja_vem_com_salas(tmp_path):
    with TestClient(create_app(make_settings(tmp_path))) as client:
        lista = client.get('/api/plantas').json()
        ids = [p['id'] for p in lista]
        assert ids[:3] == ['ued', 'uac', 'ldtea'] and 'praca-containers-sul' in ids
        ued = next(p for p in lista if p['id'] == 'ued')
        assert ued['ambientes'] > 50 and ued['versao'] == 0 and [a['nivel'] for a in ued['andares']] == [0, 1]
        doc = client.get('/api/plantas/ued').json()
        assert doc['properties']['nome'] == 'UED' and doc['features']


def test_supabase_salva_com_filtro_de_versao():
    chamadas = []

    def responder(request):
        chamadas.append(request)
        return httpx.Response(200, json=[{'doc': {}}])
    settings = Settings(_env_file=None, storage_provider='supabase', supabase_url='https://teste.supabase.co',
                        supabase_secret_key='sb_secret_fake_for_tests', vision_provider='mock')
    store = PlantaStoreSupabase(SupabaseStore(settings, httpx.MockTransport(responder)))
    doc = {'type': 'FeatureCollection', 'properties': {'id': 'uac', 'versao': 4}, 'features': []}
    assert store.salvar(doc, 3) is True
    assert chamadas[-1].method == 'PATCH' and 'versao=eq.3' in str(chamadas[-1].url)
    assert json.loads(chamadas[-1].content)['versao'] == 4




def test_plantas_vem_do_cache_com_uma_consulta_so_e_revalidam_com_304(tmp_path, monkeypatch):
    consultas = []
    original = plantas.PlantaStoreSQLite.listar
    monkeypatch.setattr(plantas.PlantaStoreSQLite, 'listar', lambda self: consultas.append(1) or original(self))
    with TestClient(create_app(make_settings(tmp_path))) as client:
        for p in client.get('/api/plantas').json():
            assert client.get(f"/api/plantas/{p['id']}").json()['properties']['id'] == p['id']
        assert len(consultas) == 1
        r = client.get('/api/plantas/ued')
        assert r.headers['content-encoding'] == 'gzip' and r.headers['cache-control'] == 'no-cache'
        de_novo = client.get('/api/plantas/ued', headers={'If-None-Match': r.headers['etag']})
        assert de_novo.status_code == 304 and not de_novo.content
        cru = client.get('/api/plantas/ued', headers={'Accept-Encoding': 'identity'})
        assert 'content-encoding' not in cru.headers and cru.json() == r.json()
        assert client.get('/api/plantas/nao-existe').status_code == 404


def test_banco_fora_do_ar_mantem_os_predios_iniciais(tmp_path, monkeypatch):
    def fora(self):
        raise plantas.StoreError('fora do ar')
    monkeypatch.setattr(plantas.PlantaStoreSQLite, 'listar', fora)
    with TestClient(create_app(make_settings(tmp_path))) as client:
        assert client.get('/api/plantas/ued').json()['features']
