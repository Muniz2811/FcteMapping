/* Mapa 3D do campus em Three.js, no visual "anime 2.5D" do design system: luz de fim de tarde,
   sombreamento em faixas (toon), contorno marrom desenhado nos prédios, chão com pinceladas,
   árvores de copa redonda que balançam com o vento, céu em degradê e nuvens pintadas.

   Desempenho (tem que abrir rápido no celular):
   - a geometria é montada num Worker (construir.worker.ts) e chega pronta em buffers;
   - poucas chamadas de desenho: chão, marcas, prédios e contornos são uma malha cada;
     árvores, carros e postes são instâncias;
   - sombra calculada uma vez (o sol não anda), mapa de 2048 no computador e 1024 no celular;
   - antialiasing (MSAA) e resolução até 2x, que baixa sozinha se o quadro ficar lento; o quadro só é redesenhado quando algo muda, com o
     vento a 30 quadros por segundo quando ninguém está mexendo. */
import {MODO_LEVE} from '../shared/modo.ts';
import {alturaEm, chaoEmCamadas, relevarAndar, relevarGeometria, relevarLinhas} from './relevo.ts';
import {dentroDaForma, formaDoConteudo, lateralDaMaquete, planosDoRecorte, recortarCena} from './recorte.ts';
import {criarCeuVivo} from './ceu_vivo.ts';
import {CENTRO_BORDA} from './borda.ts';
import * as THREE from 'three';
import {MapControls} from 'three/examples/jsm/controls/MapControls.js';
import {interiores} from './interiores.ts';
import {criarBichos, criarFlores} from './bichos.ts';
import {criarTransito} from './transito.ts';
import {CORES_CARRO, geometriaCarro} from './carro.ts';
import {criarFordKa, type FordKa} from './fordka.ts';
import {montarPet, type PetMontado} from '../pets/mascote.ts';
import type {Edificio, Faixa} from './plantas.ts';
import {CAMPO_DE_VISAO, distanciaDoZoom, paraLngLat, paraLocal, zoomDaDistancia, type LngLat} from './geo.ts';
import {emitir, ouvir} from '../shared/eventos.ts';

export interface Geometria {
  edificios: Edificio[]; faixas: Faixa[];
  solo: Buffers; marcas: Buffers; predios: Buffers; linhas: Float32Array;
  arvores: Float32Array; carros: Float32Array; postes: Float32Array;
  luzes?: Float32Array; passeios?: Float32Array; obstaculos?: Float32Array; rotas?: Float32Array; corredor?: Float32Array;
  nomesPredios: {id: string; nome: string}[]; caixa: number[]; tempos: {baixar: number; montar: number};
}
export interface Buffers {pos: Float32Array; nor: Float32Array; cor: Float32Array; idx: Uint16Array | Uint32Array; id: Float32Array; luz?: Float32Array}

const CELULAR = matchMedia('(max-width: 899px), (pointer: coarse)').matches;
// Modo leve (escolha da pessoa, desligado por padrão): resolução 1x, sem MSAA e sem sombras.
const LEVE = MODO_LEVE;
const REDUZIDO = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------------------------------------------------------------- pincel
   A variação de tinta vem de uma textura de ruído calculada uma vez (256 px, repete sem
   emenda): o shader faz duas leituras de textura por pixel em vez de calcular ruído. */
