/* Maquete (08/12): o campus vira um bloco de terra flutuando, como uma maquete de mesa ou um
   mapa de jogo "diorama". Substitui o anel de nuvens que havia em volta do mapa, que parecia
   artificial e tinha falhas.

   - Forma: o contorno convexo do que tem no mapa (prédios, estacionamentos, carros parados)
     com uma folga, em 32 direções (cantos arredondados): o corte fica onde acaba o conteúdo,
     sem sobrar gramado vazio. Árvores, carros e postes que ficariam cortados ao meio na
     beirada nem entram (cena.ts filtra com dentroDaForma).
   - Corte: planos verticais nos lados do bloco recortam tudo o que é
     do chão (gramado, ruas, rodovia, trânsito, contornos). O céu, as nuvens e o que voa ficam
     de fora do corte.
   - Lateral: uma parede em volta, com a borda de cima seguindo o relevo, pintada em camadas
     (grama, terra, terra escura e pedra, com ondas leves entre as camadas), em luz toon e com o
     traço marrom do desenho na beirada. Embaixo, uma tampa escura.
   Tudo isso é uma malha e uma linha: duas chamadas de desenho a mais. */
import * as THREE from 'three';
import {alturaEm} from './relevo.ts';
import {COR_CONTORNO} from './contorno.ts';

const PROFUNDIDADE = 26;   // quanto o bloco desce abaixo do ponto mais baixo da beirada (m)
const PASSO = 3;           // um pilar da parede a cada ~3 m (a beirada acompanha o relevo)

/** Forma do bloco, no plano local: lados (dentro é w·(x, z) <= d, w para fora) e cantos. */
export interface Forma {lados: {wx: number; wz: number; d: number}[]; cantos: [number, number][]; centro: [number, number]}
const DIRECOES = 32;

/** Contorno convexo dos pontos com `margem` m de folga, em DIRECOES lados. */
export function formaDoConteudo(pontos: [number, number][], margem: number): Forma {
  const lados = Array.from({length: DIRECOES}, (_, k) => {
    const a = (k / DIRECOES) * Math.PI * 2, wx = Math.cos(a), wz = Math.sin(a);
    let d = -Infinity;
    for (const [x, z] of pontos) d = Math.max(d, wx * x + wz * z);
    return {wx, wz, d: d + margem};
  });
  const cantos = lados.map((p, i): [number, number] => {
    const q = lados[(i + 1) % lados.length], det = p.wx * q.wz - q.wx * p.wz;
    return [(p.d * q.wz - q.d * p.wz) / det, (p.wx * q.d - q.wx * p.d) / det];
  });
  const centro: [number, number] = [cantos.reduce((s, c) => s + c[0], 0) / cantos.length, cantos.reduce((s, c) => s + c[1], 0) / cantos.length];
  return {lados, cantos, centro};
}

/** O ponto está dentro do bloco, com pelo menos `folga` m até a beirada? */
export const dentroDaForma = (f: Forma, x: number, z: number, folga = 0) => f.lados.every((l) => l.wx * x + l.wz * z <= l.d - folga);

/** Planos de corte no mundo (THREE.Plane: mantém o lado de dentro), com folga de `folga` m. */
export function planosDoRecorte(f: Forma, folga = .3): THREE.Plane[] {
  return f.lados.map(({wx, wz, d}) => new THREE.Plane(new THREE.Vector3(-wx, 0, -wz), d + folga));
}

