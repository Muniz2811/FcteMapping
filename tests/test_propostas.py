"""Propostas por ambiente: ler é aberto; propor e apoiar exigem a conta Google; mudar a situação
é da equipe; apagar é de quem propôs ou da equipe. O id da conta nunca sai na resposta."""
import pytest
from fastapi.testclient import TestClient

from backend.main import create_app

from .conftest import CONTAS_TESTE, login, make_settings

pytestmark = pytest.mark.sem_login_padrao


def nova(client, conta='usuario-a', **campos):
    return client.post('/api/propostas', headers=login(conta) if conta else {},
                       json={'predio': 'ued', 'sala': 'T-010', 'tipo': 'melhoria', 'texto': 'Colocar mais tomadas'} | campos)


def test_criar_listar_e_apoiar_uma_vez_por_conta(tmp_path):
    with TestClient(create_app(make_settings(tmp_path))) as client:
        criada = nova(client)
        assert criada.status_code == 201 and criada.json()['apoios'] == 1
        corpo = str(criada.json())
        assert 'autor' not in criada.json() and CONTAS_TESTE['usuario-a']['id'] not in corpo   # quem não sai
        nova(client, sala='T-011', tipo='problema', texto='Lâmpada queimada')
        pid = criada.json()['id']
        assert client.post(f'/api/propostas/{pid}/apoio', headers=login('usuario-a'), json={}).json()['apoios'] == 1
        assert client.post(f'/api/propostas/{pid}/apoio', headers=login('usuario-b'), json={}).json()['apoios'] == 2
        assert client.post(f'/api/propostas/{pid}/apoio', headers=login('usuario-b'), json={}).json()['apoios'] == 2
        da_sala = client.get('/api/propostas', params={'predio': 'ued', 'sala': 'T-010'}).json()
        assert [p['texto'] for p in da_sala] == ['Colocar mais tomadas']


def test_sem_login_le_mas_nao_propoe_nem_apoia(tmp_path):
    with TestClient(create_app(make_settings(tmp_path))) as client:
        pid = nova(client).json()['id']
        assert client.get('/api/propostas', params={'predio': 'ued'}).status_code == 200
        assert nova(client, conta=None).status_code == 401
        assert client.post(f'/api/propostas/{pid}/apoio', json={}).status_code == 401
        assert client.post('/api/propostas', headers=login('token-falso'),
                           json={'predio': 'ued', 'sala': 'T-010', 'tipo': 'ideia', 'texto': 'abc'}).status_code == 401


def test_recusa_texto_vazio_e_tipo_estranho(tmp_path):
    with TestClient(create_app(make_settings(tmp_path))) as client:
        assert nova(client, texto='').status_code == 422
        assert nova(client, tipo='reclamacao').status_code == 422


def test_situacao_e_da_equipe_e_apagar_e_do_autor(tmp_path):
    with TestClient(create_app(make_settings(tmp_path))) as client:
        pid = nova(client, conta='usuario-b').json()['id']
        assert client.patch(f'/api/propostas/{pid}', headers=login('usuario-b'), json={'situacao': 'feita'}).status_code == 403
        assert client.patch(f'/api/propostas/{pid}', headers=login('admin'), json={'situacao': 'feita'}).json()['situacao'] == 'feita'
        assert client.delete(f'/api/propostas/{pid}', headers=login('usuario-a')).status_code == 403   # não é dela
        assert client.delete(f'/api/propostas/{pid}').status_code == 401
        assert client.delete(f'/api/propostas/{pid}', headers=login('usuario-b')).status_code == 204
        outra = nova(client, conta='usuario-a').json()['id']
        assert client.delete(f'/api/propostas/{outra}', headers=login('admin')).status_code == 204
