"""O banco de perguntas (tests/perguntas_milton.json) contra o reconhecedor do app (campus/chat/intencao.ts).

Sem IA e sem servidor: confere que cada pergunta que o aparelho sabe responder cai na resposta local certa, e
que o resto (cardápio, mapa, RUmo) segue para o /api/chat em vez de ser capturado por engano.
"""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

RAIZ = Path(__file__).resolve().parents[1]
# intenção do banco -> o que intencaoLocal pode devolver (None: vai ao servidor)
ESPERADO = {
    'eventos_inscricao': {'eventos_inscricao'},
    'eventos_lista': {'eventos', 'eventos_inscricao'},
    'eventos_publicar': {'cartaz'},
    'fluxo_formar': {'fluxo_progresso'},
    'fluxo_libera': {'fluxo_progresso', None},  # "o que destravo se passar em X" é do RUmo
    'grade_agora': {'aula_agora'},
    'grade_dia': {'dia'},
    'grade_faltas': {'faltas'},
    'grade_importar': {'importar_grade'},
    'grade_intervalo': {'intervalo'},
    'grade_livre': {'dia_livre'},
    'grade_recomendar': {None},  # proximoSemestre.ts responde antes do intencaoLocal
    'mapa_sala_livre': {'sala_livre'},
    'misto_ru_aula': {'ru_entre_aulas'},
    'ru_fila': {'ru_fila'},
}
# pergunta de evento que o app não tem como saber: vai à IA
EXCECOES = {'eventos-30'}


@pytest.fixture(scope='module')
def intencoes():
    if not shutil.which('node'):
        pytest.skip('sem node')
    saida = subprocess.run(['node', '--experimental-strip-types', '--no-warnings', 'tests/intencao_chat_node.mjs'],
                           cwd=RAIZ, capture_output=True, text=True, check=True, timeout=60).stdout
    return json.loads(saida)


def test_cada_pergunta_vai_para_o_lugar_certo(intencoes):
    banco = json.loads((RAIZ / 'tests/perguntas_milton.json').read_text(encoding='utf8'))['perguntas']
    erros = []
    for q in banco:
        if q['id'] in EXCECOES:
            continue
        aceitas = ESPERADO.get(q['intencao'], {None})
        if intencoes[q['id']] not in aceitas:
            erros.append(f"{q['id']} {q['pergunta']!r}: {intencoes[q['id']]} (esperado {sorted(map(str, aceitas))})")
    assert not erros, '\n'.join(erros)
