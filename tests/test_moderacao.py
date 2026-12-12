"""Moderação antes de publicar e resumo das avaliações (backend/moderacao.py, backend/ia.py).

O Supabase é simulado em memória (só o pedaço do PostgREST que o módulo usa) e a IA é uma função
falsa no lugar do Gemini: os testes rodam sem rede e sem chave."""
import asyncio
import json
from urllib.parse import parse_qs

import httpx
import pytest
from fastapi.testclient import TestClient

from backend.ia import IA, IAError
from backend.main import create_app
from backend.moderacao import motivos_por_regras

from .conftest import login, make_settings

pytestmark = pytest.mark.sem_login_padrao

ID = '00000000-0000-0000-0000-0000000000{:02d}'


class SupabaseFalso:
    def __init__(self, avaliacoes=(), eventos=(), marcas=(), recentes=()):
        self.tabelas = {'avaliacoes': [dict(a) for a in avaliacoes], 'eventos': [dict(e) for e in eventos],
                        'avaliacoes_marcas': list(marcas), 'avaliacoes_recentes': list(recentes)}
        self.patches = []

    @staticmethod
    def _bate(linha, campo, cond):
        op, _, valor = cond.partition('.')
        if op == 'eq':
            return str(linha.get(campo)) == valor
        if op == 'neq':
            return str(linha.get(campo)) != valor
        if op == 'is' and valor == 'null':
            return linha.get(campo) is None
        return True

    def __call__(self, request: httpx.Request):
        tabela = request.url.path.rsplit('/', 1)[-1]
        q = {k: v[0] for k, v in parse_qs(request.url.query.decode()).items()}
        filtros = {k: v for k, v in q.items() if k not in ('select', 'order', 'limit', 'and')}
        linhas = [l for l in self.tabelas[tabela] if all(self._bate(l, k, v) for k, v in filtros.items())]
        if 'and' in q:   # intervalo de datas do evento repetido
            ini, fim = [p.split('.', 2)[2] for p in q['and'].strip('()').split(',')]
            linhas = [l for l in linhas if ini <= l['inicio'] <= fim]
        if request.method == 'GET':
            return httpx.Response(200, json=linhas[:int(q.get('limit', 1000))])
        if request.method == 'PATCH':
            mudanca = json.loads(request.content)
            for l in linhas:
                l.update(mudanca)
            self.patches.append((tabela, filtros.get('id'), mudanca))
            return httpx.Response(200, json=[{'id': l['id']} for l in linhas])
        return httpx.Response(405)


def ia_falsa(*respostas):
    """Devolve as respostas em ordem (dict vira JSON; Exception é levantada)."""
    fila, recebidos = list(respostas), []

    def gerar(sistema, texto, imagem, esquema, max_tokens):
        recebidos.append(texto)
        r = fila.pop(0) if fila else {'publicar': True, 'motivos': []}
        if isinstance(r, Exception):
            raise r
        return json.dumps(r), 42
    return gerar, recebidos


def app(tmp_path, banco, gerador=None):
    return TestClient(create_app(make_settings(tmp_path, supabase_url='https://sb.teste', supabase_secret_key='segredo'),
                                 auth_transport=httpx.MockTransport(banco), ia_gerador=gerador))


def aval(n, comentario, alvo_tipo='sala', **extra):
    return {'id': ID.format(n), 'alvo_tipo': alvo_tipo, 'alvo_id': 'uac-i1', 'comentario': comentario,
            'moderacao': 'pendente', 'moderado_por': None} | extra


@pytest.mark.parametrize('texto,motivo', [
    ('me chama no zap 61 99999-1234', 'dado_pessoal'),
    ('meu email é fulano@gmail.com', 'dado_pessoal'),
    ('matrícula 21/0012345 perdi a carteirinha', 'dado_pessoal'),
    ('esse lugar é uma merda', 'ofensa'),
    ('o Prof. Carlos nunca liga o ar', 'pessoa_identificada'),
    ('veja em bit.ly/abc', 'spam'),
])
def test_regras_pegam_o_obvio(texto, motivo):
    assert motivo in motivos_por_regras(texto)


def test_regras_deixam_passar_critica_ao_lugar():
    for texto in ('Projetor falha e o ar não gela', 'Fila enorme às 12h, comida boa', 'Professor de Cálculo explica bem'):
        assert motivos_por_regras(texto) == []
    assert 'golpe' in motivos_por_regras('Inscrição só com Pix antecipado', 'evento')


