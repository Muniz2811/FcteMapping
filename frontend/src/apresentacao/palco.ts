/* Palco 3D da apresentação, no visual "anime 2.5D" do mapa do app: céu em degradê com nuvens, luz de fim
   de tarde, sombreamento toon em faixas com pinceladas e contorno marrom nas peças (mapa3d/cena e
   mapa3d/contorno.ts). Câmera que voa entre tomadas e etiquetas HTML presas a objetos 3D (CSS2DRenderer).
   Cada cena registra um `quadro(t, dt)`. */
import * as THREE from 'three';
import {CSS2DObject, CSS2DRenderer} from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import {toon} from '../mapa3d/cena/pincel.ts';
import {PIXEL, contornar} from '../mapa3d/contorno.ts';

/** Cor de um token do app (tokens.css), resolvida pelo navegador: o 3D usa as mesmas cores das telas. */
function token(nome: string): number {
  const el = document.createElement('i');
  el.style.color = `var(${nome})`;
  document.body.append(el);
  const css = getComputedStyle(el).color;
  el.remove();
  const ctx = document.createElement('canvas').getContext('2d')!;
  ctx.fillStyle = css; ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return (r << 16) | (g << 8) | b;
}

/** Paleta do 3D: cor de cada módulo e da IA vem dos tokens; o chão, o concreto e o traço são os do mapa
    (construir.worker.ts e contorno.ts), para a apresentação ser o mesmo mundo 2.5D do app. */
export const COR = {
  // módulos (abas) e IA
  mapa: token('--aba-mapa'), ru: token('--aba-ru'), eventos: token('--aba-eventos'), milton: token('--aba-milton'), perfil: token('--aba-perfil'),
  kampi: token('--aba-mapa'), faisca: token('--cor-ia-icone'),
  // tons claros dos mesmos módulos, para peças grandes (plataformas, placas)
  mapaClaro: token('--pal-azul-200'), ruClaro: token('--pal-pessego-250'), eventosClaro: token('--pal-turquesa-250'), perfilClaro: token('--pal-lilas-250'), iaClaro: token('--pal-ipe-150'),
  // apoio: bom, ruim e neutro
  bom: token('--pal-verde-375'), ruim: token('--pal-terracota-375'), inativo: token('--pal-papel-200'),
  // do mapa
  papel: 0xf6f1e6, calcada: 0xecdfc6, grama: 0xa6cc6c,
};
/** Cores de série (nós de diagrama, barras): os módulos do app em ordem. */
export const SERIE = [COR.mapa, COR.ru, COR.eventos, COR.perfil, COR.faisca, COR.milton];

export interface Tomada {pos: [number, number, number]; alvo: [number, number, number]; fov?: number}
type Quadro = (t: number, dt: number) => void;

const suave = (x: number) => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const reduzMovimento = matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Palco {
  readonly cena = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(42, 1, .5, 7000);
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
    this.renderer = new THREE.WebGLRenderer({antialias: true, alpha: true, powerPreference: 'high-performance'});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.NoToneMapping;   // cor chapada, como pintura (igual ao mapa)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    raiz.append(this.renderer.domElement);
    this.rotulos.domElement.className = 'palco-rotulos';
    raiz.append(this.rotulos.domElement);

    // Fundo transparente: atrás do 3D fica o cartaz do capítulo (cor sólida e título gigante, main.ts).
    this.renderer.setClearColor(0x000000, 0);
    this.cena.add(new THREE.HemisphereLight(0xdcecf5, 0xb89a6c, 1.05));
    const sol = this.sol = new THREE.DirectionalLight(0xffe9c7, 2.1);
    sol.position.set(40, 70, 30);
    sol.castShadow = true;
    sol.shadow.mapSize.set(2048, 2048);
    Object.assign(sol.shadow.camera, {left: -160, right: 160, top: 160, bottom: -160, near: 1, far: 400});
    sol.shadow.bias = -.0004;
    this.cena.add(sol, sol.target);

    // Sombra das peças "no fundo": um plano que só recebe sombra, sobre a cor do capítulo.
    const sombra = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.ShadowMaterial({opacity: .16}));
    sombra.rotation.x = -Math.PI / 2;
    sombra.receiveShadow = true;
    this.cena.add(sombra);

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
    this.medirPixel();
  }

  /** Metros por pixel a 1 m da câmera: o contorno (contorno.ts) fica com a mesma espessura em qualquer tela. */
  private medirPixel() { PIXEL.value = 2 * Math.tan(this.camera.fov * Math.PI / 360) / innerHeight; }

  aoQuadro(f: Quadro): () => void { this.quadros.add(f); return () => this.quadros.delete(f); }

  /** A câmera está voando entre tomadas (as etiquetas se escondem até ela parar). */
  get voando(): boolean { return this.voo !== null; }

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
      if (Math.abs(this.camera.fov - fov) > .01) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); this.medirPixel(); }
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

/* ---------- peças de construção, no estilo do mapa (blocos retos, toon, contorno marrom) ---------- */

export type OpcoesMaterial = Pick<THREE.MeshToonMaterialParameters, 'emissive' | 'emissiveIntensity' | 'transparent' | 'opacity' | 'side'>;
export function material(cor: number, opcoes: OpcoesMaterial = {}) {
  return toon({color: cor, ...opcoes});
}

/** Põe o traço marrom do mapa numa peça (casco invertido, contorno.ts). */
export function contorno<T extends THREE.Mesh>(m: T, px = 1.6): T { contornar(m, {px, maximo: .35}); return m; }

/** Bloco reto, como os prédios do mapa, com sombra e contorno. */
export function bloco(l: number, a: number, p: number, cor: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(l, a, p), material(cor));
  m.castShadow = true; m.receiveShadow = true;
  return contorno(m);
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
    (tubo.material as THREE.MeshToonMaterial).opacity = .12 + .33 * ativo;
  };
  return {grupo, quadro, curva, definir: (v: number) => { ativo = v; }};
}

/** Aproxima um número de um alvo a cada quadro (animações suaves sem biblioteca). */
export function seguir(atual: number, alvo: number, dt: number, rapidez = 4) {
  return atual + (alvo - atual) * Math.min(1, dt * rapidez);
}

/* ---------- marca Kampi em 3D (docs/marca) ---------- */


/** Faísca de 4 pontas, o símbolo da IA na marca Kampi, extrudada, com bisel macio e contorno. */
export function faisca3d(cor: number = COR.faisca, tamanho = 2): THREE.Mesh {
  const s = new THREE.Shape(), r = tamanho, c = tamanho * .16;
  s.moveTo(0, r);
  s.quadraticCurveTo(c, c, r, 0);
  s.quadraticCurveTo(c, -c, 0, -r);
  s.quadraticCurveTo(-c, -c, -r, 0);
  s.quadraticCurveTo(-c, c, 0, r);
  const g = new THREE.ExtrudeGeometry(s, {depth: tamanho * .22, bevelEnabled: true, bevelThickness: tamanho * .12, bevelSize: tamanho * .1, bevelSegments: 4, curveSegments: 16});
  g.center();
  const m = new THREE.Mesh(g, material(cor, {emissive: cor, emissiveIntensity: .25}));
  m.castShadow = true;
  return contorno(m);
}
