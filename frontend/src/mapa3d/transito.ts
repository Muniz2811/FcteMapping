/* Trânsito do mapa 3D: carros na rodovia (duas faixas por pista, no sentido do tráfego), nas
   vias do campus e no viaduto (ida e volta), e os ônibus do BRT no corredor de concreto do
   canteiro central: amarelos e articulados (carro da frente + sanfona + carro de trás, que
   dobra nas curvas), parando no terminal. Rotas vindas do construir.worker.ts
   (transito-rotas.ts). Cada faixa anda numa velocidade só, então ninguém atravessa ninguém.
   Com "movimento reduzido" ficam parados onde estão. */
import * as THREE from 'three';
import {alturaEm} from './relevo.ts';
import {CORES_CARRO, geometriaCarro} from './carro.ts';
import {contornar} from './contorno.ts';
import {TIPO_ROTA} from './transito-rotas.ts';

type V3 = THREE.Vector3;
interface Rota {pts: V3[]; s: number[]; total: number}
interface Veiculo {rota: Rota; faixa: number; s: number; vel: number; ida: boolean; ping: boolean; cor: number}
interface Onibus {rota: Rota; faixa: number; s: number; ida: boolean; espera: number; parou: boolean}

const CORES = CORES_CARRO;
const AMARELO_BRT = '#f2b705';
const COMP_FRENTE = 12, COMP_TRAS = 6.6, JUNTA = 1.2;   // BRT articulado: ~18,6 m
const VEL_ONIBUS = 12, ESPERA_TERMINAL = 8, FAIXA_BRT = 5;

function rota(pts: V3[]): Rota {
  const s = [0];
  for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + pts[i].distanceTo(pts[i - 1]));
  return {pts, s, total: s.at(-1)!};
}

/** Ponto e direção na distância `d` da rota, deslocado `lado` metros para a direita do sentido. */
function ponto(r: Rota, d: number, lado: number, ida: boolean, saida: V3, dir: V3) {
  const dd = Math.max(0, Math.min(r.total, ida ? d : r.total - d));
  let lo = 0, hi = r.s.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (r.s[m] <= dd) lo = m; else hi = m; }
  const a = r.pts[lo], b = r.pts[hi], seg = r.s[hi] - r.s[lo] || 1;
  saida.lerpVectors(a, b, (dd - r.s[lo]) / seg);
  dir.subVectors(b, a).normalize();
  if (!ida) dir.negate();
  // direita do sentido (x leste, z sul): (-dz, dx)
  const nx = -dir.z, nz = dir.x, l = Math.hypot(nx, nz) || 1;
  saida.x += (nx / l) * lado; saida.z += (nz / l) * lado;
}

/* (08/12) Ônibus do BRT com mais detalhe (antes eram duas caixas amarelas): saia escura,
   faixa azul, janelas com colunas, para-brisa, letreiro aceso, faróis e lanternas, portas do
   lado direito, teto claro com o ar-condicionado e rodas com calota. Uma geometria por parte do
   articulado, com a cor em cada vértice: continua uma chamada de desenho por parte. */
