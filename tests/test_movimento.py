"""Movimento do prédio para o Milton (backend/movimento.py): só turmas cujas salas estão na planta."""
from datetime import datetime
from zoneinfo import ZoneInfo

from backend.movimento import resumo_predio, texto_predio

DOC = {'properties': {'andares': [{'nome': 'Térreo'}, {'nome': 'Superior'}]},
       'features': [{'properties': {'tipo': 'ambiente', 'nome': n, 'categoria': c}}
                    for n, c in (('I1', 'sala'), ('S2', 'sala'), ('Banheiro', 'banheiro'))]}
TURMAS = [{'salas': ['I1'], 'ocupadas': 40, 'encontros': [[5, 600, 700]]},
          {'salas': ['I1'], 'ocupadas': 30, 'encontros': [[5, 840, 940]]},
          {'salas': ['S2'], 'ocupadas': 25, 'encontros': [[5, 600, 700]]},
          {'salas': ['MOCAP'], 'ocupadas': 99, 'encontros': [[5, 600, 700]]}]


def test_sala_mais_disputada_agora_e_pico():
    r = resumo_predio(DOC, TURMAS, datetime(2026, 12, 11, 10, 20, tzinfo=ZoneInfo('America/Sao_Paulo')))
    a = r['aulas']
    assert a['turmas'] == 3 and a['mais_cheia'] == {'nome': 'I1', 'turmas': 2, 'alunos': 70}
    assert a['agora'] == {'alunos': 60, 'salas': 2} and a['pico']['hora'] == 10
    t = texto_predio('UAC', '', r)
    assert '**I1**' in t and 'cerca de 60 alunos em aula' in t and 'Térreo e no Superior' in t


def test_fora_do_semestre_sem_hoje_e_sem_turmas_sem_aulas():
    r = resumo_predio(DOC, TURMAS, datetime(2027, 1, 8, 10, 0, tzinfo=ZoneInfo('America/Sao_Paulo')))
    assert r['aulas']['agora'] is None and r['aulas']['pico'] is None
    assert resumo_predio(DOC, [], None)['aulas'] is None
