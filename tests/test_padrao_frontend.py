"""Trava do padrão do frontend (skills .claude/skills/kampi-*).

- scripts/padrao_frontend.mjs: valores de desenho soltos, <button>/<input>/<h1-3> e texto crus,
  classe de papel do kit em CSS de tela, svg na tela, classe do kit à mão, utilitário copiado,
  PROTOTIPO espalhado, fetch, localStorage, CustomEvent e globais fora do lugar, arquivo grande. Compara com
  scripts/padrao_frontend.excecoes.json, que só pode diminuir.
- scripts/grafo_imports.mjs: nenhum arquivo de src/ fora das páginas, nenhum export sem uso.
"""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

RAIZ = Path(__file__).resolve().parents[1]
node = shutil.which('node')
pytestmark = pytest.mark.skipif(node is None, reason='Node não instalado')


def rodar(script: str, *args: str) -> subprocess.CompletedProcess:
    return subprocess.run([node, str(RAIZ / 'scripts' / script), *args], capture_output=True, text=True, timeout=120, cwd=RAIZ)


def test_padrao_nao_piorou():
    r = rodar('padrao_frontend.mjs', '--json')
    dados = json.loads(r.stdout)
    piorou = [f"{p['arquivo']} [{p['regra']}] {p['antes']} -> {p['agora']}" for p in dados['piorou']]
    assert not piorou, 'Fora do padrão (rode node scripts/padrao_frontend.mjs --linhas):\n' + '\n'.join(piorou)


def test_excecoes_travam_o_que_melhorou():
    """Melhorou e não atualizou a lista: o ganho fica sem trava e pode voltar sem ninguém ver."""
    dados = json.loads(rodar('padrao_frontend.mjs', '--json').stdout)
    melhorou = [f"{p['arquivo']} [{p['regra']}] {p['antes']} -> {p['agora']}" for p in dados['melhorou']]
    assert not melhorou, 'Rode node scripts/padrao_frontend.mjs --atualizar:\n' + '\n'.join(melhorou)


def test_sem_arquivo_orfao_nem_export_sem_uso():
    dados = json.loads(rodar('grafo_imports.mjs', '--json').stdout)
    assert dados['orfaos'] == [], f'Arquivos que nenhuma página carrega: {dados["orfaos"]}'
    assert dados['semUso'] == [], f'Exports sem uso: {dados["semUso"]}'


def test_regras_pegam_os_casos(tmp_path):
    """As regras reconhecem o que devem e ignoram comentários."""
    script = f'''
import {{conferirArquivo}} from {json.dumps((RAIZ / 'scripts' / 'padrao_frontend.mjs').as_uri())};
import fs from 'node:fs';
const dir = {json.dumps(str(RAIZ / 'frontend' / 'src' / '__teste_padrao__'))};
fs.mkdirSync(dir, {{recursive: true}});
try {{
  fs.writeFileSync(dir + '/a.css', '/* #fff 12px */\\n.x {{ color:#3a4256; font-size:13px; border-radius:20px; }}\\n.y {{ color:var(--cor-texto-primario); }}');
  fs.writeFileSync(dir + '/b.tsx', '// <button>\\nexport const B = () => <button onClick={{() => fetch("/api")}}>x</button>;\\nlocalStorage.setItem("a", "b");\\nwindow.coisa = 1;');
  fs.writeFileSync(dir + '/c.css', '.ag-cartao, .k-cartao {{ color: var(--cor-texto-primario); }}\\n.cardapio {{ background: url(a.cartao.png); }}');
  fs.writeFileSync(dir + '/d.tsx', 'import {{PROTOTIPO}} from "../app/prototipo.ts";\\nconst hhmm = (m: number) => String(m);\\nexport const D = () => <div><h1>t</h1><input /><p className="nota">x</p><p>y</p><svg /><a className="u-btn">z</a>{{PROTOTIPO && 1}}</div>;');
  const r = [...conferirArquivo(dir + '/a.css'), ...conferirArquivo(dir + '/b.tsx'), ...conferirArquivo(dir + '/c.css'), ...conferirArquivo(dir + '/d.tsx')].map((a) => a.regra).sort();
  console.log(JSON.stringify(r));
}} finally {{ fs.rmSync(dir, {{recursive: true, force: true}}); }}
'''
    r = subprocess.run([node, '--input-type=module', '-e', script], capture_output=True, text=True, timeout=30)
    assert r.returncode == 0, r.stderr
    assert json.loads(r.stdout) == sorted(['cor-solta', 'fonte-solta', 'raio-solto', 'botao-cru', 'fetch-direto', 'storage-direto', 'global-window',
                                           'classe-do-kit', 'elemento-cru', 'elemento-cru', 'texto-solto', 'svg-inline',
                                           'html-de-componente', 'funcao-copiada', 'prototipo-espalhado'])
