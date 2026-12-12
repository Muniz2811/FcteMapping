/* Cenas 3D da apresentação. Cada capítulo é uma "estação" no mesmo mundo creme do app;
   a câmera voa de uma para outra. Cada estação expõe `passo(n)` para animar o que está em foco.
   Conteúdo e números: só os do documento "apresentação gp 09.md".
   Partes: cenas/comum.ts (peças) e cenas/ia.ts (IA no app e RUmo). */
import * as THREE from 'three';
import {COR, Palco, bloco, fluxo, material, rotulo, seguir, simboloKampi} from './palco.ts';
import {dados} from '../shared/api.ts';
import {esc} from '../shared/texto.ts';
import {PASTEIS, base, crescer, esteira, no, v, type Estacao, type No} from './cenas/comum.ts';

export {tomada, type Estacao} from './cenas/comum.ts';
export {cenaIA, cenaRumo} from './cenas/ia.ts';

/* =================================== CAPA: o campus =================================== */

export async function cenaCampus(p: Palco): Promise<Estacao & {subir(v: number): void}> {
  const g = new THREE.Group();
  p.cena.add(g);
  const geo = await dados<{features: {geometry: {type: string; coordinates: number[][][] | number[][][][]}; properties: Record<string, unknown>}[]}>('campus.geojson');
  // Centro no miolo do campus (UAC, UED, RU, LDTEA); prédios soltos a mais de 400 m ficam de fora.
  const lon0 = -48.04494, lat0 = -15.98982, ESC = .3;
  const kx = 111320 * Math.cos(lat0 * Math.PI / 180), kz = 110540;
  const ponto = ([lon, lat]: number[]) => new THREE.Vector2((lon - lon0) * kx * ESC, (lat - lat0) * kz * ESC);
  const predios: {m: THREE.Mesh; atraso: number}[] = [];
  const rotulosPredios: THREE.Object3D[] = [];
  let i = 0;
  for (const f of geo.features) {
    if (f.properties.tipo !== 'predio') continue;
    const [lonA, latA] = (f.geometry.coordinates as unknown as number[]).flat(Infinity) as number[];
    if (Math.hypot((lonA - lon0) * 107000, (latA - lat0) * 110540) > 400) continue;
    const polis = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) as number[][][][];
    const altura = Math.max(4, Number(f.properties.altura) || 6) * ESC * 1.2;
    const cor = PASTEIS[i++ % PASTEIS.length];
    for (const poli of polis) {
      const forma = new THREE.Shape(poli[0].map(ponto));
      for (const furo of poli.slice(1)) forma.holes.push(new THREE.Path(furo.map(ponto)));
      const eg = new THREE.ExtrudeGeometry(forma, {depth: altura, bevelEnabled: true, bevelThickness: .12, bevelSize: .12, bevelSegments: 2});
      const m = new THREE.Mesh(eg, material(cor));
      m.rotation.x = -Math.PI / 2;
      m.castShadow = true; m.receiveShadow = true;
      g.add(m);
      eg.computeBoundingBox();
      const c = eg.boundingBox!.getCenter(new THREE.Vector3());
      predios.push({m, atraso: Math.hypot(c.x, c.y) / 60});
      const nome = String(f.properties.nome || f.properties.predio || '');
      if (/^(UAC|UED|LDTEA|MESP|Biblioteca|RU)/i.test(nome) && poli === polis[0]) {
        const r = rotulo(`<b>${esc(nome.split(' - ')[0].slice(0, 22))}</b>`, 'r3d-predio');
        r.position.set(c.x, altura + 1.4, -c.y);
        g.add(r); rotulosPredios.push(r);
     }
   }
 }
  // Caminhos: linhas finas da malha do campus (vias e calçadas do geojson).
  for (const f of geo.features) {
    if (f.geometry.type !== 'LineString') continue;
    const [lonL, latL] = (f.geometry.coordinates as unknown as number[][])[0];
    if (Math.hypot((lonL - lon0) * 107000, (latL - lat0) * 110540) > 350) continue;
    const pts = (f.geometry.coordinates as unknown as number[][]).map((c) => { const q = ponto(c); return new THREE.Vector3(q.x, .08, -q.y);});
    if (pts.length < 2) continue;
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({color: COR.borda})));
 }
  let alvo = 0, t0 = 0, relogio = 0;
  // Símbolo Kampi em 3D flutuando sobre o campus (capelo azul, faísca e risquinhos).
  let logo: THREE.Group | null = null;
  void simboloKampi(26).then((l) => { logo = l; l.position.set(2, 24, -22); g.add(l);}).catch(() => {});
  p.aoQuadro((t) => {
    relogio = t;
    if (logo) {
      logo.visible = Math.hypot(p.olhar.x, p.olhar.z) < 150;
      const k = alvo ? Math.min(1, Math.max(0, (t - t0 - 1.2) / 1.2)) : 0, e = 1 - Math.pow(1 - k, 3);
      logo.scale.setScalar(Math.max(.001, e));
      logo.position.y = 24 + Math.sin(t * 1.1) * 1.2 + (1 - e) * 14;
      logo.rotation.set(-.12, -.55 + Math.sin(t * .5) * .25, Math.sin(t * .7) * .04);
   }
    for (const {m, atraso} of predios) {
      const k = alvo ? Math.min(1, Math.max(0, (t - t0 - atraso) / .9)) : 0;
      const e = 1 - Math.pow(1 - k, 3);
      m.scale.z = Math.max(.001, e + Math.sin(k * Math.PI) * .12);
   }
    for (const r of rotulosPredios) r.visible = alvo > 0 && t - t0 > 1.6;
 });
  const est = {
    grupo: g, centro: v(0, 0, 0),
    passo() {},
    subir(x: number) { if (x && !alvo) t0 = relogio; alvo = x;},
 };
  return est;
}

/* ============================ 1. PROBLEMA E PROPOSTA ============================ */