function texturaPincel(): THREE.Texture {
  const N = 256, dados = new Uint8Array(N * N * 4);
  const grade = (k: number) => { const g = new Float32Array(k * k); for (let i = 0; i < g.length; i++) g[i] = Math.random(); return g; };
  const amostra = (g: Float32Array, k: number, x: number, y: number) => {
    const fx = x * k, fy = y * k, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const v = (a: number, b: number) => g[((b % k) * k) + (a % k)];
    return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
  };
  const camadas = [4, 8, 16, 32].map((k) => ({k, g: grade(k)}));
  const fino = grade(64);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let m = 0, a = .5;
    for (const c of camadas) { m += a * amostra(c.g, c.k, x / N, y / N); a /= 2; }
    const i = (y * N + x) * 4;
    dados[i] = Math.round((m / .9375) * 255);
    dados[i + 1] = Math.round(amostra(fino, 64, x / N, y / N) * 255);   // traço fino
    dados[i + 3] = 255;
  }
  const t = new THREE.DataTexture(dados, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
const PINCEL = texturaPincel();

type Uniformes = {uTempo: {value: number}};
const uniformes: Uniformes = {uTempo: {value: 0}};

/* Noite e tempo fechado (clima): a tinta escurece só a luz difusa dentro do shader; o que
   brilha (janelas, lâmpadas, poços de luz) é somado depois e continua aceso. */
const TINTA = {uTintaCor: {value: new THREE.Color('#ffffff')}, uTintaForca: {value: 0}, uJanelas: {value: 0}, uLampadas: {value: 0}};
function comTinta(s: {uniforms: Record<string, unknown>; fragmentShader: string}, brilho = false) {
  Object.assign(s.uniforms, TINTA);
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform vec3 uTintaCor;\nuniform float uTintaForca;\nuniform float uJanelas;\nuniform float uLampadas;' + (brilho ? '\nvarying float vBrilho;' : ''))
    .replace('#include <opaque_fragment>', `outgoingLight *= mix(vec3(1.0), uTintaCor, uTintaForca);
      ${brilho ? `outgoingLight += diffuseColor.rgb * 0.0 + (step(.5, vBrilho) * step(vBrilho, 1.5) * uJanelas * .45 * vec3(1.0, .78, .42) + step(1.5, vBrilho) * step(vBrilho, 2.5) * uLampadas * vec3(1.0, .93, .74)) * 1.15;` : ''}
      #include <opaque_fragment>`);
}

/** Material toon com pinceladas: manchas grandes + traços finos esticados (direção do "pincel"). */
function toon(opcoes: THREE.MeshToonMaterialParameters, {escala = .045, forca = .14, tracos = .05} = {}): THREE.MeshToonMaterial {
  const m = new THREE.MeshToonMaterial({gradientMap: GRADIENTE, ...opcoes});
  m.onBeforeCompile = (s) => {
    s.uniforms.uPincel = {value: PINCEL};
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMundo;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMundo;\nuniform sampler2D uPincel;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 q = vMundo.xz + vec2(vMundo.y * .7);
        float mancha = texture2D(uPincel, q * ${(escala / 4).toFixed(5)}).r;
        float traco = texture2D(uPincel, vec2(q.x * .9 + q.y * .35, q.y * 6.0) * .016).g;
        diffuseColor.rgb *= ${(1 - forca / 2).toFixed(3)} + ${forca.toFixed(3)} * mancha + ${tracos.toFixed(3)} * (traco - .5);`);
    comTinta(s);
  };
  return m;
}

// Três faixas de luz (sombra, meio-tom, luz): o "cel shading" do anime.
const GRADIENTE = (() => {
  const t = new THREE.DataTexture(new Uint8Array([120, 120, 120, 255, 190, 190, 190, 255, 255, 255, 255, 255]), 3, 1);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();

/* ---------------------------------------------------------------- peças */

function malha(b: Buffers, material: THREE.Material): THREE.Mesh {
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

function ceu(): THREE.Mesh {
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

function nuvens(): THREE.Group {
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
function arvores(dados: Float32Array): THREE.InstancedMesh | null {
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
function vagaDoKa(dados: Float32Array): number {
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
function carros(dados: Float32Array, pular: number): THREE.InstancedMesh | null {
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
    o.rotation.set(0, -dados[i * 3 + 2] * Math.PI / 180 + ((i * 13) % 2 ? Math.PI : 0), 0);   // uns entram de ré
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
function postes(dados: Float32Array): THREE.Group | null {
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
function luzesDaNoite(dados: Float32Array) {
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

/* ---------------------------------------------------------------- mapa */

/** Trecho da rota já em metros locais: [x, y, z] (y = altura do piso daquele andar). */
export type TrechoRota = [number, number, number][];

export interface Mapa3D {
  canvas: HTMLCanvasElement;
  /** Resolve quando o primeiro quadro do mapa já foi desenhado (shaders compilados): a tela de
      carregamento só sai depois disso, senão sobrava tela preta no primeiro acesso. */
  pronto(): Promise<void>;
  /** Entrada do app: os prédios sobem do chão, cada um no seu tempo (0 ms: aparecem de uma vez). */
  subirPredios(duracao?: number): void;
  irPara(o: {centro?: LngLat; zoom?: number; rumo?: number; inclinacao?: number; duracao?: number}): void;
  zoom(): number;
  rumo(): number;
  inclinacao(): number;
  centro(): LngLat;
  vistaInicial(): void;
  /** Enquadra pontos (lng, lat, altura) na parte livre da tela. */
  enquadrar(pontos: [number, number, number][], o?: {rumo?: number; inclinacao?: number; duracao?: number}): void;
  interior(ligado: boolean): void;
  /** Abre (ou fecha, com null) o interior de um prédio: só sob pedido, nunca sozinho ao aproximar. */
  abrirInterior(predio: string | null): void;
  /** Alfinete 3D (cai e flutua) no destino da rota; null tira. */
  destino3d(ponto: [number, number, number] | null): void;
  /** Anel pulsando em volta do prédio aberto no destino; null tira. */
  destacarPredio(id: string | null): void;
  /** Milton de corpo inteiro no mapa (andando na rota); rumo em radianos; null tira. */
  miltonNoMapa(ponto: [number, number, number] | null, rumo?: number, gesto?: string): void;
  tema(escuro: boolean): void;
  /** Desenha a rota (faixa azul com borda clara, acompanhando o piso de cada andar); null apaga. */
  rota(trechos: TrechoRota[] | null, internos?: boolean[]): void;
  /** Fecha o prédio aberto e volta à vista do campus inteiro. */
  voltarAoCampus(): void;
  /** Elemento HTML preso a um ponto do mapa (pinos de origem, destino, você está aqui). null remove. */
  marcador(id: string, ponto: [number, number, number] | null, el?: HTMLElement): void;
  /** Abre a ficha de uma sala no interior (quando o prédio abrir). */
  focarSala(predio: string, codigo: string): void;
  /** Mostra um andar do prédio aberto (navegação: troca sozinho ao subir ou descer). */
  andar(predio: string, nivel: number): void;
  /** Sol/lua do clima (formato da luz do MapLibre: position = [raio, azimute, polar]). */
  luz(l: {position?: number[]; color?: string; intensity?: number}): void;
  /** Céu do clima (formato do céu do MapLibre). */
  ceu(c: Record<string, unknown>): void;
  /** Tinta do clima sobre a cena (noite, nuvem, chuva, neblina): cor e força 0..1. */
  tinta(cor: string, forca: number): void;
  /** Postes, luminárias e janelas acesos (0..1 cada, do clima: fotocélula e tempo fechado). */
  luzes(postes: number, janelas: number): void;
  /** Lâmpadas com defeito (≈5% dos postes): opacidade atual do pisca. */
  pisca(valor: number): void;
  info(): Record<string, number>;
  /** Navegação: a câmera acompanha o ponto (lng, lat, altura) sem trancos; `rumo` (graus) gira a
      vista para a direção da caminhada. A primeira chamada voa até lá com `zoom`/`inclinacao`.
      null para de seguir. */
  seguir(o: {ponto: [number, number, number]; rumo?: number | null; zoom?: number; inclinacao?: number} | null): void;
  /** A pessoa arrastou o mapa enquanto seguia: o seguir pausa e isto avisa (botão "Recentralizar"). */
  aoPausarSeguir(f: (() => void) | null): void;
  /** Volta a seguir depois de uma pausa (recentraliza e devolve o rumo automático). */
  retomarSeguir(): void;
  aoClicarPredio(f: (p: {id: string; nome: string} | null, lngLat: LngLat | null) => void): void;
  destruir(): void;
}

export function criarMapa(container: HTMLElement, geo: Geometria): Mapa3D {
  // Sem MSAA (caro em GPU integrada). Resolução até 1,5x (1,25x no celular); se o quadro
  // ficar lento, desce sozinha até 1x e depois desliga o vento parado (ver medir()).
  // MSAA ligado (nas GPUs de celular é quase de graça) e até 2x de resolução: sem isso os
  // contornos e as bordas dos prédios ficavam serrilhados. Se o aparelho não aguentar, a
  // medição abaixo baixa a resolução aos poucos (até 1x).
  const renderer = new THREE.WebGLRenderer({antialias: !LEVE, powerPreference: 'high-performance'});
  let dpr = LEVE ? 1 : Math.min(devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;   // cor chapada, como pintura
  renderer.shadowMap.enabled = !LEVE;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;   // borda da sombra suavizada (a PCF comum ficava em degraus)
  renderer.shadowMap.autoUpdate = false;
  container.replaceChildren(renderer.domElement);
  renderer.domElement.style.touchAction = 'none';

  const cena = new THREE.Scene();
  cena.fog = new THREE.Fog('#dfe6c9', 800, 3000);
  const malhaCeu = ceu();
  cena.add(malhaCeu);
  const grupoNuvens = nuvens();
  cena.add(grupoNuvens);
  // (08/12) o mapa é uma maquete: bloco de terra recortado (recorte.ts), no lugar do anel de nuvens
  // A forma segue o conteúdo (prédios, estacionamentos com carros, entradas dos prédios), com
  // 22 m de folga; árvores, carros, postes e luzes que ficariam cortados na beirada saem.
  const conteudo: [number, number][] = [];
  for (let i = 0; i < geo.predios.pos.length; i += 3 * 12) conteudo.push([geo.predios.pos[i], geo.predios.pos[i + 2]]);
  for (let i = 0; i < geo.carros.length; i += 3) conteudo.push([geo.carros[i], geo.carros[i + 1]]);
  for (const e of geo.edificios) for (const p of e.anel) conteudo.push(paraLocal(p));
  // só o que é do campus (até ~260 m do centro, a entrada sul): o terminal e os carros lá longe esticavam o bloco
  const [ccx, ccz] = paraLocal(CENTRO_BORDA);
  const forma = formaDoConteudo(conteudo.filter(([x, z]) => Number.isFinite(x) && Number.isFinite(z) && Math.hypot(x - ccx, z - ccz) < 260), 22);
  const filtrar = (dados: Float32Array, passo: number, folga: number) => {
    const fica: number[] = [];
    for (let i = 0; i < dados.length; i += passo) if (dentroDaForma(forma, dados[i], dados[i + 1], folga)) for (let k = 0; k < passo; k++) fica.push(dados[i + k]);
    return new Float32Array(fica);
  };
  geo.arvores = filtrar(geo.arvores, 3, 2.5);
  geo.postes = filtrar(geo.postes, 6, 1);
  if (geo.luzes) geo.luzes = filtrar(geo.luzes, 10, 1);
  const maquete = lateralDaMaquete(forma, GRADIENTE);
  cena.add(maquete);

  // luz de fim de tarde (sol a oeste-noroeste, como a foto de referência do campus)
  const hemi = new THREE.HemisphereLight('#dcecf5', '#b89a6c', 1.05);
  cena.add(hemi);
  const sol = new THREE.DirectionalLight('#ffe9c7', 2.1);
  sol.position.set(-380, 520, -240);
  sol.castShadow = true;
  // A sombra só precisa cobrir a maquete (forma do conteúdo), não 1,3 km: com o quadro justo em
  // volta dela, cada texel da sombra fica ~4x menor e a sombra deixa de sair pixelizada.
  const tam = CELULAR ? 2048 : 4096;
  sol.shadow.mapSize.set(tam, tam);
  const raioSombra = Math.max(...forma.cantos.map(([x, z]) => Math.hypot(x - forma.centro[0], z - forma.centro[1]))) + 25;
  sol.target.position.set(forma.centro[0], 0, forma.centro[1]);
  sol.position.set(forma.centro[0] - 380, 520, forma.centro[1] - 240);
  cena.add(sol.target);
  Object.assign(sol.shadow.camera, {left: -raioSombra, right: raioSombra, top: raioSombra, bottom: -raioSombra, near: 50, far: 1600});
  sol.shadow.bias = -.0006;
  sol.shadow.normalBias = .6;
  cena.add(sol);

  // chão de fundo: cerrado pintado até o horizonte
  // em grade, para acompanhar o relevo em volta (fora da área coberta, a borda do relevo);
  // 2,5 m abaixo: a grade é mais grossa que o chão e, nos vales, passaria por cima dele
  const fundo = new THREE.Mesh(relevarGeometria(new THREE.PlaneGeometry(9000, 9000, 300, 300).rotateX(-Math.PI / 2).translate(0, -2.5, 0)), toon({color: '#a5be72'}, {escala: .012, forca: .22, tracos: .06}));
  fundo.receiveShadow = true;
  fundo.renderOrder = -3;   // antes do chão em camadas, que testa a profundidade contra ele
  cena.add(fundo);

  const solo = malha(geo.solo, toon({vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1}, {escala: .06, forca: .16, tracos: .07}));
  // relevo: o chão e as marcas são polígonos grandes; subdivididos, acompanham o terreno. Com relevo,
  // o chão é pintado em camadas (grama, vias, calçadas, marcas): nenhum caminho some sob a grama.
  solo.geometry = relevarGeometria(solo.geometry, 6, true);
  const profundidadeDoChao = chaoEmCamadas(solo, -2);
  if (profundidadeDoChao) cena.add(profundidadeDoChao);
  solo.receiveShadow = true;
  cena.add(solo);
  // Faixas pintadas (vagas, eixo, travessias) têm 10 a 15 cm: de longe ficam mais finas que um pixel
  // e serrilham mesmo com MSAA. Elas somem aos poucos com a distância da câmera (o asfalto fica liso
  // de longe), em vez de virarem uma escadinha piscando.
  const matMarcas = new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2});
  matMarcas.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vDistCam;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvDistCam = -mvPosition.z;');
    comTinta(s);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vDistCam;')
      .replace('#include <opaque_fragment>', `diffuseColor.a *= 1.0 - smoothstep(80.0, 190.0, vDistCam);
      #include <opaque_fragment>`);
  };
  const marcas = malha(geo.marcas, matMarcas);
  marcas.geometry = relevarGeometria(marcas.geometry, 6, true);
  chaoEmCamadas(marcas, -1, false);
  cena.add(marcas);

  const matPredios = new THREE.MeshToonMaterial({gradientMap: GRADIENTE, vertexColors: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1});
  // Entrada do app (subirPredios): cada prédio sai de dentro do chão, com um atraso sorteado pelo id
  // e uma mola no fim; o chão esconde a parte enterrada. 1 = todos no lugar.
  const SUBIDA = {uSubida: {value: REDUZIDO ? 1 : 0}};
  matPredios.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, SUBIDA);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float brilho;\nattribute float idPredio;\nuniform float uSubida;\nvarying float vBrilho;\nvarying vec3 vPosP;\nvarying vec3 vNorP;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        if (uSubida < 1.0) {
          float atraso = fract(sin(idPredio * 12.9898 + 4.1) * 43758.5453) * .45;
          float t = clamp((uSubida - atraso) / .55, 0.0, 1.0) - 1.0;
          float e = 1.0 + 2.70158 * t * t * t + 1.70158 * t * t;
          transformed.y -= (1.0 - e) * 60.0;
        }
        vBrilho = brilho;\nvPosP = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvNorP = normal;`);
    comTinta(s, true);
    // Janelas desenhadas nas fachadas lisas (brilho 3, construir.worker.ts): uma por andar
    // (3,6 m) a cada 2,8 m. De dia, vidro um pouco mais escuro; à noite só ~15% acendem: o campus
    // à noite fica quase todo apagado (com 70% acesas tudo parecia um prédio comercial).
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPosP;\nvarying vec3 vNorP;')
      .replace('#include <opaque_fragment>', `
        float fachada = step(2.5, vBrilho) * step(vBrilho, 3.5) * (1.0 - step(.5, abs(vNorP.y)));
        if (fachada > 0.0) {
          vec2 ao = normalize(vec2(-vNorP.z, vNorP.x) + 1e-5);
          float alt = vPosP.y - .9;
          vec2 cel = vec2(dot(vPosP.xz, ao) / 2.8, alt / 3.6);
          vec2 f = fract(cel);
          vec2 w = max(fwidth(cel), vec2(1e-4));
          float jx = smoothstep(.2 - w.x, .2 + w.x, f.x) * (1.0 - smoothstep(.8 - w.x, .8 + w.x, f.x));
          float jy = smoothstep(.02, .02 + w.y * 2.0, f.y) * (1.0 - smoothstep(.45 - w.y, .45 + w.y, f.y));
          // longe demais a grade vira ruído: some aos poucos
          float nitida = 1.0 - smoothstep(.25, .5, max(w.x, w.y));
          float janela = jx * jy * nitida;
          float acesa = step(fract(sin(dot(floor(cel), vec2(12.9898, 78.233))) * 43758.5453), .15);
          outgoingLight = mix(outgoingLight, outgoingLight * vec3(.7, .78, .9), janela * .5 * (1.0 - uJanelas));
          outgoingLight += janela * acesa * uJanelas * vec3(1.0, .78, .42) * 1.1;
        }
        #include <opaque_fragment>`);
  };
  // prédios: o relevo tem um patamar plano sob cada um, então cada vértice sobe junto (sem
  // subdividir: as faixas de índice por prédio, usadas para esconder o prédio aberto, ficam)
  const predios = malha(geo.predios, matPredios);
  relevarGeometria(predios.geometry);
  // Os brises são mais finos que um texel da sombra do campus. Na fachada,
  // usamos a luz toon e o degradê dos vértices; o prédio ainda sombreia o piso.
  predios.castShadow = SUBIDA.uSubida.value >= 1;
  cena.add(predios);

  const gLinhas = new THREE.BufferGeometry();
  // contornos rentes ao chão seguem o terreno em pedaços (relevo.ts); os do alto sobem inteiros
  const contornos = relevarLinhas(geo.linhas);
  gLinhas.setAttribute('position', new THREE.BufferAttribute(contornos.pos, 3));
  gLinhas.computeBoundingSphere();
  const materialLinha = new THREE.LineBasicMaterial({color: '#4a3426', transparent: true, opacity: .55});
  const linhas: THREE.LineSegments = new THREE.LineSegments(gLinhas, materialLinha);
  // os contornos dos prédios só aparecem quando eles terminam de subir
  linhas.visible = SUBIDA.uSubida.value >= 1;
  cena.add(linhas);

  const vagaKa = vagaDoKa(geo.carros);
  for (const extra of [arvores(geo.arvores), carros(geo.carros, vagaKa), postes(geo.postes)]) if (extra) cena.add(extra);
  // Easter egg: o Ford Ka 2015 prata na vaga dele (fordka.ts). A tinta do clima vale para ele também.
  let ka: FordKa | null = null;
  if (vagaKa >= 0) {
    ka = criarFordKa(renderer, (mat) => { mat.onBeforeCompile = (s) => comTinta(s); });
    ka.grupo.position.set(geo.carros[vagaKa * 3], alturaEm(geo.carros[vagaKa * 3], geo.carros[vagaKa * 3 + 1]), geo.carros[vagaKa * 3 + 1]);
    ka.grupo.rotation.y = -geo.carros[vagaKa * 3 + 2] * Math.PI / 180;
    cena.add(ka.grupo);
  }
  // Cachorros e gatos andando pelas calçadas e gramados (fora do modo leve).
  const bichos = LEVE ? null : criarBichos(cena, geo.passeios, geo.obstaculos, GRADIENTE);
  if (!LEVE) criarFlores(cena, geo.passeios, geo.obstaculos, GRADIENTE);
  // carros na rodovia, nas vias e no viaduto; o BRT articulado no corredor (transito.ts)
  const transito = LEVE ? null : criarTransito(cena, geo.rotas, geo.corredor, GRADIENTE, geo.carros);
  let ultimoTransito = 0;
  let ultimoBicho = 0;
  // Céu vivo (ceu_vivo.ts): nuvenzinhas sobre o mapa e, de vez em quando, avião, helicóptero e pássaros.
  const tintado = (cor: string) => {
    const m = new THREE.MeshToonMaterial({color: cor, gradientMap: GRADIENTE});
    m.onBeforeCompile = (s) => comTinta(s);
    return m;
  };
  const ceuVivo = criarCeuVivo(cena, paraLocal(CENTRO_BORDA), tintado, {reduzido: REDUZIDO, leve: LEVE});
  let ultimoCeu = 0;
  const noite = luzesDaNoite(geo.luzes || new Float32Array());
  cena.add(noite.grupo);
  // Corte da maquete em tudo que é do chão (o céu, as nuvens e o que voa ficam inteiros).
  renderer.localClippingEnabled = true;
  recortarCena(cena, planosDoRecorte(forma), [malhaCeu, grupoNuvens, maquete, cena.getObjectByName('ceu-vivo')!].filter(Boolean));

  // câmera e controles de mapa (arrastar move, dois dedos/botão direito giram e inclinam)
  const camera = new THREE.PerspectiveCamera(CAMPO_DE_VISAO, container.clientWidth / container.clientHeight, 2, 12000);
  const controles = new MapControls(camera, renderer.domElement);
  controles.enableDamping = true;
  controles.dampingFactor = .13;
  controles.screenSpacePanning = false;
  controles.minDistance = 25;
  controles.maxDistance = 1800;
  controles.maxPolarAngle = 1.32;
  controles.zoomToCursor = true;
  // Dois dedos ficam com o gesto próprio (girar torcendo, pinça, inclinar arrastando para cima),
  // como nos apps de mapa: o DOLLY_ROTATE do MapControls só girava deslizando os dois dedos de lado.
  controles.touches.TWO = -1 as unknown as THREE.TOUCH;
  // Um dedo também é nosso (08/12, "arrastar com o dedo tá estranho"): o pan do MapControls anda
  // numa velocidade só, e com a câmera inclinada o chão escorregava sob o dedo (rápido perto,
  // lento longe). Agora o ponto do chão que o dedo pegou fica sob o dedo, e solta com inércia.
  controles.touches.ONE = -1 as unknown as THREE.TOUCH;
  // Botão direito (ou Ctrl/Shift + arrastar) gira: um pouco mais devagar fica mais controlável.
  controles.rotateSpeed = .75;

  /* Zoom da roda suave (29/11): o MapControls pula de degrau em degrau; aqui a roda só
     acumula quanto falta e o laço de desenho chega lá aos poucos, em direção ao ponto sob o
     cursor. Pinça (dois dedos) continua com o MapControls. Clique duplo aproxima, animado. */
  let zoomPendente = 0;                       // log da razão de distância que falta aplicar
  const zoomPonto = new THREE.Vector3();
  const raioZoom = new THREE.Raycaster();
  const chao = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  function pontoNoChao(clientX: number, clientY: number, alvo: THREE.Vector3): boolean {
    const r = renderer.domElement.getBoundingClientRect();
    raioZoom.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), camera);
    return Boolean(raioZoom.ray.intersectPlane(chao, alvo));
  }
  renderer.domElement.addEventListener('wheel', (e) => {
    if (REDUZIDO) return;                     // com movimento reduzido, fica o zoom normal
    e.preventDefault(); e.stopImmediatePropagation();
    voo = null;
    const delta = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
    zoomPendente = THREE.MathUtils.clamp(zoomPendente + delta * .0022, -2.2, 2.2);
    if (!pontoNoChao(e.clientX, e.clientY, zoomPonto)) zoomPonto.copy(controles.target);
    // cursor perto do horizonte: o ponto fica longe demais e o zoom dá um tranco; puxa para perto do alvo
    const alcance = camera.position.distanceTo(controles.target) * 1.1;
    const desvio = zoomPonto.clone().sub(controles.target);
    if (desvio.length() > alcance) zoomPonto.copy(controles.target).add(desvio.setLength(alcance));
    acordar();
  }, {capture: true, passive: false});
  function aplicarZoom(dt: number) {
    if (Math.abs(zoomPendente) < .0005) { zoomPendente = 0; return false; }
    const passo = zoomPendente * (1 - Math.exp(-dt / 70));
    zoomPendente -= passo;
    const dist = camera.position.distanceTo(controles.target);
    const nova = THREE.MathUtils.clamp(dist * Math.exp(passo), controles.minDistance, controles.maxDistance);
    const f = nova / dist;
    if (Math.abs(f - 1) < 1e-5) { zoomPendente = 0; return false; }
    // escala a câmera e o alvo em volta do ponto sob o cursor (seguindo: em volta da posição)
    if (seguindo && !seguindo.pausado) zoomPonto.copy(controles.target);
    controles.target.sub(zoomPonto).multiplyScalar(f).add(zoomPonto);
    controles.target.y = alturaEm(controles.target.x, controles.target.z);
    camera.position.sub(zoomPonto).multiplyScalar(f).add(zoomPonto);
    return true;
  }
  renderer.domElement.addEventListener('dblclick', (e) => {
    const p = new THREE.Vector3();
    if (!pontoNoChao(e.clientX, e.clientY, p)) return;
    const dist = camera.position.distanceTo(controles.target);
    irPara({centro: paraLngLat(p.x, p.z), zoom: zoomDaDistancia(Math.max(controles.minDistance, dist * .5), container.clientHeight), duracao: 650});
  });

  /* ---- movimentos de câmera em volta de um ponto do chão (gesto de dois dedos e seguir) ---- */
  const eixoY = new THREE.Vector3(0, 1, 0);
  /** Gira a vista em volta do pivô: rumo aumenta `graus` (sentido horário visto de cima). */
  function girarEm(p: THREE.Vector3, graus: number) {
    const pivo = p.clone();   // o pivô pode ser o próprio alvo, que muda aqui embaixo
    const a = -THREE.MathUtils.degToRad(graus);
    camera.position.sub(pivo).applyAxisAngle(eixoY, a).add(pivo);
    controles.target.sub(pivo).applyAxisAngle(eixoY, a).add(pivo);
  }
  /** Aproxima (f < 1) ou afasta (f > 1) em volta do pivô, respeitando os limites de distância. */
  function escalarEm(p: THREE.Vector3, f: number) {
    const pivo = p.clone();
    const dist = camera.position.distanceTo(controles.target);
    const nova = THREE.MathUtils.clamp(dist * f, controles.minDistance, controles.maxDistance);
    const k = nova / dist;
    if (Math.abs(k - 1) < 1e-6) return;
    controles.target.sub(pivo).multiplyScalar(k).add(pivo);
    camera.position.sub(pivo).multiplyScalar(k).add(pivo);
  }
  /** Inclina (graus a mais de ângulo polar) em volta do alvo. */
  function inclinarEm(graus: number) {
    const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controles.target));
    s.phi = THREE.MathUtils.clamp(s.phi + THREE.MathUtils.degToRad(graus), .02, controles.maxPolarAngle);
    camera.position.copy(controles.target).add(new THREE.Vector3().setFromSpherical(s));
  }

  /* ---- gesto de dois dedos (celular), no jeito dos apps de mapa:
     - torcer os dedos gira o mapa em volta do meio dos dedos (depois de ~7°, para não girar sem querer);
     - pinça aproxima e afasta em direção ao meio dos dedos;
     - arrastar os dois dedos juntos move o mapa;
     - arrastar os dois para cima ou para baixo, em paralelo, inclina (só isso, travado).
     Seguindo a navegação, o pivô é a própria posição: zoom, giro e inclinação não tiram ela do lugar. */
  const dedos = new Map<number, {x: number; y: number}>();
  let gesto: {modo: 'livre' | 'inclinar' | null; giroLivre: boolean; acumulado: number; x0: number[]; y0: number[]; d0: number; a0: number} | null = null;
  const meio = () => { const [a, b] = [...dedos.values()]; return {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(b.x - a.x, b.y - a.y), a: Math.atan2(b.y - a.y, b.x - a.x)}; };
  let ultimoMeio = {x: 0, y: 0, d: 1, a: 0};
  const pivoGesto = new THREE.Vector3(), pivoAntes = new THREE.Vector3();
  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    dedos.set(e.pointerId, {x: e.clientX, y: e.clientY});
    if (dedos.size === 2) {
      voo = null; zoomPendente = 0;
      const [a, b] = [...dedos.values()];
      ultimoMeio = meio();
      gesto = {modo: null, giroLivre: false, acumulado: 0, x0: [a.x, b.x], y0: [a.y, b.y], d0: ultimoMeio.d, a0: ultimoMeio.a};
      controles.autoRotate = false;
    }
  });
  /* ---- um dedo: arrasta preso ao chão, com inércia ao soltar ---- */
  let arrasto: {id: number; pego: THREE.Vector3; plano: THREE.Plane; t: number} | null = null;
  const inercia = new THREE.Vector3();   // m/ms no chão
  let inerciaT = 0;
  const pontoNoPlano = (x: number, y: number, plano: THREE.Plane, alvo: THREE.Vector3) => {
    const r = renderer.domElement.getBoundingClientRect();
    raioZoom.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), camera);
    const ok = raioZoom.ray.intersectPlane(plano, alvo);
    // perto do horizonte o ponto vai para o infinito: limita o alcance
    if (ok && alvo.distanceTo(camera.position) > controles.maxDistance * 2.2) return false;
    return Boolean(ok);
  };
  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    inercia.set(0, 0, 0);
    if (dedos.size === 1) {
      const plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), -controles.target.y);
      const pego = new THREE.Vector3();
      if (pontoNoPlano(e.clientX, e.clientY, plano, pego)) arrasto = {id: e.pointerId, pego, plano, t: performance.now()};
    } else arrasto = null;   // segundo dedo: o gesto de dois dedos assume
  });
  renderer.domElement.addEventListener('pointermove', (e) => {
    if (!arrasto || e.pointerId !== arrasto.id || dedos.size !== 1) return;
    const agora = new THREE.Vector3();
    if (!pontoNoPlano(e.clientX, e.clientY, arrasto.plano, agora)) return;
    const delta = arrasto.pego.clone().sub(agora);
    delta.y = 0;
    if (delta.lengthSq() < 1e-6) return;
    if (seguindo && !seguindo.pausado) { seguindo.pausado = true; centroOptico(); aoPausarSeguir?.(); }
    voo = null; zoomPendente = 0; controles.autoRotate = false;
    camera.position.add(delta); controles.target.add(delta);
    controles.target.y = alturaEm(controles.target.x, controles.target.z);
    const t = performance.now(), dt = Math.max(8, t - arrasto.t);
    inercia.lerp(delta.clone().divideScalar(dt), .5);   // média curta da velocidade
    arrasto.t = t;
    controles.update();
    acordar();
  });
  const soltarDedo = (e: PointerEvent) => {
    if (!dedos.delete(e.pointerId)) return;
    if (dedos.size < 2) gesto = null;
    if (arrasto && arrasto.id === e.pointerId) {
      // parou o dedo antes de soltar: sem inércia
      if (performance.now() - arrasto.t > 80 || REDUZIDO) inercia.set(0, 0, 0);
      inerciaT = performance.now();
      arrasto = null;
      acordar();
    }
  };
  function aplicarInercia(dt: number): boolean {
    if (arrasto || inercia.lengthSq() < 1e-8) return false;
    const passo = inercia.clone().multiplyScalar(dt);
    camera.position.add(passo); controles.target.add(passo);
    controles.target.y = alturaEm(controles.target.x, controles.target.z);
    inercia.multiplyScalar(Math.exp(-dt / 260));
    if (performance.now() - inerciaT > 1500) inercia.set(0, 0, 0);
    return true;
  }
  renderer.domElement.addEventListener('pointerup', soltarDedo);
  renderer.domElement.addEventListener('pointercancel', soltarDedo);
  renderer.domElement.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'touch' || !dedos.has(e.pointerId)) return;
    dedos.set(e.pointerId, {x: e.clientX, y: e.clientY});
    if (dedos.size !== 2 || !gesto) return;
    const m = meio();
    const [a, b] = [...dedos.values()];
    if (!gesto.modo) {
      // decide o gesto nos primeiros ~10 px: dois dedos subindo/descendo juntos é inclinar
      const dy = [a.y - gesto.y0[0], b.y - gesto.y0[1]], dx = [a.x - gesto.x0[0], b.x - gesto.x0[1]];
      const andou = Math.max(Math.abs(dy[0]), Math.abs(dy[1]), Math.abs(dx[0]), Math.abs(dx[1]));
      if (andou < 10) return;
      const paralelo = dy[0] * dy[1] > 0 && Math.abs(dy[0]) > 2 * Math.abs(dx[0]) && Math.abs(dy[1]) > 2 * Math.abs(dx[1])
        && Math.abs(m.d / gesto.d0 - 1) < .08 && Math.abs(m.a - gesto.a0) < .1;
      gesto.modo = paralelo ? 'inclinar' : 'livre';
      ultimoMeio = m;
      return;
    }
    const rodando = seguindo && !seguindo.pausado;
    if (gesto.modo === 'inclinar') {
      inclinarEm(-(m.y - ultimoMeio.y) * .3);   // para cima: mais deitado (3D); para baixo: de cima
    } else {
      // pivô: o chão sob o meio dos dedos (seguindo: a própria posição seguida)
      if (rodando) pivoGesto.copy(controles.target);
      else if (pontoNoChao(ultimoMeio.x, ultimoMeio.y, pivoAntes)) {
        // move: o ponto que estava sob os dedos continua sob os dedos
        if (pontoNoChao(m.x, m.y, pivoGesto)) {
          const delta = pivoAntes.clone().sub(pivoGesto);
          delta.y = 0;
          camera.position.add(delta); controles.target.add(delta);
        }
        pivoGesto.copy(pivoAntes);
      } else pivoGesto.copy(controles.target);
      escalarEm(pivoGesto, ultimoMeio.d / Math.max(1, m.d));
      let da = m.a - ultimoMeio.a;
      if (da > Math.PI) da -= 2 * Math.PI; else if (da < -Math.PI) da += 2 * Math.PI;
      if (!gesto.giroLivre) {
        gesto.acumulado += da;
        if (Math.abs(gesto.acumulado) > .12) { gesto.giroLivre = true; da = gesto.acumulado - Math.sign(gesto.acumulado) * .12; } else da = 0;
      }
      if (da) {
        girarEm(pivoGesto, -THREE.MathUtils.radToDeg(da));
        if (seguindo) seguindo.manual = true;   // quem gira com a mão manda no rumo até recentralizar
      }
    }
    controles.target.y = alturaEm(controles.target.x, controles.target.z);
    ultimoMeio = m;
    controles.update();
    acordar();
  });

  /* ---- seguir (navegação): a câmera acompanha um ponto que anda, sem trancos.
     O alvo e a câmera deslizam juntos até o ponto (amortecimento exponencial, sem reiniciar a
     cada leitura como os voos), e o rumo gira devagar para a direção da caminhada. Zoom e
     inclinação ficam como a pessoa deixou. Arrastar o mapa pausa; `retomar` volta. */
  let seguindo: {alvo: THREE.Vector3; rumo: number | null; manual: boolean; pausado: boolean} | null = null;
  let aoPausarSeguir: (() => void) | null = null;
  controles.addEventListener('start', () => {
    if (!seguindo || seguindo.pausado) return;
    seguindo.pausado = true;
    centroOptico();
    aoPausarSeguir?.();
  });
  function passoSeguir(dt: number): boolean {
    if (!seguindo || seguindo.pausado) return false;
    const k = 1 - Math.exp(-dt / 260);
    const delta = seguindo.alvo.clone().sub(controles.target).multiplyScalar(k);
    let mexeu = delta.lengthSq() > 1e-6;
    if (voo) {
      // ainda chegando (voo de entrada): o destino do voo anda junto com o ponto
      const d = seguindo.alvo.clone().sub(voo.para);
      voo.para.add(d); voo.camPara.add(d);
      return true;
    }
    if (mexeu) { camera.position.add(delta); controles.target.add(delta); }
    if (seguindo.rumo !== null && !seguindo.manual) {
      let dr = seguindo.rumo - rumoAtualGraus();
      dr = ((dr + 540) % 360) - 180;
      if (Math.abs(dr) > .05) { girarEm(controles.target, dr * (1 - Math.exp(-dt / 650))); mexeu = true; }
    }
    return mexeu;
  }
  function rumoAtualGraus() { return THREE.MathUtils.radToDeg(Math.atan2(-(camera.position.x - controles.target.x), (camera.position.z - controles.target.z))); }

  /* Centro óptico na parte livre da tela: no computador, à direita do painel (424 px);
     no celular, acima da folha. O alvo da câmera continua o mesmo; só a projeção desloca. */
  /* (29/11) No celular, o centro é o meio da parte do mapa que está à vista: entre a busca
     (ou o cartão do prédio) em cima e a folha embaixo, que muda de altura. Quando a folha sobe
     ou desce, o centro desliza junto (laço de desenho), e o lugar escolhido fica no meio. */
  let dyAlvo = 0, dyAtual = Number.NaN;
  /** Computador: o centro fica à direita do painel (424 px), se ele estiver à vista (navegando, some). */
  const dxPainel = () => (container.clientWidth >= 900 && (document.getElementById('painel')?.getBoundingClientRect().width ?? 0) > 0 ? -212 : 0);
  function areaLivre(): {topo: number; base: number} {
    const h = container.clientHeight;
    /* Navegando, a busca, a folha e as abas somem (mapa.css): o que cobre o mapa é a faixa da
       instrução em cima e o rodapé ("Chega 14:30") embaixo. Antes valia a --folha da rota
       (que ficou com a altura antiga) e a posição seguida ia parar no alto da tela. */
    if (document.body.classList.contains('navegando')) {
      const faixa = document.querySelector('.nav-faixa')?.getBoundingClientRect();
      const rodape = document.querySelector('.nav-rodape')?.getBoundingClientRect();
      const topo = faixa?.height ? Math.min(h * .35, faixa.bottom) + 8 : 8;
      const base = rodape?.height ? Math.max(topo + 160, rodape.top - 8) : h;
      return {topo, base};
    }
    // computador: o painel fica à esquerda (deslocamento lateral, em centroOptico)
    if (container.clientWidth >= 900) return {topo: 0, base: h};
    // Primeira abertura no celular: só a faixa de cima mostra o mapa (Abertura.tsx, CabecaMapa).
    const faixaIntro = document.querySelector('.abertura-mapa--vivo')?.getBoundingClientRect();
    if (faixaIntro?.height) return {topo: Math.max(0, faixaIntro.top), base: Math.max(160, faixaIntro.bottom - 24)};
    const topoEl = document.querySelector('.cp-top');
    let topo = 0;
    if (topoEl && !document.body.classList.contains('app-tela-aberta')) {
      for (const filho of topoEl.children) {
        const r = (filho as HTMLElement).getBoundingClientRect();
        if (r.height && r.bottom > topo && r.bottom < h * .5) topo = r.bottom;
      }
    }
    // Maquete do dia (maquete.ts): a busca do topo some e a ilha aberta é o que cobre o mapa embaixo.
    if (document.body.classList.contains('maquete')) {
      const ilha = document.querySelector('.ilha')?.getBoundingClientRect();
      return {topo: 8, base: Math.max(200, Math.min(h, (ilha?.top ?? h - 160) - 8))};
    }
    const folha = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--folha')) || h * .25;
    const barra = document.querySelector('.barra-abas')?.getBoundingClientRect().top ?? h - 76;
    const base = Math.max(topo + 120, Math.min(h, barra - 4 - folha));
    return {topo: topo + 8, base};
  }
  const alturaLivre = () => { const a = areaLivre(); return Math.max(160, a.base - a.topo); };
  function centroOptico() {
    const w = container.clientWidth, h = container.clientHeight;
    const a = areaLivre();
    // Seguindo com o rumo da caminhada (como no Waze): a posição fica abaixo do meio da parte
    // livre, para sobrar mais mapa à frente. Sem rumo automático, fica no meio.
    const frente = seguindo && !seguindo.pausado && seguindo.rumo !== null && !seguindo.manual ? .64 : .5;
    dyAlvo = Math.round(h / 2 - (a.topo + (a.base - a.topo) * frente));
    if (Number.isNaN(dyAtual) || REDUZIDO) dyAtual = dyAlvo;
    camera.setViewOffset(w, h, dxPainel(), dyAtual, w, h);
    camera.updateProjectionMatrix();
  }
  centroOptico();
  // a folha mudou de altura (--folha no <html>) ou o topo mudou: recalcula e desliza
  new MutationObserver(() => { centroOptico(); acordar(); }).observe(document.documentElement, {attributes: true, attributeFilter: ['style']});
  new MutationObserver(() => { centroOptico(); acordar(); }).observe(document.body, {attributes: true, attributeFilter: ['class']});

  const limite = 900;
  const posicionar = (alvo: THREE.Vector3, dist: number, rumoGraus: number, inclGraus: number) => {
    const r = THREE.MathUtils.degToRad(rumoGraus), i = THREE.MathUtils.degToRad(inclGraus);
    // rumo do MapLibre: 0 = norte para cima; a câmera fica "atrás" do alvo
    const dx = Math.sin(r) * Math.sin(i), dz = -Math.cos(r) * Math.sin(i);
    camera.position.set(alvo.x - dx * dist, alvo.y + Math.cos(i) * dist, alvo.z - dz * dist);
    controles.target.copy(alvo);
    camera.lookAt(alvo);
  };
  // abre enquadrando os prédios: cabe a maior dimensão da caixa na menor dimensão da tela;
  // no celular a folha cobre ~35% de baixo, então o alvo sobe um pouco na tela.
  {
    const [x0, z0, x1, z1] = geo.caixa.every(Number.isFinite) ? geo.caixa : [-300, -400, 300, 100];
    const meia = Math.max(x1 - x0, z1 - z0) / 2 * 1.08;
    const aspecto = container.clientWidth / container.clientHeight;
    const dist = meia / Math.tan(THREE.MathUtils.degToRad(CAMPO_DE_VISAO / 2)) / Math.min(1, aspecto * 1.25);
    const rumo = THREE.MathUtils.degToRad(-32.3);
    const avanco = 0;
    posicionar(new THREE.Vector3((x0 + x1) / 2 + Math.sin(rumo) * avanco, 0, (z0 + z1) / 2 - Math.cos(rumo) * avanco), Math.min(dist, 1700), -32.3, 50);
  }
  controles.update();
  // (08/12) A vista de abertura, guardada: sair do prédio volta exatamente para ela.
  const vistaDeAbertura = {alvo: controles.target.clone(), dist: camera.position.distanceTo(controles.target)};

  /* ---- animação de câmera (irPara) ---- */
  let voo: {de: THREE.Vector3; para: THREE.Vector3; camDe: THREE.Vector3; camPara: THREE.Vector3; t0: number; dur: number; arco: number} | null = null;
  const irPara: Mapa3D['irPara'] = ({centro, zoom, rumo, inclinacao, duracao = 900}) => {
    const alvo = centro ? new THREE.Vector3(paraLocal(centro)[0], alturaEm(...paraLocal(centro)), paraLocal(centro)[1]) : controles.target.clone();
    const dist = zoom !== undefined ? distanciaDoZoom(zoom, container.clientHeight) : camera.position.distanceTo(controles.target);
    const atual = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controles.target));
    const rumoAtual = THREE.MathUtils.radToDeg(Math.atan2(-(camera.position.x - controles.target.x), (camera.position.z - controles.target.z))) ;
    const camDe = camera.position.clone(), de = controles.target.clone();
    posicionar(alvo, dist, rumo ?? rumoAtual, inclinacao ?? THREE.MathUtils.radToDeg(atual.phi));
    const camPara = camera.position.clone();
    if (REDUZIDO || duracao <= 0) { controles.update(); acordar(); return; }
    camera.position.copy(camDe); controles.target.copy(de);
    // Voo longo (29/11): dura um pouco mais e sobe num arco no meio do caminho, para a pessoa
    // ver de onde sai e para onde vai, como num app de mapa.
    const percurso = de.distanceTo(alvo), vista = Math.max(camDe.distanceTo(de), camPara.distanceTo(alvo));
    const arco = percurso > vista * 1.8 ? Math.min(400, percurso * .22) : 0;
    // (11/12) voos pedidos com mais de 1,7 s (passeio das boas-vindas) respeitam a duração pedida
    const dur = Math.round(duracao > 1700 ? duracao : Math.min(1700, duracao * (1 + Math.min(.8, percurso / 1500))));
    zoomPendente = 0;
    voo = {de, para: alvo, camDe, camPara, t0: performance.now(), dur, arco};
    acordar();
  };

  /* ---- clique em prédio ---- */
  const raio = new THREE.Raycaster();
  let aoClicar: ((p: {id: string; nome: string} | null, lngLat: LngLat | null) => void) | null = null;
  let inicio: [number, number] | null = null;
  // Nome de prédio ou sala sob o ponto: os rótulos não recebem toque (interiores.css), para a pinça
  // e a roda em cima deles moverem o mapa em vez de ampliar a página; o toque curto vira clique.
  const rotuloEm = (x: number, y: number): HTMLElement | null => {
    const els = container.querySelectorAll<HTMLElement>('.tres-predio:not([hidden]), .tres-sala:not([hidden])');
    for (let i = els.length - 1; i >= 0; i--) {
      const r = els[i].getBoundingClientRect();
      if (r.width && x >= r.left - 4 && x <= r.right + 4 && y >= r.top - 4 && y <= r.bottom + 4) return els[i];
    }
    return null;
  };
  let cursorPendente = false;
  renderer.domElement.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || cursorPendente) return;
    cursorPendente = true;
    requestAnimationFrame(() => { cursorPendente = false; renderer.domElement.style.cursor = rotuloEm(e.clientX, e.clientY) ? 'pointer' : ''; });
  });
  renderer.domElement.addEventListener('pointerdown', (e) => { inicio = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!inicio || Math.hypot(e.clientX - inicio[0], e.clientY - inicio[1]) > 6) return;
    const rotulo = rotuloEm(e.clientX, e.clientY);
    if (rotulo) { rotulo.click(); return; }
    if (!aoClicar) return;
    const r = renderer.domElement.getBoundingClientRect();
    raio.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    const [hit] = raio.intersectObjects(piso ? [piso, predios, fundo] : [predios, fundo], false);
    if (!hit) { aoClicar(null, null); return; }
    if (piso && hit.object === piso && hit.face) {
      interno.abrirSala(piso.geometry.attributes.idPredio.getX(hit.face.a));
      return;
    }
    const id = hit.object === predios && hit.face ? (predios.geometry.attributes.idPredio as THREE.BufferAttribute).getX(hit.face.a) : 0;
    const lngLat = paraLngLat(hit.point.x, hit.point.z);
    aoClicar(id ? geo.nomesPredios[id] : null, lngLat);
  });

  /* ---- laço de desenho sob demanda ---- */
  let mexendo = 0, ultimo = 0, quadro = 0, sombraPronta = false, comInterior = true, ultimoQuadro = 0;
  // Medição: média do intervalo entre quadros desenhados enquanto alguém mexe.
  let somaMs = 0, nQuadros = 0, ventoParado = !REDUZIDO && !CELULAR;
  const medir = (dt: number) => {
    if (dt <= 0 || dt > 250) return;
    somaMs += dt; nQuadros++;
    if (nQuadros < 45) return;
    const media = somaMs / nQuadros;
    somaMs = 0; nQuadros = 0;
    if (media > 25 && dpr > 1) { dpr = Math.max(1, dpr - .25); renderer.setPixelRatio(dpr); renderer.setSize(container.clientWidth, container.clientHeight); }
    else if (media > 30 && ventoParado) ventoParado = false;   // GPU fraca: sem animação quando ninguém mexe
  };
  const encoberto = () => document.hidden || document.body.hasAttribute('data-mapa-encoberto');
  const acordar = () => {
    mexendo = performance.now();
    if (!quadro && !encoberto()) quadro = requestAnimationFrame(desenhar);
  };
  const visibilidade = () => {
    if (encoberto()) { cancelAnimationFrame(quadro); quadro = 0; ultimo = 0; }
    else acordar();
  };
  controles.addEventListener('change', acordar);
  let piso: THREE.Mesh | undefined;
  let coresOriginais: Float32Array | undefined;
  let posicoesOriginais: Float32Array | undefined;
  const matPiso = new THREE.MeshToonMaterial({gradientMap: GRADIENTE, vertexColors: true});
  matPiso.onBeforeCompile = (s) => comTinta(s);
  function recortar(g: THREE.BufferGeometry, total: number, intervalos: number[][]) {
    g.clearGroups();
    let inicio = 0;
    for (const [de, ate] of intervalos) {
      if (de > inicio) g.addGroup(inicio, de - inicio, 0);
      inicio = ate;
    }
    if (total > inicio) g.addGroup(inicio, total - inicio, 0);
  }
  let animPiso = 0;
  let animSubida = 0, duracaoSubida = 1800;
  function fimDaSubida() {
    animSubida = 0; SUBIDA.uSubida.value = 1; materialLinha.opacity = .55; linhas.visible = true;
    predios.castShadow = true; sombraPronta = false;
  }
  const interno = interiores(container, geo.edificios, e => aoClicar?.({id: e.id, nome: e.nome}, e.centro), (id, buffers) => {
    if (piso) { cena.remove(piso); piso.geometry.dispose(); piso = undefined; }
    const ocultas = geo.faixas.filter(f => f.dono === id && id);
    predios.material = id ? [matPredios] : matPredios;
    linhas.material = id ? [materialLinha] : materialLinha;
    recortar(predios.geometry, geo.predios.idx.length, ocultas.map(f => [f.inicio, f.fim]));
    recortar(linhas.geometry, contornos.pos.length / 3, ocultas.map(f => [contornos.indice[f.linhaInicio], contornos.indice[f.linhaFim]]));
    if (buffers) {
      coresOriginais = buffers.cor;
      posicoesOriginais = relevarAndar(buffers.pos);   // o andar sobe inteiro: o terreno não atravessa o piso
      piso = malha({...buffers, cor: buffers.cor.slice(), pos: posicoesOriginais.slice()}, matPiso);
      // O andar novo sobe até o lugar (animação curta, sem com movimento reduzido).
      if (!REDUZIDO) { piso.position.y = -3.2; animPiso = performance.now(); }
      cena.add(piso);
    } else { coresOriginais = undefined; posicoesOriginais = undefined; }
    sombraPronta = false;
  }, acordar, () => voltarAoCampus(), indice => {
    if (!piso || !coresOriginais || !posicoesOriginais) return;
    const {color, position, idPredio} = piso.geometry.attributes;
    color.array.set(coresOriginais);
    position.array.set(posicoesOriginais);
    const cor = new THREE.Color('#1767b3');
    if (indice) for (let v = 0; v < idPredio.count; v++) {
      if (idPredio.getX(v) !== indice) continue;
      color.setXYZ(v, cor.r, cor.g, cor.b);
      position.setY(v, posicoesOriginais[v * 3 + 1] + .35);
    }
    color.needsUpdate = true;
    position.needsUpdate = true;
    piso.geometry.computeBoundingSphere();
    acordar();
  });
  // Primeiro quadro de verdade: só aí a tela de carregamento pode sair (main.ts).
  let avisarPronto: (() => void) | null = null;
  const primeiroQuadro = new Promise<void>((ok) => { avisarPronto = ok; });
  function desenhar(agora: number) {
    if (encoberto()) { quadro = 0; return; }
    if (animPiso && piso) {
      const k = Math.min(1, (agora - animPiso) / 520), e = 1 - (1 - k) ** 3;
      piso.position.y = -3.2 * (1 - e) + Math.sin(k * Math.PI) * .25;
      if (k < 1) mexendo = agora; else { animPiso = 0; piso.position.y = 0; sombraPronta = false; }
    }
    if (animSubida) {
      const k = Math.min(1, (agora - animSubida) / duracaoSubida);
      SUBIDA.uSubida.value = k;
      linhas.visible = k > .85;
      materialLinha.opacity = .55 * THREE.MathUtils.clamp((k - .85) / .15, 0, 1);
      if (k < 1) mexendo = agora; else fimDaSubida();
    }
    if (voo) {
      const t = Math.min(1, (agora - voo.t0) / voo.dur), k = t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      controles.target.lerpVectors(voo.de, voo.para, k);
      camera.position.lerpVectors(voo.camDe, voo.camPara, k);
      if (voo.arco) {
        // sobe afastando do alvo, no meio do voo (sen(πk)), e desce no destino
        const sobe = Math.sin(Math.PI * k) * voo.arco;
        const dir = camera.position.clone().sub(controles.target).normalize();
        camera.position.addScaledVector(dir, sobe);
      }
      if (t >= 1) voo = null;
      mexendo = agora;
    }
    if (aplicarZoom(ultimoQuadro ? Math.min(50, agora - ultimoQuadro) : 16)) mexendo = agora;
    if (aplicarInercia(ultimoQuadro ? Math.min(50, agora - ultimoQuadro) : 16)) mexendo = agora;
    if (passoSeguir(ultimoQuadro ? Math.min(50, agora - ultimoQuadro) : 16)) mexendo = agora;
    if (Math.abs(dyAlvo - dyAtual) > .5) {
      dyAtual += (dyAlvo - dyAtual) * (1 - Math.exp(-(ultimoQuadro ? Math.min(50, agora - ultimoQuadro) : 16) / 90));
      const w = container.clientWidth, h = container.clientHeight;
      camera.setViewOffset(w, h, dxPainel(), dyAtual, w, h);
      camera.updateProjectionMatrix();
      mexendo = agora;
    }
    ultimoQuadro = agora;
    controles.update();
    // mantém o alvo dentro do campus
    controles.target.x = THREE.MathUtils.clamp(controles.target.x, -limite, limite);
    controles.target.z = THREE.MathUtils.clamp(controles.target.z, -limite, limite);
    if (transito) {
      transito.atualizar(ultimoTransito ? (agora - ultimoTransito) / 1000 : 0, REDUZIDO || encoberto());
      ultimoTransito = agora;
    }
    if (bichos) {
      bichos.atualizar(ultimoBicho ? (agora - ultimoBicho) / 1000 : 0, camera.position.distanceTo(controles.target), REDUZIDO || encoberto());
      ultimoBicho = agora;
    }
    ceuVivo.atualizar(ultimoCeu ? (agora - ultimoCeu) / 1000 : 0, agora, encoberto(), camera.position.distanceTo(controles.target) < 700);
    ultimoCeu = agora;
    const ativo = agora - mexendo < 600;
    // ocioso: vento e nuvens a ~24 fps (se a GPU aguenta); com movimento reduzido: nada
    const vivo = vidaAtiva();
    if (vivo) atualizarVida(agora);
    if (ativo || ((ventoParado || vivo) && agora - ultimo > (vivo ? 30 : 41))) {
      if (ativo && ultimo) medir(agora - ultimo);
      uniformes.uTempo.value = REDUZIDO ? 0 : agora / 1000;
      ka?.atualizar(REDUZIDO ? 0 : agora / 1000, camera);
      grupoNuvens.rotation.y = REDUZIDO ? 0 : agora / 900000;
      camera.updateMatrixWorld();
      const distancia = camera.position.distanceTo(controles.target);
      interno.atualizar(camera, paraLngLat(controles.target.x, controles.target.z), zoomDaDistancia(distancia, container.clientHeight), comInterior, distancia, !voo);
      posicionarMarcadores();
      // Plano próximo acompanha a distância: com near fixo em 2 m e a câmera a 1,8 km, o
      // depth buffer não separava as camadas do chão (1 a 2 cm umas das outras) e o chão piscava.
      const perto = THREE.MathUtils.clamp(distancia * .05, 2, 90);
      if (Math.abs(perto - camera.near) > camera.near * .08) { camera.near = perto; camera.updateProjectionMatrix(); }
      if (!sombraPronta) { renderer.shadowMap.needsUpdate = true; sombraPronta = true; }
      renderer.render(cena, camera);
      if (avisarPronto) { const ok = avisarPronto; avisarPronto = null; requestAnimationFrame(() => ok()); }
      ultimo = agora;
    }
    quadro = ativo || ventoParado || vidaAtiva() ? requestAnimationFrame(desenhar) : 0;
  }
  document.addEventListener('visibilitychange', visibilidade);
  const pararDeOuvir = ouvir('mapa-visibilidade', visibilidade);

  const redimensionar = () => {
    camera.aspect = container.clientWidth / container.clientHeight;
    centroOptico();
    renderer.setSize(container.clientWidth, container.clientHeight);
    acordar();
  };
  const ro = new ResizeObserver(redimensionar);
  ro.observe(container);
  /* ---- rota, marcadores, tema e câmera para a navegação (navegar.ts) ---- */
  /* ---- vida no mapa (28/11): alfinete 3D que cai e flutua no destino, anel pulsando em volta
     do prédio escolhido e um brilho que percorre a rota. Leves (poucos triângulos) e parados
     com movimento reduzido. ---- */
  const vidaGrupo = new THREE.Group();
  cena.add(vidaGrupo);
  const matPinoCabeca = toon({color: '#c0582f'});
  const matPinoMiolo = new THREE.MeshBasicMaterial({color: '#fbf6ec'});
  const pino3d = new THREE.Group();
  {
    const cabeca = new THREE.Mesh(new THREE.SphereGeometry(2.3, 20, 14), matPinoCabeca);
    cabeca.position.y = 7.2;
    const ponta = new THREE.Mesh(new THREE.ConeGeometry(1.55, 4.6, 18).rotateX(Math.PI), matPinoCabeca);
    ponta.position.y = 3.9;
    const miolo = new THREE.Mesh(new THREE.SphereGeometry(.95, 14, 10), matPinoMiolo);
    miolo.position.set(0, 7.4, 1.9);
    const corpo = new THREE.Group();
    corpo.add(cabeca, ponta, miolo);
    corpo.name = 'corpo';
    const sombra = new THREE.Mesh(new THREE.CircleGeometry(2.2, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: '#2b2118', transparent: true, opacity: .28, depthWrite: false}));
    sombra.position.y = .15; sombra.name = 'sombra';
    for (const m of [cabeca, ponta]) m.castShadow = true;
    pino3d.add(corpo, sombra);
    pino3d.visible = false;
    pino3d.renderOrder = 7;
    vidaGrupo.add(pino3d);
  }
  let pinoT0 = 0;
  let halo: THREE.Mesh | null = null, haloT0 = 0;
  const matHalo = new THREE.MeshBasicMaterial({color: '#f3d27a', transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false});
  const cometa = new THREE.Mesh(new THREE.SphereGeometry(1.05, 14, 10), new THREE.MeshBasicMaterial({color: '#fff8e6', transparent: true}));
  cometa.renderOrder = 8;
  cometa.visible = false;
  vidaGrupo.add(cometa);
  let caminho: THREE.Vector3[] = [], acum: number[] = [], cometaT0 = 0;
  // Passeio da câmera na primeira abertura (o topo da tela mostra o mapa girando devagar).
  // tocou numa sala (interiores.ts): a câmera centraliza nela, sem afastar
  ouvir('mapa-centrar', (c) => {
    if (c) irPara({centro: c, zoom: Math.max(19, zoomDaDistancia(camera.position.distanceTo(controles.target), container.clientHeight)), duracao: 650});
  });
  /** (08/12) Saiu do prédio: fecha o interior e a câmera volta à vista do campus inteiro. */
  function voltarAoCampus() {
    interno.abrirInterior(null);
    const {alvo, dist} = vistaDeAbertura;
    irPara({centro: paraLngLat(alvo.x, alvo.z), zoom: zoomDaDistancia(dist, container.clientHeight), rumo: -32.3, inclinacao: 50, duracao: 1100});
  }
  /* (08/12) Primeira tela: tocar num atalho ("acho sua sala", "RU", "eventos") mostra o prédio
     no mapa lá em cima: para o passeio, voa até ele e acende o contorno. */
  ouvir('mapa-mostrar', (id) => {
    const ed = id ? geo.edificios.find((x) => x.id === id) : null;
    if (!ed) return;
    // pausa o passeio das boas-vindas: o prédio escolhido fica girando devagar e o passeio
    // retoma depois de um tempo
    clearTimeout(passeioTimer);
    controles.autoRotateSpeed = .6;
    controles.autoRotate = passeioAtivo && !REDUZIDO;
    irPara({centro: ed.centro, zoom: container.clientWidth >= 900 ? 18 : 17.6, inclinacao: 58, duracao: 1300});
    destacarPredio(id);
    if (passeioAtivo) passeioTimer = window.setTimeout(passoDoPasseio, 9000);
  });
  /* (11/12) Passeio das boas-vindas: a câmera visita os prédios um a um (chega perto, girando em
     volta de cada um) e de tempos em tempos abre para o campus inteiro. Trocar de passo da
     introdução desmonta e monta a tela de novo: o passeio continua de onde estava. Tocar num
     atalho (mapa-mostrar) pausa o passeio enquanto o prédio escolhido aparece. */
  const ROTEIRO = ['uac', 'ru', 'ldtea', '', 'ued', 'lab-foguetes', 'quadra', '']
    .map((id) => id ? geo.edificios.find((x) => x.id === id) ?? null : null);
  let passeioAtivo = false, passeioPasso = 0, passeioTimer = 0, passeioFim = 0;
  const rumoDaCamera = () => THREE.MathUtils.radToDeg(Math.atan2(-(camera.position.x - controles.target.x), camera.position.z - controles.target.z));
  function passoDoPasseio() {
    if (!passeioAtivo) return;
    const ed = ROTEIRO[passeioPasso++ % ROTEIRO.length];
    const largo = container.clientWidth >= 900;
    const rumo = rumoDaCamera() + 55;
    if (ed) {
      // perto do prédio, girando mais rápido em volta dele
      controles.autoRotateSpeed = .7;
      irPara({centro: ed.centro, zoom: largo ? 18.2 : 17.8, inclinacao: 60, rumo, duracao: 3200});
    } else {
      // respiro: abre para o campus inteiro e gira devagar
      controles.autoRotateSpeed = .45;
      centroOptico();
      irPara({centro: CENTRO_BORDA, zoom: largo ? 16.6 : 16.2, inclinacao: 52, rumo, duracao: 3200});
    }
    controles.autoRotate = true;
    passeioTimer = window.setTimeout(passoDoPasseio, ed ? 9500 : 6500);
  }
  ouvir('mapa-passeio', (sim) => {
    clearTimeout(passeioFim);
    if (!sim) {
      // a próxima tela da introdução liga de novo logo em seguida: só para se ninguém ligar
      passeioFim = window.setTimeout(() => {
        passeioAtivo = false; clearTimeout(passeioTimer); controles.autoRotate = false; acordar();
      }, 400);
      return;
    }
    if (passeioAtivo || REDUZIDO) {
      if (REDUZIDO) { centroOptico(); irPara({centro: CENTRO_BORDA, zoom: container.clientWidth >= 900 ? 16.6 : 16.2, inclinacao: 52, duracao: 0}); }
      return;
    }
    passeioAtivo = true;
    // começa no campus inteiro e logo vai ao primeiro prédio
    controles.autoRotateSpeed = .45; controles.autoRotate = true;
    centroOptico();
    irPara({centro: CENTRO_BORDA, zoom: container.clientWidth >= 900 ? 16.6 : 16.2, inclinacao: 52, duracao: 1200});
    clearTimeout(passeioTimer);
    passeioTimer = window.setTimeout(passoDoPasseio, 3000);
    acordar();
  });
  // A introdução pode abrir antes do mapa (limite de 10 s em Abertura.tsx): o aviso de começar o
  // passeio já passou, então o mapa confere sozinho se a tela de boas-vindas está aberta.
  if (document.querySelector('.abertura-mapa--vivo')) emitir('mapa-passeio', true);
  /* Tela parada: depois de 20 s sem toque, rolagem ou tecla, e só no mapa livre (sem busca,
     folha, prédio aberto, rota ou outra tela por cima), a câmera abre um pouco e passa a girar
     devagar em volta do campus, como vitrine. Qualquer toque para na hora, onde estiver.
     Com "movimento reduzido", não acontece. */
  const OCIOSO_MS = 20000;
  let ultimoToque = performance.now(), passeando = false;
  const mapaLivre = () => !['buscando', 'folha-aberta', 'interior-aberto', 'navegando', 'app-tela-aberta', 'maquete'].some((c) => document.body.classList.contains(c))
    && !document.body.hasAttribute('data-mapa-encoberto') && !document.hidden;
  const pararPasseio = () => {
    ultimoToque = performance.now();
    if (!passeando) return;
    passeando = false;
    controles.autoRotate = false;
    voo = null;   // se ainda estava abrindo o enquadramento, fica onde está
  };
  for (const tipo of ['pointerdown', 'wheel', 'keydown', 'touchstart'] as const) addEventListener(tipo, pararPasseio, {passive: true, capture: true});
  if (!REDUZIDO) setInterval(() => {
    if (passeando || controles.autoRotate || performance.now() - ultimoToque < OCIOSO_MS || !mapaLivre()) return;
    passeando = true;
    controles.autoRotateSpeed = .28;
    controles.autoRotate = true;
    // abre um pouco para o campus caber, sem pular de lugar (voo suave de 2,5 s)
    if (zoomDaDistancia(camera.position.distanceTo(controles.target), container.clientHeight) > 17.2) irPara({zoom: 16.9, inclinacao: 56, duracao: 2500});
    acordar();
  }, 2000);

  // Quem anda na rota (navegação e prévia) é o pet: o desenho 2.5D (OpenMascot) numa camada por
  // cima do mapa, presa ao ponto 3D da rota a cada quadro. Antes da escolha, o Milton.
  let miltonAlvo: THREE.Vector3 | null = null;
  let petRota: {el: HTMLDivElement; pet: PetMontado; pos: THREE.Vector3} | null = null;
  const naTela = new THREE.Vector3();
  function miltonNoMapa(ponto: [number, number, number] | null, _rumo = 0, gesto?: string) {
    if (!ponto) { if (petRota) { petRota.el.hidden = true; petRota.pet.gesto('parar'); } miltonAlvo = null; acordar(); return; }
    if (!petRota) {
      const el = document.createElement('div');
      el.className = 'pet-na-rota'; el.setAttribute('aria-hidden', 'true'); el.hidden = true;
      container.append(el);
      const pet = montarPet(el, {interativo: false});
      petRota = {el, pet, pos: new THREE.Vector3()};
    }
    const [x, z] = paraLocal([ponto[0], ponto[1]]);
    const novo = new THREE.Vector3(x, ponto[2] + alturaEm(x, z), z);
    if (petRota.el.hidden || !miltonAlvo) petRota.pos.copy(novo);
    petRota.el.hidden = false;
    miltonAlvo = novo;
    petRota.pet.gesto(gesto || 'andar');
    acordar();
  }
  const vidaAtiva = () => !REDUZIDO && !encoberto() && (Boolean(bichos?.ativos()) || Boolean(transito?.ativos()) || pino3d.visible || Boolean(halo) || cometa.visible || controles.autoRotate || Boolean(petRota && !petRota.el.hidden) || Boolean(ka?.perto) || ceuVivo.ativo());
  // mapa parado: de tempos em tempos vê se é hora de alguém passar voando (aí acorda o desenho)
  setInterval(() => { if (!encoberto() && ceuVivo.quer(performance.now())) acordar(); }, 4000);
  function atualizarVida(agora: number) {
    if (petRota && !petRota.el.hidden) {
      if (miltonAlvo) petRota.pos.lerp(miltonAlvo, .25);
      naTela.copy(petRota.pos).project(camera);
      petRota.el.style.visibility = naTela.z > 1 ? 'hidden' : '';
      petRota.el.style.transform = `translate(${((naTela.x + 1) / 2 * container.clientWidth).toFixed(1)}px, ${((1 - naTela.y) / 2 * container.clientHeight).toFixed(1)}px)`;
    }
    if (pino3d.visible) {
      const t = (agora - pinoT0) / 1000;
      const corpo = pino3d.getObjectByName('corpo')!, sombra = pino3d.getObjectByName('sombra')!;
      // cai do alto com um quique e depois flutua devagar, girando
      const queda = t < .55 ? 1 - (t / .55) ** 2 : 0;
      const quique = t >= .55 && t < 1 ? Math.sin(((t - .55) / .45) * Math.PI) * 1.4 : 0;
      const flutua = t >= 1 ? Math.sin((t - 1) * 2.2) * .6 + .6 : 0;
      corpo.position.y = queda * 28 + quique + flutua;
      corpo.rotation.y = t * .9;
      const s = 1 - Math.min(.45, (corpo.position.y) / 40);
      sombra.scale.setScalar(s);
    }
    if (halo) {
      const t = (agora - haloT0) / 1000;
      const k = (t % 1.8) / 1.8;
      halo.scale.setScalar(1 + k * .14);
      matHalo.opacity = .85 * (1 - k) + .15;
    }
    if (cometa.visible && caminho.length > 1) {
      const total = acum[acum.length - 1];
      const vel = Math.max(25, total / 3.2);   // percorre a rota em ~3 s (mínimo 25 m/s)
      const s = (((agora - cometaT0) / 1000) * vel) % (total + vel * .8);
      if (s > total) { cometa.scale.setScalar(.001); return; }
      let i = acum.findIndex((v) => v >= s);
      if (i <= 0) i = 1;
      const k = (s - acum[i - 1]) / ((acum[i] - acum[i - 1]) || 1);
      cometa.position.lerpVectors(caminho[i - 1], caminho[i], k);
      cometa.position.y += .9;
      cometa.scale.setScalar(.8 + Math.sin(agora / 120) * .15);
    }
  }
  function destino3d(ponto: [number, number, number] | null) {
    if (!ponto) { pino3d.visible = false; acordar(); return; }
    const [x, z] = paraLocal([ponto[0], ponto[1]]);
    pino3d.position.set(x, ponto[2] + alturaEm(x, z), z);
    pino3d.visible = true;
    pinoT0 = performance.now();
    acordar();
  }
  function destacarPredio(id: string | null) {
    if (halo) { vidaGrupo.remove(halo); halo.geometry.dispose(); halo = null; }
    const e = id ? geo.edificios.find((x) => x.id === id) : null;
    if (e && e.anel.length > 2) {
      const pts = e.anel.map((p) => { const [x, z] = paraLocal(p); return [x, .35 + alturaEm(x, z), z] as [number, number, number]; });
      const [cx, cz] = paraLocal(e.centro);
      const g = faixa([...pts, pts[0]], 1.4, 0);
      g.translate(-cx, 0, -cz);
      halo = new THREE.Mesh(g, matHalo);
      halo.position.set(cx, 0, cz);
      halo.renderOrder = 4;
      vidaGrupo.add(halo);
      haloT0 = performance.now();
    }
    acordar();
  }
  const grupoRota = new THREE.Group();
  cena.add(grupoRota);
  // Dentro do prédio a rota fica por cima de tudo (como no Waze): dá para ver o trecho lá dentro.
  const matBorda = new THREE.MeshBasicMaterial({color: '#ffffff', side: THREE.DoubleSide, depthTest: false, depthWrite: false});
  // (08/12) azul forte de app de mapa, com borda branca larga: a verde-musgo sumia na grama
  const matFaixa = new THREE.MeshBasicMaterial({color: '#2f7be0', side: THREE.DoubleSide, depthTest: false, depthWrite: false});
  /* (11/12) Fora dos prédios a rota respeita a profundidade: morro, árvore e prédio na frente a
     escondem, e ela fica colada no chão (antes, desenhada por cima de tudo, passava por cima das
     copas e parecia flutuar onde o terreno sobe). O polygonOffset puxa a faixa um pouco para a
     câmera, para não piscar contra o chão. Um "fantasma" claro, sem profundidade, mostra o trecho
     escondido, para a linha não parecer cortada. */
  const perto = {polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8};
  const matBordaChao = new THREE.MeshBasicMaterial({color: '#ffffff', side: THREE.DoubleSide, depthWrite: false, ...perto});
  const matFaixaChao = new THREE.MeshBasicMaterial({color: '#2f7be0', side: THREE.DoubleSide, depthWrite: false, ...perto});
  const matFantasma = new THREE.MeshBasicMaterial({color: '#2f7be0', side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, opacity: .28});
  /** Faixa plana de largura `w` ao longo da linha, um pouco acima do piso de cada trecho. */
  function faixa(pts: TrechoRota, w: number, y: number): THREE.BufferGeometry {
    const pos: number[] = [], idx: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let dx = b[0] - a[0], dz = b[2] - a[2];
      const l = Math.hypot(dx, dz) || 1;
      dx /= l; dz /= l;
      const [x, h, z] = pts[i];
      pos.push(x - dz * w / 2, h + y, z + dx * w / 2, x + dz * w / 2, h + y, z - dx * w / 2);
      if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    return g;
  }
  const camadaMarcas = document.createElement('div');
  camadaMarcas.className = 'tres-marcas';
  container.append(camadaMarcas);
  const marcasMapa = new Map<string, {el: HTMLElement; pos: THREE.Vector3}>();
  const vm = new THREE.Vector3();
  function posicionarMarcadores() {
    const w = container.clientWidth, h = container.clientHeight;
    for (const {el, pos} of marcasMapa.values()) {
      vm.copy(pos).project(camera);
      const fora = Math.abs(vm.z) > 1;
      el.hidden = fora;
      if (!fora) el.style.transform = 'translate(' + Math.round((vm.x + 1) * w / 2) + 'px,' + Math.round((1 - vm.y) * h / 2) + 'px)';
    }
  }
  const rumoAtual = () => THREE.MathUtils.radToDeg(Math.atan2(-(camera.position.x - controles.target.x), (camera.position.z - controles.target.z)));
  const inclinacaoAtual = () => THREE.MathUtils.radToDeg(new THREE.Spherical().setFromVector3(camera.position.clone().sub(controles.target)).phi);
  const enquadrar: Mapa3D['enquadrar'] = (pontos, {rumo, inclinacao, duracao = 900} = {}) => {
    if (!pontos.length) return;
    const xs = pontos.map((p) => paraLocal([p[0], p[1]]));
    const x0 = Math.min(...xs.map((p) => p[0])), x1 = Math.max(...xs.map((p) => p[0]));
    const z0 = Math.min(...xs.map((p) => p[1])), z1 = Math.max(...xs.map((p) => p[1]));
    const meia = Math.max(30, Math.max(x1 - x0, z1 - z0) / 2 * 1.15);
    // (08/12) Cabe na parte do mapa à vista: na altura, a faixa livre acima da folha (com a
    // inclinação, o chão aparece encurtado, ~0,8); na largura, a tela inteira. Antes as duas
    // contas se somavam (largura pela tela e depois tudo de novo pela faixa) e a rota ficava
    // minúscula, com a câmera lá longe.
    const h = container.clientHeight, w = container.clientWidth, t = Math.tan(THREE.MathUtils.degToRad(CAMPO_DE_VISAO / 2));
    const dist = Math.min(1700, Math.max(meia * .8 / t * (h / alturaLivre()), meia / (t * (w / h))));
    irPara({centro: paraLngLat((x0 + x1) / 2, (z0 + z1) / 2), zoom: zoomDaDistancia(dist, h), rumo, inclinacao, duracao});
  };
  const CORES_TEMA = {
    claro: {cima: '#7fb8e0', meio: '#bfe0ef', horizonte: '#f8e6c6', nevoa: '#dfe6c9', ceuLuz: '#dcecf5', chaoLuz: '#b89a6c', hemi: 1.05, sol: 2.1, corSol: '#ffe0b0'},
    // noite "Azul profundo" do Figma: céu marinho, luz fria e mais fraca
    escuro: {cima: '#0f1830', meio: '#1b2849', horizonte: '#36466e', nevoa: '#1b2849', ceuLuz: '#8fa5d6', chaoLuz: '#2a2a3a', hemi: .75, sol: .9, corSol: '#b9c8f0'},
  };
  const aplicarTema = (escuro: boolean) => {
    const c = CORES_TEMA[escuro ? 'escuro' : 'claro'];
    const u = (malhaCeu.material as THREE.ShaderMaterial).uniforms;
    u.cima.value.set(c.cima); u.meio.value.set(c.meio); u.horizonte.value.set(c.horizonte);
    (cena.fog as THREE.Fog).color.set(c.nevoa);
    hemi.color.set(c.ceuLuz); hemi.groundColor.set(c.chaoLuz); hemi.intensity = c.hemi;
    sol.color.set(c.corSol); sol.intensity = c.sol;
    grupoNuvens.visible = !escuro;
    ceuVivo.tema(escuro);
    acordar();
  };
  // (11/12) o mapa segue o sol (clima.ts), não o tema do app: base sempre clara; a noite vem da hora
  aplicarTema(false);


  // compila os shaders antes do primeiro quadro (evita o engasgo na primeira imagem)
  renderer.compile(cena, camera);
  acordar();


  return {
    canvas: renderer.domElement,
    pronto: () => primeiroQuadro,
    subirPredios: (duracao = 1800) => {
      if (REDUZIDO || duracao <= 0 || SUBIDA.uSubida.value >= 1) { fimDaSubida(); acordar(); return; }
      duracaoSubida = duracao; animSubida = performance.now(); acordar();
    },
    irPara,
    zoom: () => zoomDaDistancia(camera.position.distanceTo(controles.target), container.clientHeight),
    rumo: rumoAtual,
    inclinacao: inclinacaoAtual,
    centro: () => paraLngLat(controles.target.x, controles.target.z),
    vistaInicial: () => {
      const [x0, z0, x1, z1] = geo.caixa.every(Number.isFinite) ? geo.caixa : [-300, -400, 300, 100];
      enquadrar([[...paraLngLat(x0, z0), 0], [...paraLngLat(x1, z1), 0]], {rumo: -32.3, inclinacao: 50});
    },
    enquadrar,
    interior(ligado) { comInterior = ligado; acordar(); },
    abrirInterior(predio) { interno.abrirInterior(predio); acordar(); },
    destino3d,
    destacarPredio,
    miltonNoMapa,
    focarSala(predio, codigo) { interno.focar(predio, codigo); acordar(); },
    andar(predio, nivel) { interno.andar(predio, nivel); acordar(); },
    tinta(cor, forca) {
      TINTA.uTintaCor.value.set(cor);
      TINTA.uTintaForca.value = Math.max(0, Math.min(.82, forca * .9));
      acordar();
    },
    luzes(postesAcesos, janelas) {
      TINTA.uJanelas.value = janelas;
      TINTA.uLampadas.value = postesAcesos;
      noite.definir(postesAcesos);
      ka?.noite(postesAcesos);
      acordar();
    },
    pisca(valor) { noite.piscar(valor); acordar(); },
    luz({position, color, intensity}) {
      // Mesma convenção do MapLibre: azimute a partir do norte, no sentido horário; polar a partir do zênite.
      if (position && position.length >= 3) {
        const az = THREE.MathUtils.degToRad(position[1]), po = THREE.MathUtils.degToRad(Math.min(position[2], 88));
        sol.position.set(sol.target.position.x + Math.sin(po) * Math.sin(az) * 700, Math.cos(po) * 700 + 60, sol.target.position.z - Math.sin(po) * Math.cos(az) * 700);
      }
      if (color) sol.color.set(color);
      if (intensity !== undefined) {
        sol.intensity = .35 + intensity * 3.2;      // 0..1 do MapLibre -> luz toon
        hemi.intensity = .45 + intensity * 1.1;
      }
      sombraPronta = false;
      acordar();
    },
    ceu(c) {
      const u = (malhaCeu.material as THREE.ShaderMaterial).uniforms;
      const cor = (k: string) => (typeof c[k] === 'string' ? String(c[k]) : null);
      if (cor('sky-color')) { u.cima.value.set(cor('sky-color')!); u.meio.value.copy(u.cima.value).lerp(new THREE.Color(cor('horizon-color') || cor('sky-color')!), .45); }
      if (cor('horizon-color')) { u.horizonte.value.set(cor('horizon-color')!); hemi.color.set(cor('horizon-color')!).lerp(new THREE.Color('#ffffff'), .4); }
      if (cor('fog-color')) (cena.fog as THREE.Fog).color.set(cor('fog-color')!);
      acordar();
    },
    tema: aplicarTema,
    voltarAoCampus() { voltarAoCampus(); acordar(); },
    rota(trechos, internos) {
      for (const m of [...grupoRota.children] as THREE.Mesh[]) { grupoRota.remove(m); m.geometry.dispose(); }
      // (08/12) os trechos já vêm com a altura do chão em cada ponto (navegar.ts, trechosDa)
      caminho = (trechos || []).flat().map(([x, y, z]) => new THREE.Vector3(x, y, z));
      acum = [0];
      for (let i = 1; i < caminho.length; i++) acum.push(acum[i - 1] + caminho[i].distanceTo(caminho[i - 1]));
      cometa.visible = caminho.length > 1;
      cometaT0 = performance.now();
      (trechos || []).forEach((t, i) => {
        if (t.length < 2) return;
        const dentro = internos?.[i] ?? false;
        const borda = new THREE.Mesh(faixa(t, 3.4, .25), dentro ? matBorda : matBordaChao);
        const meio = new THREE.Mesh(faixa(t, 2.2, .3), dentro ? matFaixa : matFaixaChao);
        borda.renderOrder = 5; meio.renderOrder = 6;
        grupoRota.add(borda, meio);
        if (!dentro) { const fantasma = new THREE.Mesh(faixa(t, 2.2, .3), matFantasma); fantasma.renderOrder = 4; grupoRota.add(fantasma); }
      });
      acordar();
    },
    marcador(id, ponto, el) {
      const atual = marcasMapa.get(id);
      if (!ponto) { atual?.el.remove(); marcasMapa.delete(id); acordar(); return; }
      const [x, z] = paraLocal([ponto[0], ponto[1]]);
      if (atual && (!el || el === atual.el)) atual.pos.set(x, ponto[2] + alturaEm(x, z), z);
      else {
        atual?.el.remove();
        const novo = el || document.createElement('div');
        camadaMarcas.append(novo);
        marcasMapa.set(id, {el: novo, pos: new THREE.Vector3(x, ponto[2] + alturaEm(x, z), z)});
      }
      acordar();
    },
    info: () => ({...renderer.info.render, dpr: renderer.getPixelRatio()}),
    seguir(o) {
      if (!o) { seguindo = null; centroOptico(); acordar(); return; }
      const [x, z] = paraLocal([o.ponto[0], o.ponto[1]]);
      const alvo = new THREE.Vector3(x, o.ponto[2] + alturaEm(x, z), z);
      const rumo = o.rumo === undefined ? seguindo?.rumo ?? null : o.rumo;
      if (!seguindo) {
        seguindo = {alvo, rumo, manual: false, pausado: false};
        centroOptico();
        irPara({centro: [o.ponto[0], o.ponto[1]], zoom: o.zoom ?? 19, inclinacao: o.inclinacao ?? 56, rumo: rumo ?? undefined, duracao: 1000});
        return;
      }
      seguindo.alvo.copy(alvo);
      if (rumo !== null) seguindo.rumo = rumo;
      acordar();
    },
    aoPausarSeguir(f) { aoPausarSeguir = f; },
    retomarSeguir() {
      if (!seguindo) return;
      seguindo.pausado = false;
      seguindo.manual = false;
      seguindo.rumo = seguindo.rumo ?? rumoAtualGraus();
      centroOptico();
      const p = paraLngLat(seguindo.alvo.x, seguindo.alvo.z);
      irPara({centro: p, zoom: Math.max(18.4, zoomDaDistancia(camera.position.distanceTo(controles.target), container.clientHeight)), inclinacao: 56, rumo: seguindo.rumo, duracao: 700});
    },
    aoClicarPredio(f) { aoClicar = f; },
    destruir() {
      interno.destruir(); piso?.geometry.dispose(); matPiso.dispose();
      ro.disconnect(); cancelAnimationFrame(quadro);
      document.removeEventListener('visibilitychange', visibilidade);
      pararDeOuvir();
      controles.dispose(); renderer.dispose();
    },
  };
}
