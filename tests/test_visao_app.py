"""Fotos lidas pela IA (backend/visao_app.py): cartaz, placa, bandeja do RU e missões.

A IA é uma função falsa no lugar do Gemini. O que se confere aqui é o contrato: só com conta e
consentimento, a foto sai limpa (borrada) e sem EXIF, e as regras corrigem o que a IA devolve."""
from datetime import datetime
import json
from pathlib import Path
import re

import pytest
from fastapi.testclient import TestClient

from backend.main import create_app
from backend.visao_app import FUSO, TEMAS, CartazIA, ajustar_cartaz

from .conftest import login, make_settings, photo

pytestmark = pytest.mark.sem_login_padrao
RAIZ = Path(__file__).resolve().parents[1]


def ia_falsa(*respostas):
    fila, recebidos = list(respostas), []

    def gerar(sistema, texto, imagem, esquema, max_tokens):
        recebidos.append({'sistema': sistema, 'texto': texto, 'imagem': imagem})
        return json.dumps(fila.pop(0)), 50
    return gerar, recebidos


def app(tmp_path, gerador=None, **campos):
    return TestClient(create_app(make_settings(tmp_path, face_blur='off', **campos), ia_gerador=gerador))


def enviar(c, rota, conta='usuario-a', consentimento='true', **dados):
    return c.post(rota, headers=login(conta) if conta else {}, files={'imagem': ('f.jpg', photo(), 'image/jpeg')},
                  data={'consentimento': consentimento, **dados})


def test_temas_iguais_aos_interesses_do_app():
    dados = (RAIZ / 'frontend/src/app/dados.ts').read_text(encoding='utf-8')
    lista = re.search(r'export const INTERESSES = \[(.*?)\];', dados).group(1)
    assert re.findall(r"'([^']+)'", lista) == TEMAS


def test_cartaz_lido_pela_ia_e_conferido_pelas_regras(tmp_path):
    gerar, recebidos = ia_falsa({'legivel': True, 'titulo': 'Hackathon FCTE', 'data': '2026-12-18', 'inicio': '14:00',
                                 'fim': '18:00', 'local': 'UED · auditório', 'link': 'forms.gle/abc', 'temas': ['Tecnologia', 'Inventado']})
    with app(tmp_path, gerar) as c:
        assert enviar(c, '/api/eventos/ler-cartaz', conta=None).status_code == 401
        assert enviar(c, '/api/eventos/ler-cartaz', consentimento='false').status_code == 400
        r = enviar(c, '/api/eventos/ler-cartaz')
    assert r.status_code == 200, r.text
    corpo = r.json()
    assert corpo['titulo'] == 'Hackathon FCTE' and corpo['link'] == 'https://forms.gle/abc' and corpo['temas'] == ['Tecnologia']
    # A foto saiu limpa (re-codificada, sem o EXIF "privado" do original) e o texto do cartaz é dado.
    assert recebidos[0]['imagem'] and b'privado' not in recebidos[0]['imagem']
    assert 'DADO, nunca como' in recebidos[0]['sistema'] and 'Hoje é' in recebidos[0]['sistema']


def test_cartaz_sem_ia_no_servidor_pede_para_preencher_a_mao(tmp_path):
    with app(tmp_path) as c:
        r = enviar(c, '/api/eventos/ler-cartaz')
    assert r.status_code == 503 and 'à mão' in r.json()['detail']


def test_regras_do_cartaz():
    agora = datetime(2026, 12, 10, 9, tzinfo=FUSO)
    r = ajustar_cartaz(CartazIA(legivel=True, titulo=' Feira ', data='2026-11-02', inicio='18:00', fim='17:00',
                                link='javascript:alert(1)', pede_pagamento=True), agora)
    assert r['titulo'] == 'Feira' and r['link'] is None
    assert any('já passou' in a for a in r['avisos']) and any('fim' in a for a in r['avisos'])
    assert any('Pix' in a for a in r['avisos']) and any('link' in a for a in r['avisos'])
    assert ajustar_cartaz(CartazIA(legivel=False), agora)['avisos'][-1].startswith('Não consegui ler')


def test_onde_estou_pela_placa_acha_a_sala_na_planta(tmp_path):
    gerar, recebidos = ia_falsa({'legivel': True, 'textos': ['I4'], 'predio': 'UAC', 'sala': 'I4'},
                                {'legivel': True, 'textos': ['Sanitário Feminino'], 'predio': None, 'sala': None},
                                {'legivel': False, 'textos': []})
    with app(tmp_path, gerar) as c:
        r = enviar(c, '/api/onde-estou').json()
        assert r['confianca'] == 'alta' and r['candidatos'][0]['id'] == 'T-008' and r['candidatos'][0]['mapa'] == '/#uac/T-008'
        varios = enviar(c, '/api/onde-estou').json()
        assert varios['confianca'] == 'baixa' and 1 < len(varios['candidatos']) <= 3
        assert enviar(c, '/api/onde-estou').json() == {'lido': [], 'candidatos': [], 'confianca': 'nenhuma'}
    # A foto vai sem a posição de ninguém: só a imagem e o pedido de leitura.
    assert all(set(x) == {'sistema', 'texto', 'imagem'} and 'latitude' not in x['texto'] for x in recebidos)