/** A lateral e a tampa de baixo do bloco. */
export function lateralDaMaquete(f: Forma, gradiente: THREE.Texture, comRelevo = true): THREE.Group {
  const grupo = new THREE.Group();
  grupo.name = 'maquete';
  const cantos = f.cantos;
  // pontos da beirada, a cada ~PASSO m
  const beira: [number, number][] = [];
  for (let i = 0; i < cantos.length; i++) {
    const [x, z] = cantos[i], [u, w] = cantos[(i + 1) % cantos.length];
    const n = Math.max(1, Math.round(Math.hypot(u - x, w - z) / PASSO));
    for (let j = 0; j < n; j++) beira.push([x + (u - x) * j / n, z + (w - z) * j / n]);
  }
  // sem relevo (a maquete plana da apresentação), a beirada fica rente ao chão em y = 0
  const topo = beira.map(([x, z]) => comRelevo ? alturaEm(x, z) : 0);
  const fundo = Math.min(...topo) - PROFUNDIDADE;
  // camadas, de cima para baixo: [espessura (m), cor]; a última vai até o fundo
  const CAMADAS: [number, string][] = [[.9, '#7da34f'], [6, '#a87a4f'], [9, '#8a6040'], [Infinity, '#6b5444']];
  const pos: number[] = [], cor: number[] = [], nor: number[] = [], idx: number[] = [];
  const c = new THREE.Color();
  // o comprimento percorrido dá as ondas das camadas (estratos de terra, não faixas retas)
  let s = 0;
  const onda = (k: number, sAqui: number) => k === 0 ? 0 : Math.sin(sAqui * .045 + k * 1.7) * .9 + Math.sin(sAqui * .13 + k) * .35;
  for (let k = 0; k < CAMADAS.length; k++) {
    s = 0;
    const base = pos.length / 3;
    c.set(CAMADAS[k][1]);
    for (let i = 0; i <= beira.length; i++) {
      const j = i % beira.length, [x, z] = beira[j];
      if (i) s += Math.hypot(x - beira[i - 1][0], z - beira[i - 1][1]);
      // normal horizontal para fora: perpendicular à beirada (média dos dois lados)
      const [ax, az] = beira[(j - 1 + beira.length) % beira.length], [bx, bz] = beira[(j + 1) % beira.length];
      let ox = bz - az, oz = -(bx - ax);
      const [cx, cz] = f.centro;
      if (ox * (x - cx) + oz * (z - cz) < 0) { ox = -ox; oz = -oz; }
      const l = Math.hypot(ox, oz) || 1;
      let cima = topo[j], acima = 0;
      for (let q = 0; q < k; q++) acima += CAMADAS[q][0];
      cima = k === 0 ? topo[j] + .02 : topo[j] - acima + onda(k, s);
      const baixo = k === CAMADAS.length - 1 ? fundo : topo[j] - acima - CAMADAS[k][0] + onda(k + 1, s);
      pos.push(x, cima, z, x, Math.min(cima, baixo), z);
      for (let t = 0; t < 2; t++) { nor.push(ox / l, 0, oz / l); cor.push(c.r, c.g, c.b); }
      if (i) { const v = base + i * 2; idx.push(v - 2, v - 1, v, v - 1, v + 1, v); }
    }
  }
  // tampa de baixo (o bloco é convexo: um leque a partir do centro)
  const [cx, cz] = f.centro;
  const meio = pos.length / 3;
  c.set('#4f3f35');
  pos.push(cx, fundo, cz); nor.push(0, -1, 0); cor.push(c.r, c.g, c.b);
  for (const [x, z] of beira) { pos.push(x, fundo, z); nor.push(0, -1, 0); cor.push(c.r, c.g, c.b); }
  for (let i = 0; i < beira.length; i++) idx.push(meio, meio + 1 + i, meio + 1 + (i + 1) % beira.length);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  const parede = new THREE.Mesh(g, new THREE.MeshToonMaterial({vertexColors: true, gradientMap: gradiente, side: THREE.DoubleSide}));
  parede.name = 'maquete-lateral';
  parede.receiveShadow = true;
  parede.raycast = () => {};
  // o traço do desenho: na beirada de cima e no pé da parede
  const linha: number[] = [];
  for (let i = 0; i < beira.length; i++) {
    const j = (i + 1) % beira.length;
    linha.push(beira[i][0], topo[i] + .05, beira[i][1], beira[j][0], topo[j] + .05, beira[j][1]);
    linha.push(beira[i][0], fundo, beira[i][1], beira[j][0], fundo, beira[j][1]);
  }
  const gl = new THREE.BufferGeometry();
  gl.setAttribute('position', new THREE.Float32BufferAttribute(linha, 3));
  const traco = new THREE.LineSegments(gl, new THREE.LineBasicMaterial({color: COR_CONTORNO, transparent: true, opacity: .7}));
  traco.raycast = () => {};
  grupo.add(parede, traco);
  return grupo;
}

/** Põe o corte em todos os materiais da cena, menos nos de `fora` (céu, nuvens, voos, a lateral). */
export function recortarCena(cena: THREE.Object3D, planos: THREE.Plane[], fora: THREE.Object3D[]): void {
  const pular = new Set<THREE.Object3D>();
  for (const f of fora) f.traverse((o) => pular.add(o));
  cena.traverse((o) => {
    if (pular.has(o)) return;
    const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (!m) return;
    for (const mat of Array.isArray(m) ? m : [m]) {
      // ShaderMaterial só corta se o shader tiver os trechos de corte (contorno.ts tem)
      if ((mat as THREE.ShaderMaterial).isShaderMaterial && !(mat as THREE.ShaderMaterial).clipping) continue;
      mat.clippingPlanes = planos;
      mat.needsUpdate = true;
    }
  });
}
