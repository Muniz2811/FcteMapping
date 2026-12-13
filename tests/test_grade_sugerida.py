"""Grade do próximo semestre (frontend/src/campus/grade_sugerida.ts), rodada no Node: prioridade pelo que destrava,
turmas sem choque, co-requisitos juntos, semana sem buraco e a troca de turma."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

MOTOR = Path(__file__).resolve().parents[1] / 'frontend' / 'src' / 'campus' / 'grade_sugerida.ts'
node = shutil.which('node')
pytestmark = pytest.mark.skipif(node is None, reason='Node não instalado')

SEG, TER, QUA, QUI, SEX = 1, 2, 3, 4, 5
M1, M2, T1, T2 = (480, 590), (600, 710), (840, 950), (960, 1070)   # 08:00, 10:00, 14:00, 16:00 (1h50)


def turma(disc, t, *encontros, sala='I1', predio='uac'):
    return {'disciplina': disc, 'codigo': disc, 'turma': t, 'encontros': [[d, a, b] for d, (a, b) in encontros],
            'salas': [sala], 'predios': [predio]}


def disc(codigo, nome, creditos=4, semestre=3):
    return {'codigo': codigo, 'nome': nome, 'creditos': creditos, 'semestre': semestre}


def pre(origem, destino, **extra):
    return {'origem': origem, 'destino': destino, 'relacao': 'pre_requisito'} | extra


def entrada(**mudar):
    """Base: A destrava B, C e D (e D destrava E); X e Y não destravam nada. Todas com turma."""
    e = {
        'disciplinas': [disc('A', 'Alfa'), disc('B', 'Beta', semestre=4), disc('C', 'Gama', semestre=4), disc('D', 'Delta', semestre=4),
                        disc('E', 'Épsilon', semestre=5), disc('X', 'Xis'), disc('Y', 'Ípsilon')],
        'requisitos': [pre('A', 'B'), pre('A', 'C'), pre('A', 'D'), pre('D', 'E')],
        'liberadas': ['A', 'X', 'Y'], 'incertas': [], 'novas': ['A'], 'gargalos': ['A'], 'caminhoCritico': ['A', 'D', 'E'],
        'turmas': [turma('A', '01', (SEG, M1), (QUA, M1)), turma('X', '01', (TER, M1), (QUI, M1)), turma('Y', '01', (TER, M2), (QUI, M2))],
        'limiteCreditos': 24,
    }
    return e | mudar


def rodar(js: str, e: dict):
    corpo = f"const m = await import({json.dumps(MOTOR.as_uri())});\nconst e = {json.dumps(e)};\n{js}"
    r = subprocess.run([node, '--experimental-strip-types', '--no-warnings', '--input-type=module', '-e', corpo],
                       capture_output=True, text=True, timeout=60, encoding='utf-8')
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def montar(e: dict):
    return rodar('console.log(JSON.stringify(m.montarGrade(e)));', e)


def codigos(g):
    return [x['codigo'] for x in g['escolhas']]


def chocam(a, b):
    return any(d == d2 and i < f2 and i2 < f for d, i, f in a['encontros'] for d2, i2, f2 in b['encontros'])


def test_sem_teto_entram_todas_e_a_que_destrava_vem_primeiro():
    g = montar(entrada())
    assert codigos(g)[0] == 'A'
    assert set(codigos(g)) == {'A', 'X', 'Y'}
    assert g['creditos'] == 12
    topo = g['escolhas'][0]
    assert topo['motivos'][0].startswith('Destrava Beta, Gama e Delta')
    assert any('gargalo' in m for m in topo['motivos'])


def test_com_teto_de_creditos_a_que_destrava_mais_ganha():
    g = montar(entrada(limiteCreditos=8))
    assert 'A' in codigos(g) and len(codigos(g)) == 2
    fora = {d['codigo']: d['motivo'] for d in g['deFora']}
    assert len(fora) == 1 and 'Passaria de 8 créditos' in next(iter(fora.values()))


def test_nunca_escolhe_turmas_que_chocam():
    # a única turma de X bate com a turma 01 de A; A tem a turma 02 livre: tem de ir na 02 e levar X junto
    e = entrada(turmas=[turma('A', '01', (TER, M1), (QUI, M1)), turma('A', '02', (SEG, M1), (QUA, M1)),
                        turma('X', '01', (TER, M1), (QUI, M1)), turma('Y', '01', (TER, M2), (QUI, M2))])
    g = montar(e)
    assert set(codigos(g)) == {'A', 'X', 'Y'}
    turmas = [x['turma'] for x in g['escolhas']]
    assert all(not chocam(a, b) for i, a in enumerate(turmas) for b in turmas[i + 1:])
    assert next(x for x in g['escolhas'] if x['codigo'] == 'A')['turma']['turma'] == '02'


def test_choque_sem_saida_fica_de_fora_com_o_motivo_e_a_prioritaria_fica():
    e = entrada(turmas=[turma('A', '01', (SEG, M1)), turma('X', '01', (SEG, M1)), turma('Y', '01', (TER, M2))])
    g = montar(e)
    assert 'A' in codigos(g) and 'X' not in codigos(g)
    assert next(d for d in g['deFora'] if d['codigo'] == 'X')['motivo'] == 'Todas as turmas chocam com Alfa'


def test_prefere_a_turma_que_nao_deixa_buraco_nem_dia_a_mais():
    # Y tem turma colada na aula de X (terça e quinta 10h) ou à tarde na sexta: a colada fecha a semana em 2 dias
    e = entrada(liberadas=['X', 'Y'], turmas=[turma('X', '01', (TER, M1), (QUI, M1)),
                                             turma('Y', '01', (SEX, T2)), turma('Y', '02', (TER, M2), (QUI, M2))])
    g = montar(e)
    assert next(x for x in g['escolhas'] if x['codigo'] == 'Y')['turma']['turma'] == '02'
    assert g['dias'] == [TER, QUI] and g['buracoMin'] == 0


def test_evita_trocar_de_predio_no_intervalo():
    e = entrada(liberadas=['X', 'Y'], turmas=[turma('X', '01', (TER, M1), (QUI, M1)),
                                             turma('Y', '01', (TER, M2), (QUI, M2), sala='LAB SS', predio='ued'),
                                             turma('Y', '02', (TER, M2), (QUI, M2), sala='I2', predio='uac')])
    g = montar(e)
    assert next(x for x in g['escolhas'] if x['codigo'] == 'Y')['turma']['turma'] == '02'
    assert g['trocasDePredio'] == 0


def _com_pratica(turma_p):
    return entrada(disciplinas=entrada()['disciplinas'] + [disc('P', 'Prática', creditos=2)],
                   requisitos=entrada()['requisitos'] + [{'origem': 'X', 'destino': 'P', 'relacao': 'correquisito'}],
                   liberadas=['A', 'X', 'Y', 'P'], turmas=entrada()['turmas'] + [turma_p])


def test_correquisitos_entram_juntos():
    g = montar(_com_pratica(turma('P', '01', (SEX, M1))))
    assert {'X', 'P'} <= set(codigos(g))
    assert any('Co-requisito de Xis' in m for m in next(x for x in g['escolhas'] if x['codigo'] == 'P')['motivos'])


def test_correquisito_que_nao_cabe_tira_o_par_inteiro():
    # a única turma da Prática bate com Alfa (a que mais destrava): Xis não pode ir sem ela
    g = montar(_com_pratica(turma('P', '01', (SEG, M1))))
    assert 'A' in codigos(g) and 'X' not in codigos(g) and 'P' not in codigos(g)


def test_tcc_e_estagio_nao_entram_sozinhos():
    e = entrada(disciplinas=entrada()['disciplinas'] + [disc('T', 'Trabalho de Conclusão de Curso 1', semestre=9)],
                liberadas=['A', 'T'], turmas=entrada()['turmas'] + [turma('T', '01', (SEX, M1))])
    g = montar(e)
    assert 'T' not in codigos(g)
    assert 'carga mínima' in next(d for d in g['deFora'] if d['codigo'] == 'T')['motivo']


def test_sem_turma_na_oferta_vai_para_a_lista_propria():
    e = entrada(turmas=[t for t in entrada()['turmas'] if t['disciplina'] != 'X'])
    g = montar(e)
    assert [d['codigo'] for d in g['semTurma']] == ['X']


def test_incerta_entra_com_aviso_e_peso_menor():
    e = entrada(liberadas=['X', 'Y'], incertas=['Y'], limiteCreditos=4)
    g = montar(e)
    assert codigos(g) == ['X']
    g = montar(entrada(liberadas=['Y'], incertas=['Y']))
    assert g['escolhas'][0]['incerta'] and any('SIGAA' in m for m in g['escolhas'][0]['motivos'])


def test_trocar_turma_so_aceita_a_que_cabe():
    e = entrada(turmas=entrada()['turmas'] + [turma('Y', '02', (SEG, M1)), turma('Y', '03', (SEX, T1))])
    r = rodar('''const g = m.montarGrade(e);
const opcoes = m.outrasTurmas(e, g, 'Y').map((t) => t.turma);
const trocada = m.trocarTurma(e, g, 'Y', '03');
const recusada = m.trocarTurma(e, g, 'Y', '02');
console.log(JSON.stringify({opcoes, trocada, recusada, g}));''', e)
    assert '02' not in r['opcoes'] and '03' in r['opcoes']    # a 02 bate com Alfa na segunda 8h
    assert next(x for x in r['trocada']['escolhas'] if x['codigo'] == 'Y')['turma']['turma'] == '03'
    assert r['recusada'] == r['g']


def test_fala_diz_a_suposicao_e_o_porque():
    r = rodar('const g = m.montarGrade(e); console.log(JSON.stringify(m.falaDaGrade(g, 3, "2027.1")));', entrada())
    assert r.startswith('Considerando que você passe em tudo que cursa agora')
    assert '3 disciplinas' in r and '12 créditos' in r and '**Alfa**' in r


def test_limite_padrao_e_a_media_do_curriculo():
    e = entrada()
    e.pop('limiteCreditos')
    g = montar(e)
    # semestres 3 (Alfa, Xis, Ípsilon = 12), 4 (12) e 5 (4): média 9,3, mas o piso é 16
    assert g['limite'] == 16