export function cenaProblema(p: Palco, centro: THREE.Vector3): Estacao {
  const g = new THREE.Group(); g.position.copy(centro); p.cena.add(g);
  g.add(base(26, COR.ipeS));
  // Estudante no centro: uma pílula com a cor da aba Perfil.
  const aluno = new THREE.Group();
  const corpo = bloco(2.4, 4.2, 2.4, COR.perfil, 1.1); corpo.position.y = 2.7;
  const cabeca = new THREE.Mesh(new THREE.SphereGeometry(1.15, 32, 24), material(COR.ipe)); cabeca.position.y = 5.9; cabeca.castShadow = true;
  aluno.add(corpo, cabeca);
  const pergunta = rotulo('“onde fica o LEMA?”', 'r3d-balao'); pergunta.position.set(0, 8.4, 0); aluno.add(pergunta);
  g.add(aluno);

  // Documentos espalhados (páginas e PDFs) que orbitam desordenados e depois se organizam em índice.
  const NOMES = ['PDF da UnB', 'edital', 'página da FCTE', 'regimento', 'horário', 'DASU', 'SIGAA', 'portaria', 'calendário', 'biblioteca', 'RU', 'laboratórios'];
  const docs: {m: THREE.Group; fase: number; raio: number; alt: number; vel: number; i: number}[] = [];
  for (let i = 0; i < 36; i++) {
    const d = new THREE.Group();
    const folha = bloco(2.2, 2.9, .12, COR.superficie, .08);
    const faixa = bloco(2.2, .5, .14, PASTEIS[i % 6], .06); faixa.position.y = 1.2;
    d.add(folha, faixa);
    if (i < NOMES.length) { const r = rotulo(NOMES[i], 'r3d-doc'); r.position.y = -2; d.add(r);}
    g.add(d);
    docs.push({m: d, fase: Math.random() * Math.PI * 2, raio: 8 + Math.random() * 12, alt: 2 + Math.random() * 10, vel: .15 + Math.random() * .35, i});
 }
  // Barras LLM sozinho × RAG (Entrega 3, mesmas 15 perguntas).
  const comparacao = new THREE.Group(); comparacao.position.set(0, 0, 0); g.add(comparacao);
  const PARES: [string, number, number, string, string][] = [
    ['Perguntas respondíveis cobertas', 4 / 12, 12 / 12, '4/12', '12/12'],
    ['Fatos inventados', 3 / 3, 0, '3', '0'],
    ['Citações rastreáveis', 0, 16 / 16, '0/9', '16/16'],
  ];
  const barras: {m: THREE.Mesh; alvo: number}[] = [];
  PARES.forEach(([nome, a, b, ta, tb], k) => {
    const x = (k - 1) * 11;
    for (const [j, val, cor, txt] of [[0, a, COR.inativo, ta], [1, b, k === 1 ? COR.salviaS : COR.salviaS, tb]] as [number, number, number, string][]) {
      const alt = Math.max(.25, val * 12);
      const m = bloco(3, alt, 3, j === 1 ? cor : (k === 1 ? COR.rosa : COR.inativo), .4);
      m.geometry.translate(0, alt / 2, 0);
      m.position.set(x + (j ? 2 : -2), .6, 0);
      comparacao.add(m); barras.push({m, alvo: 1});
      const r = rotulo(`<b>${txt}</b><small>${j ? 'nosso RAG' : 'Gemini sozinho'}</small>`, `r3d-valor ${j ? 'r3d-bom' : ''}`);
      r.position.set(x + (j ? 2 : -2), alt + 2, 0); m.add(r); r.position.set(0, alt + 1.6, 0);
   }
    const t = rotulo(nome, 'r3d-legenda'); t.position.set(x, -.2, 4.2); comparacao.add(t);
 });
  // Metas registradas antes de medir: 5 pilares.
  const metas = new THREE.Group(); g.add(metas);
  const METAS: [string, string][] = [['Hit@5', '≥ 0,80'], ['Fundamentação', '≥ 0,95'], ['Rastreabilidade', '1,0'], ['Reconhecer ausência', '1,0'], ['Precisão dos trechos', '≥ 0,50']];
  METAS.forEach(([n, alvo], k) => {
    const a = Math.PI * .15 + k * Math.PI * .175, x = Math.cos(a) * 15 - 0, z = -Math.sin(a) * 9 + 4;
    const pil = bloco(3.2, 7, 3.2, PASTEIS[k], .6); pil.geometry.translate(0, 3.5, 0); pil.position.set(-x, .6, z);
    const r = rotulo(`<b>${n}</b><small>meta ${alvo}</small>`, 'r3d-meta'); r.position.set(0, 8.6, 0); pil.add(r);
    metas.add(pil);
 });

  let modo = 0;
  const visCmp = () => (modo === 2 ? 1 : 0), visMet = () => (modo === 3 ? 1 : 0);
  crescer(p, comparacao, visCmp, 'xyz', 4);
  crescer(p, metas, visMet, 'xyz', 4);
  let ordem = 0;
  p.aoQuadro((t, dt) => {
    ordem = seguir(ordem, modo >= 1 ? 1 : 0, dt, 2.2);
    const some = modo >= 2 ? 1 : 0;
    aluno.scale.setScalar(seguir(aluno.scale.x, some ? .0001 : 1, dt, 5));
    aluno.visible = aluno.scale.x > .01;
    for (const d of docs) {
      const a = d.fase + t * d.vel;
      const caos = v(Math.cos(a) * d.raio, d.alt + Math.sin(t * .9 + d.fase) * 1.2, Math.sin(a) * d.raio);
      // Índice: pilha organizada atrás do estudante (cada documento vira trecho com fonte).
      const col = d.i % 6, lin = Math.floor(d.i / 6);
      const pilha = v(9 + col * 2.6, 1.8 + lin * 3.2, -6);
      d.m.position.lerpVectors(caos, pilha, ordem);
      d.m.rotation.set((1 - ordem) * Math.sin(a * 2) * .8, (1 - ordem) * a, (1 - ordem) * Math.cos(a) * .5);
      const s = seguir(d.m.scale.x, some ? .0001 : 1, dt, 5); d.m.scale.setScalar(s); d.m.visible = s > .01;
   }
 });
  return {grupo: g, centro, passo(n) { modo = n;}};
}

/* ================================ 2. ARQUITETURA ================================ */

