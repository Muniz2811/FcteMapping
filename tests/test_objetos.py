"""Busca por objetos das fotos da coleta (backend/objetos.py): só coletas revisadas contam."""
import pytest

from backend.objetos import buscar, objeto_da_pergunta, objetos_da_coleta

from .conftest import save


def coleta(status='reviewed', objetos=(), tags=(), **extra):
    return {'id': extra.pop('id', 'c1'), 'name': 'Sala de estudos', 'building': 'UED', 'floor': 'Térreo', 'status': status,
            'tags': list(tags), 'location': {'latitude': -15.989, 'longitude': -48.044}, 'updated_at': '2026-12-01T10:00:00Z',
            'analysis': {'suggestion': {'objetos': [{'tipo': t, 'estado': e, 'observacao': ''} for t, e in objetos]}}} | extra


@pytest.mark.parametrize('pergunta,objeto', [
    ('onde tem tomada?', 'tomada'), ('tem bebedouro perto da UED?', 'bebedouro'),
    ('preciso de um micro-ondas', 'micro-ondas'), ('onde acho uma mesa de estudo', 'mesa de estudo'),
    ('como chego na I10?', None), ('a mesa do RU estava suja', None), ('tomada', None),
])
def test_objeto_da_pergunta(pergunta, objeto):
    assert objeto_da_pergunta(pergunta) == objeto


def test_so_objetos_vistos_ou_escritos_por_pessoas_contam():
    c = coleta(objetos=[('Tomadas na parede', 'visivel'), ('Bebedouro', 'nao_verificado')], tags=['micro-ondas'])
    assert objetos_da_coleta(c) == {'tomada', 'micro-ondas'}


def test_busca_ignora_coleta_sem_revisao_e_poe_aprovada_na_frente():
    registros = [coleta('pending', [('tomada', 'visivel')], id='a'),
                 coleta('reviewed', [('tomada', 'visivel')], id='b', updated_at='2026-12-05'),
                 coleta('approved', [('tomada', 'visivel')], id='c', updated_at='2026-11-01', building='UAC')]
    lugares = buscar(registros, 'tomada')
    assert [l['id'] for l in lugares] == ['c', 'b']
    assert lugares[0]['rota'] == '/#rota=|p:-48.044000,-15.989000' and lugares[0]['mapa'].startswith('/#aqui=')
    assert [l['id'] for l in buscar(registros, 'tomada', 'ued')] == ['b']


def test_chat_e_rota_usam_as_coletas_revisadas(client):
    r = save(client, name='Sala de estudos UED', building='UED', tags=['tomada', 'wifi'])
    rid = r.json()['id']
    # Ainda não revisada: o Milton não usa.
    assert client.get('/api/objetos', params={'objeto': 'tomada'}).json()['lugares'] == []
    assert client.patch(f'/api/records/{rid}', json={'reviewed': True}).status_code == 200
    lugares = client.get('/api/objetos', params={'objeto': 'Tomadas'}).json()
    assert lugares['objeto'] == 'tomada' and lugares['lugares'][0]['nome'] == 'Sala de estudos UED'
    assert client.get('/api/objetos', params={'objeto': 'unicórnio'}).status_code == 422
    resposta = client.post('/api/chat', json={'mensagem': 'onde tem tomada?'}).json()
    parte = resposta['partes'][0]
    assert parte['rotulo'] == 'Fotos da coleta' and 'Sala de estudos UED' in parte['resposta']
    assert parte['acoes'][0]['rotulo'] == 'Me leva lá' and parte['acoes'][0]['rota']


def test_obstaculos_revisados_e_recentes():
    from backend.objetos import obstaculos
    registros = [coleta('reviewed', [('Tapume de obra', 'visivel')], id='obra', updated_at='2026-12-05'),
                 coleta('pending', tags=['rampa bloqueada'], id='nao-revisada', updated_at='2026-12-05'),
                 coleta('approved', tags=['buraco na calçada'], id='velho', updated_at='2026-10-01'),
                 coleta('reviewed', tags=['elevador quebrado'], id='elevador', updated_at='2026-12-09'),
                 coleta('reviewed', tags=['tomada'], id='nada', updated_at='2026-12-09')]
    achados = {o['id']: o['tipo'] for o in obstaculos(registros, '2026-12-10')}
    assert achados == {'obra': 'obra', 'elevador': 'elevador parado'}


def test_rota_avisa_obstaculo_a_poucos_metros():
    import json, shutil, subprocess
    from pathlib import Path
    node = shutil.which('node')
    if not node:
        pytest.skip('Node não instalado')
    modulo = (Path(__file__).resolve().parents[1] / 'frontend/src/campus/obstaculos.ts').as_uri()
    corpo = f'''const o = await import({json.dumps(modulo)});
const linha = {{geometry: {{coordinates: [[-48.0450, -15.9890], [-48.0440, -15.9890]]}}}};
const obs = [{{id: 'perto', tipo: 'obra', nome: 'Calçada', predio: 'UED', andar: '', lat: -15.98903, lon: -48.0445, quando: '2026-12-05'}},
             {{id: 'longe', tipo: 'buraco', nome: 'Estacionamento', predio: '', andar: '', lat: -15.9900, lon: -48.0445, quando: '2026-12-05'}}];
const r = o.obstaculosNaRota([linha], obs);
console.log(JSON.stringify({{r, texto: o.textoDoObstaculo(r[0], true)}}));'''
    p = subprocess.run([node, '--experimental-strip-types', '--no-warnings', '--input-type=module', '-e', corpo],
                       capture_output=True, text=True, timeout=30)
    assert p.returncode == 0, p.stderr
    r = json.loads(p.stdout)
    assert [x['id'] for x in r['r']] == ['perto'] and r['r'][0]['metros'] <= 4
    assert r['texto'].startswith('Atenção, sem escadas: obra no caminho (Calçada, UED), fotografado em 05/12')
