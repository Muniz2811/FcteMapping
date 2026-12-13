"""Como cada parte foi feita (backend/estrategia.py): só o que a resposta registra, etapa por etapa."""
from backend import estrategia as E


def _etapas(parte, **kw):
    return E.descrever(parte, roteamento=kw.get('roteamento', 'regras'), modelo_kampi='qwen2.5:7b', provedor_kampi='127.0.0.1',
                       saude_rumo=kw.get('saude'))


def test_rumo_com_ferramenta_validador_e_cartoes_do_llm():
    parte = {'grupo': 'grupo04', 'backend': 'ollama', 'componentes': {'origem': 'llm'}, 'trace': {
        'subperguntas': [], 'execucoes': [{'agente': 'Agente Fluxo', 'ferramenta': 'grafo_fluxo', 'trechos': 1, 'tempo_s': 1.07, 'erro': ''}],
        'validacao': [{'agente': 'fluxo', 'aprovado': True, 'motivos': []}], 'degradado': False}}
    etapas = _etapas(parte, roteamento='llm', saude={'busca': 'bm25', 'modelo': 'qwen2.5:7b'})
    assert [e['etapa'] for e in etapas] == ['Entender a pergunta', 'Buscar', 'Escrever', 'Conferir', 'Montar na tela']
    assert 'grafo do fluxograma' in etapas[1]['como'] and 'qwen2.5:7b' in etapas[2]['detalhe'] and 'Ollama' in etapas[2]['detalhe']
    assert [e['ia'] for e in etapas] == [True, False, True, False, True]


def test_grupo09_multiagente_com_reranker():
    parte = {'grupo': 'grupo09', 'modo': 'multiagente', 'retrieval_method': 'hibrida_rrf', 'reranker_enabled': True,
             'trechos': [{}] * 5, 'modelo': 'gemini-3.5-flash-lite', 'agentes': ['planejador', 'redator'], 'chamadas_llm': 3,
             'usage': {'totalTokenCount': 1984}, 'afirmacoes': [{}]}
    buscar, escrever, conferir = _etapas(parte)[1:]
    assert 'Reciprocal Rank Fusion' in buscar['detalhe'] and 'reranker' in buscar['detalhe'] and '5 trechos' in buscar['detalhe']
    assert 'planejador, redator' in escrever['detalhe'] and '1984 tokens' in escrever['detalhe'] and escrever['ia']
    assert conferir['como'].startswith('1 afirmação')


def test_tabela_do_ru_nao_diz_que_usou_ia():
    etapas = _etapas({'grupo': 'grupo04', 'dominio': 'ru_precos'})
    assert not any(e['ia'] for e in etapas) and 'Sem IA' in etapas[1]['detalhe']
