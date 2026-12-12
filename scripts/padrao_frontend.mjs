#!/usr/bin/env node
/* Trava do padrão do frontend (skills kampi-*). Conta, por arquivo, o que foge do padrão e
   compara com scripts/padrao_frontend.excecoes.json, que só pode diminuir.

   Uso:
     node scripts/padrao_frontend.mjs                 confere tudo (sai com 1 se piorou)
     node scripts/padrao_frontend.mjs --linhas        mostra cada ocorrência com arquivo:linha
     node scripts/padrao_frontend.mjs --atualizar     grava as contagens atuais como exceções
                                                      (recusa se alguma contagem subiu)
     node scripts/padrao_frontend.mjs arq1 arq2 ...   confere só esses arquivos
     node scripts/padrao_frontend.mjs --hook          hook do Claude Code (.claude/settings.json)

   As regras e o porquê de cada uma estão em .claude/skills/kampi-padrao/SKILL.md. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FRONT = path.join(RAIZ, 'frontend');
const SRC = path.join(FRONT, 'src');
const EXCECOES = path.join(RAIZ, 'scripts', 'padrao_frontend.excecoes.json');

export const LIMITE_LINHAS = 600;

/* Arquivos de terceiros ou gerados: fora da trava. */
const FORA = [/^src\/pets\/(bia|capi|guara|tamandua|tatu|kit|openmascot)\.js$/, /\.d\.ts$/, /^src\/ui\/figma\//];

const css = (r) => r.endsWith('.css');
const tsx = (r) => r.endsWith('.tsx');
const codigo = (r) => /\.(ts|tsx|js)$/.test(r);
const tokens = (r) => r.startsWith('src/styles/tokens/');
/** Peça do kit: src/ui/<Nome>/… (o ui.css e o milton.css soltos em src/ui/ são CSS antigo de tela). */
const kit = (r) => /^src\/ui\/[A-Z][^/]*\//.test(r);

/** Papéis que só o kit desenha: classe de tela com um desses nomes é um componente copiado. */
const PAPEIS_DO_KIT = ['topo', 'cartao', 'card', 'chip', 'campo', 'titulo', 'botao', 'btn', 'etiqueta', 'selo',
  'badge', 'linha', 'lista', 'vazio', 'erro', 'aviso', 'dica'];
/** Utilitários que moram em src/shared/ (texto, tempo, geo, andares). */
const COPIADAS = ['semAcento', 'hhmm', 'metros', 'nomeAndar', 'minDoDia', 'diaDaSemana', 'plural'];
/** Ilustrações desenhadas de propósito em SVG (não são ícone). */
const ILUSTRACOES = ['src/app/telas/pacotinho/ArtePacote.tsx', 'src/app/telas/pacotinho/Carta.tsx', 'src/app/telas/pacotinho/Adesivos.tsx', 'src/app/telas/comeco/MapaDesenhado.tsx', 'src/campus/Origem.tsx'];

/** Cada regra: em que arquivos vale, onde é permitida e o que procura (por linha). */
export const REGRAS = {
  'cor-solta': {
    texto: 'cor escrita direto (hex ou rgb com número): use um token --cor-*',
    vale: (r) => (css(r) && !tokens(r)) || tsx(r),
    acha: /#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?(?:[0-9a-fA-F]{2})?\b(?![\w-])|rgba?\(\s*\d/g,
    // Desenho (logo de marca, ilustração SVG, canvas) usa cor literal: var() não vale em atributo de SVG nem no canvas.
    ignora: (r, linha) => tsx(r) && /<(path|rect|circle|line|ellipse|polygon|polyline|stop|g)\b|\b(fill|stroke|stopColor)=|\b(fillStyle|strokeStyle)\s*=/.test(linha),
  },
  'fonte-solta': {
    texto: 'tamanho de fonte em número: use as classes .t-* ou o token --texto-*',
    vale: (r) => css(r) && !tokens(r),
    acha: /font-size:\s*[\d.]+(?:px|rem|em)\b|(?:^|[\s;{])font:\s*[^;}]*?\d[\d.]*px/g,
  },
  'raio-solto': {
    texto: 'border-radius em número: use --r-* (ou o token do componente)',
    vale: (r) => css(r) && !tokens(r),
    acha: /border-radius:\s*[^;}]*?\d[\d.]*px/g,
  },
  'espaco-solto': {
    texto: 'padding, margin, gap ou posição em px: use --e-* (ou o token do componente)',
    vale: (r) => css(r) && !tokens(r),
    acha: /(?:^|[\s;{])(?:padding|margin|gap|row-gap|column-gap|inset|top|right|bottom|left)(?:-(?:top|right|bottom|left|block|inline)(?:-(?:start|end))?)?:\s*[^;}]*?(?<![\w.-])-?(?:\d*\.)?[1-9][\d.]*px/g,
  },
  'borda-solta': {
    texto: 'espessura de borda ou contorno em px: use --borda-* (cor: --cor-borda-*)',
    vale: (r) => css(r) && !tokens(r),
    acha: /(?:^|[\s;{])(?:border(?:-(?:top|right|bottom|left|block|inline)(?:-(?:start|end))?)?(?:-width)?|outline(?:-width|-offset)?):\s*[^;}]*?(?<![\w.-])-?(?:\d*\.)?[1-9][\d.]*px/g,
  },
  'peso-solto': {
    texto: 'peso de fonte em número: use --peso-* ou um --texto-* composto',
    vale: (r) => css(r) && !tokens(r),
    acha: /font-weight:\s*\d|(?:^|[\s;{])font:\s*(?:italic\s+)?\d{3}\b/g,
  },
  'sombra-solta': {
    texto: 'sombra em px: use --sombra-* (foco: --sombra-foco; traço: inset 0 0 0 var(--borda-*))',
    vale: (r) => css(r) && !tokens(r),
    acha: /(?:box|text)-shadow:\s*[^;}]*?(?<![\w.-])-?(?:\d*\.)?[1-9][\d.]*px/g,
  },
  'camada-solta': {
    texto: 'z-index em número: use --z-*',
    vale: (r) => css(r) && !tokens(r),
    acha: /z-index:\s*-?[1-9]\d*/g,
  },
  'opacidade-solta': {
    texto: 'opacidade em número (fora 0 e 1): use --opacidade-*',
    vale: (r) => css(r) && !tokens(r),
    acha: /(?:^|[\s;{])opacity:\s*(?!(?:0|1)(?:\.0+)?\s*(?:[;}!]|$))[\d.]+/g,
  },
  'tamanho-solto': {
    texto: 'largura ou altura em px: use --toque*, --icone-* ou o token do componente',
    vale: (r) => css(r) && !tokens(r),
    acha: /(?:^|[\s;{])(?:min-|max-)?(?:width|height|inline-size|block-size|flex-basis):\s*[^;}]*?(?<![\w.-])(?:\d*\.)?[1-9][\d.]*px/g,
  },
  'duracao-solta': {
    texto: 'duração em segundos: use --rapido/--medio (e --curva/--mola)',
    vale: (r) => css(r) && !tokens(r),
    acha: /(?:transition|animation)(?:-duration|-delay)?:\s*[^;}]*?(?<![\w.-])(?:\d*\.)?\d+m?s\b/g,
  },
  'botao-cru': {
    texto: '<button> fora de src/ui: use Botao, BotaoRedondo, Chip ou outro componente do kit',
    vale: (r) => tsx(r) && !r.startsWith('src/ui/'),
    acha: /<button\b/g,
  },
  'fetch-direto': {
    texto: 'fetch fora de src/shared/api.ts: crie ou use uma função de api.ts',
    vale: (r) => codigo(r) && r !== 'src/shared/api.ts' && r !== 'src/sw.ts' && !/worker\.ts$/.test(r),
    acha: /(?<![\w.])fetch\(/g,
  },
  'storage-direto': {
    texto: 'localStorage/sessionStorage fora de src/shared/armazem.ts: use ler/gravar do armazem',
    vale: (r) => codigo(r) && r !== 'src/shared/armazem.ts',
    acha: /\b(?:localStorage|sessionStorage)\.(?:getItem|setItem|removeItem|clear)\b/g,
  },
  'evento-string': {
    texto: 'CustomEvent com nome em texto fora de src/shared/eventos.ts: use emitir/ouvir',
    vale: (r) => codigo(r) && r !== 'src/shared/eventos.ts',
    acha: /new CustomEvent\(/g,
  },
  'global-window': {
    texto: 'variável global em window: exporte do módulo ou use eventos.ts',
    vale: (r) => codigo(r),
    acha: /\bwindow\.(?!location\b|history\b|scrollTo\b|onerror\b)[A-Za-z_$][\w$]*\s*=(?!=)/g,
  },
  'elemento-cru': {
    texto: '<input>, <select>, <textarea> ou <h1-3> fora de src/ui: use Campo, Seletor, AreaDeTexto, Busca ou Titulo',
    vale: (r) => tsx(r) && !r.startsWith('src/ui/'),
    acha: /<(?:input|select|textarea|h[1-3])\b/g,
  },
  'texto-solto': {
    texto: '<p>, <small>, <strong> ou <span> com classe de texto fora de src/ui: use Texto (tipo e tom por prop)',
    vale: (r) => tsx(r) && !r.startsWith('src/ui/'),
    acha: /<(?:p|small|strong|span)\b(?=[^>]*\bclassName=)/g,
  },
  'classe-do-kit': {
    texto: 'classe com nome de papel do kit (cartao, botao, chip, titulo, linha…) em CSS de tela: use o componente do kit',
    vale: (r) => css(r) && !tokens(r) && !kit(r),
    acha: new RegExp(`\\.(?!k-)(?:[\\w-]*-)?(?:${PAPEIS_DO_KIT.join('|')})(?:-[\\w-]*)?(?![\\w-])`, 'g'),
    // Só seletor conta (o que vem antes de '{', ou linha de lista de seletores terminada em ','):
    // valor de propriedade (url(foto.cartao.png), var(--…)) não é classe.
    parte: (linha) => (linha.includes('{') ? linha.slice(0, linha.indexOf('{')) : /,\s*$/.test(linha) ? linha : ''),
  },
  'svg-inline': {
    texto: '<svg> desenhado na tela: use Icone (glifos em ui/figma) ou declare a ilustração em ILUSTRACOES',
    vale: (r) => tsx(r) && !r.startsWith('src/ui/') && !ILUSTRACOES.includes(r),
    acha: /<svg\b/g,
  },
  'html-de-componente': {
    texto: 'classe do kit (k-*, u-btn) escrita à mão: use o componente (no React) ou o montador classesDo… (em HTML)',
    vale: (r) => codigo(r) && !r.startsWith('src/ui/'),
    acha: /\bclass(?:Name)?=[^>\n]*?(?<![\w-])(?:u-btn|k-[a-z])/g,
  },
  'funcao-copiada': {
    texto: 'utilitário que já existe em src/shared (texto, tempo, geo, andares): importe de lá',
    vale: (r) => codigo(r) && !r.startsWith('src/shared/'),
    acha: new RegExp(`\\b(?:function\\s+(?:${COPIADAS.join('|')})\\s*\\(|const\\s+(?:${COPIADAS.join('|')})\\s*=\\s*(?:\\([^)]*\\)|\\w+)\\s*(?::[^=]*)?=>)`, 'g'),
  },
  'prototipo-espalhado': {
    texto: 'PROTOTIPO/prototipo() fora de app/prototipo.ts e da FonteDeDados: a tela não sabe se o dado é de exemplo',
    vale: (r) => codigo(r) && r !== 'src/app/prototipo.ts' && !/^src\/app\/FonteDeDados/.test(r),
    acha: /\bPROTOTIPO\b|\bprototipo\(\)/g,
    ignora: (r, linha) => /^\s*import\b/.test(linha),
  },
  'arquivo-grande': {
    texto: `arquivo com mais de ${LIMITE_LINHAS} linhas: separe por responsabilidade`,
    vale: (r) => codigo(r),
    arquivo: (texto) => (texto.split('\n').length > LIMITE_LINHAS ? 1 : 0),
  },
};

function listar(dir) {
  const saida = [];
  for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) saida.push(...listar(p)); else saida.push(p);
  }
  return saida;
}

