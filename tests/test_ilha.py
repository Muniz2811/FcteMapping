"""Ilha do Dia, salas livres e contador de faltas (frontend/src/app/*.ts), rodados no Node."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

APP = Path(__file__).resolve().parents[1] / 'frontend' / 'src' / 'app'
OFERTA = Path(__file__).resolve().parents[1] / 'frontend' / 'public' / 'assets' / 'data' / 'oferta-salas.json'
node = shutil.which('node')
pytestmark = pytest.mark.skipif(node is None, reason='Node não instalado')


def run(corpo: str):
    imports = '\n'.join(f"const {n} = await import({json.dumps((APP / f).as_uri())});"
                        for n, f in [('dia', 'dia.ts'), ('ilha', 'ilha_agora.ts'), ('agenda', 'agenda.ts'), ('salas', 'salas_livres.ts'), ('faltas', 'faltas.ts')])
    r = subprocess.run([node, '--experimental-strip-types', '--no-warnings', '--input-type=module', '-e', f'{imports}\n{corpo}'],
                       capture_output=True, text=True, timeout=30, encoding='utf-8')
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


GRADE = [
    {'nome': 'Cálculo 1', 'dias': [2], 'inicio': '08:00', 'fim': '09:50', 'predio': 'uac', 'sala': 'T-007', 'local': 'UAC · I1'},
    {'nome': 'Estruturas de Dados', 'dias': [2], 'inicio': '12:10', 'fim': '13:50', 'predio': 'ued', 'sala': 'T-001', 'local': 'UED · S1'},
]
PEDIDO = {'data': '2026-12-08', 'rotulo': 'hoje', 'dia': 2}


def plano_js(extra: str = '') -> str:
    return f'''
const plano = dia.montarDia({{grade: {json.dumps(GRADE)}, pedido: {json.dumps(PEDIDO)}}});
for (const b of plano.blocos) {{ if (b.tipo === 'trajeto') b.minutos = 6; if (b.tipo === 'chegada') {{ b.minutos = 5; b.parada = 'parada da via'; }} }}
{extra}'''


@pytest.mark.parametrize('hora,fase,titulo', [
    (6 * 60, 'antes', 'Cálculo 1 em 2h'),
    (7 * 60 + 40, 'sair', 'Cálculo 1 em 20 min'),
    (9 * 60, 'aula', 'Cálculo 1'),
    (10 * 60 + 30, 'livre', 'Livre até 12:10'),
    (12 * 60 + 2, 'sair', 'Hora de ir: Estruturas de Dados'),
    (14 * 60 + 30, 'fim', 'Aulas encerradas'),
])
def test_a_ilha_acompanha_o_dia(hora, fase, titulo):
    r = run(plano_js(f"console.log(JSON.stringify(ilha.estadoAgora(plano, '2026-12-08', {hora})));"))
    assert r['fase'] == fase and r['titulo'] == titulo


def test_chegada_diz_ate_quando_estar_na_parada_e_leva_ao_df_no_ponto():
    r = run(plano_js("console.log(JSON.stringify(ilha.estadoAgora(plano, '2026-12-08', 6 * 60)));"))
    assert 'parada da via até 07:51' in r['detalhe'] and r['link']['url'].startswith('https://dfnoponto')


def test_pergunta_da_falta_so_na_hora_depois_da_aula():
    r = run(plano_js("""console.log(JSON.stringify([10 * 60, 11 * 60, 9 * 60].map((m) => ilha.estadoAgora(plano, '2026-12-08', m).perguntar || null)));"""))
    assert r[0] == {'nome': 'Cálculo 1'} and r[1] is None and r[2] is None


def test_outro_dia_e_dia_passado():
    r = run(plano_js("console.log(JSON.stringify([ilha.estadoAgora(plano, '2026-12-07', 600), ilha.estadoAgora(plano, '2026-12-09', 600)]));"))
    assert r[0]['fase'] == 'amanha' and r[0]['detalhe'] == 'Começa 08:00, UAC · I1' and r[1] is None


def test_roteiro_com_lugar_plantado_no_buraco_e_onde_o_pet_esta():
    r = run(plano_js("""
const t = ilha.roteiro(plano, {0: {predio: 'uac', sala: 'T-005', nome: 'Biblioteca'}}, () => 6);
console.log(JSON.stringify({t, meio: ilha.ondeEsta(t, 11 * 60), andando: ilha.ondeEsta(t, 9 * 60 + 53)}));"""))
    tipos = [(x['tipo'], x.get('onde') or f"{x['de']}>{x['para']}") for x in r['t']]
    assert tipos == [('parado', 'parada:0'), ('andando', 'parada:0>uac/T-007'), ('parado', 'uac/T-007'),
                     ('andando', 'uac/T-007>uac/T-005'), ('parado', 'uac/T-005'), ('andando', 'uac/T-005>ued/T-001'),
                     ('parado', 'ued/T-001'), ('andando', 'ued/T-001>parada:0'), ('parado', 'parada:0')]
    assert r['t'][r['meio']['i']]['onde'] == 'uac/T-005'
    assert r['t'][r['andando']['i']]['tipo'] == 'andando' and 0.4 < r['andando']['frac'] < 0.6


def test_sugestoes_aceitas_entram_no_roteiro_antes_entre_e_depois_das_aulas():
    r = run(plano_js("""
