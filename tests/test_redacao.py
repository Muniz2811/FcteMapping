"""Redação pelo LLM principal (backend/redacao.py): forma bonita, mas nunca número ou fonte novos."""
import asyncio
import json
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from backend import redacao
from backend.ru import carregar_unidade, sem_cardapio

CRU = {'grupo': 'grupo04', 'encontrou_base': True, 'backend': 'extrativo',
       'resposta': '- ## Valores das refeições e grupos [1]\n- Grupo II paga R$ 4,50 no almoço. [1]',
       'fontes': [{'n': 1, 'doc_id': 'F01', 'titulo': 'Valores das refeições'}]}


class LLMFalso:
    ativo = True

    def __init__(self, resposta):
        self.resposta = resposta

    async def completar(self, mensagens, max_tokens=500):
        return self.resposta


def redigir(resposta, parte=CRU):
    return asyncio.run(redacao.redigir(LLMFalso(json.dumps(resposta)), 'Quanto custa o almoço?', parte))


def test_redacao_fiel_entra():
    parte = redigir({'responde': True, 'texto': 'Depende do grupo:\n- **Grupo II**: R$ 4,50 [1]'})
    assert parte['redigida'] == 'llm' and 'R$ 4,50 [1]' in parte['resposta']


def test_numero_inventado_derruba_a_redacao():
    parte = redigir({'responde': True, 'texto': 'O almoço custa R$ 10,00 [1].'})
    assert '10,00' not in parte['resposta'] and '##' not in parte['resposta']
    assert parte['resposta'] == redacao.SEM_RESUMO  # despejo de trechos não vai para a tela


def test_citacao_que_nao_existe_derruba_a_redacao():
    parte = redigir({'responde': True, 'texto': 'O Grupo II paga R$ 4,50 [3].'})
    assert parte.get('redigida') != 'llm'


def test_material_de_outro_assunto_vira_nao_encontrei():
    parte = redigir({'responde': False, 'texto': ''})
    assert not parte['encontrou_base'] and parte['status'] == 'insufficient'


def test_resposta_ja_redigida_nao_vira_recusa():
    redigida = CRU | {'backend': 'openai', 'resposta': 'O Grupo II paga R$ 4,50 no almoço [1].'}
    parte = redigir({'responde': False, 'texto': ''}, redigida)
    assert parte['encontrou_base'] and parte['resposta'] == redigida['resposta']


def test_sem_llm_so_limpa():
    parte = asyncio.run(redacao.redigir(None, 'Até quando tranco?', CRU | {'resposta': '[Agente RU] Até quando tranco?\nO prazo é o do calendário [1].'}))
    assert parte['resposta'] == 'O prazo é o do calendário [1].'
    despejo = asyncio.run(redacao.redigir(None, 'Quanto custa?', CRU))
    assert despejo['resposta'] == redacao.SEM_RESUMO and despejo['fontes'] == CRU['fontes']


def test_quem_redige():
    assert redacao.parece_cru(CRU)
    assert redacao.deve_redigir(CRU | {'backend': 'openai'})
    assert not redacao.deve_redigir(CRU | {'dominio': 'mapa'})
    assert not redacao.deve_redigir(CRU | {'encontrou_base': False})


def test_ru_fechado_no_domingo_diz_por_que():
    unidade = carregar_unidade(Path('config/ru.json'))
    domingo = datetime(2026, 12, 13, 12, tzinfo=ZoneInfo('America/Sao_Paulo'))
    r = sem_cardapio(unidade, 'Qual o cardápio de hoje?', domingo)
    assert 'não serve' in r['resposta'] and 'segunda-feira, 14/12' in r['resposta']
    assert {f['n'] for f in r['fontes']} == {1, 2}
    segunda = datetime(2026, 12, 14, 12, tzinfo=ZoneInfo('America/Sao_Paulo'))
    assert 'ainda não foi publicado' in sem_cardapio(unidade, 'O que tem no jantar?', segunda)['resposta']
    assert 'Aberto agora' in sem_cardapio(unidade, 'o bandejão tá aberto agora?', segunda)['resposta']
