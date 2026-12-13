/* Peças do mapa 3D montadas a partir dos buffers do Worker: céu, nuvens, árvores, carros, postes e luzes da noite. */
import * as THREE from 'three';
import {alturaEm} from '../relevo.ts';
import {CORES_CARRO, geometriaCarro} from '../carro.ts';
import {paraLocal, type LngLat} from '../geo.ts';
import {uniformes, toon} from './pincel.ts';
import type {Buffers} from '../cena.ts';

/* ---------------------------------------------------------------- peças */

export function malha(b: Buffers, material: THREE.Material): THREE.Mesh {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(b.pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(b.nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(b.cor, 3));
  g.setAttribute('idPredio', new THREE.BufferAttribute(b.id, 1));
  if (b.luz) g.setAttribute('brilho', new THREE.BufferAttribute(b.luz, 1));
  g.setIndex(new THREE.BufferAttribute(b.idx, 1));
  g.computeBoundingSphere();
  return new THREE.Mesh(g, material);
}

export function ceu(): THREE.Mesh {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {cima: {value: new THREE.Color('#7fb8e0')}, meio: {value: new THREE.Color('#bfe0ef')}, horizonte: {value: new THREE.Color('#f8e6c6')}},
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 cima, meio, horizonte; varying vec3 vP;
      void main(){ float h = max(vP.y, 0.0); vec3 c = mix(horizonte, meio, smoothstep(0.0, .18, h)); c = mix(c, cima, smoothstep(.18, .7, h));
        // (08/12) embaixo da maquete: o horizonte clareando, para o bloco de terra se destacar
        c = mix(c, min(c * 1.3 + .1, vec3(1.0)), smoothstep(0.0, .3, -vP.y)); gl_FragColor = vec4(c, 1.0); }`,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(5000, 24, 12), m);
}

/** Nuvem pintada numa textura de canvas (gerada uma vez): bolhas brancas com base lilás. */
function texturaNuvem(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d')!;
  const bolhas = [[70, 78, 40], [115, 60, 52], [165, 70, 44], [200, 84, 30], [45, 92, 26], [135, 92, 44]];
  for (const [x, y, r] of bolhas) {
    const gr = g.createRadialGradient(x, y - r * .3, r * .2, x, y, r);
    gr.addColorStop(0, 'rgba(255,253,247,1)'); gr.addColorStop(.75, 'rgba(250,244,236,.95)'); gr.addColorStop(1, 'rgba(236,228,240,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  g.globalCompositeOperation = 'source-atop';
  const base = g.createLinearGradient(0, 60, 0, 128);
  base.addColorStop(0, 'rgba(0,0,0,0)'); base.addColorStop(1, 'rgba(185,174,220,.55)');
  g.fillStyle = base; g.fillRect(0, 0, 256, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function nuvens(): THREE.Group {
  const grupo = new THREE.Group();
  const tex = texturaNuvem();
  for (let i = 0; i < 14; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, fog: false, depthWrite: false, transparent: true, opacity: .95}));
    const a = (i / 14) * Math.PI * 2 + Math.random() * .3, r = 1300 + Math.random() * 1500;
    s.position.set(Math.cos(a) * r, 260 + Math.random() * 280, Math.sin(a) * r);
    const k = 380 + Math.random() * 420;
    s.scale.set(k, k / 2, 1);
    grupo.add(s);
  }
  return grupo;
}

/** Árvores: copa de três bolhas + tronco, instanciadas; o vento move só a copa. */
export function arvores(dados: Float32Array): THREE.InstancedMesh | null {
  const n = dados.length / 3;
  if (!n) return null;
  const partes: THREE.BufferGeometry[] = [];
  const pintar = (g: THREE.BufferGeometry, cor: string) => {
    const c = new THREE.Color(cor), arr = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < arr.length; i += 3) { arr[i] = c.r; arr[i + 1] = c.g; arr[i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return g.index ? g.toNonIndexed() : g;
  };
  // ~70 triângulos por árvore (antes ~350): 3 bolhas facetadas, que combinam com o toon
  partes.push(pintar(new THREE.CylinderGeometry(.13, .2, 2.4, 5, 1, true).translate(0, 1.2, 0), '#a77a55'));
  for (const [x, y, z, r] of [[0, 3.15, 0, 1.05], [.6, 2.65, .35, .78], [-.55, 2.8, -.3, .82]]) {
    partes.push(pintar(new THREE.IcosahedronGeometry(r, 0).translate(x, y, z), '#ffffff'));
  }
  const g = mesclar(partes);
  const mat = toon({vertexColors: true}, {escala: .3, forca: .12, tracos: .04});
  const anterior = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, r) => {
    anterior.call(mat, s, r);
    s.uniforms.uTempo = uniformes.uTempo;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTempo;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float alto = max(position.y - 1.8, 0.0);
        vec2 sem = vec2(instanceMatrix[3].x, instanceMatrix[3].z);
        float fase = uTempo * 1.4 + sem.x * .07 + sem.y * .05;
        transformed.x += sin(fase) * .14 * alto;
        transformed.z += cos(fase * .8) * .09 * alto;`);
  };
  const im = new THREE.InstancedMesh(g, mat, n);
  const tons = ['#7fae54', '#8fbb5c', '#6f9f4c', '#9cc464', '#a9c96a', '#86b458', '#c7a95f'].map((c) => new THREE.Color(c));
  const o = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    const x = dados[i * 3], z = dados[i * 3 + 1], r = dados[i * 3 + 2];
    const k = Math.max(1.1, r / 1.25) * (.9 + ((i * 37) % 10) / 50);
    o.position.set(x, alturaEm(x, z), z); o.rotation.set(0, (i * 1.7) % 6.28, 0); o.scale.set(k, k * (.95 + ((i * 13) % 7) / 40), k);
    o.updateMatrix();
    im.setMatrixAt(i, o.matrix);
    im.setColorAt(i, i % 11 === 0 ? tons[6] : tons[i % 6]);
  }
  im.castShadow = true; im.receiveShadow = true;
  return im;
}

