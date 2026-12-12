"""Espera do RU (backend/ru_espera.py): simulação da fila, presença anônima e demonstração."""
from datetime import date

from fastapi.testclient import TestClient
import pytest

from backend.main import create_app
from backend.ru_espera import chegadas_sigaa, simular

from .conftest import make_settings

pytestmark = pytest.mark.sem_login_padrao
ALMOCO = (11 * 60, 14 * 60 + 30)


def test_aula_que_acaba_perto_do_almoco_manda_gente_para_o_ru():
    turmas = [{'ocupadas': 100, 'encontros': [[1, 600, 710]]}, {'ocupadas': 50, 'encontros': [[2, 600, 710]]}]
    ch = chegadas_sigaa(turmas, date(2026, 12, 7), *ALMOCO, 'almoco')   # segunda
    assert min(ch) == 713 and max(ch) == 722 and round(sum(ch.values())) == 35
    assert chegadas_sigaa(turmas, date(2027, 3, 1), *ALMOCO, 'almoco') == {}   # fora do semestre


def test_fila_cresce_com_quem_chega_e_anda_depois():
    ch = {m: 20 for m in range(700, 710)}
    r = simular(*ALMOCO, 710, ch, [], None)
    assert r['espera'] and r['espera'] > 5
    depois = simular(*ALMOCO, 740, ch, [], None)
    assert depois['espera'] == 0 and r['pico']['hora'].startswith('11:')


def test_voto_de_fila_longa_acerta_a_fila_e_app_soma_quem_chega():
    sem = simular(*ALMOCO, 720, {}, [], None)
    com_voto = simular(*ALMOCO, 720, {}, [], ('longa', 2))
    assert sem['espera'] == 0 and com_voto['espera'] > 5
    app = simular(*ALMOCO, 720, {}, [('chegando', 3)] * 40, None, consultar=5)
    assert app['espera_em'] > 0


def test_presenca_sem_coordenada_e_espera_na_demo(tmp_path):
    c = TestClient(create_app(make_settings(tmp_path)))
    assert c.post('/api/ru/presenca', json={'codigo': 'ab' * 10, 'estado': 'chegando', 'em_min': 4}).status_code == 204
    assert c.post('/api/ru/presenca', json={'codigo': 'ab' * 10, 'estado': 'chegando', 'lat': -15.9}).status_code == 204
    assert c.post('/api/ru/presenca', json={'codigo': 'X', 'estado': 'no_ru'}).status_code == 422
    r = c.get('/api/ru/espera?chego_em=6&refeicao=almoco', headers={'X-Kampi-Demo': '1'}).json()
    assert r['aberto'] and r['estimativa'] and r['chegando'] >= 8 and r['espera'] is not None
    assert r['se_sair_agora']['chega'] == '12:11' and len(r['previsao']) == 7


def test_serie_cobre_a_refeicao_inteira_em_faixas():
    r = simular(*ALMOCO, 700, {m: 20 for m in range(700, 710)}, [], None)
    assert len(r['serie']) == 14 and r['serie'][0]['hora'] == '11:00' and r['serie'][-1]['hora'] == '14:15'
    assert max(r['serie'], key=lambda f: f['espera'])['hora'] == '11:45'
