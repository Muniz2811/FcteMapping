/* Cenas da IA no app e do RUmo (Grupo 04), na mesma apresentação (cenas.ts). */
import * as THREE from 'three';
import {COR, Palco, bloco, faisca3d, fluxo, material, rotulo, seguir} from '../palco.ts';
import {base, crescer, no, v, type Estacao} from './comum.ts';

/* ================================ IA NO APP (comum) ================================ */

/** Funções do app que usam IA, em três famílias. Fonte: backend (ia.py, assistente.py, visao_app.py,
    ru_ia.py, objetos.py, moderacao.py, grade_sigaa.py). */
export const FUNCOES_IA: [string, string, number][] = [
  ['Milton, o chat', 'escolhe o RAG certo e responde com fonte', 1],
  ['Busca que entende frase', '“como chego na cantina” vira rota ou pergunta', 1],
  ['Fala do seu dia', 'o Gemini resume aulas, RU e eventos', 1],
  ['Grade por print ou PDF', 'OCR + Gemini lê o comprovante do SIGAA', 2],
  ['Cartaz vira evento', 'título, data, local e temas', 2],
  ['Placa da sala', '“onde estou?”, com o andar', 2],
  ['Foto da coleta', 'categoria e objetos: “onde tem tomada?”', 2],
  ['Bandeja do RU', 'itens do cardápio e tamanho da porção', 2],
  ['Moderação', 'regras + IA; a IA nunca remove sozinha', 3],
  ['Resumo das avaliações', '“o que falam daqui”', 3],
  ['Rosto borrado antes', 'a foto sai sem rostos e não fica guardada', 3],
  ['Telemetria por função', 'chamadas, falhas, p95 e tokens', 3],
];

