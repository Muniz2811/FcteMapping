/* Céu vivo (08/12): o que costuma passar sobre o campus, no mesmo desenho 2.5D do mapa (luz em
   faixas e contorno). Tudo leve e sob demanda:
   - nuvenzinhas baixas (cúmulos de desenho) que atravessam o mapa devagar, cada uma com a sombra
     no chão; só andam quando a cena já está sendo redesenhada (não acordam o mapa sozinhas);
   - de vez em quando (não toda hora): um avião bem alto, um helicóptero baixo com o rotor girando
     ou um bando de pássaros em V. Enquanto um deles atravessa, a cena se redesenha; no resto do
     tempo, nada a mais roda.
   Com "movimento reduzido" as nuvens ficam paradas e nada passa voando. */
import * as THREE from 'three';
import {contornar} from './contorno.ts';
import {alturaEm} from './relevo.ts';

type Material = (cor: string) => THREE.Material;

const RAIO = 520;   // área onde as nuvens circulam e os voos cruzam (m, em volta do centro)

/** Junta geometrias com cor por vértice (as peças de um avião, as bolhas de uma nuvem). */
function juntar(partes: [THREE.BufferGeometry, string][]): THREE.BufferGeometry {
  const gs = partes.map(([g, cor]) => {
    const n = (g.index ? g.toNonIndexed() : g);
    const c = new THREE.Color(cor), arr = new Float32Array(n.attributes.position.count * 3);
    for (let i = 0; i < arr.length; i += 3) { arr[i] = c.r; arr[i + 1] = c.g; arr[i + 2] = c.b; }
    n.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    n.deleteAttribute('uv');
    return n;
  });
  const total = gs.reduce((s, g) => s + g.attributes.position.count, 0);
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), cor = new Float32Array(total * 3);
  let o = 0;
  for (const g of gs) {
    pos.set(g.attributes.position.array as Float32Array, o * 3);
    nor.set(g.attributes.normal.array as Float32Array, o * 3);
    cor.set(g.attributes.color.array as Float32Array, o * 3);
    o += g.attributes.position.count;
  }
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  r.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  r.setAttribute('color', new THREE.BufferAttribute(cor, 3));
  return r;
}

/** Cúmulo de desenho: bolhas redondas sobre uma base achatada. */
function geometriaNuvem(semente: number): THREE.BufferGeometry {
  const rnd = (k: number) => { const x = Math.sin(semente * 91.7 + k * 13.1) * 43758.5453; return x - Math.floor(x); };
  const partes: [THREE.BufferGeometry, string][] = [];
  const n = 5 + Math.floor(rnd(0) * 3);
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * 2 - 1;
    const r = 7 + (1 - Math.abs(t)) * 6 + rnd(i + 1) * 3;
    const g = new THREE.IcosahedronGeometry(r, 1);
    g.translate(t * 15, r * .35 + rnd(i + 9) * 3, (rnd(i + 5) - .5) * 9);
    partes.push([g, '#ffffff']);
  }
  const g = juntar(partes);
  // base reta, como cúmulo de desenho
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, p.getY(i) * .25);
  g.computeVertexNormals();
  return g;
}

function geometriaAviao(): THREE.BufferGeometry {
  const fuselagem = new THREE.CylinderGeometry(1.9, 1.5, 34, 10).rotateX(Math.PI / 2);
  const nariz = new THREE.SphereGeometry(1.9, 10, 8).scale(1, 1, 1.6).translate(0, 0, 17);
  const asa = new THREE.BoxGeometry(36, .5, 6).translate(0, -.6, 1);
  const leme = new THREE.BoxGeometry(.5, 7, 4.5).translate(0, 3.8, -15);
  const profundor = new THREE.BoxGeometry(12, .4, 3.4).translate(0, .4, -15.5);
  const faixa = new THREE.CylinderGeometry(1.93, 1.93, 24, 10, 1, true).rotateX(Math.PI / 2).scale(1, .25, 1).translate(0, .3, 1);
  const motores = [-8, 8].map((x) => new THREE.CylinderGeometry(1.1, 1.1, 4.6, 8).rotateX(Math.PI / 2).translate(x, -1.8, 3));
  return juntar([[fuselagem, '#f4f2ec'], [nariz, '#f4f2ec'], [asa, '#d9dde3'], [leme, '#2f5e9e'], [profundor, '#d9dde3'], [faixa, '#2f5e9e'], ...motores.map((m) => [m, '#9aa3ad'] as [THREE.BufferGeometry, string])]);
}

