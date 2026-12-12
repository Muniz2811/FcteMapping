#!/usr/bin/env node
/* Contraste, tipografia e espaço das peças do kit, medidos na vitrine (?tela=dev/componentes).

   Para cada tema (claro, escuro, alto contraste) e cada cor de aba (mapa, ru, eventos, milton, perfil):
   - Texto contra o fundo de verdade atrás dele (a cor composta de todos os fundos semitransparentes
     até o primeiro opaco). Nível AAA, WCAG 1.4.6: 7:1, ou 4,5:1 para texto grande (24 px, ou 18,66 px
     em negrito). O relatório diz também se a falha passa no AA (1.4.3: 4,5:1 e 3:1).
   - Controles que precisam da borda para serem achados (campo, caixa, rádio, chave) contra o que está
     em volta: a borda ou o fundo contra o fundo do pai. WCAG 1.4.11: 3:1 (não há nível AAA para isso).
     Botão, chip e linha com texto ficam de fora: o texto os identifica (Understanding 1.4.11).
   - Tipografia (só no claro + RU): tamanho, peso e entrelinha de cada texto, para conferir a hierarquia,
     e os pesos fora de 400/600/700.
   - Espaço: gap e padding que não estão na escala (--e-1..--e-8 e os meios-passos 2, 6, 10).
   Elementos desligados (disabled) e escondidos do leitor de tela não entram, como manda a WCAG.

   Uso: com o `npm run dev` no ar,
     node scripts/contraste_kit.mjs                 # resumo e falhas
     node scripts/contraste_kit.mjs --tudo          # também a tabela de tipografia e os espaços
     node scripts/contraste_kit.mjs --url http://localhost:5174
   Sai com código 1 se algum texto ou controle reprovar no AAA. */
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const args = process.argv.slice(2);
const URL_BASE = args.includes('--url') ? args[args.indexOf('--url') + 1] : 'http://localhost:5173';
const TUDO = args.includes('--tudo');

async function carregarPlaywright() {
  const candidatos = [process.env.PLAYWRIGHT_CORE, 'playwright-core', `${process.env.HOME}/linux-day/node_modules/playwright-core/index.mjs`].filter(Boolean);
  const req = createRequire(new URL('../frontend/package.json', import.meta.url));
  for (const c of candidatos) {
    try {
      if (c.startsWith('/')) { if (existsSync(c)) return await import(c); continue; }
      const m = await import(pathToFileURL(req.resolve(c)).href);   // no Windows, C:\… só entra como file://
      return m.chromium ? m : m.default;
    } catch { /* tenta o próximo */ }
  }
  console.error('Não achei o playwright-core. Instale (npm i -D playwright-core no frontend) ou aponte PLAYWRIGHT_CORE para ele.');
  process.exit(2);
}

const TEMAS = ['claro', 'escuro', 'contraste'];
const ABAS = ['mapa', 'ru', 'eventos', 'milton', 'perfil'];