const rel = (p) => path.relative(FRONT, p).split(path.sep).join('/');

/** Comentários não contam: tira /* *\/ e // preservando as quebras de linha. */
function semComentarios(texto, r) {
  let t = texto.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
  if (!css(r)) t = t.replace(/(^|[^:'"`\\])\/\/[^\n]*/g, (m, a) => a + ' '.repeat(m.length - a.length));
  return t;
}

export function conferirArquivo(abs) {
  const r = rel(abs);
  const achados = [];
  if (FORA.some((x) => x.test(r)) || !(css(r) || codigo(r))) return achados;
  const bruto = fs.readFileSync(abs, 'utf8');
  const texto = semComentarios(bruto, r);
  const linhas = texto.split('\n');
  for (const [id, regra] of Object.entries(REGRAS)) {
    if (!regra.vale(r)) continue;
    if (regra.arquivo) {
      if (regra.arquivo(bruto)) achados.push({regra: id, arquivo: r, linha: 1, trecho: `${bruto.split('\n').length} linhas`});
      continue;
    }
    linhas.forEach((l, i) => {
      if (regra.ignora?.(r, l)) return;
      for (const m of (regra.parte ? regra.parte(l) : l).matchAll(regra.acha)) achados.push({regra: id, arquivo: r, linha: i + 1, trecho: m[0].trim()});
    });
  }
  return achados;
}

export function contar(achados) {
  const c = {};
  for (const a of achados) {
    c[a.regra] ??= {};
    c[a.regra][a.arquivo] = (c[a.regra][a.arquivo] || 0) + 1;
  }
  return c;
}

function comparar(atual, base, soArquivos) {
  const piorou = [], melhorou = [];
  for (const regra of Object.keys(REGRAS)) {
    const a = atual[regra] || {}, b = base[regra] || {};
    for (const arq of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (soArquivos && !soArquivos.has(arq)) continue;
      const n = a[arq] || 0, m = b[arq] || 0;
      if (n > m) piorou.push({regra, arquivo: arq, antes: m, agora: n});
      else if (n < m) melhorou.push({regra, arquivo: arq, antes: m, agora: n});
    }
  }
  return {piorou, melhorou};
}

/* Hook do Claude Code (PostToolUse em Edit/Write): o JSON da ferramenta chega no stdin.
   Saída 2 devolve o recado ao Claude, que corrige na hora. */
function hook() {
  let entrada = {};
  try { entrada = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch { return 0; }
  const arq = entrada.tool_input?.file_path;
  if (!arq) return 0;
  process.argv = [process.argv[0], process.argv[1], arq];
  const erro = console.error;
  let saida = '';
  console.error = (...x) => { saida += x.join(' ') + '\n'; };
  const r = principal();
  console.error = erro;
  if (r) { process.stderr.write(saida + '\nVeja a skill kampi-padrao. Não aumente scripts/padrao_frontend.excecoes.json.\n'); return 2; }
  return 0;
}

function principal() {
  const args = process.argv.slice(2);
  const opcoes = new Set(args.filter((a) => a.startsWith('--')));
  const pedidos = args.filter((a) => !a.startsWith('--')).map((a) => path.resolve(a))
    .filter((a) => a.startsWith(SRC + path.sep) && fs.existsSync(a));
  if (args.some((a) => !a.startsWith('--')) && !pedidos.length) return 0;   // hook em arquivo fora do frontend

  const arquivos = pedidos.length ? pedidos : listar(SRC);
  const achados = arquivos.flatMap(conferirArquivo);
  const atual = contar(achados);
  const base = fs.existsSync(EXCECOES) ? JSON.parse(fs.readFileSync(EXCECOES, 'utf8')) : {};
  const soArquivos = pedidos.length ? new Set(pedidos.map(rel)) : null;
  const {piorou, melhorou} = comparar(atual, base, soArquivos);

  if (opcoes.has('--linhas')) {
    for (const a of achados) console.log(`frontend/${a.arquivo}:${a.linha}  [${a.regra}]  ${a.trecho}`);
  }
  if (opcoes.has('--json')) {
    process.stdout.write(JSON.stringify({atual, piorou, melhorou}, null, 2) + '\n');
    return piorou.length ? 1 : 0;
  }
  if (opcoes.has('--atualizar')) {
    if (piorou.length && !opcoes.has('--forcar')) {
      console.error('Não atualizei: estas contagens subiram (corrija em vez de aceitar):');
      for (const p of piorou) console.error(`  ${p.arquivo} [${p.regra}] ${p.antes} -> ${p.agora}`);
      return 1;
    }
    const ordenado = {};
    for (const regra of Object.keys(REGRAS)) {
      if (!atual[regra]) continue;
      ordenado[regra] = Object.fromEntries(Object.entries(atual[regra]).sort(([x], [y]) => x.localeCompare(y)));
    }
    fs.writeFileSync(EXCECOES, JSON.stringify(ordenado, null, 2) + '\n');
    const total = Object.values(ordenado).reduce((s, x) => s + Object.values(x).reduce((t, n) => t + n, 0), 0);
    console.log(`Exceções gravadas: ${total} ocorrências em ${Object.keys(ordenado).length} regras.`);
    return 0;
  }

  if (piorou.length) {
    console.error('Fora do padrão (cada regra explicada em .claude/skills/kampi-padrao/SKILL.md):');
    for (const p of piorou) {
      console.error(`\n  ${p.arquivo}  [${p.regra}] ${p.antes} -> ${p.agora}: ${REGRAS[p.regra].texto}`);
      for (const a of achados.filter((x) => x.arquivo === p.arquivo && x.regra === p.regra).slice(0, 8)) {
        console.error(`    frontend/${a.arquivo}:${a.linha}  ${a.trecho}`);
      }
    }
    return 1;
  }
  if (melhorou.length && !pedidos.length) {
    console.log(`Melhorou em ${melhorou.length} pontos; rode com --atualizar para travar o ganho.`);
  }
  if (!pedidos.length) {
    const total = (c) => Object.values(c).reduce((s, x) => s + Object.values(x).reduce((t, n) => t + n, 0), 0);
    console.log(`Padrão ok. Exceções restantes: ${total(atual)}.`);
    for (const regra of Object.keys(REGRAS)) {
      const n = Object.values(atual[regra] || {}).reduce((t, x) => t + x, 0);
      if (n) console.log(`  ${regra.padEnd(15)} ${String(n).padStart(5)}`);
    }
  }
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(process.argv.includes('--hook') ? hook() : principal());
}
