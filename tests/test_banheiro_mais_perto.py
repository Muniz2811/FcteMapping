"""Lugar mais perto no chat do Milton (banheiro, cantina, RU, objetos da coleta…): o pedido ("quero cagar") vira proximidade de banheiro no backend,
e a escolha é pela rota a pé de verdade, com o motor e a função do frontend rodando no Node."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

from backend.navegacao import navegacao_pelo_mapa, pedido_navegacao

RAIZ = Path(__file__).resolve().parents[1]
node = shutil.which('node')


@pytest.mark.parametrize('frase', ['quero cagar, para onde eu vou', 'tô apertado', 'preciso mijar',
                                   'onde fica o banheiro?', 'como chego no banheiro', 'banheiro?'])
def test_pedido_de_banheiro_e_o_mais_perto(frase):
    assert pedido_navegacao(frase) == {'operacao': 'proximidade', 'acessivel': False, 'procura': 'o banheiro', 'categoria': 'banheiro'}


@pytest.mark.parametrize('frase', ['horário apertado hoje', 'tem água de coco no RU?', 'necessidades especiais'])
def test_frase_parecida_nao_vira_banheiro(frase):
    pedido = pedido_navegacao(frase)
    assert not pedido or pedido.get('categoria') != 'banheiro'


@pytest.mark.parametrize('frase, procura', [
    ('onde fica a cantina?', 'a cantina'), ('quero um salgado', 'a cantina'), ('como chego no RU', 'o RU'),
    ('onde fica a biblioteca', 'a biblioteca'), ('como chego no auditório', 'o auditório'),
    ('onde fica a secretaria', 'a secretaria'), ('onde fica o SOU', 'o SOU'), ('elevador mais perto', 'o elevador'),
])
def test_tipo_de_lugar_e_o_mais_perto(frase, procura):
    pedido = pedido_navegacao(frase)
    assert pedido['operacao'] == 'proximidade' and pedido['procura'] == procura


@pytest.mark.parametrize('frase', ['que horas abre o RU', 'tem café no RU?', 'o SOU atende quando?', 'onde fica o lab de hardware'])
def test_pergunta_sobre_o_lugar_nao_vira_mais_perto(frase):
    pedido = pedido_navegacao(frase)
    assert not pedido or pedido['operacao'] != 'proximidade'


def test_objeto_da_coleta_vira_pedido_de_mais_perto():
    from backend.objetos import parte_do_chat
    reg = [{'id': f'c{i}', 'status': 'reviewed', 'name': n, 'building': 'UAC', 'floor': 'Térreo', 'tags': ['bebedouro'],
            'location': {'latitude': -15.989 - i / 1e4, 'longitude': -48.044}, 'updated_at': f'2026-12-0{i + 1}'}
           for i, n in enumerate(['Corredor norte', 'Hall'])]
    parte = parte_do_chat(reg, 'onde tem bebedouro?')
    nav = parte['navegacao']
    assert nav['operacao'] == 'proximidade' and nav['procura'] == 'o bebedouro'
    assert {tuple(l['ponto']) for l in nav['locais']} == {(-48.044, -15.989), (-48.044, -15.9891)}


def test_banheiro_de_um_predio_continua_lista_e_contagem():
    assert pedido_navegacao('onde tem banheiro na UED')['operacao'] == 'listar'
    assert pedido_navegacao('quantos banheiros tem na UAC')['operacao'] == 'contar'


def test_vestiario_de_funcionarios_nao_entra():
    amb = [{'predio_id': 'ru', 'predio': 'RU', 'id': i, 'nome': n, 'nivel': 0, 'andar': 'Térreo', 'categoria': 'banheiro',
            'termos': t, 'codigo': i.lower().replace('-', '')}
           for i, n, t in [('T-008', 'Sanitário Masculino', {'sanitario', 'masculino'}),
                           ('T-019', 'Vestiário Masculino (funcionários)', {'vestiario', 'masculino', 'funcionarios'})]]
    r = navegacao_pelo_mapa(pedido_navegacao('quero mijar'), amb)
    assert [l['ambiente_id'] for l in r['navegacao']['locais']] == ['T-008']


CASOS = [
    ({'predio': 'ued'}, 'qualquer', 'ued'),
    ({'predio': 'uac'}, 'qualquer', 'uac'),
    ({'predio': 'ru'}, 'qualquer', 'ru'),
    ({'predio': 'ldtea'}, 'qualquer', 'ldtea'),
    # no superior da UAC: o banheiro do mesmo andar, não o do térreo
    ({'tipo': 'sala', 'predio': 'uac', 'id': 'S-010'}, 'qualquer', 'uac'),
    # GPS na entrada norte: a UAC é o prédio mais perto dela
    ({'tipo': 'ponto', 'lngLat': [-48.043939, -15.9882964], 'nome': 'Entrada norte'}, 'qualquer', 'uac'),
    # o que a pessoa usa decide: da entrada norte, o masculino e o feminino mais perto
    ({'tipo': 'ponto', 'lngLat': [-48.043939, -15.9882964], 'nome': 'Entrada norte'}, 'masculino', 'uac'),
    ({'tipo': 'ponto', 'lngLat': [-48.043939, -15.9882964], 'nome': 'Entrada norte'}, 'feminino', 'uac'),
]


@pytest.fixture(scope='module')
def escolhas():
    if node is None:
        pytest.skip('Node não instalado')
    casos = [{'de': o, 'usa': u} for o, u, _ in CASOS]
    r = subprocess.run([node, str(RAIZ / 'tests/banheiro_node.mjs'), json.dumps(casos)],
                       capture_output=True, text=True, encoding='utf-8', timeout=240)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def test_escolhe_o_banheiro_do_predio_onde_a_pessoa_esta(escolhas):
    for (origem, _, predio), e in zip(CASOS, escolhas):
        assert e['banheiro'], origem
        assert e['banheiro']['predio'] == predio, (origem, e['banheiro'])
        # o escolhido é o de menor percurso entre todos os que têm rota
        assert e['banheiro']['metros'] == e['metros'][0]
        assert e['incompletas'] == 0


def test_do_superior_fica_no_superior(escolhas):
    assert escolhas[4]['banheiro']['andar'] == 1


def test_recomenda_so_o_banheiro_que_a_pessoa_usa(escolhas):
    assert 'Masculino' in escolhas[6]['banheiro']['nome']
    assert 'Feminino' in escolhas[7]['banheiro']['nome']
    # "tanto faz" pega o mais perto dos dois
    assert escolhas[5]['banheiro']['metros'] == min(escolhas[6]['banheiro']['metros'], escolhas[7]['banheiro']['metros'])


def test_palavra_de_lugar_com_erro_de_digitacao_vira_a_certa():
    from backend.navegacao import corrigir_lugares
    assert corrigir_lugares('onde fica o saboratorio') == 'onde fica o laboratorio'
    assert corrigir_lugares('banhero mais perto') == 'banheiro mais perto'
    assert corrigir_lugares('onde fica a biblioteka') == 'onde fica a biblioteca'
    # palavras parecidas que não são lugar ficam como estão
    for frase in ('escala de prova', 'barbeiro', 'cantinho de estudo', 'quero estudar'):
        assert corrigir_lugares(frase) == frase