def test_ia_publica_o_limpo_e_segura_o_duvidoso_sem_remover(tmp_path):
    banco = SupabaseFalso(avaliacoes=[aval(1, 'Wifi bom, tomada perto da janela'), aval(2, 'Fulana da limpeza é péssima'),
                                      aval(3, 'O Prof. Carlos falta muito')])
    gerar, recebidos = ia_falsa({'publicar': True, 'motivos': []}, {'publicar': False, 'motivos': ['pessoa_identificada']})
    with app(tmp_path, banco, gerar) as c:
        assert c.post('/api/moderacao/agora').status_code == 401          # só com conta
        r = c.post('/api/moderacao/agora', headers=login('usuario-a')).json()
    assert r == {'avaliacoes': 3, 'eventos': 0, 'publicadas': 1}
    por_id = {a['id']: a for a in banco.tabelas['avaliacoes']}
    assert por_id[ID.format(1)]['moderacao'] == 'publicada' and por_id[ID.format(1)]['moderado_por'] == 'ia'
    assert por_id[ID.format(2)]['moderacao'] == 'pendente' and por_id[ID.format(2)]['moderacao_motivo'] == 'cita uma pessoa'
    # A regra pegou o terceiro antes da IA: o comentário nem saiu para o Gemini.
    assert por_id[ID.format(3)]['moderado_por'] == 'regras' and len(recebidos) == 2
    assert all(a['moderacao'] != 'removida' for a in banco.tabelas['avaliacoes'])


def test_ia_fora_deixa_para_a_proxima_rodada(tmp_path):
    banco = SupabaseFalso(avaliacoes=[aval(1, 'Sala gelada')])
    gerar, _ = ia_falsa(RuntimeError('cota'))
    with app(tmp_path, banco, gerar) as c:
        assert c.post('/api/moderacao/agora', headers=login('usuario-a')).json()['avaliacoes'] == 0
        assert banco.tabelas['avaliacoes'][0]['moderado_por'] is None
        assert c.post('/api/moderacao/agora', headers=login('usuario-a')).json()['publicadas'] == 1


def test_sem_ia_as_regras_decidem_e_disciplina_espera_a_equipe(tmp_path):
    banco = SupabaseFalso(avaliacoes=[aval(1, 'Banheiro limpo'), aval(2, 'Matéria pesada mas boa', 'disciplina')],
                          eventos=[{'id': ID.format(9), 'titulo': 'Palestra de robótica', 'local': 'UAC', 'inscricao_url': None,
                                    'inicio': '2026-12-12T14:00:00', 'moderacao': 'pendente', 'moderado_por': None}])
    with app(tmp_path, banco) as c:
        c.post('/api/moderacao/agora', headers=login('usuario-a'))
    por_id = {a['id']: a for a in banco.tabelas['avaliacoes']}
    assert por_id[ID.format(1)]['moderacao'] == 'publicada'
    assert por_id[ID.format(2)]['moderacao'] == 'pendente' and 'equipe' in por_id[ID.format(2)]['moderacao_motivo']
    assert banco.tabelas['eventos'][0]['moderacao'] == 'pendente'


def test_evento_repetido_e_golpe_ficam_para_a_equipe(tmp_path):
    publicado = {'id': ID.format(10), 'titulo': 'Palestra de Robótica Móvel', 'local': 'UAC', 'inscricao_url': None,
                 'inicio': '2026-12-12T14:00:00', 'moderacao': 'publicada', 'moderado_por': 'ia'}
    repetido = publicado | {'id': ID.format(11), 'titulo': 'Palestra de robotica movel', 'moderacao': 'pendente', 'moderado_por': None}
    golpe = publicado | {'id': ID.format(12), 'titulo': 'Minicurso de Python', 'local': 'Pague o Pix antes',
                         'inicio': '2026-12-13T10:00:00', 'moderacao': 'pendente', 'moderado_por': None}
    banco = SupabaseFalso(eventos=[publicado, repetido, golpe])
    gerar, recebidos = ia_falsa()
    with app(tmp_path, banco, gerar) as c:
        c.post('/api/moderacao/agora', headers=login('usuario-a'))
    por_id = {e['id']: e for e in banco.tabelas['eventos']}
    assert por_id[ID.format(11)]['moderacao_motivo'] == 'evento repetido'
    assert por_id[ID.format(12)]['moderacao_motivo'] == 'possível golpe'
    assert recebidos == []