const itens = [
  {id: 'cafe', tipo: 'sugestao', sugestao: 'cafe', ini: 445, fim: 470, titulo: 'Café', sub: '', lugar: 'ru'},
  {id: 'aula-1', tipo: 'aula', ini: 480, fim: 590, titulo: 'Cálculo 1', sub: ''},
  {id: 'evento-x', tipo: 'sugestao', sugestao: 'evento', ini: 500, titulo: 'Bate com a aula', sub: '', local: 'UED'},
  {id: 'almoco-0', tipo: 'sugestao', sugestao: 'almoco', ini: 660, fim: 690, titulo: 'Almoço', sub: '', lugar: 'ru'},
  {id: 'estudo-0', tipo: 'sugestao', sugestao: 'estudo', ini: 600, fim: 650, titulo: 'Estudar', sub: '', lugar: 'uac/T-005'},
  {id: 'jantar', tipo: 'sugestao', sugestao: 'jantar', ini: 840, fim: 875, titulo: 'Sem resposta', sub: '', lugar: 'ru'},
  {id: 'recusado', tipo: 'sugestao', sugestao: 'estudo', ini: 600, titulo: 'Não', sub: '', lugar: 'uac/T-006'},
  {id: 'evento-y', tipo: 'sugestao', sugestao: 'evento', ini: 900, titulo: 'Palestra', sub: '', local: 'UED, auditório'}];
const sim = Object.fromEntries(itens.filter((i) => i.id !== 'jantar').map((i) => [i.id, i.id === 'recusado' ? 'nao' : 'sim']));
const visitas = agenda.visitasDoDia(itens, sim);
console.log(JSON.stringify({visitas, t: ilha.roteiro(plano, {}, () => 6, undefined, visitas)}));"""))
    assert [(v['id'], v['onde'], v['fim']) for v in r['visitas'] if v['aceita']] == [
        ('cafe', 'ru/T-001', 470), ('estudo-0', 'uac/T-005', 650), ('almoco-0', 'ru/T-001', 690), ('evento-y', 'q:UED, auditório', 960)]
    assert [(v['id'], v['tom']) for v in r['visitas'] if not v['aceita']] == [('jantar', 'ru')]   # aparece na régua, fora do caminho
    t = r['t']
    assert [(x.get('visita') or x['onde'], x['ini'], x['fim']) for x in t if x['tipo'] == 'parado'] == [
        ('parada:0', 419, 439), ('cafe', 445, 474), ('uac/T-007', 480, 590), ('uac/T-007', 590, 594), ('estudo-0', 600, 654),
        ('almoco-0', 660, 724), ('ued/T-001', 730, 830), ('ued/T-001', 830, 894), ('evento-y', 900, 960), ('parada:0', 966, 986)]
    assert all(a['fim'] == b['ini'] for a, b in zip(t, t[1:]))   # sem buraco nem volta no tempo


def test_salas_livres_pela_oferta_do_sigaa():
    oferta = {'fonte': 'x', 'coletado_em': None, 'periodo': ['2026-08-10', '2026-12-14'],
              'salas': {'I1': [[2, 480, 590]], 'I2': [[2, 600, 710]], 'S3': [], 'LAB SS': []}}
    r = run(f'''const o = {json.dumps(oferta)};
console.log(JSON.stringify([salas.salasLivres(o, '2026-12-08', 500), salas.salasLivres(o, '2026-12-08', 600, 650), salas.salasLivres(o, '2026-12-20', 500), salas.salasLivres(o, '2026-12-13', 500)]));''')
    assert r[0] == [{'sala': 'S3', 'ate': None}, {'sala': 'I2', 'ate': 600}]   # LAB SS não é sala de aula
    assert [s['sala'] for s in r[1]] == ['I1', 'S3'] and r[2] is None and r[3] is None


def test_oferta_gerada_tem_as_salas_da_uac():
    o = json.loads(OFERTA.read_text(encoding='utf-8'))
    assert o['periodo'] == ['2026-08-10', '2026-12-14'] and {f'I{i}' for i in range(1, 11)} <= set(o['salas'])


def test_sugestao_de_sala_vazia_entra_depois_da_biblioteca():
    r = run(plano_js("""dia.sugerirSalas(plano, () => [{nome: 'I4', lugar: {predio: 'uac', sala: 'T-008', nome: 'I4'}, ate: 14 * 60}]);