// Vaga do easter egg (fordka.ts): ponta de fileira ao lado de uma árvore, no estacionamento grande.
const VAGA_KA: LngLat = [-48.0437633, -15.9889853];

/** Índice do carro estacionado que dá lugar ao Ford Ka (o mais perto da vaga, até 4 m). */
export function vagaDoKa(dados: Float32Array): number {
  const [vx, vz] = paraLocal(VAGA_KA);
  let melhor = -1, dist = 16;
  for (let i = 0; i < dados.length / 3; i++) {
    const d = (dados[i * 3] - vx) ** 2 + (dados[i * 3 + 1] - vz) ** 2;
    if (d < dist) { dist = d; melhor = i; }
  }
  return melhor;
}

/** Carros estacionados: o modelo de carro.ts, com ~40% das vagas livres (o estacionamento lotado
    pesava e ficava artificial). As vagas que ficam ocupadas são sempre as mesmas. */
/** Giro (y) do carro na vaga. O rumo de chao.geojson (scripts/campus_chao.py) é o ângulo da profundidade da vaga
    a partir do leste, anti-horário; o carro tem a frente para +z. (13/12) Antes era -rumo, que só batia nos
    pátios a ~45° (o norte, a 47°): nas vagas retas, como as do LDTEA, o carro ficava atravessado. */
export const giroNaVaga = (rumo: number) => (rumo + 90) * Math.PI / 180;

export function carros(dados: Float32Array, pular: number): THREE.InstancedMesh | null {
  const n = dados.length / 3;
  if (!n) return null;
  const ocupadas: number[] = [];
  for (let i = 0; i < n; i++) if (i !== pular && (i * 7 + 3) % 5 > 1) ocupadas.push(i);
  const im = new THREE.InstancedMesh(geometriaCarro(), toon({vertexColors: true}, {escala: .03, forca: .08, tracos: .02}), Math.max(1, ocupadas.length));
  // Cores da frota de verdade (branco, prata, cinza e preto são quase tudo; uma ou outra cor).
  const cores = CORES_CARRO.map((c) => new THREE.Color(c));
  const o = new THREE.Object3D();
  ocupadas.forEach((i, k) => {
    o.position.set(dados[i * 3], alturaEm(dados[i * 3], dados[i * 3 + 1]), dados[i * 3 + 1]);
    o.rotation.set(0, giroNaVaga(dados[i * 3 + 2]) + ((i * 13) % 2 ? Math.PI : 0), 0);   // uns entram de ré
    o.updateMatrix();
    im.setMatrixAt(k, o.matrix);
    im.setColorAt(k, cores[(i * 7 + (i >> 3) * 3) % cores.length]);
  });
  im.count = ocupadas.length;
  im.castShadow = true; im.receiveShadow = true;
  return im;
}