export function cenaArquitetura(p: Palco, centro: THREE.Vector3): Estacao {
  const g = new THREE.Group(); g.position.copy(centro); p.cena.add(g);

  // --- Visão geral em três faixas: comum (app), Grupo 09 e Grupo 04. Cada RAG fica sob uma
  // "tampa" que se abre no passo de detalhe; assim nada se sobrepõe na visão geral.
  const ilhas = new THREE.Group(); g.add(ilhas);
  const plataforma = (x0: number, x1: number, z0: number, z1: number, cor: number) => {
    const m = bloco(x1 - x0, .8, z1 - z0, cor, .8); m.position.set((x0 + x1) / 2, .4, (z0 + z1) / 2); ilhas.add(m); return m;
 };
  plataforma(-48, -22, -28, 20, 0xdde8f4);
  plataforma(-16, 54, -32, -2, 0xf6e1d2);
  plataforma(-16, 54, 6, 34, 0xece3f3);
  const zona = (html: string, classe: string, x: number, z: number) => { const r = rotulo(html, `r3d-zona ${classe}`); r.position.set(x, 1.2, z); ilhas.add(r); return r;};
  zona('<b>Comum aos dois grupos</b>', 'r3d-zona-comum', -35, 22);
  zona('<b>Grupo 09, RAG do campus</b>', 'r3d-zona-g09', -6, 0);
  zona('<b>Grupo 04, RUmo</b>', 'r3d-zona-g04', -8, 36);

  const app = no('App Kampi', 'PWA, mapa 3D, Milton', COR.kampi, [6, 3, 5]); app.g.position.set(-42, .8, -4);
  const orq = no('Backend do app', 'roteador, login, tokens', COR.milton, [5, 2.4, 4]); orq.g.position.set(-28, .8, -4);
  const supa = no('Supabase', 'banco e login', COR.salviaS, [4, 2, 4]); supa.g.position.set(-28, .8, -19);
  const iaApp = no('Gemini', 'fotos, moderação, dia', COR.lilas, [4, 2, 4]); iaApp.g.position.set(-28, .8, 11);
  const dbx = no('Databricks, MLflow', 'traces dos dois RAGs', COR.ipeS, [5, 2.2, 4]); dbx.g.position.set(64, .8, 2);
  const light = no('RAG light, Render', 'reserva do G09', COR.rosa, [4, 1.8, 3.4]); light.g.position.set(-8, .8, -40);
  for (const n of [app, orq, supa, iaApp, dbx, light]) ilhas.add(n.g);

  // Tampas: caixas fechadas com o resumo de cada RAG.
  const tampa = (x: number, z: number, l: number, pr: number, cor: number, html: string) => {
    const t = new THREE.Group(); t.position.set(x, 0, z);
    const caixa = bloco(l, 3.4, pr, cor, 1.2); caixa.position.y = 2.5; t.add(caixa);
    const r = rotulo(html, 'r3d-no r3d-tampa'); r.position.y = 6; t.add(r);
    ilhas.add(t); return t;
 };
  const tampa09 = tampa(19, -17, 68, 28, 0xf1c3a2, '<b>RAG do Grupo 09</b><small>VM Azure, busca híbrida, reranker, Gemini</small>');
  const tampa04 = tampa(19, 20, 68, 26, 0xd6c4e6, '<b>RAG do Grupo 04, RUmo</b><small>VM Azure, multiagente, Groq gpt-oss-20b</small>');

  // Por dentro do Grupo 09 (apresentação gp 09.md): pedido → Caddy → API → Pesquisador → busca → reranker → Redator → validação.
  const dentro09 = new THREE.Group(); ilhas.add(dentro09);
  const PIPE09: [string, string, number][] = [
    ['Caddy HTTPS', 'Bearer', COR.ceuS], ['API FastAPI', 'systemd', COR.terracota], ['Pesquisador', 'divide e reformula', COR.lilas],
    ['Busca híbrida', 'E5 + BM25, RRF', COR.ceu], ['Reranker', 'cross-encoder, 20', COR.salvia], ['Redator', 'cita cada afirmação', COR.lilas],
    ['Validação', 'confere as citações', COR.ipe],
  ];
  const nos09 = PIPE09.map(([t, s2, c], i) => { const n = no(t, s2, c, [4.6, 2, 3.6]); n.g.position.set(-10 + i * 10, .8, i % 2 ? -12 : -22); dentro09.add(n.g); return n;});
  const gem09 = no('Gemini 3.5 Flash-Lite', 'Pesquisador e Redator', COR.lilasS, [4.4, 2, 3.6]); gem09.g.position.set(25, .8, -30.5); dentro09.add(gem09.g);
  const chroma = no('Chroma', '453 trechos, 57 fontes', COR.terracotaS, [4.4, 2, 3.6]); chroma.g.position.set(25, .8, -4.5); dentro09.add(chroma.g);
  const fl09 = nos09.slice(1).map((_, i) => fluxo(nos09[i].g.position.clone().setY(2.6), nos09[i + 1].g.position.clone().setY(2.6), COR.terracota, {altura: 2, particulas: 3}));
  fl09.push(fluxo(v(25, 2.6, -28.5), v(10, 2.6, -14), COR.lilasS, {altura: 3, particulas: 2}), fluxo(v(25, 2.6, -28.5), v(40, 2.6, -14), COR.lilasS, {altura: 3, particulas: 2}),
    fluxo(v(25, 2.6, -6.5), v(20, 2.6, -20), COR.terracotaS, {altura: 2, particulas: 2}));
  for (const f of fl09) dentro09.add(f.grupo);

  // Por dentro do Grupo 04 (docs do RUmo, Entregas 4 e 6): Orquestrador → agentes em paralelo → validador → sintetizador.
  const dentro04 = new THREE.Group(); ilhas.add(dentro04);
  const n04 = (t: string, s2: string, c: number, x: number, z: number) => { const n = no(t, s2, c, [4.6, 2, 3.6]); n.g.position.set(x, .8, z); dentro04.add(n.g); return n;};
  const orq04 = n04('Orquestrador', 'd1-omni-600M decompõe', COR.perfil, -9, 20);
  const agRu = n04('Agente RU', 'cardápio, preços, alergênicos', COR.ru, 3, 12);
  const agFl = n04('Agente Fluxo', 'grafo, turmas, calendário', COR.eventos, 3, 28);
  const busca04 = n04('Busca híbrida', 'bge-m3 + BM25, RRF', COR.ceu, 16, 12);
  const ferr04 = n04('Ferramentas', 'consultas determinísticas', COR.salvia, 16, 28);
  const groq = n04('Groq gpt-oss-20b', 'redação com citação', COR.lilas, 29, 20);
  const valid04 = n04('Validador', 'sem LLM: valores e [n]', COR.ipe, 40, 12);
  const sint04 = n04('Sintetizador', 'junta as respostas', COR.perfil, 49, 28);
  const lig04: [No, No][] = [[orq04, agRu], [orq04, agFl], [agRu, busca04], [agFl, ferr04], [busca04, groq], [ferr04, groq], [groq, valid04], [valid04, sint04]];
  const fl04 = lig04.map(([a, b]) => fluxo(a.g.position.clone().setY(2.6), b.g.position.clone().setY(2.6), COR.perfil, {altura: 2, particulas: 3}));
  for (const f of fl04) dentro04.add(f.grupo);

  const ligacoes = [
    fluxo(v(-39, 3, -4), v(-30.5, 2.8, -4), COR.kampi, {altura: 2}),
    fluxo(v(-28, 2.8, -6), v(-28, 2.4, -17), COR.salviaS, {altura: 2, particulas: 3}),
    fluxo(v(-28, 2.8, -2), v(-28, 2.4, 9), COR.lilas, {altura: 2, particulas: 3}),
    fluxo(v(-25.5, 3, -6), v(-15, 3, -17), COR.terracota, {altura: 4, particulas: 6}),
    fluxo(v(-25.5, 3, -2), v(-15, 3, 20), COR.perfil, {altura: 4, particulas: 6}),
    fluxo(v(53, 3, -17), v(62, 2.6, 0), COR.ipeS, {altura: 3, particulas: 4}),
    fluxo(v(53, 3, 20), v(62, 2.6, 4), COR.ipeS, {altura: 3, particulas: 4}),
  ];
  const reserva = fluxo(v(-26, 2.8, -6), v(-10, 2.2, -38), COR.rosa, {altura: 4, particulas: 4});
  for (const f of [...ligacoes, reserva]) ilhas.add(f.grupo);
  // Pulso de uma pergunta atravessando o pipeline aberto.
  const pulso = new THREE.Mesh(new THREE.SphereGeometry(.9, 20, 14), material(COR.faisca, {emissive: COR.faisca, emissiveIntensity: .8}));
  ilhas.add(pulso);
  const caminho09 = new THREE.CatmullRomCurve3([v(-28, 3, -4), ...nos09.map((n) => n.g.position.clone().setY(4)), v(-28, 3, -4)]);
  const caminho04 = new THREE.CatmullRomCurve3([v(-28, 3, -4), ...[orq04, agRu, busca04, groq, valid04, sint04].map((n) => n.g.position.clone().setY(4)), v(-28, 3, -4)]);

  // --- Ingestão e consulta: duas esteiras ao fundo da estação.
  const ingestao = esteira(p, g, v(-22, .6, -42), [
    ['Fontes oficiais', '62 aprovadas', COR.ipe], ['Extração', 'página e seção', COR.rosa], ['Catálogo', '57 indexáveis', COR.salvia],
    ['Trechos', '453', COR.lilas], ['Embeddings E5', 'multilingual-e5-small', COR.ceu], ['Chroma', 'índice local', COR.terracota],
  ], 9, COR.ipeS);
  const consulta = esteira(p, g, v(-27, .6, -72), [
    ['Pergunta', 'POST /perguntar', COR.mapa], ['Pesquisador', 'Gemini divide e reformula', COR.lilas], ['Busca híbrida', 'E5 + BM25, RRF', COR.ceu],
    ['Reranker', '20 candidatos', COR.salvia], ['Redator', 'Gemini, citação por afirmação', COR.lilas], ['Validação', 'confere as citações', COR.ipe],
    ['Resposta', 'com fontes', COR.terracota],
  ], 9, COR.mapa);
  const pergLugar = rotulo('<b>Pergunta de lugar</b><small>“onde fica a I10” vai para o inventário do mapa</small>', 'r3d-nota'); pergLugar.position.set(-27, 7, -64); g.add(pergLugar);

  // --- Decisões medidas: cartões verticais que giram para mostrar a escolha.
  const decisoes = new THREE.Group(); decisoes.position.set(0, .6, -104); g.add(decisoes);
  const DEC: [string, string, number][] = [
    ['RAG, não LLM sozinho', '0 fatos inventados contra 3', COR.salviaS], ['Multiagente', 'recall de 69% para 85%', COR.lilasS],
    ['Reranker ligado', 'precisão era 28% sem ele', COR.ceuS], ['Reranker com 20', 'menor sem perder evidência', COR.salvia],
    ['Revisor desligado', '0 correções em 16 reais', COR.rosa], ['Grafo desligado', 'piorou o recall', COR.inativo],
    ['E5 small', 'cabe na VM de 4 GB', COR.ipe], ['Gemini por API', 'GPU custaria muito mais', COR.terracota],
  ];
  const cartoes = DEC.map(([t, s, c], k) => {
    const card = new THREE.Group();
    const placa = bloco(6.4, 4, .5, COR.superficie, .5); placa.position.y = 2.6;
    const tarja = bloco(6.4, .7, .6, c, .3); tarja.position.y = 4.3;
    const r = rotulo(`<b>${t}</b><small>${s}</small>`, 'r3d-cartao'); r.position.y = 2.6;
    card.add(placa, tarja, r);
    card.position.set((k % 4 - 1.5) * 8, (k < 4 ? 5.4 : 0), 0);
    decisoes.add(card); return card;
 });

  let modo = 0;
  // Só o diagrama do passo atual aparece (sem sobreposição entre as áreas da estação).
  crescer(p, ilhas, () => (modo === 0 || modo >= 4 ? 1 : 0));
  crescer(p, ingestao.g, () => (modo === 1 ? 1 : 0));
  crescer(p, consulta.g, () => (modo === 2 ? 1 : 0));
  crescer(p, pergLugar, () => (modo === 2 ? 1 : 0));
  crescer(p, decisoes, () => (modo === 3 ? 1 : 0));
  crescer(p, tampa09, () => (modo === 0 ? 1 : 0), 'xyz', 6);
  crescer(p, tampa04, () => (modo === 0 ? 1 : 0), 'xyz', 6);
  crescer(p, dentro09, () => (modo === 4 ? 1 : 0), 'xyz', 4);
  crescer(p, dentro04, () => (modo === 5 ? 1 : 0), 'xyz', 4);
  p.aoQuadro((t, dt) => {
    for (const f of [...ligacoes, reserva, ...fl09, ...fl04]) f.quadro(t);
    reserva.definir(modo === 0 ? .3 + .7 * (Math.sin(t * 1.4) > .3 ? 1 : 0) : .25);
    const cam = modo === 4 ? caminho09 : modo === 5 ? caminho04 : null;
    pulso.visible = Boolean(cam);
    if (cam) cam.getPoint((t * .09) % 1, pulso.position);
    cartoes.forEach((c, k) => {
      const alvo = modo === 3 ? 0 : Math.PI;
      c.rotation.y = seguir(c.rotation.y, alvo + (modo === 3 ? Math.sin(t * .8 + k) * .06 : 0), dt, 3 - k * .2);
   });
 });
  return {
    grupo: g, centro,
    passo(n) {
      modo = n;
      ingestao.ligar(n === 1 ? 1 : 0);
      consulta.ligar(n === 2 ? 1 : 0);
   },
 };
}

