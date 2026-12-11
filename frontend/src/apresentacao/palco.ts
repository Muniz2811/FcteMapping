/* Palco 3D da apresentação: renderer, luz, chão creme do app, câmera que voa entre tomadas e
   etiquetas HTML presas a objetos 3D (CSS2DRenderer). Cada cena registra um `quadro(t, dt)`.
   Paleta e fontes vêm dos tokens do app (tokens.css), para a apresentação ter a cara do Coleta. */
import * as THREE from 'three';
import {CSS2DObject, CSS2DRenderer} from 'three/examples/jsm/renderers/CSS2DRenderer.js';

export const COR = {
  fundo: 0xf4ebd9, superficie: 0xfbf6ec, sutil: 0xefe4cf, borda: 0xe6dac3, tinta: 0x3b3a36,
  ipe: 0xf3d27a, ipeS: 0xd9ae4e, rosa: 0xeda9a6, salvia: 0xa9c98f, salviaS: 0x7fa567,
  lilas: 0xb9aedc, lilasS: 0x9487bf, ceu: 0x9ccbe3, ceuS: 0x73a8c6, terracota: 0xe9a271, terracotaS: 0xc97c4c,
  mapa: 0x3e79b4, ru: 0xec7e45, eventos: 0x5aa8c5, milton: 0xa7734a, perfil: 0xa368b4, kampi: 0x4279b2, faisca: 0xfdc53a, inativo: 0xcbbfa8,
};

export interface Tomada {pos: [number, number, number]; alvo: [number, number, number]; fov?: number}
type Quadro = (t: number, dt: number) => void;

