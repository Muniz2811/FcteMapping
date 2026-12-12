#!/usr/bin/env node
/* Grafo de imports do frontend: o que nenhuma página carrega e o que é exportado sem uso.

   Entradas: as páginas do build (rolldownOptions.input do vite.config.ts) e o service worker.
   Segue import estático, import() dinâmico, `new URL(..., import.meta.url)` (workers) e
   <script src="/src/..."> das páginas. Não entende caminhos montados em tempo de execução.

   Uso:  node scripts/grafo_imports.mjs            (texto)
         node scripts/grafo_imports.mjs --json     (para o teste e a skill kampi-limpeza) */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'frontend');
const SRC = path.join(RAIZ, 'src');
const EXT = ['', '.ts', '.tsx', '.js', '.mjs', '/index.ts', '/index.tsx'];
const CODIGO = /\.(ts|tsx|js|mjs)$/;

function paginas() {
  const vite = fs.readFileSync(path.join(RAIZ, 'vite.config.ts'), 'utf8');
  const html = [...vite.matchAll(/resolve\(import\.meta\.dirname,\s*'([^']+\.html)'\)/g)].map((m) => m[1]);
  const entradas = [path.join(SRC, 'sw.ts')];
  // CSS que o vite.config.ts lê como texto e embute na página (ex.: abertura.css, aberturaNaHora).
  for (const m of vite.matchAll(/ler\('(src\/[^']+\.css)'\)/g)) entradas.push(path.join(RAIZ, m[1]));
  for (const h of html) {
    const texto = fs.readFileSync(path.join(RAIZ, h), 'utf8');
    for (const m of texto.matchAll(/<script[^>]+src="(\/src\/[^"]+)"/g)) entradas.push(path.join(RAIZ, m[1]));
  }
  return entradas;
}

function resolver(de, alvo) {
  if (!alvo.startsWith('.') && !alvo.startsWith('/src/')) return null;
  const base = (alvo.startsWith('/src/') ? path.join(RAIZ, alvo) : path.resolve(path.dirname(de), alvo)).split('?')[0];
  for (const e of EXT) {
    const p = base + e;
    if (fs.existsSync(p) && fs.statSync(p).isFile()) return p;
  }
  return null;
}

const IMPORTA = /(?:import|export)\s[^'"`;]*?from\s*['"]([^'"]+)['"]|import\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|new URL\(\s*['"]([^'"]+)['"]|@import\s+['"]([^'"]+)['"]|url\(\s*['"]?(\.[^'")]+)['"]?\s*\)/g;

const vistos = new Set();
/** nome importado -> arquivos que importam (por arquivo de origem) */
const usosPorArquivo = new Map();

function visitar(arquivo) {
  if (vistos.has(arquivo)) return;
  vistos.add(arquivo);
  if (!CODIGO.test(arquivo) && !arquivo.endsWith('.css')) return;
  const texto = fs.readFileSync(arquivo, 'utf8');
  for (const m of texto.matchAll(IMPORTA)) {
    const alvo = m[1] || m[2] || m[3] || m[4] || m[5] || m[6];
    const r = resolver(arquivo, alvo);
    if (!r) continue;
    if (m[1]) {
      const nomes = usosPorArquivo.get(r) || new Set();
      const chaves = m[0].match(/\{([^}]*)\}/);
      if (chaves) for (const n of chaves[1].split(',')) {
        const nome = n.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0].trim();
        if (nome) nomes.add(nome);
      }
      if (/import\s+\*/.test(m[0]) || /export\s+\*/.test(m[0])) nomes.add('*');
      if (/import\s+[A-Za-z_$][\w$]*\s*(,|from)/.test(m[0])) nomes.add('default');
      usosPorArquivo.set(r, nomes);
    }
    if (m[3]) usosPorArquivo.set(r, new Set([...(usosPorArquivo.get(r) || []), '*']));
    visitar(r);
  }
}

function todos(dir) {
  const saida = [];
  for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) saida.push(...todos(p)); else saida.push(p);
  }
  return saida;
}

for (const e of paginas()) visitar(e);

const rel = (p) => path.relative(RAIZ, p).split(path.sep).join('/');
const orfaos = todos(SRC)
  .filter((f) => (CODIGO.test(f) || f.endsWith('.css')) && !f.endsWith('.d.ts') && !vistos.has(f))
  .map(rel).sort();

/* Export sem uso: exportado por um arquivo vivo e não importado por nome em lugar nenhum,
   nem usado dentro do próprio arquivo. */
const semUso = [];
for (const f of [...vistos].filter((x) => CODIGO.test(x) && !x.endsWith('.d.ts'))) {
  const texto = fs.readFileSync(f, 'utf8');
  const importados = usosPorArquivo.get(f) || new Set();
  if (importados.has('*')) continue;
  for (const m of texto.matchAll(/^export\s+(?:default\s+)?(?:async\s+)?(?:function\*?|const|let|class|type|interface|enum)\s+([A-Za-z_$][\w$]*)/gm)) {
    const nome = m[1];
    if (importados.has(nome)) continue;
    const local = texto.match(new RegExp(`\\b${nome.replace('$', '\\$')}\\b`, 'g')) || [];
    if (local.length > 1) continue;
    semUso.push(`${rel(f)}:${nome}`);
  }
}
semUso.sort();

/* Export que só os testes usam: o app não chama, então ou o teste cobre código morto ou falta
   ligar a função em algum lugar. Fica numa lista à parte para decidir caso a caso. */
const TESTES = path.resolve(RAIZ, '..', 'tests');
const textoTestes = fs.existsSync(TESTES)
  ? todos(TESTES).filter((f) => /\.(py|mjs|js)$/.test(f)).map((f) => fs.readFileSync(f, 'utf8')).join('\n')
  : '';
const soTestes = semUso.filter((s) => new RegExp(`\\b${s.split(':')[1]}\\b`).test(textoTestes));
const mortos = semUso.filter((s) => !soTestes.includes(s));

if (process.argv.includes('--json')) {
  process.stdout.write(JSON.stringify({orfaos, semUso: mortos, soTestes}, null, 2) + '\n');
} else {
  console.log(`Arquivos que nenhuma página carrega (${orfaos.length}):`);
  for (const o of orfaos) console.log(`  ${o}`);
  console.log(`\nExports sem uso (${mortos.length}):`);
  for (const s of mortos) console.log(`  ${s}`);
  console.log(`\nExports que só os testes usam (${soTestes.length}):`);
  for (const s of soTestes) console.log(`  ${s}`);
}
