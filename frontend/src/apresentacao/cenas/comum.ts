/* Peças das cenas da apresentação (cenas.ts): a estação, a tomada, a base em maquete, nós e esteiras. */
import * as THREE from 'three';
import {COR, Palco, bloco, fluxo, material, rotulo, seguir, type Tomada} from '../palco.ts';
import {GRADIENTE} from '../../mapa3d/cena/pincel.ts';
import {formaDoConteudo, lateralDaMaquete} from '../../mapa3d/recorte.ts';

export interface Estacao {grupo: THREE.Object3D; centro: THREE.Vector3; passo(n: number): void}
export type V3 = [number, number, number];
export const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Tomada relativa ao centro da estação. */
export const tomada = (c: THREE.Vector3, pos: V3, alvo: V3 = [0, 0, 0], fov = 42): Tomada =>
  ({pos: [c.x + pos[0], c.y + pos[1], c.z + pos[2]], alvo: [c.x + alvo[0], c.y + alvo[1], c.z + alvo[2]], fov});

/** Anima a escala de um objeto até um alvo, com atraso (entradas em cascata). */
export function crescer(p: Palco, obj: THREE.Object3D, alvoFn: () => number, eixo: 'y' | 'xyz' = 'xyz', rapidez = 5) {
  let atual = 0.0001;
  p.aoQuadro((_t, dt) => {
    atual = seguir(atual, alvoFn(), dt, rapidez);
    const s = Math.max(0.0001, atual);
    if (eixo === 'y') obj.scale.y = s; else obj.scale.setScalar(s);
    obj.visible = s > .002;
 });
}

/** Base da estação: um pedaço de campus em maquete, como o mapa do app (recorte.ts): gramado em cima,
    terra em camadas na lateral e o traço marrom na beirada. A praça do meio é de calçada. */
export function base(raio: number) {
  const g = new THREE.Group();
  const pontos: [number, number][] = Array.from({length: 32}, (_, k) => [Math.cos(k / 32 * Math.PI * 2) * raio, Math.sin(k / 32 * Math.PI * 2) * raio]);
  const lateral = lateralDaMaquete(formaDoConteudo(pontos, 0), GRADIENTE, false);
  lateral.scale.y = .35;   // a maquete do campus desce 26 m; a da estação, bem menos
  const grama = new THREE.Mesh(new THREE.CircleGeometry(raio, 32), material(COR.grama));
  grama.rotation.x = -Math.PI / 2; grama.receiveShadow = true;
  const praca = new THREE.Mesh(new THREE.CircleGeometry(raio * .78, 48), material(COR.calcada));
  praca.rotation.x = -Math.PI / 2; praca.position.y = .04; praca.receiveShadow = true;
  g.add(lateral, grama, praca);
  return g;
}

/* ===================== peças de diagrama: nós e esteiras de processamento ===================== */

export interface No {g: THREE.Group; m: THREE.Mesh; ligar(v: number): void}
export function no(titulo: string, sub: string, cor: number, tam: V3 = [6, 2.2, 4], classe = ''): No {
  const g = new THREE.Group();
  const m = bloco(tam[0], tam[1], tam[2], cor);
  m.position.y = tam[1] / 2 + .6;
  const r = rotulo(`<b>${titulo}</b>${sub ? `<small>${sub}</small>` : ''}`, `r3d-no ${classe}`);
  r.position.y = tam[1] + 2.2;
  g.add(m, r);
  const mat = m.material as THREE.MeshToonMaterial;
  mat.emissive = new THREE.Color(cor);
  return {g, m, ligar(x) { mat.emissiveIntensity = x * .45; m.position.y = tam[1] / 2 + .6 + x * .5;}};
}

/** Esteira: nós em linha ligados por fluxos; um pulso percorre os nós em sequência. */
export function esteira(p: Palco, pai: THREE.Group, origem: THREE.Vector3, nos: [string, string, number][], passo = 9, corFluxo = COR.mapa) {
  const g = new THREE.Group(); g.position.copy(origem); pai.add(g);
  const lista = nos.map(([t, s, c], k) => { const n = no(t, s, c, [5.6, 2, 4]); n.g.position.x = k * passo; g.add(n.g); return n;});
  const fl = lista.slice(1).map((_, k) => {
    const f = fluxo(v(k * passo + 2.6, 1.8, 0), v((k + 1) * passo - 2.6, 1.8, 0), corFluxo, {altura: 1.6, particulas: 4, velocidade: .5});
    g.add(f.grupo); return f;
 });
  let ativo = 0;
  p.aoQuadro((t) => {
    for (const f of fl) f.quadro(t);
    const atual = ativo ? (t * .9) % (lista.length + 1) : -9;
    lista.forEach((n, k) => n.ligar(Math.max(0, 1 - Math.abs(atual - k) * 1.2)));
 });
  return {g, ligar(x: number) { ativo = x; fl.forEach((f) => f.definir(x ? 1 : .15));}};
}