const suave = (x: number) => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const reduzMovimento = matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Palco {
  readonly cena = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(42, 1, .1, 900);
  readonly renderer: THREE.WebGLRenderer;
  readonly rotulos = new CSS2DRenderer();
  private quadros = new Set<Quadro>();
  private voo: {de: Tomada; para: Tomada; t0: number; dur: number} | null = null;
  readonly olhar = new THREE.Vector3();
  private sol!: THREE.DirectionalLight;
  private tAtual = 0;
  /** Deriva lenta da câmera em volta do alvo (dá vida às telas paradas). */
  deriva = 1;
  /** Fração da largura que o centro da imagem anda para a direita (abre espaço para o cartão). */
  desvio = 0;
  private desvioAtual = 0;

  constructor(raiz: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({antialias: true, alpha: false, powerPreference: 'high-performance'});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    raiz.append(this.renderer.domElement);
    this.rotulos.domElement.className = 'palco-rotulos';
    raiz.append(this.rotulos.domElement);

    this.cena.background = new THREE.Color(COR.fundo);
    this.cena.fog = new THREE.Fog(COR.fundo, 130, 430);
    const ceu = new THREE.HemisphereLight(0xfff6e6, 0xd9c7a6, 1.35);
    this.cena.add(ceu);
    const sol = this.sol = new THREE.DirectionalLight(0xfff1dc, 2.1);
    sol.position.set(40, 70, 30);
    sol.castShadow = true;
    sol.shadow.mapSize.set(2048, 2048);
    Object.assign(sol.shadow.camera, {left: -160, right: 160, top: 160, bottom: -160, near: 1, far: 400});
    sol.shadow.bias = -.0004;
    sol.shadow.radius = 6;
    this.cena.add(sol, sol.target);

    // Chão: disco creme do app, com uma malha de pontos discreta (como o papel do mapa).
    const chao = new THREE.Mesh(new THREE.CircleGeometry(1200, 96), new THREE.MeshStandardMaterial({color: COR.sutil, roughness: 1}));
    chao.rotation.x = -Math.PI / 2;
    chao.receiveShadow = true;
    this.cena.add(chao);
    const pontos = new THREE.BufferGeometry();
    const p: number[] = [];
    for (let x = -330; x <= 330; x += 7) for (let z = -330; z <= 330; z += 7) p.push(x, .02, z);
    pontos.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    this.cena.add(new THREE.Points(pontos, new THREE.PointsMaterial({color: COR.borda, size: .35, sizeAttenuation: true})));

    addEventListener('resize', () => this.ajustar());
    this.ajustar();
    this.camera.position.set(0, 40, 60);
    this.renderer.setAnimationLoop((ms) => this.desenhar(ms / 1000));
  }

  private ajustar() {
    const w = innerWidth, h = innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.rotulos.setSize(w, h);
  }

  aoQuadro(f: Quadro): () => void { this.quadros.add(f); return () => this.quadros.delete(f); }

  /** Voa até a tomada. Sem animação se a pessoa pediu menos movimento. */
  irPara(t: Tomada, dur = 1.8) {
    const atual: Tomada = {pos: this.camera.position.toArray() as Tomada['pos'], alvo: this.olhar.toArray() as Tomada['alvo'], fov: this.camera.fov};
    this.voo = {de: atual, para: t, t0: this.tAtual, dur: reduzMovimento ? .01 : dur};
  }

  private desenhar(t: number) {
    const dt = Math.min(.05, t - this.tAtual || .016);
    this.tAtual = t;
    if (this.voo) {
      const k = Math.min(1, (t - this.voo.t0) / this.voo.dur), e = suave(k);
      const {de, para} = this.voo;
      // Arco: sobe no meio do voo, como uma câmera de drone passando de uma estação a outra.
      const altura = Math.sin(e * Math.PI) * Math.min(28, new THREE.Vector3(...de.pos).distanceTo(new THREE.Vector3(...para.pos)) * .18);
      this.camera.position.set(
        de.pos[0] + (para.pos[0] - de.pos[0]) * e,
        de.pos[1] + (para.pos[1] - de.pos[1]) * e + altura,
        de.pos[2] + (para.pos[2] - de.pos[2]) * e);
      this.olhar.set(de.alvo[0] + (para.alvo[0] - de.alvo[0]) * e, de.alvo[1] + (para.alvo[1] - de.alvo[1]) * e, de.alvo[2] + (para.alvo[2] - de.alvo[2]) * e);
      const fov = (de.fov ?? 42) + ((para.fov ?? 42) - (de.fov ?? 42)) * e;
      if (Math.abs(this.camera.fov - fov) > .01) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
      if (k >= 1) this.voo = null;
    }
    if (!this.voo && !reduzMovimento && this.deriva) {
      // Respiração da câmera: pequena órbita em torno do alvo.
      const r = .9 * this.deriva;
      this.camera.position.x += Math.sin(t * .23) * r * dt;
      this.camera.position.y += Math.cos(t * .19) * r * .4 * dt;
    }
    this.desvioAtual += (this.desvio - this.desvioAtual) * Math.min(1, dt * 3);
    const w = innerWidth, h = innerHeight;
    if (Math.abs(this.desvioAtual) > .001) this.camera.setViewOffset(w, h, -w * this.desvioAtual, 0, w, h);
    else if (this.camera.view) this.camera.clearViewOffset();
    this.camera.lookAt(this.olhar);
    // O sol acompanha o foco: a sombra fica nítida em qualquer estação.
    this.sol.position.set(this.olhar.x + 40, 70, this.olhar.z + 30);
    this.sol.target.position.set(this.olhar.x, 0, this.olhar.z);
    for (const f of this.quadros) f(t, dt);
    this.renderer.render(this.cena, this.camera);
    this.rotulos.render(this.cena, this.camera);
  }
}

/* ---------- peças de construção, todas no estilo do app (pastel, cantos arredondados) ---------- */

import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export function material(cor: number, opcoes: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return new THREE.MeshStandardMaterial({color: cor, roughness: .78, metalness: 0, ...opcoes});
}