export function cenaIA(p: Palco, centro: THREE.Vector3): Estacao {
  const g = new THREE.Group(); g.position.copy(centro); p.cena.add(g);
  g.add(base(30, COR.lilasS));
  // Núcleo: o Milton (marrom da aba) com anéis girando.
  const nucleo = new THREE.Group(); nucleo.position.y = 7; g.add(nucleo);
  const esfera = new THREE.Mesh(new THREE.SphereGeometry(3.4, 48, 32), material(COR.milton, {emissive: COR.milton, emissiveIntensity: .15}));
  esfera.castShadow = true; nucleo.add(esfera);
  const aneis = [COR.ipe, COR.lilas, COR.ceu].map((c, k) => {
    const a = new THREE.Mesh(new THREE.TorusGeometry(5 + k * 1.3, .12, 8, 96), material(c, {emissive: c, emissiveIntensity: .5}));
    a.rotation.set(Math.PI / 2 + k * .5, k * .7, 0); nucleo.add(a); return a;
 });
  const rn = rotulo('<b>Milton + IA</b><small>Gemini, RAG do G09, RUmo do G04</small>', 'r3d-no'); rn.position.y = 6.4; nucleo.add(rn);
  // Faíscas da marca (símbolo da IA) orbitando o núcleo.
  const faiscas = [COR.faisca, COR.kampi, 0x9b59c9].map((c, k) => { const f = faisca3d(c, 1.1 + (k === 0 ? .5 : 0)); nucleo.add(f); return f;});

  const CORES = [0, COR.ceu, COR.lilas, COR.salvia];
  const itens = FUNCOES_IA.map(([t, s, fam], k) => {
    const it = new THREE.Group();
    const placa = bloco(3.2, 3.2, 1, CORES[fam], .9); it.add(placa);
    const r = rotulo(`<b>${t}</b><small>${s}</small>`, 'r3d-cartao r3d-ia'); r.position.y = 2.8; it.add(r);
    g.add(it);
    const naFamilia = FUNCOES_IA.filter(([, , f]) => f === fam).findIndex(([n]) => n === t);
    const qtd = FUNCOES_IA.filter(([, , f]) => f === fam).length;
    // Cada família ocupa um setor de 120° da órbita.
    return {it, r, fam, k, fase: (fam - 1) * Math.PI * 2 / 3 + (naFamilia - (qtd - 1) / 2) * .34, palco: v(1 + (naFamilia % 2) * 8.4, 2.4 + (Math.ceil(qtd / 2) - 1 - Math.floor(naFamilia / 2)) * 4.6, 9), foco: 0};
 });
  // Raios de dados do núcleo até cada função.
  const raios = itens.map(({fam}) => {
    const geo = new THREE.BufferGeometry().setFromPoints([v(0, 0, 0), v(0, 0, 0)]);
    const l = new THREE.Line(geo, new THREE.LineBasicMaterial({color: CORES[fam], transparent: true, opacity: .6}));
    g.add(l); return l;
 });

  const NOMES_FAM = ['', 'Conversa', 'Visão', 'Cuidado'];
  const rotFam = [1, 2, 3].map((f) => { const r = rotulo(`<b>${NOMES_FAM[f]}</b>`, `r3d-zona r3d-fam r3d-fam-${f}`); g.add(r); return r;});
  let modo = 0;
  const tmp = new THREE.Vector3();
  p.aoQuadro((t, dt) => {
    esfera.scale.setScalar(1 + Math.sin(t * 2) * .03);
    rotFam.forEach((r, i) => {
      const a = i * Math.PI * 2 / 3 + t * .12;
      r.position.set(Math.cos(a) * 24, 1.4, Math.sin(a) * 24);
      r.element.classList.toggle('r3d-apagado', modo !== 0);
   });
    nucleo.position.z = seguir(nucleo.position.z, modo ? -14 : 0, dt, 2.5);
    nucleo.position.y = seguir(nucleo.position.y, modo ? 9 : 7, dt, 2.5);
    aneis.forEach((a, k) => { a.rotation.z = t * (.3 + k * .15) * (k % 2 ? -1 : 1);});
    faiscas.forEach((f, k) => {
      const a = t * (.7 + k * .2) + k * 2.1, r = 5.4 + k * 1.2;
      f.position.set(Math.cos(a) * r, Math.sin(a * 1.3) * 1.6 + 1, Math.sin(a) * r);
      f.rotation.set(0, -a, Math.sin(t * 2 + k) * .3); f.scale.setScalar(1 + Math.sin(t * 3 + k) * .12);
   });
    itens.forEach((d, i) => {
      d.foco = seguir(d.foco, modo && d.fam === modo ? 1 : 0, dt, 3);
      const dim = modo && d.fam !== modo ? 1 : 0;
      const a = d.fase + t * .12;
      const raio = 20 + (dim ? 4 : 0);
      const orbita = tmp.set(Math.cos(a) * raio, 5 + Math.sin(t * .8 + d.k) * 1.4 + (d.k % 3) * 1.6, Math.sin(a) * raio);
      d.it.position.lerpVectors(orbita, d.palco, d.foco);
      d.it.lookAt(p.camera.position);
      const s = seguir(d.it.scale.x, dim ? .4 : 1, dt, 3); d.it.scale.setScalar(s);
      d.r.element.classList.toggle('r3d-apagado', Boolean(dim) || !modo);
      const pos = raios[i].geometry.attributes.position as THREE.BufferAttribute;
      pos.setXYZ(0, 0, nucleo.position.y, nucleo.position.z); pos.setXYZ(1, d.it.position.x, d.it.position.y, d.it.position.z); pos.needsUpdate = true;
      (raios[i].material as THREE.LineBasicMaterial).opacity = dim ? .08 : .5;
   });
 });
  return {grupo: g, centro, passo(n) { modo = n;}};
}

/* ============================ GRUPO 04 · RUmo ============================ */

/** Estação do RUmo. Números da documentação do Grupo 04 (residencia-grupo-4/docs, Entregas 1 a 6).
    modo 0: fluxograma (o que cursar) · 1: LLM sozinho × RAG · 2: produção · 3: monitoramento · 4: recuperação e metas. */