/* ================================ 3. DEMONSTRAÇÃO ================================ */

/** Fundo da demonstração: um "celular" gigante deitado no campus com halo. O app real fica no DOM por cima. */
export function cenaDemo(p: Palco, centro: THREE.Vector3): Estacao {
  const g = new THREE.Group(); g.position.copy(centro); p.cena.add(g);
  g.add(base(22, COR.mapa));
  const aneis: THREE.Mesh[] = [];
  for (let k = 0; k < 4; k++) {
    const a = new THREE.Mesh(new THREE.TorusGeometry(8 + k * 4, .1, 8, 96), material([COR.mapa, COR.ru, COR.eventos, COR.perfil][k], {emissive: [COR.mapa, COR.ru, COR.eventos, COR.perfil][k], emissiveIntensity: .4}));
    a.rotation.x = Math.PI / 2; a.position.y = 1; g.add(a); aneis.push(a);
 }
  p.aoQuadro((t) => aneis.forEach((a, k) => { a.position.y = 1 + ((t * .6 + k * .7) % 3) * 3; a.scale.setScalar(1 + Math.sin(t + k) * .03);}));
  return {grupo: g, centro, passo() {}};
}

/* =========================== 4. PRODUÇÃO, AUTOMAÇÃO E CUSTOS =========================== */

