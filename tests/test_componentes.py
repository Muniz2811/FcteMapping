"""Resposta em componentes (backend/componentes.py): o LLM só reorganiza; peça que não saiu do texto do RAG cai."""
import asyncio
import json

from backend import componentes as C

PREREQ = ('Para cursar Requisitos de Software (FGA0313), é preciso ter cursado antes (pré-requisito alternativo OU): '
          'Métodos de Desenvolvimento de Software (FGA0312) ou Métodos de Desenvolvimento de Software (MDS) (FGA0312). [1][2]')
CURSO = ('Em Engenharia de Software, você pode cursar disciplinas obrigatórias, optativas, módulos livres e atividades '
         'complementares. As disciplinas obrigatórias incluem Cálculo 1 (MAT0025), Cálculo 2 (MAT0026) e Estruturas de '
         'Dados 1. Para detalhes específicos, consulte o Projeto Pedagógico do Curso (PPC). [1]')
TGM = ('Para realizar o trancamento geral de matrícula (TGM), o estudante deve solicitar formalmente, especificando os '
       'semestres em que pretende a concessão. Este trancamento implica a suspensão de todas as atividades acadêmicas, '
       'sem perda do vínculo com a Universidade, sem impacto no IRA, por até dois semestres. [1]')
JUBILA = 'É desligado o aluno reprovado 3 (três) vezes em disciplina obrigatória. [1]'


def test_leitor_fixo_monta_o_card_do_pre_requisito():
    bloco = C.disciplinas_do_texto(PREREQ)['blocos'][0]
    assert bloco['itens'] == [
        {'nome': 'Requisitos de Software', 'codigo': 'FGA0313', 'papel': 'alvo'},
        {'nome': 'Métodos de Desenvolvimento de Software', 'codigo': 'FGA0312', 'papel': 'alternativa'}]


def test_leitor_fixo_entende_quem_libera_quem():
    itens = C.disciplinas_do_texto('Cálculo 1 (MAT0025) é pré-requisito de Cálculo 2 (MAT0026).')['blocos'][0]['itens']
    assert [d['papel'] for d in itens] == ['requisito', 'libera']


def test_disciplina_ou_codigo_inventado_cai():
    dados = {'resumo': 'Estas são as obrigatórias.', 'blocos': [{'tipo': 'disciplinas', 'itens': [
        {'nome': 'Cálculo 1', 'codigo': 'MAT0025'}, {'nome': 'Física 1', 'codigo': 'IFD0171'},
        {'nome': 'Cálculo 2', 'codigo': 'MAT9999'}]}]}
    c = C.conferir(dados, CURSO)
    assert [d['nome'] for d in c['blocos'][0]['itens']] == ['Cálculo 1']


def test_quantidade_trocada_cai():
    dados = {'resumo': 'Reprovação em 3 disciplinas desliga o aluno.', 'blocos': [
        {'tipo': 'destaques', 'itens': [{'rotulo': 'Reprovações', 'valor': '3 disciplinas'}]},
        {'tipo': 'dica', 'texto': 'É desligado o aluno reprovado 3 vezes em disciplina obrigatória.'}]}
    c = C.conferir(dados, JUBILA)
    assert c['resumo'] == '' and [b['tipo'] for b in c['blocos']] == ['dica']


def test_frase_que_o_llm_largou_volta_inteira():
    dados = {'blocos': [{'tipo': 'passos', 'itens': ['Solicite formalmente o trancamento geral.', 'Especifique os semestres pretendidos.']}]}
    c = C.conferir(dados, TGM)
    assert c['blocos'][-1] == {'tipo': 'texto', 'itens': [
        'Este trancamento implica a suspensão de todas as atividades acadêmicas, sem perda do vínculo com a '
        'Universidade, sem impacto no IRA, por até dois semestres.']}


def test_so_resumo_nao_troca_o_texto():
    assert C.conferir({'resumo': 'Você pode cursar obrigatórias e optativas.', 'blocos': []}, CURSO) is None


class LLMFalso:
    ativo = True

    def __init__(self, resposta):
        self.resposta = resposta

    async def completar(self, mensagens, max_tokens=500):
        return self.resposta


def test_diagramar_sem_llm_util_usa_o_leitor_fixo():
    parte = {'grupo': 'grupo04', 'status': 'answered', 'encontrou_base': True, 'resposta': PREREQ}
    r = asyncio.run(C.diagramar(LLMFalso('não é json'), 'pré-requisito de requisitos?', parte))
    assert r['componentes']['origem'] == 'leitor'


def test_diagramar_com_llm():
    resposta = json.dumps({'resumo': 'Estas são as obrigatórias que aparecem na matriz:', 'blocos': [
        {'tipo': 'disciplinas', 'titulo': 'Obrigatórias', 'itens': [{'nome': 'Cálculo 1', 'codigo': 'MAT0025', 'papel': ''}]}]})
    parte = {'grupo': 'grupo04', 'status': 'answered', 'encontrou_base': True, 'resposta': CURSO}
    r = asyncio.run(C.diagramar(LLMFalso(resposta), 'Quais disciplinas posso cursar?', parte))
    assert r['componentes']['origem'] == 'llm' and r['componentes']['blocos'][0]['itens'][0]['codigo'] == 'MAT0025'


def test_preco_e_escolha_nao_passam_pelo_diagramador():
    assert not C.vale_diagramar({'grupo': 'grupo04', 'status': 'answered', 'dominio': 'ru_precos', 'resposta': CURSO})
    assert not C.vale_diagramar({'grupo': 'grupo04', 'status': 'answered', 'escolha': [{}], 'resposta': CURSO})


def test_ambientes_do_grupo09_viram_cards_que_abrem_o_mapa():
    parte = {'grupo': 'grupo09', 'status': 'answered', 'dominio': 'servicos_infraestrutura',
             'resposta': 'Encontrei **1** ambientes no inventário curado. [1]',
             'navegacao': {'operacao': 'listar', 'locais': [
                 {'predio_id': 'uac', 'predio': 'UAC', 'ambiente_id': 'T-043', 'nome': 'I10', 'andar_nome': 'Térreo'}]}}
    r = asyncio.run(C.diagramar(None, 'Onde fica a sala I10?', parte))
    assert r['componentes'] == {'resumo': '', 'origem': 'mapa', 'blocos': [
        {'tipo': 'lugares', 'itens': [{'nome': 'I10', 'onde': 'UAC · Térreo · T-043', 'href': '/#uac/T-043'}]}]}


def test_resposta_do_grupo09_com_dominio_tambem_e_diagramada():
    assert C.vale_diagramar({'grupo': 'grupo09', 'status': 'answered', 'dominio': 'servicos_infraestrutura', 'resposta': CURSO})