export function cenaRumo(p: Palco, centro: THREE.Vector3): Estacao {
  const g = new THREE.Group(); g.position.copy(centro); p.cena.add(g);
  g.add(base(34, COR.perfil));
  let modo = 0;

  // 0 · Fluxograma ilustrativo: semestres em colunas, pré-requisitos como fluxos.
  const fluxoG = new THREE.Group(); g.add(fluxoG);
  const POR_SEM = [6, 6, 6, 6, 5, 5, 4, 3];
  const nos: THREE.Mesh[][] = [];
  POR_SEM.forEach((n, sm) => {
    const col: THREE.Mesh[] = [];
    for (let i = 0; i < n; i++) {
      const b = bloco(3.2, 1.2, 2, sm < 4 ? COR.salvia : sm === 4 ? COR.lilas : COR.inativo, .45);
      b.position.set((sm - 3.5) * 6.4, 1.2, (i - (n - 1) / 2) * 3.4); fluxoG.add(b); col.push(b);
   }
    const r = rotulo(`<b>${sm + 1}º</b>`, 'r3d-mini'); r.position.set((sm - 3.5) * 6.4, .8, ((n + 1) / 2) * 3.4 + 1); fluxoG.add(r);
    nos.push(col);
 });
  const flFluxo: ReturnType<typeof fluxo>[] = [];
  for (let sm = 0; sm < POR_SEM.length - 1; sm++) nos[sm].forEach((a, i) => {
    if ((i + sm) % 2) return;
    const b = nos[sm + 1][(i * 2 + sm) % nos[sm + 1].length];
    const f = fluxo(a.position.clone().add(v(1.6, .5, 0)), b.position.clone().add(v(-1.6, .5, 0)), sm < 4 ? COR.salviaS : COR.lilasS, {altura: 1.6, particulas: 2, velocidade: .4, espessura: .06});
    fluxoG.add(f.grupo); flFluxo.push(f);
 });
  const prato = new THREE.Group(); prato.position.set(0, 0, -16); fluxoG.add(prato);
  const disco = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4, .6, 48), material(0xffffff)); disco.position.y = 1; disco.castShadow = true; prato.add(disco);
  [COR.ipe, COR.terracota, COR.salvia, COR.rosa].forEach((c, k) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1.1, 16, 12), material(c)); m.position.set(Math.cos(k * 1.57) * 2, 1.6, Math.sin(k * 1.57) * 2); m.scale.y = .55; prato.add(m);});
  const rp = rotulo('<b>O que comer</b><small>cardápio, preço por grupo, alergênicos</small>', 'r3d-no'); rp.position.y = 5; prato.add(rp);
  const rf = rotulo('<b>O que cursar</b><small>pré-requisitos, oferta 2026.2, calendário</small>', 'r3d-no'); rf.position.set(0, 4.5, 13); fluxoG.add(rf);

  // 1 · LLM sozinho × RUmo (Entrega 3).
  const cmp = new THREE.Group(); g.add(cmp);
  const PARES: [string, number, number, string, string, boolean][] = [
    ['Alucinação numérica', .26, 0, '0,26', '0,00', true], ['Fidelidade (RAGAS)', 0, .97, '0,00', '0,97', false], ['Citação válida (ALCE)', 0, .92, '0,00', '0,92', false],
  ];
  PARES.forEach(([nome, a, b, ta, tb, ruim], k) => {
    const x = (k - 1) * 12;
    for (const [j, val, txt] of [[0, a, ta], [1, b, tb]] as [number, number, string][]) {
      const alt = Math.max(.25, val * 12);
      const m = bloco(3, alt, 3, j ? COR.salviaS : (ruim ? COR.rosa : COR.inativo), .4); m.geometry.translate(0, alt / 2, 0); m.position.set(x + (j ? 2 : -2), .6, 0); cmp.add(m);
      const r = rotulo(`<b>${txt}</b><small>${j ? 'RUmo' : 'LLM sozinho'}</small>`, `r3d-valor ${j ? 'r3d-bom' : ''}`); r.position.set(0, alt + 1.6, 0); m.add(r);
   }
    const t = rotulo(nome, 'r3d-legenda'); t.position.set(x, -.2, 4.2); cmp.add(t);
 });

  // 2 · Produção: VM com 3 containers, imagem em 2 camadas no GHCR e Watchtower puxando a nova.
  const prod = new THREE.Group(); g.add(prod);
  const vm = bloco(16, 1, 10, 0xdfe9ef, .6); vm.position.set(4, .9, 0); prod.add(vm);
  const rvm = rotulo('<b>VM Azure Standard_B2s_v2</b><small>2 vCPU, 8 GiB, Chile Central</small>', 'r3d-no'); rvm.position.set(4, 9, -5); prod.add(rvm);
  const CONT: [string, string, number, number][] = [['rumo-api', 'FastAPI, bge-m3, d1-omni', COR.perfil, -1], ['caddy', 'HTTPS automático', COR.ceuS, 5], ['watchtower', 'checa o GHCR a cada 120 s', COR.salviaS, 10.5]];
  CONT.forEach(([t, sub, c, x]) => { const b = bloco(4.4, 3, 4.4, c, .5); b.position.set(x, 2.9, 0); prod.add(b); const r = rotulo(`<b>${t}</b><small>${sub}</small>`, 'r3d-no'); r.position.set(x, 6, 2.2); prod.add(r);});
  const camadas = new THREE.Group(); camadas.position.set(-20, 0, 0); prod.add(camadas);
  const base1 = bloco(7, 2.6, 6, COR.lilasS, .5); base1.position.y = 1.9; camadas.add(base1);
  const app1 = bloco(7, 1.4, 6, COR.ipe, .5); app1.position.y = 4; camadas.add(app1);
  const rc = rotulo('<b>GHCR, 2 camadas</b><small>base: torch, ChromaDB, pesos, app: código e índice</small>', 'r3d-no'); rc.position.y = 7.4; camadas.add(rc);
  const rc2 = rotulo('<b>publicação: ~60 min → 2–3 min</b>', 'r3d-nota r3d-bom'); rc2.position.set(0, -.4, 5); camadas.add(rc2);
  const puxa = fluxo(v(-16, 4, 0), v(10.5, 4.6, -1), COR.salviaS, {altura: 6, particulas: 5});
  prod.add(puxa.grupo);

  // 3 · Monitoramento: logs JSON sem PII e traces no Databricks.
  const mon = new THREE.Group(); g.add(mon);
  const api = no('rumo-api', 'logs JSON, /saude, ?trace=true', COR.perfil, [6, 3, 5]); api.g.position.set(-14, .6, 0); mon.add(api.g);
  const dbx = no('Databricks, /Shared/rumo-rag', 'traces: busca, agentes, LLM, tokens', COR.ipeS, [8, 3, 6]); dbx.g.position.set(14, .6, -2); mon.add(dbx.g);
  const ci = no('/Shared/rumo-ci', 'p50/p95/p99, custo, avaliação online', COR.ipe, [6, 2.4, 4.6]); ci.g.position.set(14, .6, 12); mon.add(ci.g);
  const log = rotulo('<code>{"path": "/perguntar", "status_code": 200, "latencia_ms": 1439, "backend_efetivo": "openai", "degradado": false}</code><small>sem pergunta, sem perfil, sem token</small>', 'r3d-nota r3d-log'); log.position.set(-14, 9, 0); mon.add(log);
  const flMon = [fluxo(v(-10.5, 3, 0), v(9.5, 3.2, -2), COR.ipeS, {altura: 5, particulas: 6}), fluxo(v(14, 3.8, 1), v(14, 3, 10), COR.ipe, {altura: 3, particulas: 3})];
  for (const f of flMon) mon.add(f.grupo);

  // 4 · Recuperação (Entrega 2): Hit@1 e MRR de cada configuração, e as metas.
  const res = new THREE.Group(); g.add(res);
  const CFG: [string, number, number, number][] = [['BM25', .906, .932, COR.inativo], ['e5-base vetorial', .875, .932, COR.ceu], ['e5-base híbrida', .906, .944, COR.ceuS], ['bge-m3 vetorial', .969, .984, COR.lilas], ['bge-m3 híbrida (final)', .938, .969, COR.perfil]];
  const barrasRes = CFG.map(([n, h1, mrr, c], k) => {
    const alt = (h1 - .8) * 60;
    const b = bloco(3.6, alt, 3.6, c, .45); b.geometry.translate(0, alt / 2, 0); b.position.set((k - 2) * 7, .6, 0); res.add(b);
    const r = rotulo(`<b>${String(h1).replace('.', ',')}</b><small>Hit@1, MRR ${String(mrr).replace('.', ',')}</small>`, `r3d-valor r3d-mini2 ${k === 4 ? 'r3d-bom' : ''}`); r.position.set(0, alt + 1.6, 0); b.add(r);
    const l = rotulo(n, 'r3d-legenda'); l.position.set((k - 2) * 7, .2, 3.4); res.add(l);
    return b;
 });

  crescer(p, fluxoG, () => (modo === 0 ? 1 : 0));
  crescer(p, cmp, () => (modo === 1 ? 1 : 0));
  crescer(p, prod, () => (modo === 2 ? 1 : 0));
  crescer(p, mon, () => (modo === 3 ? 1 : 0));
  crescer(p, res, () => (modo === 4 ? 1 : 0));
  p.aoQuadro((t) => {
    for (const f of [...flFluxo, puxa, ...flMon]) f.quadro(t);
    nos[4].forEach((b, i) => { b.position.y = 1.2 + Math.max(0, Math.sin(t * 2 + i)) * .5;});
    prato.rotation.y = t * .3;
    app1.position.y = 4 + Math.max(0, Math.sin(t * 1.2)) * 1.4;
    barrasRes.forEach((b) => { b.rotation.y = 0;});
 });
  return {grupo: g, centro, passo(n) { modo = n;}};
}
