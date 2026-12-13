/* Relevo do chão no mapa 3D (scripts/relevo.py: Copernicus GLO-30, sem prédios, viaduto e
   copas; patamar plano sob cada prédio). Lê os blocos z15 (≈4,8 m por pixel, codificação
   terrarium) e responde a altura do chão em qualquer ponto, em metros, relativa ao centro do
   campus: o campus fica perto de 0 e o cerrado a sudoeste desce. Fora da área coberta vale a
   borda mais próxima. Sem os blocos (offline no primeiro acesso), tudo fica plano (0).

   Quem posiciona algo no chão soma alturaEm(x, z); a geometria fixa do worker é levantada de
   uma vez por relevarGeometria (com triângulos do chão subdivididos para seguir o terreno). */
import * as THREE from 'three';
import {paraLngLat, type LngLat} from './geo.ts';
import {CENTRO} from './borda.ts';
import {blocoDeRelevo, dados} from '../shared/api.ts';

const Z = 15;
// Exagero leve: o campus desce ~10 m em 500 m, quase invisível em vista de cima sem ele.
const EXAGERO = 1.6;

type Grade = {dados: Float32Array; largura: number; altura: number; x0: number; y0: number};
let grade: Grade | null = null;
let base = 0;

function pixelMundo([lon, lat]: LngLat): [number, number] {
  const n = 2 ** Z * 256;
  const s = Math.sin((lat * Math.PI) / 180);
  return [((lon + 180) / 360) * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n];
}

function amostra(px: number, py: number): number {
  if (!grade) return 0;
  const {dados, largura, altura, x0, y0} = grade;
  const x = Math.min(largura - 1.001, Math.max(0, px - x0 - .5));
  const y = Math.min(altura - 1.001, Math.max(0, py - y0 - .5));
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
  const k = j * largura + i;
  const a = dados[k], b = dados[k + 1], c = dados[k + largura], d = dados[k + largura + 1];
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
}

/** Altura do chão (m) no ponto local (x leste, z sul), relativa ao centro do campus. */
export function alturaEm(x: number, z: number): number {
  if (!grade) return 0;
  const [px, py] = pixelMundo(paraLngLat(x, z));
  return (amostra(px, py) - base) * EXAGERO;
}

async function bloco(x: number, y: number): Promise<ImageData | null> {
  try {
    const img = await createImageBitmap(await blocoDeRelevo(Z, x, y), {colorSpaceConversion: 'none', premultiplyAlpha: 'none'});
    const tela = new OffscreenCanvas(img.width, img.height);
    const ctx = tela.getContext('2d', {willReadFrequently: true})!;
    ctx.drawImage(img, 0, 0);
    return ctx.getImageData(0, 0, img.width, img.height);
  } catch { return null; }
}

/** Baixa os blocos que cobrem a caixa do relevo (info.json). Chame antes de montar a cena. */
export async function carregarRelevo(): Promise<void> {
  try {
    const info = await dados<{caixa: [number, number, number, number]}>('relevo/info.json');
    const [o, s, l, n] = info.caixa;
    const [ax, ay] = pixelMundo([o, n]), [bx, by] = pixelMundo([l, s]);
    const tx0 = Math.floor(ax / 256), tx1 = Math.floor(bx / 256), ty0 = Math.floor(ay / 256), ty1 = Math.floor(by / 256);
    const largura = (tx1 - tx0 + 1) * 256, altura = (ty1 - ty0 + 1) * 256;
    const alturas = new Float32Array(largura * altura);
    const pedidos: Promise<void>[] = [];
    for (let tx = tx0; tx <= tx1; tx++) for (let ty = ty0; ty <= ty1; ty++) {
      pedidos.push(bloco(tx, ty).then((im) => {
        if (!im) throw new Error(`bloco ${tx}/${ty}`);
        const ox = (tx - tx0) * 256, oy = (ty - ty0) * 256;
        for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) {
          const p = (j * 256 + i) * 4, d = im.data;
          alturas[(oy + j) * largura + ox + i] = d[p] * 256 + d[p + 1] + d[p + 2] / 256 - 32768;
        }
      }));
    }
    await Promise.all(pedidos);
    grade = {dados: alturas, largura, altura, x0: tx0 * 256, y0: ty0 * 256};
    base = amostra(...pixelMundo(CENTRO));
  } catch (e) {
    grade = null;
    console.warn('relevo indisponível; mapa plano', e);
  }
}

/* Um triângulo é dividido quando o terreno se afasta de algum lado dele mais que DESVIO (m); lado maior que
   SEM_CONFERIR divide sempre (só o meio não diz tudo). No plano ficam triângulos grandes, e o mapa segue leve. */
const DESVIO = .06, SEM_CONFERIR = 24;

/** Divide triângulos com lado maior que `maximo` (m) para o chão acompanhar o relevo. (12/12) Vai até o fim:
    parava em 7 rodadas e o gramado ficava em placas de até 146 m, metros acima do terreno nos vales (os
    carros e a rua de terra atrás da UED apareciam enterrados). */
