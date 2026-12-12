"""De onde veio: a prova marcada no trecho, o link no ponto exato e a fala do guia quando não acha."""
import shutil
import subprocess
from pathlib import Path

import pytest

from backend import persona

RAIZ = Path(__file__).resolve().parents[1]
node = shutil.which('node')


@pytest.mark.skipif(node is None, reason='Node não instalado')
def test_prova_e_link_no_ponto_exato():
    r = subprocess.run([node, '--experimental-strip-types', str(RAIZ / 'tests/origem_node.mjs')], capture_output=True, text=True, encoding='utf-8')
    assert r.returncode == 0, r.stderr


def test_sem_documento_nao_pede_nome_de_sala():
    for grupo in ('grupo09', 'grupo04'):
        fala = persona.fala([{'grupo': grupo, 'encontrou_base': False, 'fontes': []}])
        assert persona.SEM_DOCUMENTO in fala['fala'] and 'sala' not in fala['fala'] and fala['humor'] == 'confuso'
    # lugar que não existe no mapa continua pedindo o nome, o código ou o prédio
    assert 'prédio' in persona.fala([{'grupo': 'grupo09', 'dominio': 'mapa', 'encontrou_base': False}])['fala']


def test_rumo_so_fala_de_ru_quando_a_pergunta_e_de_comida():
    disciplina = {'grupo': 'grupo04', 'encontrou_base': True, 'pergunta': 'Quais os pré-requisitos de Testes de Software?'}
    falas = {persona.fala([disciplina])['fala'] for _ in range(40)}
    assert falas <= set(persona.ABERTURAS['achou'])
    almoco = {persona.fala([disciplina | {'pergunta': 'Quanto custa o almoço?'}])['fala'] for _ in range(40)}
    assert almoco <= set(persona.ABERTURAS['ru'])
