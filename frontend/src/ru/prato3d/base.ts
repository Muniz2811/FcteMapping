/* Base do prato 3D do RU (prato3d.ts): materiais, montinho, pedaços repetidos numa malha só e as formas. */
import * as THREE from 'three';

/* ---------- materiais e utilidades ---------- */

const materiais = new Map<string, THREE.MeshStandardMaterial>();
export function mat(cor: string, rugosidade = .75, extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  const chave = `${cor}|${rugosidade}|${JSON.stringify(extra)}`;
  let m = materiais.get(chave);
  if (!m) { m = new THREE.MeshStandardMaterial({color: cor, roughness: rugosidade, metalness: 0, ...extra}); materiais.set(chave, m); }
  return m;
}

export const malha = (g: THREE.BufferGeometry, m: THREE.Material) => {
  const x = new THREE.Mesh(g, m);
  x.castShadow = true;
  x.receiveShadow = true;
  return x;
};

/* Montinho: meia esfera achatada, com a borda irregular (comida servida com a concha). */
export function montinho(r: number, h: number, cor: string, rnd: () => number, rugosidade = .8): {obj: THREE.Mesh; altura: (x: number, z: number) => number} {
  const g = new THREE.SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  const ondas = [rnd() * 6, rnd() * 6, rnd() * 6];
  const borda = (a: number) => 1 + .07 * Math.sin(3 * a + ondas[0]) + .05 * Math.sin(5 * a + ondas[1]) + .03 * Math.sin(8 * a + ondas[2]);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = borda(Math.atan2(z, x)) * (1 + .04 * Math.sin(x * 9 + z * 7));
    p.setXYZ(i, x * r * k, y * h * (1 + .06 * Math.sin(x * 11 + z * 5)), z * r * k);
  }
  g.computeVertexNormals();
  const obj = malha(g, mat(cor, rugosidade));
  // Altura da superfície num ponto (x, z) do montinho: para assentar grãos e pedaços por cima.
  const altura = (x: number, z: number) => {
    const d = Math.hypot(x, z) / (r * borda(Math.atan2(z, x)));
    return d >= 1 ? 0 : h * Math.sqrt(1 - d * d);
  };
  return {obj, altura};
}

/* Muitos pedaços iguais (grãos, feijões, folhas) numa malha só: leve até em celular fraco. */
export function espalhar(geo: THREE.BufferGeometry, cores: string[], quantos: number, r: number, altura: (x: number, z: number) => number,
                  rnd: () => number, tamanho: [number, number], rugosidade = .7, deitado = true): THREE.InstancedMesh {
  const inst = new THREE.InstancedMesh(geo, mat('#ffffff', rugosidade), quantos);
  inst.castShadow = true;
  inst.receiveShadow = true;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), pos = new THREE.Vector3();
  const cor = new THREE.Color();
  for (let i = 0; i < quantos; i++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * r * .92;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    pos.set(x, altura(x, z) + tamanho[0] * .2, z);
    e.set(deitado ? (rnd() - .5) * .6 : rnd() * Math.PI, rnd() * Math.PI * 2, deitado ? (rnd() - .5) * .6 : rnd() * Math.PI);
    q.setFromEuler(e);
    const t = tamanho[0] + rnd() * (tamanho[1] - tamanho[0]);
    s.set(t, t, t);
    m.compose(pos, q, s);
    inst.setMatrixAt(i, m);
    inst.setColorAt(i, cor.set(cores[i % cores.length]));
  }
  return inst;
}

export const grao = new THREE.SphereGeometry(1, 8, 6).scale(1, .42, .42);          // arroz
export const caroco = new THREE.SphereGeometry(1, 10, 8).scale(1, .55, .68);       // feijão, grão de bico
export const bolinha = new THREE.SphereGeometry(1, 10, 8);
export const cubinho = new THREE.BoxGeometry(1, 1, 1);
export const folha = (() => {                                                       // folha de alface curvada
  const g = new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 3.2).scale(1, .35, .7);
  return g;
})();
export const tirinha = new THREE.BoxGeometry(1, .12, .12);                         // cenoura ralada, batata palha
export const rodela = new THREE.CylinderGeometry(1, 1, .18, 18);

/** As formas acima são de todos: limpar a cena não as descarta. */
export const GEOMETRIAS_COMPARTILHADAS: THREE.BufferGeometry[] = [grao, caroco, bolinha, cubinho, folha, tirinha, rodela];