function subdividir(g: THREE.BufferGeometry, maximo: number): THREE.BufferGeometry {
  if (!g.index) return g;
  const nomes = Object.keys(g.attributes);
  const attrs = nomes.map((n) => g.attributes[n] as THREE.BufferAttribute);
  const vals: number[][] = attrs.map((a) => Array.from(a.array as ArrayLike<number>));
  const pos = vals[nomes.indexOf('position')];
  const meio = new Map<string, number>();
  const pontoMedio = (a: number, b: number): number => {
    const chave = a < b ? `${a}_${b}` : `${b}_${a}`;
    let m = meio.get(chave);
    if (m !== undefined) return m;
    m = pos.length / 3;
    attrs.forEach((at, k) => {
      const t = at.itemSize, v = vals[k];
      for (let c = 0; c < t; c++) v.push((v[a * t + c] + v[b * t + c]) / 2);
    });
    meio.set(chave, m);
    return m;
  };
  const lado = (a: number, b: number) => Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 2] - pos[b * 3 + 2]);
  /** O terreno se afasta deste lado (de tamanho L)? */
  const longe = (a: number, b: number, L: number): boolean => {
    if (L <= maximo || L > SEM_CONFERIR) return L > maximo;
    const ax = pos[a * 3], az = pos[a * 3 + 2], bx = pos[b * 3], bz = pos[b * 3 + 2];
    return Math.abs(alturaEm((ax + bx) / 2, (az + bz) / 2) - (alturaEm(ax, az) + alturaEm(bx, bz)) / 2) > DESVIO;
  };
  let tri = Array.from(g.index.array as ArrayLike<number>);
  for (;;) {
    const novo: number[] = [];
    let mudou = false;
    for (let i = 0; i < tri.length; i += 3) {
      const a = tri[i], b = tri[i + 1], c = tri[i + 2];
      const ab = lado(a, b), bc = lado(b, c), ca = lado(c, a), m = Math.max(ab, bc, ca);
      if (!longe(a, b, ab) && !longe(b, c, bc) && !longe(c, a, ca)) { novo.push(a, b, c); continue; }
      mudou = true;
      // divide só o lado maior (não deixa triângulos finos demais)
      if (m === ab) { const d = pontoMedio(a, b); novo.push(a, d, c, d, b, c); }
      else if (m === bc) { const d = pontoMedio(b, c); novo.push(a, b, d, a, d, c); }
      else { const d = pontoMedio(c, a); novo.push(a, b, d, d, b, c); }
    }
    tri = novo;
    if (!mudou) break;
  }
  const saida = new THREE.BufferGeometry();
  attrs.forEach((at, k) => saida.setAttribute(nomes[k], new THREE.BufferAttribute(new Float32Array(vals[k]), at.itemSize)));
  const n = pos.length / 3;
  saida.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(tri, 1) : new THREE.Uint16BufferAttribute(tri, 1));
  return saida;
}

/** Levanta cada vértice pela altura do chão onde ele está (geometria em coordenadas do mundo).
    Com `maximo`, subdivide antes (para chão e marcas, que são polígonos grandes). Com `camadas`,
    ordena os triângulos pelo nível original (grama .06, asfalto .09, calçada .12): ver chaoEmCamadas. */
export function relevarGeometria(g: THREE.BufferGeometry, maximo = 0, camadas = false): THREE.BufferGeometry {
  if (!grade) return g;
  const r = maximo > 0 ? subdividir(g, maximo) : g;
  const p = r.getAttribute('position') as THREE.BufferAttribute;
  if (camadas) {
    const niveis = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) niveis[i] = p.getY(i);
    ordenarPorCamada(r, niveis);
  }
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + alturaEm(p.getX(i), p.getZ(i)));
  p.needsUpdate = true;
  r.computeBoundingSphere();
  r.computeBoundingBox();
  return r;
}

/** Linhas de contorno (pares de pontos): as que correm rente ao chão (até 0,6 m) e são longas são
    divididas em pedaços de até `maximo` m antes de subir, para não cortarem o terreno em linha reta
    (no plano, a grama escondia o contorno das bases baixas; no relevo, ele aparecia por cima). */