/* Postes nos modelos do mapa MapLibre (chao.geojson): "via" (alto, braço com luminária),
   "estacionamento" (alto, dois braços) e "caminho" (baixo, lanterna no topo). O fuste é uma
   instância esticada na altura; a cabeça é outra, só posicionada no topo (não deforma). */
export function postes(dados: Float32Array): THREE.Group | null {
  const N = 6, n = dados.length / N;
  if (!n) return null;
  const grupo = new THREE.Group();
  const fuste = new THREE.InstancedMesh(new THREE.CylinderGeometry(.08, .13, 1, 6).translate(0, .5, 0), toon({color: '#5e6166'}), n);
  const braco = (l: number) => [new THREE.BoxGeometry(.07, .07, l).translate(0, -.05, -l / 2).toNonIndexed(),
    new THREE.BoxGeometry(.32, .12, .7).translate(0, -.16, -l).toNonIndexed()];
  const cabecas = [
    mesclar(braco(1)),                                                                            // via: um braço (escala no comprimento)
    mesclar([...braco(1), ...braco(1).map((g) => g.clone().rotateY(Math.PI))]),                     // estacionamento: dois braços
    mesclar([new THREE.CylinderGeometry(.18, .12, .32, 6).translate(0, -.1, 0).toNonIndexed(),     // caminho: lanterna
      new THREE.ConeGeometry(.26, .16, 6).translate(0, .14, 0).toNonIndexed()]),
  ];
  const contagem = [0, 0, 0];
  for (let i = 0; i < n; i++) contagem[Math.max(0, dados[i * N + 5])]++;
  const malhasCabeca = cabecas.map((g, k) => new THREE.InstancedMesh(g, toon({color: '#dcd6c6'}), Math.max(1, contagem[k])));
  const usados = [0, 0, 0];
  const o = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    const [x, z, h, b, rumo] = [dados[i * N], dados[i * N + 1], dados[i * N + 2], dados[i * N + 3], dados[i * N + 4]];
    const m = Math.max(0, dados[i * N + 5]);
    const chao = alturaEm(x, z);
    o.position.set(x, chao, z); o.rotation.set(0, 0, 0); o.scale.set(1, h, 1); o.updateMatrix();
    fuste.setMatrixAt(i, o.matrix);
    // braço aponta para o rumo (graus a partir do norte, sentido horário)
    o.position.set(x, chao + h, z); o.rotation.set(0, -THREE.MathUtils.degToRad(rumo), 0); o.scale.set(1, 1, m === 2 ? 1 : Math.max(.6, b)); o.updateMatrix();
    malhasCabeca[m].setMatrixAt(usados[m]++, o.matrix);
  }
  malhasCabeca.forEach((mh, k) => { mh.count = contagem[k]; mh.castShadow = true; });
  fuste.castShadow = true;
  grupo.add(fuste, ...malhasCabeca);
  return grupo;
}

/* Luz da noite: poço de luz no chão (disco com falloff, soma de cores) e o núcleo brilhante
   da lâmpada (ponto que sempre olha para a câmera). Tudo em 3 chamadas de desenho. */
