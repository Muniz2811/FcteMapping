"""Sugestões do dia pela IA (backend/sugestoes_dia.py): o texto só fica se tudo o que diz está nos dados."""
from backend import sugestoes_dia as S

ENTRADA = S.SugestoesInput.model_validate({
    'data': '2026-12-14',
    'sugestoes': [
        {'id': 'almoco-0', 'tipo': 'almoco', 'inicio': '12:00', 'fim': '12:45', 'titulo': 'Almoçar no RU', 'texto': 'Tem frango.'},
        {'id': 'jantar', 'tipo': 'jantar', 'inicio': '17:55', 'fim': '18:30', 'titulo': 'Jantar no RU antes de ir', 'texto': 'Tem macarrão.'}],
    'fatos': {
        'aulas': [{'nome': 'Cálculo 2', 'inicio': '10:00', 'fim': '11:50'}, {'nome': 'Banco de Dados 1', 'inicio': '16:00', 'fim': '17:50'}],
        'refeicoes': [{'nome': 'Almoço', 'inicio': '11:00', 'fim': '14:30', 'prato': 'Frango grelhado'},
                      {'nome': 'Jantar', 'inicio': '17:00', 'fim': '19:30', 'prato': 'Macarrão ao sugo'}],
        'notas': [{'refeicao': 'Jantar', 'nota': 4.3, 'total': 17}]}})


def _conferir(textos, mostrar=True):
    saida = S.SugestoesSaida(sugestoes=[S.ItemSaida(id=i, mostrar=mostrar, texto=t, fontes=['cardapio', 'clima']) for i, t in textos.items()])
    return {x['id']: x for x in S.conferir(saida, ENTRADA)}


def test_cada_sugestao_vai_com_as_aulas_vizinhas_e_o_que_e_da_refeicao():
    almoco, jantar = S.com_vizinhas(ENTRADA)['sugestoes']
    assert (almoco['aula_antes'], almoco['aula_depois'], almoco['nota']) == ('Cálculo 2', 'Banco de Dados 1', None)
    assert jantar['aula_antes'] == 'Banco de Dados 1' and jantar['nota'] == '4,3 em 17 avaliações'


def test_texto_fiel_fica_e_fonte_sem_dado_sai():
    r = _conferir({'jantar': 'Macarrão ao sugo, nota 4,3 em 17 avaliações, depois de Banco de Dados 1.'})['jantar']
    assert r['texto_da_ia'] and r['fontes'] == ['cardapio']   # não há clima nos fatos


def test_texto_inventado_cai_para_o_das_regras():
    r = _conferir({
        'almoco-0': 'Frango grelhado, nota 4,3 em 17 avaliações.',          # a nota é do jantar
        'jantar': 'Macarrão ao sugo; o RU fecha às 19h.',                    # fecha 19:30
    })
    assert not r['almoco-0']['texto'] and not r['jantar']['texto']
    assert not _conferir({'almoco-0': 'Frango grelhado antes de Cálculo 2.'})['almoco-0']['texto']   # Cálculo 2 é antes
    assert not _conferir({'jantar': 'Macarrão ao sugo, sem fila nesse horário.'})['jantar']['texto']   # não há dado de fila


def test_ia_so_esconde_o_que_o_app_confirma():
    assert all(x['mostrar'] for x in _conferir({'almoco-0': '', 'jantar': ''}, mostrar=False).values())