export function relevarLinhas(pos: Float32Array, maximo = 6): {pos: Float32Array; indice: Uint32Array} {
  // indice[v]: onde o vértice v da entrada começa na saída (as faixas de cada prédio, que escondem o
  // contorno quando o mapa interno abre, contam vértices); indice[total] é o novo total.
  const total = pos.length / 3, indice = new Uint32Array(total + 1);
  if (!grade) { for (let v = 0; v <= total; v++) indice[v] = v; return {pos, indice}; }
  const saida: number[] = [];
  for (let i = 0; i + 5 < pos.length; i += 6) {
    indice[i / 3] = saida.length / 3;
    const ax = pos[i], ay = pos[i + 1], az = pos[i + 2], bx = pos[i + 3], by = pos[i + 4], bz = pos[i + 5];
    const len = Math.hypot(bx - ax, bz - az);
    const n = ay < .6 && by < .6 && len > maximo ? Math.ceil(len / maximo) : 1;
    // abaixo do nível da grama (.06), o plano escondia o contorno; no relevo ele desce um pouco mais
    const sob = ay < .06 && by < .06 ? .3 : 0;
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 1) / n;
      const x0 = ax + (bx - ax) * t0, z0 = az + (bz - az) * t0, x1 = ax + (bx - ax) * t1, z1 = az + (bz - az) * t1;
      saida.push(x0, ay + (by - ay) * t0 + alturaEm(x0, z0) - sob, z0, x1, ay + (by - ay) * t1 + alturaEm(x1, z1) - sob, z1);
    }
    indice[i / 3 + 1] = saida.length / 3 - 1;
  }
  indice[total] = saida.length / 3;
  return {pos: new Float32Array(saida), indice};
}

/** Andar aberto do mapa interno: sobe inteiro, plano, até a maior altura do terreno sob o prédio
    (vértices e uma grade de 3 m na área dele). Subir vértice a vértice deixava o piso abaixo da grama
    onde o terreno ondula entre os cantos dos polígonos, e uma faixa de grama cruzava as salas. */
export function relevarAndar(pos: Float32Array): Float32Array {
  const r = pos.slice();
  if (!grade || !r.length) return r;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, topo = -Infinity;
  for (let i = 0; i < r.length; i += 3) {
    x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); z0 = Math.min(z0, r[i + 2]); z1 = Math.max(z1, r[i + 2]);
    topo = Math.max(topo, alturaEm(r[i], r[i + 2]));
  }
  for (let x = x0; x <= x1; x += 3) for (let z = z0; z <= z1; z += 3) topo = Math.max(topo, alturaEm(x, z));
  topo += .03;
  for (let i = 1; i < r.length; i += 3) r[i] += topo;
  return r;
}

/* Camadas do chão sobre o relevo. Grama, asfalto, calçada e marcas ficam a poucos centímetros uma
   da outra; cada camada é subdividida à parte e, numa encosta (e na borda do patamar plano sob cada
   prédio), as aproximações do terreno diferem mais que isso: a grama passava por cima dos caminhos.
   Solução de pintor: os triângulos do chão vão em ordem de camada (o nível original de cada um,
   antes do relevo) e o chão é desenhado primeiro, sem gravar profundidade (chaoEmCamadas). A camada
   de cima sempre cobre a de baixo; prédios, árvores e carros vêm depois e ficam por cima. */
export function ordenarPorCamada(g: THREE.BufferGeometry, niveis: Float32Array): void {
  if (!g.index) return;
  const idx = g.index.array as ArrayLike<number>, n = idx.length / 3;
  const tri = new Array<number>(n), nivel = new Float32Array(n);
  for (let t = 0; t < n; t++) {
    tri[t] = t;
    nivel[t] = Math.max(niveis[idx[t * 3]], niveis[idx[t * 3 + 1]], niveis[idx[t * 3 + 2]]);   // canteiros elevados ficam por cima
  }
  tri.sort((a, b) => nivel[a] - nivel[b] || a - b);   // estável: mantém a ordem dentro da camada
  const novo = new (idx instanceof Uint16Array ? Uint16Array : Uint32Array)(idx.length);
  tri.forEach((t, k) => { novo[k * 3] = idx[t * 3]; novo[k * 3 + 1] = idx[t * 3 + 1]; novo[k * 3 + 2] = idx[t * 3 + 2]; });
  g.setIndex(new THREE.BufferAttribute(novo, 1));
}

/** Chão em camadas: a cor é pintada antes de tudo (ordem), sem gravar profundidade, com os
    triângulos já ordenados. Devolve a passada só de profundidade (sem cor), para pôr na cena logo
    depois: o que fica abaixo do chão (bases baixas de praça, por exemplo) continua escondido como
    no mapa plano, e prédios, árvores e carros testam contra ela normalmente. */
export function chaoEmCamadas(malha: THREE.Mesh, ordem: number, comProfundidade = true): THREE.Mesh | null {
  if (!grade) return null;
  (malha.material as THREE.Material).depthWrite = false;
  malha.renderOrder = ordem;
  if (!comProfundidade) return null;
  /* (13/12) O mesmo polygonOffset dos prédios (cena.ts, matPredios: fator 1): ele empurra o prédio para trás
     proporcional à inclinação na tela e, de longe (câmera rasante), passava da altura de peça baixa, como a laje
     de 40 cm dos módulos ao lado da praça dos containers, que sumia sob o chão ao afastar. */
  const profundidade = new THREE.Mesh(malha.geometry, new THREE.MeshBasicMaterial({colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1}));
  profundidade.renderOrder = -.5;   // depois das cores do chão e das marcas, antes do resto
  profundidade.matrixAutoUpdate = false;
  profundidade.name = 'chao-profundidade';
  return profundidade;
}