type Peca = [THREE.BufferGeometry, string];
function pintada(partes: Peca[]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], cor: number[] = [];
  const c = new THREE.Color();
  for (const [g0, hex] of partes) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    c.set(hex);
    pos.push(...g.getAttribute('position').array); nor.push(...g.getAttribute('normal').array);
    for (let i = 0; i < g.getAttribute('position').count; i++) cor.push(c.r, c.g, c.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
  return g;
}
const bx = (l: number, a: number, c: number, x: number, y: number, z: number) => new THREE.BoxGeometry(l, a, c).translate(x, y, z);
function roda(x: number, z: number): Peca[] {
  // caixa de roda escura rente à lateral, pneu e calota saltando um pouco para fora: lidos de longe
  const lado = Math.sign(x), r = .5;
  const arco = new THREE.BoxGeometry(.04, 1.0, 1.3).translate(lado * 1.295, .62, z);
  const pneu = new THREE.CylinderGeometry(r, r, .2, 16).rotateZ(Math.PI / 2).translate(lado * 1.25, r, z);
  const calota = new THREE.CylinderGeometry(.24, .24, .04, 10).rotateZ(Math.PI / 2).translate(lado * 1.36, r, z);
  return [[arco, '#16171a'], [pneu, '#222326'], [calota, '#b9bec4']];
}
/** Um vagão do BRT, frente para +z. `cabine`: tem para-brisa, letreiro e faróis; senão, a traseira. */
function geometriaOnibus(L: number, cabine: boolean): THREE.BufferGeometry {
  const W = 2.55, meio = L / 2;
  const p: Peca[] = [
    [bx(W, .55, L, 0, .62, 0), '#3b4047'],                    // saia
    [bx(W, 2.15, L, 0, 1.97, 0), AMARELO_BRT],                // carroceria
    [bx(W + .03, .26, L - .2, 0, 1.08, 0), '#1e5aa8'],        // faixa azul
    [bx(W + .05, .95, L - 1.4, 0, 2.28, cabine ? -.4 : .1), '#22303c'],   // janelas (os dois lados)
    [bx(W - .15, .14, L - .3, 0, 3.1, 0), '#ece8de'],         // teto
  ];
  // colunas entre as janelas
  for (let z = -meio + 1.3; z < meio - (cabine ? 1.6 : .9); z += 1.55) p.push([bx(W + .08, .95, .14, 0, 2.28, z), AMARELO_BRT]);
  // portas do lado direito (x+), vidro escuro com moldura
  const portas = cabine ? [meio - 1.6, -1.2] : [0];
  for (const z of portas) { p.push([bx(.06, 2.1, 1.25, W / 2 + .02, 1.65, z), '#55606b']); p.push([bx(.08, 1.5, .5, W / 2 + .03, 1.9, z - .3), '#22303c'], [bx(.08, 1.5, .5, W / 2 + .03, 1.9, z + .3), '#22303c']); }
  if (cabine) {
    p.push([bx(2.0, .45, 2.4, 0, 3.38, 1.2), '#c9c6bd']);          // ar-condicionado
    p.push([bx(W - .2, 1.55, .08, 0, 2.05, meio + .02), '#2b3d4e']);   // para-brisa
    p.push([bx(1.9, .34, .08, 0, 2.95, meio + .04), '#141414'], [bx(1.5, .16, .1, 0, 2.95, meio + .05), '#ffb21a']);   // letreiro aceso
    p.push([bx(W + .04, .34, .16, 0, .7, meio + .04), '#2a2d31']);     // para-choque
    for (const x of [-.85, .85]) p.push([bx(.42, .2, .08, x, 1.02, meio + .04), '#fff2bf']);   // faróis
    for (const x of [-1.34, 1.34]) p.push([bx(.08, .5, .3, x, 2.35, meio - .1), '#2a2d31']);  // retrovisores
    p.push(...roda(-1.12, meio - 2.3), ...roda(1.12, meio - 2.3), ...roda(-1.12, -meio + 2.4), ...roda(1.12, -meio + 2.4));
  } else {
    p.push([bx(W - .3, 1.0, .08, 0, 2.3, -meio - .02), '#22303c']);   // vidro de trás
    p.push([bx(W + .04, .34, .16, 0, .7, -meio - .04), '#2a2d31']);
    for (const x of [-.95, .95]) p.push([bx(.32, .42, .08, x, 1.2, -meio - .04), '#c8302c']);   // lanternas
    p.push(...roda(-1.12, -meio + 1.7), ...roda(1.12, -meio + 1.7));
  }
  return pintada(p);
}
export function criarTransito(cena: THREE.Scene, rotasF?: Float32Array, corredorF?: Float32Array, gradiente?: THREE.Texture, estacionados?: Float32Array) {
  // Carros parados na beira das vias (chao.geojson): uma faixa que passa por cima de algum fica sem trânsito.
  const parados: [number, number][] = [];
  for (let i = 0; estacionados && i < estacionados.length; i += 3) parados.push([estacionados[i], estacionados[i + 1]]);
  const tp = new THREE.Vector3(), td = new THREE.Vector3();
  const faixaLivre = (r: Rota, lado: number, ida: boolean) => {
    for (let d = 0; d <= r.total; d += 2) {
      ponto(r, d, lado, ida, tp, td);
      for (const [x, z] of parados) if (Math.abs(x - tp.x) < 3.2 && Math.abs(z - tp.z) < 3.2) return false;
    }
    return true;
  };
  const toon = (cor: string) => new THREE.MeshToonMaterial({color: cor, gradientMap: gradiente});
  const rotas: {tipo: number; r: Rota}[] = [];
  for (let i = 0; rotasF && i < rotasF.length;) {
    const n = rotasF[i], tipo = rotasF[i + 1], pts: V3[] = [];
    for (let k = 0; k < n; k++) {
      const x = rotasF[i + 2 + k * 3], z = rotasF[i + 4 + k * 3];
      pts.push(new THREE.Vector3(x, rotasF[i + 3 + k * 3] + alturaEm(x, z), z));
    }
    i += 2 + n * 3;
    if (n > 1) rotas.push({tipo, r: rota(pts)});
  }

  // Carros: espaçamento por faixa; a mesma velocidade na faixa inteira.
  const carros: Veiculo[] = [];
  let cor = 0;
  for (const {tipo, r} of rotas) {
    // Rodovia: fluxo forte, duas faixas no mesmo sentido. Viaduto: um carro por mão de vez em quando.
    // Dentro do campus o movimento é bem menor: só as vias longas, um carro por mão, e nunca numa
    // faixa com carro estacionado em cima.
    if (tipo === TIPO_ROTA.via && r.total < 200) continue;
    const faixas = tipo === TIPO_ROTA.rodovia
      ? [{lado: -1.8, vel: 19, ida: true, gap: 70}, {lado: 1.8, vel: 15, ida: true, gap: 55}]
      : tipo === TIPO_ROTA.viaduto
        ? [{lado: 1.7, vel: 10, ida: true, gap: 160}, {lado: 1.7, vel: 10, ida: false, gap: 160}]
        : [{lado: 1.7, vel: 7, ida: true, gap: Infinity}, {lado: 1.7, vel: 7, ida: false, gap: Infinity}];
    for (const f of faixas) {
      if (tipo !== TIPO_ROTA.rodovia && !faixaLivre(r, f.lado, f.ida)) continue;
      const n = Math.max(1, Math.round(r.total / f.gap));
      const passo = r.total / n, inicio = Math.random() * passo;
      for (let k = 0; k < n; k++) {
        carros.push({rota: r, faixa: f.lado, s: (inicio + k * passo) % r.total, vel: f.vel, ida: f.ida, ping: tipo !== TIPO_ROTA.rodovia, cor: (cor++ * 7) % CORES.length});
      }
    }
  }

  // Ônibus do BRT no eixo do corredor.
  const onibus: Onibus[] = [];
  let terminal = -1, corredor: Rota | null = null;
  if (corredorF && corredorF.length > 5) {
    terminal = corredorF[0];
    const pts: V3[] = [];
    for (let i = 1; i < corredorF.length; i += 2) pts.push(new THREE.Vector3(corredorF[i], .1 + alturaEm(corredorF[i], corredorF[i + 1]), corredorF[i + 1]));
    corredor = rota(pts);
    const r = corredor;
    // dois por sentido, em pontos opostos do corredor
    for (const ida of [true, false]) for (const f of [.15, .65]) onibus.push({rota: r, faixa: FAIXA_BRT, s: r.total * (ida ? f : f + .1), ida, espera: 0, parou: false});
  }

  // Malhas
  // mesmo modelo dos estacionados (carro.ts): frente para +z, que o lookAt aponta no sentido do tráfego
  const matCarro = toon('#ffffff');
  matCarro.vertexColors = true;
  const mCarros = new THREE.InstancedMesh(geometriaCarro(), matCarro, Math.max(1, carros.length));
  carros.forEach((c, i) => mCarros.setColorAt(i, new THREE.Color(CORES[c.cor])));
  mCarros.count = carros.length;
  /* (13/12) Nada que anda projeta sombra: o mapa de sombras do campus só é redesenhado quando o sol muda
     (cena.ts, shadowMap.autoUpdate = false), então a sombra do carro e do ônibus ficava congelada para trás. */
  mCarros.castShadow = false;
  // BRT articulado: vagão da frente com cabine, vagão de trás e a sanfona (geometriaOnibus)
  const nO = Math.max(1, onibus.length);
  const matOnibus = toon('#ffffff');
  matOnibus.vertexColors = true;
  const mFrente = new THREE.InstancedMesh(geometriaOnibus(COMP_FRENTE, true), matOnibus, nO), mTras = new THREE.InstancedMesh(geometriaOnibus(COMP_TRAS, false), matOnibus, nO);
  const sanfona: Peca[] = [];
  for (let k = 0; k < 5; k++) sanfona.push([bx(2.3 - (k % 2) * .12, 2.5, JUNTA / 5, 0, 1.75, -JUNTA / 2 + (k + .5) * JUNTA / 5), k % 2 ? '#2b2e33' : '#3a3d42']);
  const mSanfona = new THREE.InstancedMesh(pintada(sanfona), matOnibus, nO);
  for (const m of [mFrente, mTras, mSanfona]) { m.count = onibus.length; m.castShadow = false; }
  /* (13/12) As instâncias andam pela cidade toda: o corte pela esfera da geometria (na origem) tirava o ônibus
     da tela enquanto a sombra, que a luz desenha à parte, continuava passando sozinha. */
  for (const m of [mCarros, mFrente, mTras, mSanfona]) m.frustumCulled = false;
  cena.add(mCarros, mFrente, mTras, mSanfona);
  // contorno 2.5D, como nos prédios e nos estacionados
  contornar(mCarros, {px: 1.2, maximo: .18});
  for (const m of [mFrente, mTras]) contornar(m, {px: 1.2, maximo: .25});

  const o = new THREE.Object3D(), p = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Vector3(), alvo = new THREE.Vector3();
  const pousar = (m: THREE.InstancedMesh, i: number, pos: V3, dir: V3, escala = 1) => {
    o.position.copy(pos);
    o.scale.setScalar(Math.max(.001, escala));
    o.lookAt(alvo.copy(pos).add(dir));
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  };

  function desenhar() {
    // via e viaduto: o carro aparece e some aos poucos nas pontas da rota (sem pular)
    carros.forEach((c, i) => {
      ponto(c.rota, c.s, c.faixa, c.ida, p, d);
      pousar(mCarros, i, p, d, c.ping ? Math.min(1, c.s / 8, (c.rota.total - c.s) / 8) : 1);
    });
    /* (13/12) O ônibus pisa no chão do ponto onde está (na faixa, 5 m ao lado do eixo): a altura só dos
       pontos do eixo, interpolada em reta, o enterrava onde o terreno faz barriga, e só a sombra passava. */
    const noChao = (v: V3) => { v.y = .1 + alturaEm(v.x, v.z); return v; };
    onibus.forEach((b, i) => {
      // frente: o centro fica meia carroceria atrás do nariz; o de trás segue o caminho (dobra na curva)
      const nariz = b.s;
      ponto(b.rota, nariz - COMP_FRENTE / 2, b.faixa, b.ida, p, d); noChao(p);
      ponto(b.rota, nariz, b.faixa, b.ida, q, alvo); noChao(q); d.subVectors(q, p).normalize();
      pousar(mFrente, i, p, d);
      const junta = nariz - COMP_FRENTE - JUNTA / 2;
      ponto(b.rota, junta, b.faixa, b.ida, p, d); noChao(p); pousar(mSanfona, i, p, d);
      ponto(b.rota, junta - JUNTA / 2 - COMP_TRAS / 2, b.faixa, b.ida, p, d); noChao(p);
      ponto(b.rota, junta, b.faixa, b.ida, q, alvo); noChao(q); d.subVectors(q, p).normalize();
      pousar(mTras, i, p, d);
    });
    for (const m of [mCarros, mFrente, mTras, mSanfona]) m.instanceMatrix.needsUpdate = true;
  }
  desenhar();

  return {
    ativos: () => carros.length + onibus.length > 0,
    atualizar(dt: number, parado: boolean) {
      if (parado || !dt) return;
      const t = Math.min(dt, .1);
      for (const c of carros) {
        c.s += c.vel * t;
        // no fim da rota recomeça do início, na mesma mão (não cai em cima de quem vem na outra)
        if (c.s > c.rota.total) c.s -= c.rota.total;
      }
      for (const b of onibus) {
        if (b.espera > 0) { b.espera -= t; continue; }
        const antes = b.s;
        b.s += VEL_ONIBUS * t;
        // para no terminal (o nariz na ponta da plataforma, no sentido em que vem)
        const parada = terminal < 0 ? -1 : (b.ida ? terminal + 40 : b.rota.total - terminal + 40);
        if (!b.parou && parada > 0 && antes < parada && b.s >= parada) { b.s = parada; b.espera = ESPERA_TERMINAL; b.parou = true; }
        if (b.s > b.rota.total + COMP_FRENTE + COMP_TRAS) { b.s = 0; b.parou = false; }
      }
      desenhar();
    },
  };
}
