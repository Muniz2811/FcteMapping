"""Modo demonstração (backend/demo.py): respostas de exemplo só com o cabeçalho, e só quando o serviço real falha."""
import httpx
from fastapi.testclient import TestClient

from backend import demo
from backend.main import create_app

from .conftest import make_settings

DEMO = {'X-Kampi-Demo': '1'}


def cliente(tmp_path, responder=lambda r: httpx.Response(503, json={})):
    settings = make_settings(tmp_path, rumo_api_url='http://rumo.teste', rumo_api_token='segredo')
    return TestClient(create_app(settings, chat_transport=httpx.MockTransport(responder)))


def test_sem_cabecalho_nada_de_exemplo(tmp_path):
    c = cliente(tmp_path)
    assert c.post('/api/rumo/proativo', json={}).status_code == 503
    assert c.get('/api/rumo/grafo').status_code == 503
    assert c.post('/api/demo/moderar', json={'texto': 'oi'}).status_code == 404
    r = c.post('/api/chat', json={'mensagem': 'quanto custa o RU?'})
    assert r.json()['partes'][0]['status'] == 'unavailable'


def test_rumo_fora_vira_exemplo_coerente(tmp_path):
    c = cliente(tmp_path)
    lista = c.get('/api/rumo/grafo', headers=DEMO).json()
    assert lista['curriculos'][0]['curriculo_id'] == demo.CURRICULO_ID
    g = c.get('/api/rumo/grafo', params={'curriculo_id': demo.CURRICULO_ID}, headers=DEMO).json()
    codigos = {n['codigo'] for n in g['nos']}
    # Toda aresta liga disciplinas que existem; as turmas do estudante fictício estão no grafo.
    assert all(a['origem'] in codigos and a['destino'] in codigos for a in g['arestas'])
    assert set(demo.TURMAS_FIXAS) <= codigos
    p = c.post('/api/rumo/grafo/progresso', headers=DEMO,
               json={'aprovadas': ['CIC0004', 'FGA0158', 'FGA0146'], 'cursando': ['FGA0030']}).json()
    assert p['resumo']['concluidas'] == 3 and any(n['codigo'] == 'FGA0210' for n in p['destrava_com_cursando'])
    cartao = c.post('/api/rumo/proativo', headers=DEMO, json={'hora': '12:00', 'data': '2026-12-14', 'dispensados': []}).json()['cartao']
    assert cartao['fontes'] and cartao['chave_dispensa'].endswith('2026-12-14')


def test_rumo_de_verdade_tem_prioridade(tmp_path):
    c = cliente(tmp_path, lambda r: httpx.Response(200, json={'cartao': None}))
    assert c.post('/api/rumo/proativo', headers=DEMO, json={}).json() == {'cartao': None}


def test_chat_cobre_o_que_o_servico_nao_respondeu(tmp_path):
    c = cliente(tmp_path)
    r = c.post('/api/chat', headers=DEMO, json={'mensagem': 'quais os pré-requisitos de Banco de Dados 1?'}).json()
    parte = r['partes'][0]
    assert parte['status'] == 'answered' and 'Estruturas de Dados 1' in parte['resposta'] and parte['fontes']
    r = c.post('/api/chat', headers=DEMO, json={'mensagem': 'estou muito ansioso com as provas'}).json()
    assert '188' in r['partes'][0]['resposta']


def test_exemplo_so_entra_no_mesmo_assunto():
    """"Como funciona o trancamento?" respondia com o horário do RU, por causa do "funciona"."""
    tranca = demo.parte_chat('grupo04', 'Como funciona o trancamento de matrícula?')
    assert tranca['grupo'] == 'grupo04' and tranca['demonstracao'] and 'SIGAA' in tranca['resposta'] and 'RU' not in tranca['resposta']
    assert 'Almoço' in demo.parte_chat('grupo04', 'Que horas abre o RU?')['resposta']
    assert 'R$' in demo.parte_chat('grupo04', 'Quanto custa o almoço?')['resposta']
    assert 'cardápio' in demo.parte_chat('grupo04', 'O que tem no jantar hoje?')['resposta']
    # sem exemplo do assunto: o chat diz que o serviço está fora
    for pergunta in ('Como funciona o estágio obrigatório?', 'Que horas abre a inscrição no TCC?', 'Qual o valor de uma bolsa de monitoria?'):
        assert demo.parte_chat('grupo04', pergunta) is None, pergunta


def test_disciplina_por_nome_curto_e_apelido():
    assert demo._disciplina_na_pergunta('banco de dados 1') == 'FGA0137'
    assert demo._disciplina_na_pergunta('o que libera EDA 2?') == 'FGA0030'
    assert demo._disciplina_na_pergunta('estruturas de dados 2') == 'FGA0030'
    assert demo._disciplina_na_pergunta('qual a cor do céu?') is None


def test_moderacao_de_exemplo_usa_as_regras(tmp_path):
    c = cliente(tmp_path)
    ok = c.post('/api/demo/moderar', headers=DEMO, json={'texto': 'Sala boa e com ar gelado.'}).json()
    assert ok['moderacao'] == 'publicada'
    ruim = c.post('/api/demo/moderar', headers=DEMO, json={'texto': 'me liga no 61 99999-1234'}).json()
    assert ruim['moderacao'] == 'pendente' and 'dado pessoal' in ruim['motivo']


def test_fala_do_dia_so_cita_horas_do_resumo():
    from backend.assistente import DiaResumo, fala_confere
    dia = {'rotulo': 'hoje', 'dia_semana': 'segunda', 'aulas': [{'nome': 'EDA 2', 'inicio': '08:00', 'fim': '09:50', 'local': 'UAC, I2'}],
           'buracos': [{'inicio': '09:50', 'fim': '14:00', 'sugestoes': ['Almoçar no RU']}]}
    fala = demo.fala_do_dia(dia, 'Milton')
    assert fala and fala_confere(fala, DiaResumo.model_validate(dia))