function geometriaHelicoptero(): {corpo: THREE.BufferGeometry; rotor: THREE.BufferGeometry; cauda: THREE.BufferGeometry} {
  const cabine = new THREE.SphereGeometry(1.7, 12, 10).scale(1, .95, 1.6);
  const vidro = new THREE.SphereGeometry(1.2, 10, 8).scale(1.05, .8, 1).translate(0, .35, 1.4);
  const lanca = new THREE.CylinderGeometry(.22, .45, 6.5, 8).rotateX(Math.PI / 2).translate(0, .35, -4.6);
  const deriva = new THREE.BoxGeometry(.18, 1.5, 1).translate(0, 1, -7.6);
  const esquis = [-1, 1].map((s) => new THREE.BoxGeometry(.15, .15, 4.2).translate(s * 1.1, -1.85, 0));
  const pernas = [-1, 1].flatMap((s) => [-1, 1].map((f) => new THREE.BoxGeometry(.1, .9, .1).translate(s * 1.05, -1.4, f * 1.1)));
  const mastro = new THREE.CylinderGeometry(.12, .12, .6, 6).translate(0, 1.85, 0);
  const corpo = juntar([[cabine, '#c8463a'], [vidro, '#2b3c52'], [lanca, '#c8463a'], [deriva, '#f2efe6'], [mastro, '#3a3d42'],
    ...esquis.map((g) => [g, '#3a3d42'] as [THREE.BufferGeometry, string]), ...pernas.map((g) => [g, '#3a3d42'] as [THREE.BufferGeometry, string])]);
  const rotor = juntar([[new THREE.BoxGeometry(11, .08, .4), '#2e3136'], [new THREE.BoxGeometry(.4, .08, 11), '#2e3136']]);
  const cauda = juntar([[new THREE.BoxGeometry(.06, 2, .22), '#2e3136']]);
  return {corpo, rotor, cauda};
}

/** Pássaro de desenho: corpinho e duas asas (que batem). */
function passaro(material: THREE.Material): {grupo: THREE.Group; asas: THREE.Object3D[]} {
  const grupo = new THREE.Group();
  const corpo = new THREE.Mesh(new THREE.SphereGeometry(.22, 6, 5).scale(1, .8, 2.2), material);
  grupo.add(corpo);
  const asas: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    const piv = new THREE.Group();
    const asa = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, .25), new THREE.Vector3(s * 1.1, 0, -.1), new THREE.Vector3(0, 0, -.35),
    ]).setIndex([0, 1, 2]), material);
    asa.geometry.computeVertexNormals();
    (asa.material as THREE.Material).side = THREE.DoubleSide;
    piv.add(asa);
    grupo.add(piv);
    asas.push(piv);
  }
  return {grupo, asas};
}

interface Voo {tipo: 'aviao' | 'helicoptero' | 'passaros'; de: THREE.Vector3; para: THREE.Vector3; t: number; dur: number}

