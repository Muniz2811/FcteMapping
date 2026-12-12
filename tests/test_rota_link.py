"""Link e frase de rota (frontend/src/campus/rota_link.ts), rodados no Node."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

JS = Path(__file__).resolve().parents[1] / 'frontend' / 'src' / 'campus'
node = shutil.which('node')
pytestmark = pytest.mark.skipif(node is None, reason='Node não instalado')


def run(corpo: str):
    script = f"const m = await import({json.dumps((JS / 'rota_link.ts').as_uri())});\n{corpo}"
    r = subprocess.run([node, '--input-type=module', '-e', script], capture_output=True, text=True, timeout=30)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def test_link_da_rota_robusto():
    r = run('''console.log(JSON.stringify([
  m.lerHashRota('#rota=ued/T-012|uac/S-040|a'),
  m.lerHashRota('rota=%7Cb%3Aosm-r123'),
  m.lerHashRota('#rota=p:-48.044,-15.989|ued/T-012%'),
  m.lerHashRota('#rota=ued/T-012|'),
  m.lerHashRota('#ued/T-012'),
  m.montarHashRota('', 'uac/S-040', true),
]));''')
    assert r[0] == {'origem': 'ued/T-012', 'destino': 'uac/S-040', 'acessivel': True}
    assert r[1] == {'origem': None, 'destino': 'b:osm-r123', 'acessivel': False}
    assert r[2]['origem'] == 'p:-48.044,-15.989' and r[2]['destino'] == 'ued/T-012%'
    assert r[3] is None and r[4] is None
    assert r[5] == 'rota=|uac/S-040|a'


def test_frase_de_rota():
    r = run('''console.log(JSON.stringify([
  m.entenderFrase('estou na UED e quero ir pra cantina'),
  m.entenderFrase('da LDTEA pra I10'),
  m.entenderFrase('como chego na biblioteca?'),
  m.entenderFrase('cardápio de hoje'),
]));''')
    assert r[0] == {'de': 'UED', 'para': 'cantina'}
    assert r[1] == {'de': 'LDTEA', 'para': 'I10'}
    assert r[2] == {'de': None, 'para': 'biblioteca'}
    assert r[3] is None