export function cenaProducao(p: Palco, centro: THREE.Vector3): Estacao {
  const g = new THREE.Group(); g.position.copy(centro); p.cena.add(g);
  g.add(base(30, COR.ceuS));
  // VM: um rack com o RAG dentro, Caddy na frente.
  const vm = new THREE.Group(); vm.position.set(10, .6, 0); g.add(vm);
  const gab = bloco(9, 9, 7, 0xdfe9ef, .8); gab.position.y = 4.5; vm.add(gab);
  for (let k = 0; k < 4; k++) { const gaveta = bloco(7.6, 1.4, .4, [COR.terracota, COR.lilas, COR.ceu, COR.salvia][k], .3); gaveta.position.set(0, 1.6 + k * 2, 3.6); vm.add(gaveta);}
  const rv = rotulo('<b>VM Azure, Standard_B2als_v2</b><small>2 vCPU, 4 GB, systemd atrás do Caddy</small>', 'r3d-no'); rv.position.y = 11.5; vm.add(rv);
  const rend = no('RAG light, Render', 'imagem Docker do perfil light', COR.rosa, [5, 2.6, 4]); rend.g.position.set(-12, .6, 6); g.add(rend.g);
  const dbx = no('Databricks', 'MLflow gerenciado', COR.ipeS, [5, 2.4, 4]); dbx.g.position.set(-10, .6, -9); g.add(dbx.g);

  // Esteira de CI/CD: um commit (cubo) passa pelos portões; se o /health falhar, volta pelo arco do rollback.
  const ci = new THREE.Group(); ci.position.set(-34, .6, -34); g.add(ci);
  const PORTOES: [string, number][] = [['Testes 3.12 e 3.13', COR.ceu], ['Catálogo × trechos × gabarito', COR.salvia], ['Portão da busca', COR.ipe], ['Imagem Docker', COR.lilas], ['Segredos e dependências', COR.rosa], ['CD, SSH restrito', COR.terracota], ['/health no commit novo', COR.salviaS], ['Smoke test, 5 perguntas', COR.mapa]];
  const esteiraBase = bloco(PORTOES.length * 8 + 6, .6, 4, COR.borda, .3); esteiraBase.position.set(PORTOES.length * 4 - 1, .3, 0); ci.add(esteiraBase);
  const portoes = PORTOES.map(([t, c], k) => {
    const arco = new THREE.Mesh(new THREE.TorusGeometry(2.8, .35, 12, 32, Math.PI), material(c, {emissive: c, emissiveIntensity: 0}));
    arco.position.set(k * 8 + 3, .6, 0); arco.castShadow = true; ci.add(arco);
    const r = rotulo(t, 'r3d-portao'); r.position.set(k * 8 + 3, 4.6, 0); ci.add(r);
    return arco;
 });
  const commit = bloco(1.6, 1.6, 1.6, COR.mapa, .3); ci.add(commit);
  const rc = rotulo('commit', 'r3d-mini'); rc.position.y = 1.8; commit.add(rc);
  const fimX = PORTOES.length * 8 + 2;
  const volta = new THREE.QuadraticBezierCurve3(v(fimX - 6, 1.6, 0), v(fimX - 14, 9, -6), v(fimX - 22, 1.6, 0));
  const tuboVolta = new THREE.Mesh(new THREE.TubeGeometry(volta, 40, .14, 8), material(COR.rosa, {transparent: true, opacity: .55}));
  ci.add(tuboVolta);
  const rRoll = rotulo('<b>rollback automático</b><small>volta sozinho para a versão anterior</small>', 'r3d-nota r3d-alerta'); rRoll.position.set(fimX - 14, 9.6, -6); ci.add(rRoll);

  // Custos: barras com a mesma escala (US$/mês).
  const custos = new THREE.Group(); custos.position.set(36, .6, -30); g.add(custos);
  const CUSTOS: [string, number, number, string][] = [['Nossa VM', 27, COR.salviaS, 'US$ 27/mês com tudo dentro'], ['Azure AI Search Basic', 74, COR.rosa, 'US$ 74/mês só a busca'], ['Gemini, mil perguntas', 1.18, COR.lilas, 'US$ 1,18, US$ 0,0012 por pergunta'], ['Render, Supabase, Databricks, Actions', 0, COR.inativo, 'US$ 0, planos gratuitos']];
  const barrasCusto = CUSTOS.map(([n, val, c, txt], k) => {
    const alt = Math.max(.2, val / 74 * 16);
    const b = bloco(4.4, alt, 4.4, c, .5); b.geometry.translate(0, alt / 2, 0); b.position.x = k * 7; custos.add(b);
    const r = rotulo(`<b>${n}</b><small>${txt}</small>`, 'r3d-valor'); r.position.set(k * 7, alt + 2.4, 0); custos.add(r);
    return b;
 });

  let modo = 0, ciclo = 0;
  const fl = [fluxo(v(-9, 3.2, 6), v(5, 5, 2), COR.rosa, {altura: 3, particulas: 3}), fluxo(v(6, 6, -2), v(-7.5, 3.2, -8), COR.ipeS, {altura: 5, particulas: 6})];
  for (const f of fl) g.add(f.grupo);
  p.aoQuadro((t, dt) => {
    for (const f of fl) f.quadro(t);
    // Commit atravessa os portões; no ciclo ímpar o /health falha e ele volta pelo arco.
    const dur = 9, k = ((t % dur) / dur);
    const novoCiclo = Math.floor(t / dur);
    if (novoCiclo !== ciclo) ciclo = novoCiclo;
    const falha = ciclo % 3 === 2;
    const parada = falha ? .78 : 1.02;
    if (k < parada) {
      commit.position.set(-2 + k / parada * (falha ? fimX - 6 + 2 : fimX + 2), 1.6, 0);
   } else {
      const u = Math.min(1, (k - parada) / (1 - parada));
      volta.getPoint(u, commit.position);
   }
    (commit.material as THREE.MeshStandardMaterial).color.setHex(falha && k >= parada ? COR.rosa : COR.mapa);
    portoes.forEach((pt, i) => {
      const x = i * 8 + 3, perto = Math.abs(commit.position.x - x) < 2.4 && commit.position.y < 3;
      const m = pt.material as THREE.MeshStandardMaterial;
      m.emissiveIntensity = seguir(m.emissiveIntensity, perto ? .7 : 0, dt, 8);
   });
    tuboVolta.visible = modo === 1;
    barrasCusto.forEach((b, i) => { b.scale.y = seguir(b.scale.y, modo === 2 ? 1 : .001, dt, 3 - i * .4);});
 });
  barrasCusto.forEach((b) => { b.scale.y = .001;});
  const deploy = new THREE.Group(); g.add(deploy); deploy.add(vm, rend.g, dbx.g, ...fl.map((f) => f.grupo));
  crescer(p, deploy, () => (modo === 0 ? 1 : 0));
  crescer(p, ci, () => (modo === 1 ? 1 : 0));
  crescer(p, custos, () => (modo === 2 ? 1 : 0));
  return {grupo: g, centro, passo(n) { modo = n;}};
}