console.log(JSON.stringify(plano.blocos.find((b) => b.tipo === 'buraco').sugestoes.map((s) => [s.tipo, s.titulo, s.detalhe])));"""))
    tipos = [s[0] for s in r]
    assert tipos.index('sala') == tipos.index('estudo') + 1
    assert ['sala', 'Sala I4 vazia', 'Sem aula no SIGAA até 14:00'] in r


def test_faltas_cabem_25_por_cento_e_marcar_troca_a_resposta():
    r = run('''
const aula = {nome: 'Cálculo 1', codigo: 'MAT0025', dias: [2, 4]};
const periodo = ['2026-08-10', '2026-12-14'];
let reg = {};
for (const d of ['2026-08-11', '2026-08-13', '2026-08-18', '2026-08-20', '2026-08-25', '2026-08-27', '2026-09-01']) reg = faltas.marcar(reg, aula, d, false);
reg = faltas.marcar(reg, aula, '2026-09-01', true);
const s = faltas.situacao(reg, aula, periodo);
console.log(JSON.stringify({s, texto: faltas.textoSituacao(s), dia: faltas.marcado(reg, aula, '2026-09-01'), total: faltas.encontros([2, 4], periodo)}));''')
    assert r['total'] == 36 and r['s']['limite'] == 9 and r['s']['faltas'] == 6 and r['s']['presencas'] == 1
    assert r['s']['nivel'] == 'atencao' and r['texto'] == '6 de 9 faltas, ainda cabem 3' and r['dia'] == 'foi'


def test_projecao_de_faltas_no_ritmo_atual():
    r = run('''
const aula = {nome: 'Cálculo 1', codigo: 'MAT0025', dias: [2, 4]};
const periodo = ['2026-08-10', '2026-12-14'];
let reg = {};
// 3 faltas em 6 aulas marcadas: ritmo de 50%, limite 9
for (const [d, foi] of [['2026-08-11', false], ['2026-08-13', true], ['2026-08-18', false], ['2026-08-20', true], ['2026-08-25', false], ['2026-08-27', true]]) reg = faltas.marcar(reg, aula, d, foi);
const p = faltas.projecao(reg, aula, periodo, '2026-08-27');
let pouco = {};
for (const d of ['2026-08-11', '2026-08-13', '2026-08-18']) pouco = faltas.marcar(pouco, aula, d, false);
let zero = {};
for (const d of ['2026-08-11', '2026-08-13', '2026-08-18', '2026-08-20']) zero = faltas.marcar(zero, aula, d, true);
console.log(JSON.stringify({p, pouco: faltas.projecao(pouco, aula, periodo, '2026-08-20'), zero: faltas.projecao(zero, aula, periodo, '2026-08-20')}));''')
    p = r['p']
    # faltam 7 faltas para passar de 9; a 50% isso é a 14ª aula depois de 27/08 (ter e qui): 15/10
    assert p['estoura'] and p['quando'] == '2026-10-15' and '15/10' in p['texto'] and '3 faltas em 6 aulas' in p['texto']
    assert r['pouco'] is None                     # menos de 4 marcações: ainda sem ritmo
    assert not r['zero']['estoura'] and 'nenhuma' in r['zero']['texto']


def test_missoes_dao_xp_e_o_pet_cresce_e_reage():
    imports = f"const m = await import({json.dumps((APP / 'missoes.ts').as_uri())});"
    corpo = imports + '''
let e = m.VAZIO, todas = [];
for (let i = 0; i < 5; i++) { const r = m.aplicarAcao(e, 'presenca', '2026-12-10'); e = r.estado; todas.push(...r.cumpridas.map((x) => x.id)); }
const r6 = m.aplicarAcao(e, 'presenca', '2026-12-11');                // a mesma missão não paga duas vezes
for (const a of ['foto', 'evento']) e = m.aplicarAcao(e, a, '2026-12-10').estado;
const semanaNova = m.aplicarAcao(e, 'presenca', '2026-12-14').estado;  // segunda: zera a semana, mantém o XP
console.log(JSON.stringify({todas, xp: e.xp, r6: r6.cumpridas.length, fase: m.fase(e.xp), semana: m.semanaDe('2026-12-10'),
  nova: {xp: semanaNova.xp, presenca: semanaNova.contagem.presenca, feitas: semanaNova.feitas},
  reac: [m.reacaoDoPet({hora: 1, faltasEmRisco: 0}).gesto, m.reacaoDoPet({hora: 1, faltasEmRisco: 2}).gesto, m.reacaoDoPet({hora: 12, faltasEmRisco: 2, subiuDeFase: true}).gesto]}));'''
    p = subprocess.run([node, '--experimental-strip-types', '--no-warnings', '--input-type=module', '-e', corpo],
                       capture_output=True, text=True, timeout=30, encoding='utf-8')
    assert p.returncode == 0, p.stderr
    r = json.loads(p.stdout)
    assert r['todas'] == ['presenca-5'] and r['r6'] == 0 and r['xp'] == 130
    assert r['fase'] == {'indice': 1, 'nome': 'Explorador', 'proxima': 300, 'falta': 170} and r['semana'] == '2026-12-07'
    assert r['nova'] == {'xp': 130, 'presenca': 1, 'feitas': []}
    assert r['reac'] == ['emote-sleepy', 'emote-confused', 'emote-celebrate']
