"""RU com IA (backend/ru_ia.py): bandeja conferida com o cardápio e fila pelas marcas recentes."""
from datetime import datetime, timedelta, timezone

import pytest

from backend.ru_ia import BandejaIA, conferir_bandeja, estimar_fila

from .test_visao_app import app, enviar, ia_falsa

pytestmark = pytest.mark.sem_login_padrao
CARDAPIO = [{'categoria': 'principal', 'nome': 'Frango grelhado'}, {'categoria': 'principal', 'nome': 'Arroz'},
            {'categoria': 'guarnicao', 'nome': 'Farofa'}]


def test_bandeja_so_usa_nomes_do_cardapio():
    r = conferir_bandeja(BandejaIA(legivel=True, itens=['arroz', 'Lasanha', 'Farofa', 'Arroz'], porcao='pequena'), CARDAPIO)
    assert r == {'itens': ['Arroz', 'Farofa'], 'porcao': 'pequena', 'marcas_sugeridas': ['Porção pequena'], 'faltou': ['Frango grelhado']}
    assert conferir_bandeja(BandejaIA(legivel=False, itens=['Arroz']), CARDAPIO)['itens'] == []


def test_fila_pelas_marcas_dos_ultimos_40_minutos():
    agora = datetime(2026, 12, 10, 15, 0, tzinfo=timezone.utc)
    m = lambda minutos, *marcas: {'criado_em': (agora - timedelta(minutes=minutos)).isoformat(), 'marcas': list(marcas)}
    assert estimar_fila([], agora)['nivel'] == 'sem_dados'
    curta = estimar_fila([m(5, 'Fila rápida'), m(12, 'Fila rápida', 'Porção boa'), m(90, 'Fila longa')], agora)
    assert curta['nivel'] == 'curta' and curta['votos'] == 2 and 'há 5 min' in curta['texto']
    assert estimar_fila([m(3, 'Fila longa'), m(8, 'Fila rápida')], agora)['nivel'] == 'dividida'
    assert estimar_fila([m(3, 'Porção boa')], agora)['nivel'] == 'sem_dados'


def test_rota_da_bandeja(tmp_path):
    gerar, recebidos = ia_falsa({'legivel': True, 'itens': ['Frango grelhado'], 'porcao': 'normal'})
    with app(tmp_path, gerar) as c:
        async def cardapio(_request):
            return {'itens': CARDAPIO}
        assert enviar(c, '/api/ru/bandeja', conta=None).status_code == 401
        assert enviar(c, '/api/ru/bandeja').status_code == 409          # sem cardápio de hoje
        c.app.state.ru_cardapio_agora = cardapio
        r = enviar(c, '/api/ru/bandeja')
        assert r.status_code == 200 and r.json()['itens'] == ['Frango grelhado'] and r.json()['marcas_sugeridas'] == ['Porção boa']
        assert c.get('/api/ru/fila').json()['nivel'] == 'sem_dados'      # sem Supabase: não inventa fila
    assert 'Frango grelhado; Arroz; Farofa' in recebidos[0]['sistema']


def test_marca_fila_grande_da_folha_rapida_conta_como_longa():
    from datetime import datetime, timezone
    from backend.ru_ia import estimar_fila
    agora = datetime(2026, 12, 11, 15, 0, tzinfo=timezone.utc)
    linhas = [{'marcas': ['Fila grande'], 'criado_em': '2026-12-11T14:55:00+00:00'}] * 3
    assert estimar_fila(linhas, agora)['nivel'] == 'longa'