/* ======================== 5. MONITORAMENTO, DRIFT E RETREINO ======================== */

export function cenaMonitoramento(p: Palco, centro: THREE.Vector3): Estacao {
  const g = new THREE.Group(); g.position.copy(centro); p.cena.add(g);
  g.add(base(28, COR.ipeS));
  // Traces: cada pergunta vira um cartão que sobe do RAG para o Databricks.
  const rag = no('RAG completo', 'cada pergunta é um trace', COR.terracota, [6, 3, 5]); rag.g.position.set(-14, .6, 6); g.add(rag.g);
  const dbx = no('Databricks, /Shared/fcte-campus-rag', 'passos, tempo, tokens, custo em US$', COR.ipeS, [8, 3, 6]); dbx.g.position.set(12, .6, -4); g.add(dbx.g);
  const rota = new THREE.QuadraticBezierCurve3(v(-14, 4, 6), v(-1, 14, 2), v(12, 4.5, -4));
  const traces = Array.from({length: 7}, (_, k) => {
    const c = new THREE.Group();
    const placa = bloco(2.6, 1.5, .2, COR.superficie, .1);
    const passos = [COR.ceu, COR.salvia, COR.lilas].map((cor, i) => { const s = bloco(.5 + i * .5, .22, .24, cor, .05); s.position.set(-.5 + i * .25, .35 - i * .35, .02); return s;});
    c.add(placa, ...passos); g.add(c); return {c, fase: k / 7};
 });
  const etiqueta = rotulo('<b>US$ 0,0012</b><small>por pergunta, ~2.500 tokens</small>', 'r3d-valor r3d-bom'); etiqueta.position.set(-1, 12.5, 2); g.add(etiqueta);

  // Latência: p50 · p95 · p99 do uso real.
  const lat = new THREE.Group(); lat.position.set(-30, .6, -30); g.add(lat);
  const LAT: [string, number][] = [['p50', 15], ['p95', 29.6], ['p99', 32.9]];
  const barrasLat = LAT.map(([n, s], k) => {
    const alt = s / 2.2;
    const b = bloco(4, alt, 4, [COR.salvia, COR.ipe, COR.terracota][k], .5); b.geometry.translate(0, alt / 2, 0); b.position.x = k * 7; lat.add(b);
    const r = rotulo(`<b>${String(s).replace('.', ',')} s</b><small>${n}</small>`, 'r3d-valor'); r.position.set(k * 7, alt + 2, 0); lat.add(r);
    return b;
 });

  // Alertas: um sino que balança e quatro gatilhos ao redor.
  const alertas = new THREE.Group(); alertas.position.set(4, .6, -34); g.add(alertas);
  const sino = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [2.6, .1], [2.3, .9], [1.7, 2.6], [1.4, 3.8], [.8, 4.5], [0, 4.7]].map(([x, y]) => new THREE.Vector2(x, y)), 48), material(COR.ipe));
  sino.position.y = 6; sino.castShadow = true; alertas.add(sino);
  const badalo = new THREE.Mesh(new THREE.SphereGeometry(.6, 16, 12), material(COR.ipeS)); badalo.position.y = 5.6; alertas.add(badalo);
  const GAT: [string, string][] = [['Saúde, a cada 30 min', 'RAG, RUmo e app; fecha sozinha'], ['Drift semanal', 'relatório com a métrica que desviou'], ['Portão de qualidade', 'CI vermelho, sem deploy'], ['Deploy', 'rollback se o /health não subir']];
  GAT.forEach(([t, s], k) => {
    const a = k / 4 * Math.PI * 2 + .4;
    const r = rotulo(`<b>${t}</b><small>${s}</small>`, 'r3d-cartao'); r.position.set(Math.cos(a) * 11, 4 + (k % 2) * 3, Math.sin(a) * 6); alertas.add(r);
 });
  const issue = rotulo('<b>issue automática no GitHub</b><small>notifica a equipe</small>', 'r3d-nota r3d-alerta'); issue.position.set(0, 12.5, 0); alertas.add(issue);

  // Drift: fita da métrica semanal contra o limite (semana atual × média das 4 anteriores).
  const drift = new THREE.Group(); drift.position.set(36, .6, -32); g.add(drift);
  const SEM = [.92, .9, .93, .91, .92, .9, .89, .74];
  const limite = bloco(30, .08, 8, COR.rosa, .02);
  limite.position.set(10.5, (.91 - .1) * 12, 0); (limite.material as THREE.MeshStandardMaterial).transparent = true; (limite.material as THREE.MeshStandardMaterial).opacity = .35; drift.add(limite);
  const rl = rotulo('<b>limite</b><small>queda > 0,10</small>', 'r3d-mini r3d-alerta'); rl.position.set(26, (.91 - .1) * 12 + 1.2, 0); drift.add(rl);
  const pontosDrift = SEM.map((y, k) => v(k * 3, y * 12, 0));
  const curvaDrift = new THREE.CatmullRomCurve3(pontosDrift);
  const fita = new THREE.Mesh(new THREE.TubeGeometry(curvaDrift, 120, .28, 10), material(COR.salviaS));
  drift.add(fita);
  const bolasDrift = pontosDrift.map((pt, k) => { const b = new THREE.Mesh(new THREE.SphereGeometry(.6, 20, 14), material(k === SEM.length - 1 ? COR.rosa : COR.salviaS)); b.position.copy(pt); drift.add(b); return b;});
  const rd = rotulo('<b>semana atual</b><small>rastreabilidade caiu: alerta</small>', 'r3d-nota r3d-alerta'); rd.position.copy(pontosDrift.at(-1)!).add(v(0, 3, 0)); drift.add(rd);
  const TIPOS = rotulo('<b>qualidade</b> queda > 0,10, <b>p95</b> alta > 50%, <b>tokens e custo</b> alta > 50%', 'r3d-legenda'); TIPOS.position.set(10.5, -1, 5); drift.add(TIPOS);

  // Retreino: ciclo de 4 passos (o que fazer quando houver dados).
  const ret = new THREE.Group(); ret.position.set(-44, .6, -72); g.add(ret);
  const RET: [string, string, number][] = [['1, Coletar', 'traces + marcação útil/não', COR.ceu], ['2, Ampliar', 'perguntas sintéticas, teste separado', COR.lilas], ['3, Treinar', 'ajustar o E5-small', COR.salvia], ['4, Só publicar se passar', 'experimento, portão, avaliação online', COR.ipe]];
  const anel = new THREE.Mesh(new THREE.TorusGeometry(10, .16, 8, 120), material(COR.borda)); anel.rotation.x = Math.PI / 2; anel.position.y = 1.4; ret.add(anel);
  const nosRet = RET.map(([t, s, c], k) => {
    const a = k / 4 * Math.PI * 2 - Math.PI / 2;
    const n = no(t, s, c, [4.6, 2, 4.6]); n.g.position.set(Math.cos(a) * 10, 0, Math.sin(a) * 10); ret.add(n.g); return n;
 });
  const corredor = new THREE.Mesh(new THREE.SphereGeometry(.7, 20, 14), material(COR.mapa, {emissive: COR.mapa, emissiveIntensity: .6})); ret.add(corredor);
  const hoje = rotulo('<b>Hoje: o que envelhece é a base</b><small>fonte com validade, reindexa no deploy, portão do CI, modelos com revisão fixa</small>', 'r3d-nota'); hoje.position.set(0, 9, 0); ret.add(hoje);

  let modo = 0;
  barrasLat.forEach((b) => { b.scale.y = .001;});
  p.aoQuadro((t, dt) => {
    for (const {c, fase} of traces) {
      const u = (t * .22 + fase) % 1;
      rota.getPoint(u, c.position); c.rotation.y = t * .5 + fase * 6; c.scale.setScalar(Math.sin(u * Math.PI) * 1.1 + .1);
   }
    barrasLat.forEach((b, i) => { b.scale.y = seguir(b.scale.y, modo === 1 ? 1 : .001, dt, 3 - i * .5);});
    const bal = modo === 2 ? Math.sin(t * 7) * .35 : Math.sin(t * 1.5) * .04;
    sino.rotation.z = bal; badalo.position.x = -Math.sin(bal) * 1.2;
    const u = (t * .12) % 1, a = u * Math.PI * 2 - Math.PI / 2;
    corredor.position.set(Math.cos(a) * 10, 1.4, Math.sin(a) * 10);
    nosRet.forEach((n, k) => n.ligar(modo === 4 ? Math.max(0, 1 - Math.abs(((u * 4 - k + 4.5) % 4) - .5) * 1.5) : 0));
    // Fita do drift: cresce da esquerda para a direita quando entra em foco.
    const alvoFita = modo === 3 ? 1 : 0;
    fita.scale.x = seguir(fita.scale.x, alvoFita || .001, dt, 2);
    bolasDrift.forEach((b, k) => { b.visible = fita.scale.x > k / SEM.length;});
    rd.visible = modo === 3 && fita.scale.x > .95;
 });
  fita.scale.x = .001;
  const tracesG = new THREE.Group(); g.add(tracesG); tracesG.add(rag.g, dbx.g, etiqueta, ...traces.map((x) => x.c));
  crescer(p, tracesG, () => (modo === 0 ? 1 : 0));
  crescer(p, lat, () => (modo === 1 ? 1 : 0));
  crescer(p, alertas, () => (modo === 2 ? 1 : 0));
  crescer(p, drift, () => (modo === 3 ? 1 : 0));
  crescer(p, ret, () => (modo === 4 ? 1 : 0));
  return {grupo: g, centro, passo(n) { modo = n;}};
}