def test_fila_e_decisao_sao_so_da_equipe(tmp_path):
    banco = SupabaseFalso(avaliacoes=[aval(1, 'O Prof. Carlos falta', moderado_por='regras', moderacao_motivo='cita uma pessoa')])
    with app(tmp_path, banco) as c:
        assert c.get('/api/moderacao', headers=login('usuario-a')).status_code == 403
        fila = c.get('/api/moderacao', headers=login('admin')).json()
        assert fila['avaliacoes'][0]['moderacao_motivo'] == 'cita uma pessoa'
        assert c.post(f'/api/moderacao/avaliacao/{ID.format(1)}', headers=login('usuario-a'), json={'decisao': 'remover'}).status_code == 403
        r = c.post(f'/api/moderacao/avaliacao/{ID.format(1)}', headers=login('admin'), json={'decisao': 'remover'})
    assert r.json()['moderacao'] == 'removida' and banco.tabelas['avaliacoes'][0]['moderado_por'] == 'equipe'


def test_resumo_com_ia_e_sem_ia(tmp_path):
    marcas = [{'alvo_tipo': 'sala', 'alvo_id': 'uac-i1', 'marca': 'Wifi bom', 'vezes': 5},
              {'alvo_tipo': 'sala', 'alvo_id': 'uac-i1', 'marca': 'Cheia', 'vezes': 1}]
    recentes = [{'alvo_tipo': 'sala', 'alvo_id': 'uac-i1', 'id': ID.format(i), 'nota': 4, 'comentario': c}
                for i, c in enumerate(['Projetor falha', 'Projetor ruim de novo', 'Wifi ótimo'])]
    banco = SupabaseFalso(marcas=marcas, recentes=recentes)
    with app(tmp_path, banco) as c:   # sem IA: pontos das marcas citadas 2+ vezes
        r = c.get('/api/avaliacoes/resumo', params={'alvo_tipo': 'sala', 'alvo_id': 'uac-i1'}).json()
    assert r['ia'] is False and r['frase'] is None and [p['texto'] for p in r['pontos']] == ['Wifi bom']
    gerar, recebidos = ia_falsa({'frase': 'Projetor falha, wifi bom.', 'pontos': [{'texto': 'Projetor falha', 'sinal': '-'}]})
    with app(tmp_path, banco, gerar) as c:
        r = c.get('/api/avaliacoes/resumo', params={'alvo_tipo': 'sala', 'alvo_id': 'uac-i1'}).json()
        c.get('/api/avaliacoes/resumo', params={'alvo_tipo': 'sala', 'alvo_id': 'uac-i1'})   # guardado
    assert r['ia'] and r['frase'] == 'Projetor falha, wifi bom.' and len(recebidos) == 1
    assert c.get('/api/avaliacoes/resumo', params={'alvo_tipo': 'x', 'alvo_id': 'a'}).status_code == 422


def test_estado_da_ia_mostra_uso_sem_conteudo(tmp_path):
    banco = SupabaseFalso(avaliacoes=[aval(1, 'Sala ok'), aval(2, 'Sala boa')])
    gerar, _ = ia_falsa({'publicar': True, 'motivos': []}, 'não é json')
    with app(tmp_path, banco, gerar) as c:
        c.post('/api/moderacao/agora', headers=login('usuario-a'))
        assert c.get('/api/ia/estado', headers=login('usuario-a')).status_code == 403
        estado = c.get('/api/ia/estado', headers=login('admin')).json()
    f = estado['funcoes']['moderacao_avaliacao']
    assert estado['ativa'] and f['chamadas'] == 2 and f['falhas'] == 1 and f['erros'] == {'fora do esquema': 1}
    assert 'Sala' not in json.dumps(estado)


def test_ia_sem_chave_nao_chama_nada(tmp_path):
    ia = IA(make_settings(tmp_path))
    assert not ia.ativa and ia.estado() == {'ativa': False, 'modelo': None, 'funcoes': {}}
    with pytest.raises(IAError):
        asyncio.run(ia.gerar('x', 'p', {}, dict))  # sai antes de chamar o Gemini


def test_fila_da_equipe_na_demonstracao_sem_gravar(tmp_path):
    from fastapi.testclient import TestClient
    from backend.main import create_app
    from .conftest import make_settings
    c = TestClient(create_app(make_settings(tmp_path)))
    h = {'X-Kampi-Demo': '1'}
    fila = c.get('/api/moderacao', headers=h).json()
    assert fila['exemplo'] and fila['avaliacoes'] and fila['eventos']
    r = c.post(f"/api/moderacao/evento/{fila['eventos'][0]['id']}", json={'decisao': 'remover'}, headers=h)
    assert r.json()['moderacao'] == 'removida'
    assert c.get('/api/ia/estado', headers=h).status_code == 200
    assert c.get('/api/moderacao').status_code in (401, 403, 503)