export function criarCeuVivo(cena: THREE.Scene, centro: [number, number], material: Material, {reduzido = false, leve = false} = {}) {
  const [cx, cz] = centro;
  const raiz = new THREE.Group();
  raiz.name = 'ceu-vivo';
  cena.add(raiz);

  /* ---- nuvenzinhas baixas ---- */
  const matNuvem = material('#ffffff');
  (matNuvem as THREE.MeshToonMaterial).vertexColors = true;
  // sombra azulada de desenho (sem isso, com tempo fechado, viravam bolotas cinza)
  (matNuvem as THREE.MeshToonMaterial).emissive.set('#5d6e92');
  (matNuvem as THREE.MeshToonMaterial).emissiveIntensity = .45;
  const matSombra = new THREE.MeshBasicMaterial({color: '#203018', transparent: true, opacity: .1, depthWrite: false});
  const discoSombra = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
  const nuvens: {m: THREE.Mesh; sombra: THREE.Mesh; vel: number; y: number}[] = [];
  // (08/12) poucas: muitas passavam por cima dos prédios
  const quantas = leve ? 2 : 3;
  for (let i = 0; i < quantas; i++) {
    const m = new THREE.Mesh(geometriaNuvem(i + 1), matNuvem);
    const esc = .75 + (i % 3) * .2;
    m.scale.setScalar(esc);
    const a = (i / quantas) * Math.PI * 2 + i * .7, r = 90 + ((i * 137) % 380);
    const y = 85 + (i % 4) * 14;
    m.position.set(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r);
    m.rotation.y = i * 1.3;
    m.renderOrder = 3;
    if (!leve) contornar(m, {px: 1.6, maximo: .9, cor: '#5d6a86'});
    const sombra = new THREE.Mesh(discoSombra, matSombra);
    sombra.scale.set(26 * esc, 1, 14 * esc);
    sombra.renderOrder = 1;
    raiz.add(m, sombra);
    nuvens.push({m, sombra, vel: 1.6 + (i % 3) * .5, y});
  }
  // vento de leste para oeste, como o de fim de tarde no Gama
  const vento = new THREE.Vector3(-1, 0, .25).normalize();
  function moverNuvens(dt: number) {
    for (const n of nuvens) {
      if (!reduzido) n.m.position.addScaledVector(vento, n.vel * dt);
      // saiu do círculo: volta pelo outro lado
      const dx = n.m.position.x - cx, dz = n.m.position.z - cz;
      if (dx * dx + dz * dz > RAIO * RAIO) { n.m.position.x = cx - dx * .96; n.m.position.z = cz - dz * .96; }
      n.sombra.position.set(n.m.position.x + 6, alturaEm(n.m.position.x, n.m.position.z) + .4, n.m.position.z + 4);
    }
  }
  moverNuvens(0);

  /* ---- quem passa voando ---- */
  const matPeca = material('#ffffff');
  (matPeca as THREE.MeshToonMaterial).vertexColors = true;
  const aviao = new THREE.Mesh(geometriaAviao(), matPeca);
  contornar(aviao, {px: 1.3, maximo: .6});
  aviao.visible = false;
  const heli = new THREE.Group();
  const gh = geometriaHelicoptero();
  const heliCorpo = new THREE.Mesh(gh.corpo, matPeca);
  contornar(heliCorpo, {px: 1.3, maximo: .25});
  const rotor = new THREE.Mesh(gh.rotor, matPeca);
  rotor.position.y = 2.2;
  const rotorCauda = new THREE.Mesh(gh.cauda, matPeca);
  rotorCauda.position.set(.25, .9, -7.7);
  heli.add(heliCorpo, rotor, rotorCauda);
  heli.visible = false;
  const matPassaro = material('#3b3a40');
  const bando = new THREE.Group();
  const passaros = Array.from({length: 7}, (_, i) => {
    const p = passaro(matPassaro);
    const lado = i % 2 ? 1 : -1, fila = Math.ceil(i / 2);
    p.grupo.position.set(lado * fila * 2.2, Math.sin(i) * .6, -fila * 2.4);
    bando.add(p.grupo);
    return {...p, fase: i * .9};
  });
  bando.scale.setScalar(1.6);
  bando.visible = false;
  raiz.add(aviao, heli, bando);

  let voo: Voo | null = null;
  // primeira passagem logo depois de abrir (para a pessoa ver que tem), depois a cada 45–110 s
  let proximo = performance.now() + 14000 + Math.random() * 10000;
  const ordem: Voo['tipo'][] = ['passaros', 'helicoptero', 'passaros', 'aviao'];
  let vez = 0;

  function lancar(agora: number) {
    const tipo = ordem[vez++ % ordem.length];
    const a = Math.random() * Math.PI * 2, desvio = (Math.random() - .5) * 220;
    const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), lado = new THREE.Vector3(-dir.z, 0, dir.x);
    const meio = new THREE.Vector3(cx, 0, cz).addScaledVector(lado, desvio);
    const alcance = tipo === 'aviao' ? 1600 : 700;
    const y = tipo === 'aviao' ? 230 : tipo === 'helicoptero' ? 62 : 34;
    const de = meio.clone().addScaledVector(dir, -alcance), para = meio.clone().addScaledVector(dir, alcance);
    de.y = para.y = y;
    const vel = tipo === 'aviao' ? 75 : tipo === 'helicoptero' ? 30 : 11;
    voo = {tipo, de, para, t: agora, dur: (alcance * 2 / vel) * 1000};
    const obj = tipo === 'aviao' ? aviao : tipo === 'helicoptero' ? heli : bando;
    obj.visible = true;
    obj.position.copy(de);
    // (13/12) o helicóptero só gira no rumo (o balanço de lado vem em voar): com lookAt, em metade das
    // direções a rotação saía com x = z = π, e trocar o z para balançar o deixava de cabeça para baixo
    if (obj === heli) heli.rotation.set(0, Math.atan2(para.x - de.x, para.z - de.z), 0, 'YXZ');
    else obj.lookAt(para);
  }

  function voar(agora: number) {
    if (!voo) return;
    const k = (agora - voo.t) / voo.dur;
    const obj = voo.tipo === 'aviao' ? aviao : voo.tipo === 'helicoptero' ? heli : bando;
    if (k >= 1) { obj.visible = false; voo = null; proximo = agora + 45000 + Math.random() * 65000; return; }
    obj.position.lerpVectors(voo.de, voo.para, k);
    const s = agora / 1000;
    if (voo.tipo === 'helicoptero') {
      rotor.rotation.y = s * 28;
      rotorCauda.rotation.x = s * 40;
      obj.position.y += Math.sin(s * 1.3) * .6;
      heli.rotation.z = Math.sin(s * .7) * .04;
    } else if (voo.tipo === 'passaros') {
      // batem asa e planam, cada um no seu tempo; o bando sobe e desce de leve
      for (const p of passaros) {
        const bate = Math.sin(s * 9 + p.fase), plana = Math.sin(s * .8 + p.fase) > .4 ? .15 : 1;
        p.asas[0].rotation.z = bate * .7 * plana;
        p.asas[1].rotation.z = -bate * .7 * plana;
        p.grupo.position.y = Math.sin(s * 1.6 + p.fase) * .5;
      }
      obj.position.y += Math.sin(s * .5) * 3;
    }
  }

  return {
    /** Chamado a cada quadro desenhado. Devolve true enquanto algo atravessa (pede redesenho). */
    atualizar(dt: number, agora: number, pausado: boolean, perto = false): boolean {
      // de perto (vendo um prédio) as nuvenzinhas somem: ficavam na frente dele
      for (const n of nuvens) { n.m.visible = !perto; n.sombra.visible = !perto; }
      moverNuvens(Math.min(dt, .1));
      if (reduzido || pausado) return false;
      if (!voo && agora > proximo) lancar(agora);
      voar(agora);
      return Boolean(voo);
    },
    /** Algo voando agora? (mantém o laço de desenho vivo só enquanto passa) */
    ativo: () => Boolean(voo),
    /** Já está na hora de passar alguém? (a cena acorda para lançar, mesmo parada) */
    quer: (agora: number) => !reduzido && !voo && agora > proximo,
    tema(escuro: boolean) { matSombra.opacity = escuro ? .05 : .1; },
  };
}