/* ============================ 6. AVALIAÇÃO E RESULTADOS ============================ */

export function cenaResultados(p: Palco, centro: THREE.Vector3): Estacao {
  const g = new THREE.Group(); g.position.copy(centro); p.cena.add(g);
  g.add(base(30, COR.salviaS));
  // Grade do experimento do reranker: braço (linhas) × candidatos (colunas); altura = evidências /32.
  const grade = new THREE.Group(); grade.position.set(-12, .6, -6); g.add(grade);
  const BRACOS: [string, number, [number, number][]][] = [
    ['Multiagente + 3/subconsulta (produção)', COR.terracota, [[25, 7.0], [25, 6.3], [24, 6.8], [24, 2.6]]],
    ['Multiagente simples', COR.lilas, [[24, 7.1], [24, 4.7], [24, 3.6], [24, 2.4]]],
    ['Convencional (light)', COR.ceu, [[20, 5.7], [19, 2.5], [18, 1.6], [18, 1.2]]],
    ['Multiagente + grafo', COR.inativo, [[24, 9.7], [24, 6.8], [24, 6.0], [24, 5.0]]],
  ];
  const CAND = [30, 20, 15, 10];
  const barras: {b: THREE.Mesh; atraso: number}[] = [];
  BRACOS.forEach(([nome, cor, vals], i) => {
    const rn = rotulo(`<b>${nome}</b>`, 'r3d-legenda r3d-esq'); rn.position.set(-4, .2, (3 - i) * 6); grade.add(rn);
    vals.forEach(([ev, s], j) => {
      const alt = (ev - 14) * .7;
      const b = bloco(3.4, alt, 3.4, cor, .45); b.geometry.translate(0, alt / 2, 0); b.position.set(j * 6, 0, (3 - i) * 6); grade.add(b);
      const r = rotulo(`<b>${ev}/32</b><small>${String(s).replace('.', ',')} s</small>`, `r3d-valor r3d-mini2 ${i === 0 && j === 1 ? 'r3d-bom' : ''}`); r.position.set(0, alt + 1.6, 0); b.add(r);
      barras.push({b, atraso: (i + j) * .12});
   });
 });
  CAND.forEach((c, j) => { const r = rotulo(`<b>${c}</b><small>candidatos</small>`, 'r3d-legenda'); r.position.set(j * 6, .2, 22.6); grade.add(r);});
  const halo = new THREE.Mesh(new THREE.TorusGeometry(3.4, .22, 10, 64), material(COR.salviaS, {emissive: COR.salviaS, emissiveIntensity: .8}));
  halo.rotation.x = Math.PI / 2; halo.position.set(6, 9.4, 18); grade.add(halo);

  // Metas × resultados: 5 pilares, 4 verdes e 1 rosa (virou o reranker).
  const metas = new THREE.Group(); metas.position.set(46, .6, -2); g.add(metas);
  const MR: [string, string, boolean][] = [['Hit@5', '12/12, 88% multiagente', true], ['Fundamentação', '46/46 fatos', true], ['Rastreabilidade', '16/16, 1,0 online', true], ['Ausência', '3/3', true], ['Precisão dos trechos', '28% antes do reranker', false]];
  const pilares = MR.map(([n, r, ok], k) => {
    const pil = bloco(3.2, ok ? 6 : 2.6, 3.2, ok ? COR.salvia : COR.rosa, .6);
    pil.geometry.translate(0, ok ? 3 : 1.3, 0); pil.position.set((k % 3) * 6 - 6, 0, Math.floor(k / 3) * 7);
    const lb = rotulo(`<span class="r3d-selo ${ok ? 'ok' : 'nao'}">${ok ? '✓' : '✗'}</span><b>${n}</b><small>${r}</small>`, 'r3d-meta'); lb.position.y = (ok ? 6 : 2.6) + 2.2; pil.add(lb);
    metas.add(pil); return pil;
 });
  const revisor = rotulo('<b>Revisor: 0 correções</b><small>16 perguntas reais, custava 1 a 9 s</small>', 'r3d-nota'); revisor.position.set(10, 12, 6); g.add(revisor);

  let modo = 0, t0 = 0, rel = 0;
  barras.forEach(({b}) => { b.scale.y = .001;});
  pilares.forEach((pl) => { pl.scale.y = .001;});
  p.aoQuadro((t, dt) => {
    rel = t;
    barras.forEach(({b, atraso}) => { const alvo = modo >= 0 && t - t0 > atraso ? 1 : .001; b.scale.y = seguir(b.scale.y, alvo, dt, 3);});
    halo.visible = modo === 1;
    halo.position.y = 9.4 + Math.sin(t * 2) * .4; halo.rotation.z = t;
    pilares.forEach((pl, k) => { pl.scale.y = seguir(pl.scale.y, modo >= 2 ? 1 : .001, dt, 3 - k * .3);});
    revisor.visible = modo === 1;
 });
  crescer(p, grade, () => (modo <= 1 ? 1 : 0));
  crescer(p, metas, () => (modo === 2 ? 1 : 0));
  return {grupo: g, centro, passo(n) { if (n !== modo && n === 0) t0 = rel; modo = n;}};
}