export function bloco(l: number, a: number, p: number, cor: number, raio = .35): THREE.Mesh {
  const m = new THREE.Mesh(new RoundedBoxGeometry(l, a, p, 4, Math.min(raio, l / 2, a / 2, p / 2)), material(cor));
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

/** Etiqueta HTML presa a um objeto 3D (texto nítido e acessível, com as fontes do app). */
export function rotulo(html: string, classe = ''): CSS2DObject {
  const el = document.createElement('div');
  el.className = `r3d ${classe}`.trim();
  el.innerHTML = html;
  return new CSS2DObject(el);
}

/** Tubo curvo entre dois pontos, com partículas correndo (fluxo de dados). */
export function fluxo(de: THREE.Vector3, para: THREE.Vector3, cor: number, {altura = 3, particulas = 6, velocidade = .35, espessura = .09} = {}) {
  const meio = de.clone().lerp(para, .5); meio.y += altura;
  const curva = new THREE.QuadraticBezierCurve3(de, meio, para);
  const grupo = new THREE.Group();
  const tubo = new THREE.Mesh(new THREE.TubeGeometry(curva, 48, espessura, 8, false), material(cor, {transparent: true, opacity: .45}));
  grupo.add(tubo);
  const bolas: THREE.Mesh[] = [];
  const geo = new THREE.SphereGeometry(espessura * 2.6, 16, 12);
  const mat = material(cor, {emissive: cor, emissiveIntensity: .55});
  for (let i = 0; i < particulas; i++) { const b = new THREE.Mesh(geo, mat); bolas.push(b); grupo.add(b); }
  let ativo = 1;
  const quadro = (t: number) => {
    bolas.forEach((b, i) => {
      const u = ((t * velocidade + i / particulas) % 1);
      curva.getPoint(u, b.position);
      b.visible = ativo > .02;
      b.scale.setScalar(ativo * (.6 + .4 * Math.sin(u * Math.PI)));
    });
    (tubo.material as THREE.MeshStandardMaterial).opacity = .12 + .33 * ativo;
  };
  return {grupo, quadro, curva, definir: (v: number) => { ativo = v; }};
}

/** Aproxima um número de um alvo a cada quadro (animações suaves sem biblioteca). */
export function seguir(atual: number, alvo: number, dt: number, rapidez = 4) {
  return atual + (alvo - atual) * Math.min(1, dt * rapidez);
}

/* ---------- marca Kampi em 3D (docs/marca) ---------- */

import {SVGLoader} from 'three/examples/jsm/loaders/SVGLoader.js';

/** Faísca de 4 pontas, o símbolo da IA na marca Kampi, extrudada e com bisel macio. */
export function faisca3d(cor: number = COR.faisca, tamanho = 2): THREE.Mesh {
  const s = new THREE.Shape(), r = tamanho, c = tamanho * .16;
  s.moveTo(0, r);
  s.quadraticCurveTo(c, c, r, 0);
  s.quadraticCurveTo(c, -c, 0, -r);
  s.quadraticCurveTo(-c, -c, -r, 0);
  s.quadraticCurveTo(-c, c, 0, r);
  const g = new THREE.ExtrudeGeometry(s, {depth: tamanho * .22, bevelEnabled: true, bevelThickness: tamanho * .12, bevelSize: tamanho * .1, bevelSegments: 4, curveSegments: 16});
  g.center();
  const m = new THREE.Mesh(g, material(cor, {emissive: cor, emissiveIntensity: .25, roughness: .5}));
  m.castShadow = true;
  return m;
}

/** Símbolo Kampi (capelo azul, faísca e risquinhos amarelos) extrudado a partir do SVG oficial. */
export async function simboloKampi(largura = 24): Promise<THREE.Group> {
  const dados = await new SVGLoader().loadAsync('/assets/marca/kampi-simbolo-cor.svg');
  const g = new THREE.Group();
  for (const caminho of dados.paths) {
    const cor = new THREE.Color(caminho.userData?.style?.fill || '#4279B2');
    const amarelo = cor.getHex() !== 0x4279b2;
    for (const forma of SVGLoader.createShapes(caminho)) {
      const geo = new THREE.ExtrudeGeometry(forma, {depth: amarelo ? 70 : 110, bevelEnabled: true, bevelThickness: 18, bevelSize: 12, bevelSegments: 3, curveSegments: 24});
      const m = new THREE.Mesh(geo, material(cor.getHex(), {roughness: .45, emissive: cor.getHex(), emissiveIntensity: amarelo ? .3 : .08}));
      m.castShadow = true;
      if (amarelo) m.position.z = 30;
      g.add(m);
    }
  }
  // SVG tem y para baixo: vira, centraliza e escala para a largura pedida.
  g.scale.set(1, -1, 1);
  const caixa = new THREE.Box3().setFromObject(g), centro = caixa.getCenter(new THREE.Vector3()), tam = caixa.getSize(new THREE.Vector3());
  g.children.forEach((m) => m.position.sub(new THREE.Vector3(centro.x, -centro.y, 0)));
  const k = largura / tam.x;
  const raiz = new THREE.Group(); raiz.add(g); g.scale.multiplyScalar(k); g.scale.z = k;
  return raiz;
}