/* Roda dentro da página. */
function medirNaPagina({tipografia}) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1;
  const cx = cv.getContext('2d', {willReadFrequently: true});
  const cache = new Map();
  /** Qualquer cor CSS (oklab, color(srgb …), color-mix já resolvido) em [r, g, b, a] 0..1. */
  const rgba = (cor) => {
    if (cache.has(cor)) return cache.get(cor);
    cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = cor; cx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = cx.getImageData(0, 0, 1, 1).data;
    const v = a === 0 ? [0, 0, 0, 0] : [r / 255, g / 255, b / 255, a / 255];
    cache.set(cor, v); return v;
  };
  const sobre = (cima, baixo) => {   // compõe cima (com alfa) sobre baixo (opaco)
    const a = cima[3];
    return [cima[0] * a + baixo[0] * (1 - a), cima[1] * a + baixo[1] * (1 - a), cima[2] * a + baixo[2] * (1 - a), 1];
  };
  const lum = ([r, g, b]) => {
    const f = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const razao = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const hex = (c) => '#' + c.slice(0, 3).map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');

  /** Fundo efetivo atrás de `el` (sem contar o próprio el, se `semProprio`). */
  function fundo(el, semProprio = false) {
    const camadas = []; let gradiente = false;
    for (let n = semProprio ? el.parentElement : el; n; n = n.parentElement) {
      const c = getComputedStyle(n);
      if (c.backgroundImage && c.backgroundImage !== 'none' && !/url\(/.test(c.backgroundImage)) gradiente = true;
      const b = rgba(c.backgroundColor);
      if (b[3] > 0) { camadas.push(b); if (b[3] >= 0.999) break; }
    }
    let cor = [1, 1, 1, 1];
    for (let i = camadas.length - 1; i >= 0; i--) cor = sobre(camadas[i], cor);
    // seletor com pílula deslizante (app/movimento.ts): o fundo da escolhida é o ::before do trilho
    const escolhida = el.closest('.com-pilula > :is(.ativo, [aria-checked=true], [aria-selected=true])');
    if (escolhida && !semProprio) {
      const p = rgba(getComputedStyle(escolhida.parentElement, '::before').backgroundColor);
      if (p[3] > 0) cor = sobre(p, cor);
    }
    return {cor, gradiente};
  }
  const opacidade = (el) => { let o = 1; for (let n = el; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity); return o; };
  const visivel = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const fora = (el) => el.closest(':disabled, [aria-disabled=true], [aria-hidden=true], [inert]');
  const peca = (el) => el.closest('.vt-peca')?.id || '?';
  const nomeDe = (el) => {
    const k = [...el.classList].filter((c) => c.startsWith('k-')).slice(0, 2).join('.');
    const t = (el.textContent || el.getAttribute('aria-label') || el.placeholder || '').trim().replace(/\s+/g, ' ').slice(0, 28);
    return `${el.tagName.toLowerCase()}${k ? '.' + k : ''} "${t}"`;
  };

  const raiz = document.querySelector('.vt');
  const corpos = [...raiz.querySelectorAll('.vt-peca-corpo')];
  const textos = [], controles = [], tipos = [], espacos = [];

  for (const corpo of corpos) {
    // ---- texto: elementos com texto próprio
    const vistos = new Set();
    const andar = document.createTreeWalker(corpo, NodeFilter.SHOW_TEXT);
    for (let t = andar.nextNode(); t; t = andar.nextNode()) {
      if (!t.textContent.trim()) continue;
      const el = t.parentElement;
      if (vistos.has(el) || !visivel(el) || fora(el)) continue;
      vistos.add(el);
      const c = getComputedStyle(el);
      const {cor: bg, gradiente} = fundo(el);
      let fg = rgba(c.color);
      const op = opacidade(el);
      fg = sobre([fg[0], fg[1], fg[2], fg[3] * op], bg);
      const px = parseFloat(c.fontSize), peso = Number(c.fontWeight);
      const grande = px >= 24 || (px >= 18.66 && peso >= 700);
      const r = razao(fg, bg), min = grande ? 4.5 : 7, minAA = grande ? 3 : 4.5;
      textos.push({peca: peca(el), el: nomeDe(el), r: +r.toFixed(2), min, aa: r >= minAA, ok: r >= min, fg: hex(fg), bg: hex(bg), gradiente});
      if (tipografia) tipos.push({peca: peca(el), el: nomeDe(el), px, peso, entrelinha: c.lineHeight, fonte: c.fontFamily.split(',')[0].replace(/"/g, '')});
    }
    // ---- ícones (WCAG 1.4.11, objeto gráfico 3:1): o ícone de linha herda a cor do texto e, num
    // botão só de ícone, é a única coisa que diz o que o botão faz. Texto não pega isso.
    for (const el of corpo.querySelectorAll('svg.ic-linha, svg[stroke=currentColor]')) {
      if (!visivel(el) || fora(el.parentElement)) continue;   // o svg é aria-hidden de propósito; quem conta é o botão
      const c = getComputedStyle(el);
      const bg = fundo(el).cor;
      const tinta = c.stroke && c.stroke !== 'none' ? c.stroke : c.color;
      const fg = sobre((([r, g, b, a]) => [r, g, b, a * opacidade(el)])(rgba(tinta)), bg);
      const r = razao(fg, bg);
      controles.push({peca: peca(el), el: 'ícone ' + nomeDe(el.closest('button, a, [role=button]') || el), r: +r.toFixed(2), min: 3,
        aa: r >= 3, ok: r >= 3, como: 'ícone', bg: hex(bg), cor: hex(fg)});
    }
    // ---- controles
    for (const el of corpo.querySelectorAll('.k-campo, input[type=checkbox], input[type=radio], [role=switch]')) {
      if (!visivel(el) || fora(el)) continue;
      if (el.closest('.k-campo') && el.matches('input, select, textarea')) continue;   // a caixa é o .k-campo
      const c = getComputedStyle(el);
      const pai = fundo(el, true).cor;
      const proprio = rgba(c.backgroundColor);
      const temFundo = proprio[3] > 0.02;
      const bordaW = parseFloat(c.borderTopWidth);
      const sombra = c.boxShadow !== 'none' && /inset/.test(c.boxShadow);
      const borda = bordaW > 0 ? rgba(c.borderTopColor) : sombra ? rgba(c.boxShadow.match(/(rgba?\([^)]*\)|color\([^)]*\)|oklab\([^)]*\)|#\w+)/)?.[0] || 'transparent') : [0, 0, 0, 0];
      const temBorda = borda[3] > 0.02;
      if (!temFundo && !temBorda && !el.matches('input[type=checkbox], input[type=radio], [role=switch]')) continue;   // só texto
      const corFundo = temFundo ? sobre(proprio, pai) : pai;
      const rFundo = temFundo ? razao(corFundo, pai) : 0;
      const rBorda = temBorda ? razao(sobre(borda, pai), pai) : 0;
      const r = Math.max(rFundo, rBorda);
      // Etiqueta é rótulo, não controle: entra só como informação (o texto dela já foi medido).
      const so_info = el.matches('.k-etiqueta');
      controles.push({peca: peca(el), el: nomeDe(el), r: +r.toFixed(2), min: 3, aa: so_info || r >= 3, ok: so_info || r >= 3, info: so_info,
        como: rFundo >= rBorda ? 'fundo' : 'borda', bg: hex(pai), cor: hex(rFundo >= rBorda ? corFundo : sobre(borda, pai))});
    }
    // ---- espaço fora da escala
    if (tipografia) {
      const ESCALA = new Set([0, 1, 2, 3, 4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 32]);
      for (const el of corpo.querySelectorAll('[class*="k-"]')) {
        if (!visivel(el)) continue;
        const c = getComputedStyle(el);
        for (const p of ['gap', 'paddingTop', 'paddingLeft']) {
          const v = parseFloat(c[p]);
          if (Number.isFinite(v) && !ESCALA.has(Math.round(v * 10) / 10)) espacos.push({peca: peca(el), el: nomeDe(el), prop: p, valor: c[p]});
        }
      }
    }
  }
  return {textos, controles, tipos, espacos};
}

const {chromium} = await carregarPlaywright();
const nav = await chromium.launch({args: ['--disable-webgl', '--disable-3d-apis']});
const pg = await nav.newPage({viewport: {width: 430, height: 900}});
await pg.addInitScript(() => { try { localStorage.setItem('fcte-prototipo', '1'); } catch { /* ok */ } });
await pg.goto(`${URL_BASE}/?prototipo=1&tela=dev/componentes`, {waitUntil: 'domcontentloaded'});
await pg.waitForSelector('.vt-peca', {timeout: 30000});
await pg.addStyleTag({content: '*,*::before,*::after{transition:none!important;animation:none!important}'});

const falhas = [], avisosGrad = new Set();
let totalT = 0, totalC = 0, tipos = [], espacos = [];
for (const tema of TEMAS) {
  for (const aba of ABAS) {
    await pg.evaluate(({tema, aba}) => {
      const h = document.documentElement;
      h.dataset.theme = tema === 'escuro' ? 'dark' : 'light';
      h.toggleAttribute('data-contraste', tema === 'contraste');
      document.querySelector('.vt').dataset.aba = aba;
    }, {tema, aba});
    await pg.waitForTimeout(150);
    const tipografia = TUDO && tema === 'claro' && aba === 'ru';
    const r = await pg.evaluate(medirNaPagina, {tipografia});
    totalT += r.textos.length; totalC += r.controles.length;
    for (const x of [...r.textos.map((t) => ({...t, tipo: 'texto'})), ...r.controles.map((c) => ({...c, tipo: 'controle'}))]) {
      if (x.gradiente) avisosGrad.add(`${x.peca}: ${x.el}`);
      if (!x.ok) falhas.push({...x, tema, aba});
    }
    if (tipografia) { tipos = r.tipos; espacos = r.espacos; }
  }
}
await nav.close();

// ---- relatório: agrupa a mesma falha em vários temas/abas numa linha só
const grupos = new Map();
for (const f of falhas) {
  const chave = `${f.tipo}|${f.peca}|${f.el}`;
  const g = grupos.get(chave) || {...f, onde: [], piorR: f.r, aaSempre: true};
  if (!f.aa) g.aaSempre = false;
  g.onde.push(`${f.tema}/${f.aba} ${f.r}`); if (f.r < g.piorR) { g.piorR = f.r; g.fg = f.fg; g.bg = f.bg; g.cor = f.cor; }
  grupos.set(chave, g);
}
const porPeca = new Map();
for (const g of grupos.values()) { const l = porPeca.get(g.peca) || []; l.push(g); porPeca.set(g.peca, l); }

console.log(`Contraste do kit na vitrine, nível AAA: ${TEMAS.length} temas × ${ABAS.length} abas, ${totalT} medições de texto e ${totalC} de controle.\n`);
if (!grupos.size) console.log('Tudo passa: texto ≥ 7:1 (4,5:1 se grande) e controles ≥ 3:1.');
for (const [p, lista] of [...porPeca].sort()) {
  console.log(`■ ${p}`);
  for (const g of lista.sort((a, b) => a.piorR - b.piorR)) {
    const cores = g.tipo === 'texto' ? `texto ${g.fg} sobre ${g.bg}` : `${g.como} ${g.cor} sobre ${g.bg}`;
    const todos = g.onde.length === TEMAS.length * ABAS.length ? 'em todos os temas e abas' : `em ${g.onde.length}: ${g.onde.slice(0, 6).join(', ')}${g.onde.length > 6 ? '…' : ''}`;
    const nivel = g.tipo === 'texto' ? (g.aaSempre ? 'passa AA, falha AAA' : 'FALHA ATÉ NO AA') : 'falha 1.4.11';
    console.log(`  ${g.aaSempre && g.tipo === 'texto' ? '△' : '✗'} ${g.tipo} ${g.el}  pior ${g.piorR}:1 (mín. ${g.min})  [${nivel}]  ${cores}  ${todos}`);
  }
}
if (avisosGrad.size) console.log(`\nFundo com gradiente (medido só a cor de fundo): ${[...avisosGrad].slice(0, 8).join('; ')}`);

if (TUDO) {
  console.log('\nTipografia (claro, RU): tamanho/peso/entrelinha por peça. Hierarquia: título > corpo > apoio > legenda.');
  const porP = new Map();
  for (const t of tipos) { const l = porP.get(t.peca) || new Map(); l.set(`${t.px}px ${t.peso} /${t.entrelinha} ${t.fonte}`, (l.get(`${t.px}px ${t.peso} /${t.entrelinha} ${t.fonte}`) || 0) + 1); porP.set(t.peca, l); }
  for (const [p, m] of porP) console.log(`  ${p}: ${[...m].map(([k, n]) => `${k}${n > 1 ? ` ×${n}` : ''}`).join(' · ')}`);
  const pesos = tipos.filter((t) => ![400, 600, 700].includes(t.peso));
  if (pesos.length) console.log(`\nPesos fora de 400/600/700: ${[...new Set(pesos.map((t) => `${t.peca} ${t.el} (${t.peso})`))].join('; ')}`);
  if (espacos.length) {
    console.log('\nEspaço fora da escala (gap/padding):');
    for (const e of [...new Map(espacos.map((e) => [`${e.peca}|${e.el}|${e.prop}`, e])).values()]) console.log(`  ${e.peca}: ${e.el} ${e.prop}=${e.valor}`);
  }
}
const graves = [...grupos.values()].filter((g) => !g.aaSempre).length;
console.log(`\n${grupos.size ? `${grupos.size} problema(s) no AAA, ${graves} deles reprovam até no AA (✗). △ = passa no AA.` : 'Sem problemas de contraste.'}`);
process.exit(grupos.size ? 1 : 0);