export function luzesDaNoite(dados: Float32Array) {
  const N = 10, n = dados.length / N;
  const grupo = new THREE.Group();
  grupo.visible = false;
  if (!n) return {grupo, definir() {}, piscar() {}};
  const uForca = {value: 0}, uPisca = {value: 0};
  const disco = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {uForca, uPisca},
    vertexShader: `attribute vec3 aCor; attribute vec2 aForcaPisca; varying vec2 vUv; varying vec3 vCor; varying float vForca;
      uniform float uForca; uniform float uPisca;
      void main(){ vUv = uv * 2.0 - 1.0; vCor = aCor; vForca = aForcaPisca.x * (aForcaPisca.y > .5 ? uPisca : uForca);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vCor; varying float vForca;
      void main(){ float d = length(vUv); if (d > 1.0) discard; float k = pow(1.0 - d, 1.8);
        gl_FragColor = vec4(vCor * k * vForca * 1.5, 1.0); }`,
  });
  const pocos = new THREE.InstancedMesh(disco, material, n);
  const cor = new Float32Array(n * 3), fp = new Float32Array(n * 2);
  const o = new THREE.Object3D();
  const cabecas: number[] = [], corCabeca: number[] = [], piscaCabeca: number[] = [];
  for (let i = 0; i < n; i++) {
    const [x, z, raio, forca, r, g, b, nucleo, pisca, altura] = Array.from(dados.subarray(i * N, i * N + N));
    const chao = alturaEm(x, z);
    o.position.set(x, chao + .2, z); o.scale.set(raio, 1, raio); o.updateMatrix();
    pocos.setMatrixAt(i, o.matrix);
    cor.set([r, g, b], i * 3); fp.set([forca, pisca], i * 2);
    if (nucleo) { cabecas.push(x, chao + Math.max(.6, altura - .2), z); corCabeca.push(r, g, b); piscaCabeca.push(pisca); }
  }
  pocos.geometry.setAttribute('aCor', new THREE.InstancedBufferAttribute(cor, 3));
  pocos.geometry.setAttribute('aForcaPisca', new THREE.InstancedBufferAttribute(fp, 2));
  pocos.frustumCulled = false;
  pocos.renderOrder = 2;
  // núcleo: sprite redondo com halo (pontos com tamanho em metros)
  const gPontos = new THREE.BufferGeometry();
  gPontos.setAttribute('position', new THREE.Float32BufferAttribute(cabecas, 3));
  gPontos.setAttribute('aCor', new THREE.Float32BufferAttribute(corCabeca, 3));
  gPontos.setAttribute('aPisca', new THREE.Float32BufferAttribute(piscaCabeca, 1));
  const matNucleo = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {uForca, uPisca, uEscala: {value: 600}},
    vertexShader: `attribute vec3 aCor; attribute float aPisca; varying vec3 vCor; varying float vForca; uniform float uForca; uniform float uPisca; uniform float uEscala;
      void main(){ vCor = aCor; vForca = aPisca > .5 ? uPisca : uForca; vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(uEscala * 1.6 / -mv.z, 2.0, 46.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vCor; varying float vForca;
      void main(){ float d = length(gl_PointCoord - .5) * 2.0; if (d > 1.0) discard;
        float k = smoothstep(1.0, 0.0, d); vec3 c = mix(vCor, vec3(1.0, .98, .9), smoothstep(.45, 0.0, d));
        gl_FragColor = vec4(c * (k * k) * vForca * 1.4, 1.0); }`,
  });
  const nucleos = new THREE.Points(gPontos, matNucleo);
  nucleos.frustumCulled = false;
  nucleos.renderOrder = 3;
  grupo.add(pocos, nucleos);
  return {
    grupo,
    definir(forca: number) { uForca.value = forca; grupo.visible = forca > .01; },
    piscar(valor: number) { uPisca.value = valor; },
  };
}

/** Junta geometrias não indexadas com os mesmos atributos (posição, normal e, se houver, cor). */
function mesclar(gs: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const total = gs.reduce((s, g) => s + g.attributes.position.count, 0);
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), cor = new Float32Array(total * 3).fill(1);
  let o = 0;
  for (const g of gs) {
    pos.set(g.attributes.position.array as Float32Array, o * 3);
    nor.set(g.attributes.normal.array as Float32Array, o * 3);
    if (g.attributes.color) cor.set(g.attributes.color.array as Float32Array, o * 3);
    o += g.attributes.position.count;
  }
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  r.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  r.setAttribute('color', new THREE.BufferAttribute(cor, 3));
  return r;
}
