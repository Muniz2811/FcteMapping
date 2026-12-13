/* A tampa de garçom do prato 3D: cobre o prato enquanto o cardápio e os modelos chegam, dá uma tremidinha de vez em
   quando e, com a comida pronta embaixo, levanta e sai de lado. Nunca se vê prato vazio nem comida surgindo. */
import * as THREE from 'three';

const ABRE = 820, FECHA = 340, TREME_A_CADA = 1500, TREME = 360;
type Fase = 'coberta' | 'abrindo' | 'aberta' | 'fechando';

export interface Tampa {
  grupo: THREE.Group;
  /** No lugar, ou descendo. */
  coberta(): boolean;
  /** Já perto do prato: a comida pode sumir embaixo sem ninguém ver. */
  encobre(agora: number): boolean;
  /** Levanta a partir de `quando` (performance.now). */
  abrir(quando: number): void;
  /** Desce de volta; devolve em quantos ms o prato estará coberto. */
  fechar(): number;
  /** Anda a animação; true enquanto houver o que mexer. */
  quadro(agora: number): boolean;
}

export function criarTampa(semMovimento: () => boolean): Tampa {
  const material = new THREE.MeshStandardMaterial({color: '#e4e9ee', roughness: .24, metalness: .12, side: THREE.DoubleSide, transparent: true});
  const perfil = [[1.17, 0], [1.2, .02], [1.17, .045], [1.1, .05], [1.07, .2], [.98, .42], [.82, .6], [.58, .73], [.3, .79], [0, .8]].map(([x, y]) => new THREE.Vector2(x, y));
  const domo = new THREE.Mesh(new THREE.LatheGeometry(perfil, 72), material);
  const pescoco = new THREE.Mesh(new THREE.CylinderGeometry(.045, .07, .07, 24).translate(0, .83, 0), material);
  const puxador = new THREE.Mesh(new THREE.SphereGeometry(.1, 28, 18).scale(1, .78, 1).translate(0, .93, 0), material);
  for (const m of [domo, pescoco, puxador]) m.castShadow = true;
  const grupo = new THREE.Group();
  grupo.add(domo, pescoco, puxador);
  grupo.position.y = .07;

  let fase: Fase = 'coberta', t0 = performance.now(), abreEm = Infinity;
  const por = (k: number) => {   // k: 0 coberta, 1 longe
    grupo.visible = k < 1;
    grupo.position.set(k * k * .9, .07 + k * 1.9, -k * .5);
    grupo.rotation.set(0, 0, -k * .55);
    material.opacity = k < .55 ? 1 : 1 - (k - .55) / .45;
  };
  return {
    grupo,
    coberta: () => fase === 'coberta' || fase === 'fechando',
    encobre: (agora) => fase === 'coberta' || (fase === 'fechando' && agora - t0 > FECHA * .6),
    abrir(quando) { if (semMovimento()) { fase = 'aberta'; por(1); } else abreEm = quando; },
    fechar() {
      abreEm = Infinity;
      if (fase === 'coberta') return 0;
      if (fase === 'fechando') return Math.max(0, FECHA - (performance.now() - t0));
      if (semMovimento()) { fase = 'coberta'; por(0); return 0; }
      fase = 'fechando'; t0 = performance.now();
      return FECHA;
    },
    quadro(agora) {
      if (fase === 'aberta') return false;
      if (fase === 'coberta' && agora >= abreEm) { fase = 'abrindo'; t0 = abreEm; abreEm = Infinity; }
      if (fase === 'abrindo') {
        const t = Math.max(0, (agora - t0) / ABRE);
        // abaixa um tiquinho antes de subir (antecipação) e acelera
        por(Math.min(1, t < .16 ? 0 : ((t - .16) / .84) ** 1.7));
        if (t < .16) grupo.position.y = .07 - Math.sin(t / .16 * Math.PI) * .035;
        if (t >= 1) fase = 'aberta';
      } else if (fase === 'fechando') {
        const t = Math.min(1, (agora - t0) / FECHA);
        por((1 - t * t) * .62);
        material.opacity = Math.min(1, t * 2.5);
        if (t >= 1) { fase = 'coberta'; t0 = agora; por(0); }
      } else {
        const t = (agora - t0) % TREME_A_CADA, k = t < TREME && agora - t0 > TREME_A_CADA && !semMovimento() ? Math.sin(t / TREME * Math.PI) : 0;
        grupo.rotation.z = Math.sin(t * .06) * .035 * k;
        grupo.position.y = .07 + Math.abs(Math.sin(t * .05)) * .02 * k;
      }
      return true;
    },
  };
}
