"""Trajeto pelo Google Maps (backend/trajeto.py): pedido da rota, sugestões, sem chave e demonstração."""
from datetime import datetime, timezone

from fastapi.testclient import TestClient
import pytest

from backend.main import create_app
from backend.trajeto import Viagem, corpo_rota, sugestoes

from .conftest import make_settings

pytestmark = pytest.mark.sem_login_padrao
AGORA = datetime(2026, 12, 11, 12, 0, tzinfo=timezone.utc)


def test_ida_de_onibus_chega_na_hora_da_aula():
    v = Viagem(id='seg', sentido='ida', quando=datetime(2026, 12, 14, 11, 0, tzinfo=timezone.utc))
    c = corpo_rota('lugar-1', 'onibus', v, AGORA)
    assert c['travelMode'] == 'TRANSIT' and c['arrivalTime'].startswith('2026-12-14T11:00')
    assert c['origin'] == {'placeId': 'lugar-1'} and 'latLng' in c['destination']['location']
    assert 'routingPreference' not in c


def test_carro_usa_transito_e_nunca_hora_passada():
    volta = Viagem(id='qui', sentido='volta', quando=datetime(2026, 12, 10, 21, 0, tzinfo=timezone.utc))
    c = corpo_rota('lugar-1', 'carro', volta, AGORA)
    assert c['routingPreference'] == 'TRAFFIC_AWARE' and c['destination'] == {'placeId': 'lugar-1'}
    assert c['departureTime'].startswith('2026-12-17T21:00')   # a mesma hora na semana seguinte
    ida = corpo_rota('lugar-1', 'moto', Viagem(id='seg', sentido='ida', quando=datetime(2026, 12, 14, 11, 0, tzinfo=timezone.utc)), AGORA)
    assert ida['travelMode'] == 'TWO_WHEELER' and ida['departureTime'].startswith('2026-12-14T10:15')
    a_pe = corpo_rota('lugar-1', 'a-pe', volta, AGORA)
    assert a_pe['travelMode'] == 'WALK' and 'departureTime' not in a_pe


def test_sugestoes_do_autocomplete():
    r = {'suggestions': [{'placePrediction': {'placeId': 'abc', 'text': {'text': 'Setor Leste, Gama'},
                                              'structuredFormat': {'mainText': {'text': 'Setor Leste'}, 'secondaryText': {'text': 'Gama - DF'}}}},
                         {'queryPrediction': {'text': {'text': 'gama'}}}]}
    assert sugestoes(r) == [{'id': 'abc', 'nome': 'Setor Leste', 'regiao': 'Gama - DF'}]


def test_sem_chave_responde_503_e_a_demonstracao_usa_exemplos(tmp_path):
    with TestClient(create_app(make_settings(tmp_path))) as c:
        assert c.get('/api/trajeto/enderecos', params={'q': 'Gama'}).status_code == 503
        demo = {'X-Kampi-Demo': '1'}
        r = c.get('/api/trajeto/enderecos', params={'q': 'Gama'}, headers=demo)
        assert r.status_code == 200 and r.json()['sugestoes'][0]['id'].startswith('demo:')
        corpo = {'lugar': 'demo:setor-leste', 'modo': 'carro',
                 'viagens': [{'id': 'seg', 'sentido': 'ida', 'quando': '2026-12-14T11:00:00Z'},
                             {'id': 'seg-volta', 'sentido': 'volta', 'quando': '2026-12-14T17:00:00Z'}]}
        assert c.post('/api/trajeto/tempos', json=corpo).status_code == 503
        r = c.post('/api/trajeto/tempos', json=corpo, headers=demo)
        assert r.status_code == 200 and [t['id'] for t in r.json()['tempos']] == ['seg', 'seg-volta']
        assert all(t['minutos'] > 0 for t in r.json()['tempos'])
