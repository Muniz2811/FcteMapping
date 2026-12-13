/* Cenas 3D da apresentação do Grupo 04. Cada capítulo é uma "estação" (peças no estilo do mapa: blocos
   retos, toon e contorno marrom, sobre maquetes) em cima da cor sólida do capítulo; a câmera voa de uma
   para outra e cada estação expõe `passo(n)` para animar o que está em foco.
   Partes: cenas/comum.ts (peças), cenas/campus.ts (o mapa), cenas/ia.ts (IA no app e RUmo). */
import * as THREE from 'three';
import {COR, SERIE, Palco, bloco, fluxo, material, rotulo, seguir} from './palco.ts';
import {base, crescer, esteira, no, v, type Estacao, type No} from './cenas/comum.ts';

export {tomada, type Estacao} from './cenas/comum.ts';
export {cenaIA, cenaRumo} from './cenas/ia.ts';
export {cenaCampus} from './cenas/campus.ts';

/* ============================ 1. PROBLEMA E PROPOSTA ============================ */

export function cenaProblema(p: Palco, centro: THREE.Vector3): Estacao {
  const g = new THREE.Group(); g.position.copy(centro); p.cena.add(g);
  g.add(base(24));
  // Estudante no centro: corpo na cor do Perfil, cabeça na faísca.
  const aluno = new THREE.Group();
  const corpo = bloco(2.4, 4.2, 2.4, COR.perfil); corpo.position.y = 2.1;
  const cabeca = new THREE.Mesh(new THREE.SphereGeometry(1.15, 32, 24), material(COR.faisca)); cabeca.position.y = 5.4; cabeca.castShadow = true;
  aluno.add(corpo, cabeca);
  const pergunta = rotulo('“o que tem no RU hoje?”', 'r3d-balao'); pergunta.position.set(0, 8.6, 0); aluno.add(pergunta);
  g.add(aluno);

  // Documentos espalhados (PDFs e páginas) orbitam desordenados; na proposta entram todos no app.
  // Só alguns têm nome, na órbita de fora: as etiquetas não se atropelam nem caem no estudante.
  const NOMES = ['cardápio em PDF', 'SIGAA', 'fluxograma', 'página da FCTE', 'calendário', 'preços do RU'];
  const docs: {m: THREE.Group; fase: number; raio: number; alt: number; vel: number}[] = [];
  for (let i = 0; i < 30; i++) {
    const d = new THREE.Group();
    const folha = bloco(2.2, 2.9, .12, COR.papel);
    const faixa = bloco(2.2, .5, .16, SERIE[i % SERIE.length]); faixa.position.y = 1.2;
    d.add(folha, faixa);
    const nomeado = i % 5 === 0;
    if (nomeado) { const r = rotulo(NOMES[i / 5], 'r3d-doc'); r.position.y = -2.1; d.add(r); }
    g.add(d);
    docs.push({m: d, fase: (i / 30) * Math.PI * 2, raio: nomeado ? 17 : 8 + (i % 4) * 2.6, alt: 3 + (i % 6) * 1.6, vel: .1 + (i % 3) * .05});
  }
  // Proposta: o celular do app, com as cores das cinco abas embaixo.
  const celular = new THREE.Group(); celular.position.set(9, 0, -4); g.add(celular);
  const caixa = bloco(6, 11, .9, COR.papel); caixa.position.y = 6; celular.add(caixa);
  [COR.mapa, COR.ru, COR.faisca, COR.eventos, COR.perfil].forEach((c, k) => {
    const aba = bloco(.9, .9, .3, c); aba.position.set(-2.2 + k * 1.1, 1.3, .5); celular.add(aba);
  });
  const tela = bloco(5, 7.6, .2, COR.mapaClaro); tela.position.set(0, 6.6, .5); celular.add(tela);
  const r = rotulo('<b>Kampi</b><small>mapa, semana, RU, eventos, Milton</small>', 'r3d-no'); r.position.y = 13.6; celular.add(r);

  let modo = 0;
  crescer(p, celular, () => (modo === 1 ? 1 : 0));
  let ordem = 0;
  p.aoQuadro((t, dt) => {
    ordem = seguir(ordem, modo === 1 ? 1 : 0, dt, 2);
    for (const d of docs) {
      const a = d.fase + t * d.vel;
      const caos = v(Math.cos(a) * d.raio, d.alt + Math.sin(t * .9 + d.fase) * 1.2, Math.sin(a) * d.raio * .7);
      d.m.position.lerpVectors(caos, v(9, 6, -4), ordem);   // tudo entra no celular
      d.m.rotation.set((1 - ordem) * Math.sin(a * 2) * .6, (1 - ordem) * a, (1 - ordem) * Math.cos(a) * .4);
      d.m.scale.setScalar(Math.max(.001, 1 - ordem));
      d.m.visible = d.m.scale.x > .02;
    }
    aluno.position.x = seguir(aluno.position.x, modo === 1 ? -6 : 0, dt, 2);
  });
  return {grupo: g, centro, passo(n) { modo = n; }};
}

/* ================================ 2. ARQUITETURA ================================ */

/** modo 0: visão geral · 1: ingestão do RUmo · 2: da pergunta à resposta · 3: decisões · 4: a API do RUmo. */
export function cenaArquitetura(p: Palco, centro: THREE.Vector3): Estacao {
  const g = new THREE.Group(); g.position.copy(centro); p.cena.add(g);

  // --- Visão geral: o app à esquerda, o RUmo à direita (com a tampa fechada).
  const geral = new THREE.Group(); g.add(geral);
  const placa = (x0: number, x1: number, z0: number, z1: number, cor: number) => {
    const m = bloco(x1 - x0, .6, z1 - z0, cor); m.position.set((x0 + x1) / 2, .3, (z0 + z1) / 2); geral.add(m); return m;
  };
  placa(-66, -12, -34, 32, COR.mapaClaro);
  placa(-6, 58, -10, 34, COR.ruClaro);
  const zona = (html: string, classe: string, x: number, z: number) => { const r = rotulo(html, `r3d-zona ${classe}`); r.position.set(x, 1, z); geral.add(r); };
  zona('<b>App Kampi</b>', 'r3d-zona-app', -30, 38);
  zona('<b>RUmo, Grupo 04</b>', 'r3d-zona-rumo', 26, 37);

  const app = no('App (PWA)', 'mapa, semana, Milton', COR.mapa, [6, 3, 5]); app.g.position.set(-58, .6, -6);
  const back = no('Backend do app', 'roteador e redação', COR.milton, [5, 2.4, 4]); back.g.position.set(-20, .6, -6);
  const supa = no('Supabase', 'login e dados', COR.bom, [4, 2, 4]); supa.g.position.set(-20, .6, -27);
  const gem = no('Gemini', 'fotos, moderação, dia', COR.faisca, [4, 2, 4]); gem.g.position.set(-58, .6, 14);
  const g09 = no('API do Grupo 09', 'cedida: serviços e grade', COR.inativo, [4, 1.8, 3.6]); g09.g.position.set(-20, .6, 14);
  const dbx = no('Databricks', 'traces do RUmo', COR.faisca, [5, 2.2, 4]); dbx.g.position.set(68, .6, 12);
  for (const n of [app, back, supa, gem, g09, dbx]) geral.add(n.g);
  const tampa = new THREE.Group(); tampa.position.set(26, 0, 12); geral.add(tampa);
  const caixa = bloco(56, 3.4, 36, COR.ru); caixa.position.y = 2.3; tampa.add(caixa);
  const rt = rotulo('<b>API e RAG do RUmo</b><small>VM Azure, multiagente, Groq gpt-oss-20b</small>', 'r3d-no r3d-tampa'); rt.position.y = 6.4; tampa.add(rt);
  const ligacoes = [
    fluxo(v(-55, 2.8, -6), v(-22.5, 2.6, -6), COR.mapa, {altura: 2}),
    fluxo(v(-20, 2.6, -8), v(-20, 2.4, -25), COR.bom, {altura: 2, particulas: 3}),
    fluxo(v(-22, 2.6, -4), v(-56, 2.4, 12), COR.faisca, {altura: 2, particulas: 3}),
    fluxo(v(-20, 2.6, -4), v(-20, 2.2, 12), COR.inativo, {altura: 2, particulas: 3}),
    fluxo(v(-17.5, 2.8, -6), v(-2, 3, 10), COR.ru, {altura: 4, particulas: 6}),
    fluxo(v(54, 3, 12), v(65, 2.6, 12), COR.faisca, {altura: 3, particulas: 4}),
  ];
  for (const f of ligacoes) geral.add(f.grupo);

  // --- Por dentro do RUmo (Entregas 4 e 6): Orquestrador → agentes em paralelo → validador → sintetizador.
  const dentro = new THREE.Group(); g.add(dentro);
  const n04 = (t: string, s: string, c: number, x: number, z: number) => { const n = no(t, s, c, [4.6, 2, 3.6]); n.g.position.set(x, .6, z); dentro.add(n.g); return n; };
  const orq = n04('Orquestrador', 'd1-omni-600M decompõe', COR.perfil, 0, 12);
  const agRu = n04('Agente RU', 'cardápio, preços, alergênicos', COR.ru, 13, 1);
  const agFl = n04('Agente Fluxo', 'grafo, turmas, calendário', COR.eventos, 13, 25);
  const busca = n04('Busca híbrida', 'bge-m3 + BM25, RRF', COR.mapa, 27, 1);
  const ferr = n04('Ferramentas', 'consultas determinísticas', COR.bom, 27, 25);
  const groq = n04('Groq gpt-oss-20b', 'redação com citação', COR.faisca, 40, 13);
  const valid = n04('Validador', 'sem LLM: valores e [n]', COR.milton, 52, 1);
  const sint = n04('Sintetizador', 'junta as respostas', COR.perfil, 52, 25);
  const lig: [No, No][] = [[orq, agRu], [orq, agFl], [agRu, busca], [agFl, ferr], [busca, groq], [ferr, groq], [groq, valid], [valid, sint]];
  const flDentro = lig.map(([a, b]) => fluxo(a.g.position.clone().setY(2.4), b.g.position.clone().setY(2.4), COR.ru, {altura: 2, particulas: 3}));
  for (const f of flDentro) dentro.add(f.grupo);
  const pulso = new THREE.Mesh(new THREE.SphereGeometry(.9, 20, 14), material(COR.faisca, {emissive: COR.faisca, emissiveIntensity: .8}));
  dentro.add(pulso);
  const caminho = new THREE.CatmullRomCurve3([orq, agRu, busca, groq, valid, sint].map((n) => n.g.position.clone().setY(4)));

  // --- A API do RUmo: o container no meio e as rotas em leque na frente.
  const api = new THREE.Group(); api.position.set(30, 0, 4); g.add(api);
  const conteiner = no('rumo-api', 'FastAPI na VM Azure', COR.ru, [7, 4, 6]); api.add(conteiner.g);
  const ROTAS: [string, string, number][] = [
    ['POST /perguntar', 'com ?trace=true', COR.faisca], ['GET /grafo', 'pré-requisitos', COR.eventos], ['GET /turmas', 'oferta do semestre', COR.eventos],
    ['GET /precos', 'tabela do RU', COR.ru], ['POST /minha-semana', 'semana e alertas', COR.perfil], ['GET /saude', 'modelo e cardápio', COR.bom],
  ];
  const fl = ROTAS.map(([t, s, c], k) => {
    const a = Math.PI * (.12 + k * .152), x = -Math.cos(a) * 22, z = Math.sin(a) * 15 + 2;
    const n = no(t, s, c, [3, 1.2, 3]); n.g.position.set(x, 0, z); api.add(n.g);
    const f = fluxo(v(0, 3, 0), v(x, 1.8, z), c, {altura: 3, particulas: 3}); api.add(f.grupo); return f;
  });

  // --- Ingestão: esteira do catálogo ao índice.
  const ingestao = esteira(p, g, v(-2, .6, -44), [
    ['Catálogo', '58 fontes, 56 indexadas', COR.faisca], ['Extração', 'PDF, HTML e tabelas', COR.ru], ['Chunking', '2.001 trechos', COR.eventos],
    ['bge-m3', '1.024 dimensões', COR.mapa], ['ChromaDB + BM25', 'fusão RRF, k = 60', COR.perfil],
  ], 11, COR.ru);

  // --- Decisões: cartões que giram para mostrar a escolha.
  const decisoes = new THREE.Group(); decisoes.position.set(0, .6, -104); g.add(decisoes);
  const DEC: [string, string, number][] = [
    ['bge-m3', 'Hit@1 0,969 contra 0,875', COR.mapa], ['Busca híbrida', 'BM25 acerta datas e códigos', COR.eventos], ['Grafo curricular', 'pré-requisitos em cascata', COR.perfil],
    ['Validador sem LLM', 'sem latência, sem alucinar', COR.milton], ['gpt-oss-20b na Groq', '1,4–1,9 s por resposta', COR.faisca], ['VM Azure', 'sem partida a frio', COR.ru],
  ];
  const cartoes = DEC.map(([t, s, c], k) => {
    const card = new THREE.Group();
    const corpo = bloco(7.4, 4, .5, COR.papel); corpo.position.y = 2.6;
    const tarja = bloco(7.4, .7, .6, c); tarja.position.y = 4.3;
    const r = rotulo(`<b>${t}</b><small>${s}</small>`, 'r3d-cartao'); r.position.y = 2.4;
    card.add(corpo, tarja, r);
    card.position.set((k % 3 - 1) * 10, k < 3 ? 5.6 : 0, 0);
    decisoes.add(card); return card;
  });

  let modo = 0;
  // Só o diagrama do passo atual aparece: nada se sobrepõe.
  crescer(p, geral, () => (modo === 0 ? 1 : 0));
  crescer(p, tampa, () => (modo === 0 ? 1 : 0), 'xyz', 6);
  crescer(p, dentro, () => (modo === 2 ? 1 : 0), 'xyz', 4);
  crescer(p, api, () => (modo === 4 ? 1 : 0));
  crescer(p, ingestao.g, () => (modo === 1 ? 1 : 0));
  crescer(p, decisoes, () => (modo === 3 ? 1 : 0));
  p.aoQuadro((t, dt) => {
    for (const f of [...ligacoes, ...flDentro, ...fl]) f.quadro(t);
    pulso.visible = modo === 2;
    if (modo === 2) caminho.getPoint((t * .12) % 1, pulso.position);
    conteiner.ligar(modo === 4 ? .5 + .5 * Math.sin(t * 2) : 0);
    cartoes.forEach((c, k) => {
      c.rotation.y = seguir(c.rotation.y, modo === 3 ? Math.sin(t * .8 + k) * .06 : Math.PI, dt, 3 - k * .2);
    });
  });
  return {grupo: g, centro, passo(n) { modo = n; ingestao.ligar(n === 1 ? 1 : 0); }};
}

/* ================================ 3. DEMONSTRAÇÃO ================================ */

/** Fundo da demonstração: anéis nas cores das abas sobem atrás do celular (o app real fica no DOM por cima). */
export function cenaDemo(p: Palco, centro: THREE.Vector3): Estacao {
  const g = new THREE.Group(); g.position.copy(centro); p.cena.add(g);
  const cores = [COR.mapa, COR.ru, COR.eventos, COR.perfil, COR.faisca];
  const aneis = cores.map((c, k) => {
    const a = new THREE.Mesh(new THREE.TorusGeometry(9 + k * 4, .35, 10, 96), material(c));
    a.rotation.x = Math.PI / 2; g.add(a); return a;
  });
  p.aoQuadro((t) => aneis.forEach((a, k) => { a.position.y = 1 + ((t * .5 + k * .6) % 3) * 3; }));
  return {grupo: g, centro, passo() {}};
}
