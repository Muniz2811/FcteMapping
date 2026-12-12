/* Cada porção do prato 3D do RU, montada a partir do nome do item, e os copos e potinhos ao lado. */
import * as THREE from 'three';
import {sorteio, tem, type Item} from '../prato.ts';
import {semAcento} from '../../shared/texto.ts';
import {bolinha, caroco, cubinho, espalhar, folha, grao, malha, mat, montinho, rodela, tirinha} from './base.ts';

/* ---------- cada grupo ---------- */

function arroz(nome: string, r: number, rnd: () => number): THREE.Group {
  const g = new THREE.Group();
  const integral = tem(nome, /integral|parboil/);
  const {obj, altura} = montinho(r, r * .46, integral ? '#cdb68c' : '#efe9da', rnd, .9);
  g.add(obj, espalhar(grao, integral ? ['#e2cfa6', '#d6bf92', '#c9ad7c'] : ['#fffdf7', '#f6f1e4', '#ffffff'], 520, r, altura, rnd, [.026, .034]));
  return g;
}

function feijao(nome: string, r: number, rnd: () => number): THREE.Group {
  const g = new THREE.Group();
  const preto = tem(nome, /preto|feijoada|tropeiro/);
  const {obj, altura} = montinho(r, r * .32, preto ? '#1b100d' : '#3f1d10', rnd, .35);
  g.add(obj, espalhar(caroco, preto ? ['#2e1d19', '#22150f', '#3b2722'] : ['#7b3a22', '#6a301b', '#8a4529'], 230, r, altura, rnd, [.034, .042], .4));
  if (tem(nome, /feijoada|linguica|bacon|calabresa/)) g.add(espalhar(rodela, ['#a0523a', '#8f4530'], 10, r * .8, altura, rnd, [.05, .06]));
  return g;
}

function salada(nome: string, r: number, rnd: () => number): THREE.Group {
  const g = new THREE.Group();
  const escuras = tem(nome, /rucula|agriao|acelga|couve/);
  const {obj, altura} = montinho(r * .95, r * .4, escuras ? '#2f6e27' : '#4f9a3a', rnd, .7);
  g.add(obj, espalhar(folha, escuras ? ['#2f6e27', '#3f8a33', '#4c9a3a'] : ['#6dbb4c', '#86cc5a', '#5aa83f', '#9bd36a'], 70, r, altura, rnd, [.09, .13], .6, false));
  if (tem(nome, /tomate|mista|variada/) || !tem(nome, /pepino|beterraba|cenoura|repolho|rucula|agriao/)) {
    for (let i = 0; i < 4; i++) {
      const a = rnd() * Math.PI * 2, d = rnd() * r * .6, x = Math.cos(a) * d, z = Math.sin(a) * d;
      const t = malha(new THREE.CylinderGeometry(.075, .075, .03, 20), [mat('#e2412f', .5), mat('#f6745a', .6), mat('#f6745a', .6)] as unknown as THREE.Material);
      t.position.set(x, altura(x, z) + .02, z);
      t.rotation.set((rnd() - .5) * .8, 0, (rnd() - .5) * .8);
      g.add(t);
    }
  }
  if (tem(nome, /cenoura|mista|variada/)) g.add(espalhar(tirinha, ['#f07f1c', '#f59a3c'], 90, r * .55, altura, rnd, [.07, .1], .7, false));
  if (tem(nome, /pepino/)) g.add(espalhar(rodela, ['#d6ebb0'], 8, r * .7, altura, rnd, [.06, .07]));
  if (tem(nome, /beterraba/)) g.add(espalhar(cubinho, ['#8e1f3f', '#a52a4d'], 30, r * .7, altura, rnd, [.03, .04]));
  if (tem(nome, /repolho roxo|roxo/)) g.add(espalhar(tirinha, ['#7b3f8c', '#9b5aab'], 60, r * .8, altura, rnd, [.08, .1], .7, false));
  return g;
}

/* Filé grelhado: bloco arredondado dourado com as marcas da grelha. */
function grelhado(cor: string, marca: string, w: number, d: number): THREE.Group {
  const g = new THREE.Group();
  const corpo = new THREE.SphereGeometry(1, 24, 12).scale(w, .1, d);
  g.add(malha(corpo, mat(cor, .55)));
  for (let k = -1; k <= 1; k++) {
    const m = malha(new THREE.BoxGeometry(w * 1.4, .012, .022), mat(marca, .8));
    m.position.set(0, .09, k * d * .45);
    m.rotation.y = .5;
    m.scale.x = Math.sqrt(1 - (k * .45) ** 2);
    g.add(m);
  }
  return g;
}

function proteina(item: Item, r: number, rnd: () => number): THREE.Group {
  const g = new THREE.Group();
  const nome = item.nome;
  // Pratos com molho e grãos: montinho de molho com pedaços.
  if (tem(nome, /strogonoff|estrogonofe|ensopad|cozid|picadinho|guisad|fricasse|moqueca|xinxim|ao molho|lentilha|grao de bico|soja|pts|chili|curry/)) {
    const molho = tem(nome, /strogonoff|estrogonofe|fricasse/) ? '#d39a5e' : tem(nome, /moqueca|xinxim|curry/) ? '#e08a3c'
      : tem(nome, /lentilha/) ? '#7a4a30' : tem(nome, /grao de bico/) ? '#d9a65a' : '#8f4528';
    const {obj, altura} = montinho(r * .95, r * .34, molho, rnd, .3);
    g.add(obj);
    if (tem(nome, /grao de bico/)) g.add(espalhar(bolinha, ['#e8c98e', '#dcb878'], 70, r, altura, rnd, [.03, .036], .6));
    else if (tem(nome, /lentilha/)) g.add(espalhar(caroco, ['#5f3722', '#6e4129'], 220, r, altura, rnd, [.018, .022], .5));
    else g.add(espalhar(cubinho, tem(nome, /frango|fricasse|xinxim/) ? ['#ecc78c', '#e2b878'] : tem(nome, /soja|pts/) ? ['#b8763f', '#a86a36'] : ['#6e3420', '#7d3e26'], 34, r * .8, altura, rnd, [.05, .07], .6, false));
    if (tem(nome, /strogonoff|estrogonofe/)) g.add(espalhar(bolinha, ['#f3e1c5'], 10, r * .8, altura, rnd, [.03, .035]));
    return g;
  }
  if (tem(nome, /\bovo|omelete|fritada/)) {
    const clara = malha(new THREE.CylinderGeometry(r * .7, r * .75, .03, 32), mat('#fbfaf5', .4));
    const gema = malha(new THREE.SphereGeometry(r * .26, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('#f5b51b', .25));
    clara.position.y = .015;
    gema.position.set(r * .08, .03, -r * .05);
    g.add(clara, gema);
    return g;
  }
  if (tem(nome, /almondega|bolinho|kafta|quibe|kibe/)) {
    const {obj, altura} = montinho(r * .9, r * .16, tem(nome, /sugo|molho/) ? '#b5462e' : '#8f4528', rnd, .3);
    g.add(obj);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + rnd(), d = i ? r * .5 : 0, x = Math.cos(a) * d, z = Math.sin(a) * d;
      const b = malha(new THREE.SphereGeometry(.11, 20, 14), mat(tem(nome, /quibe|kibe|abobora/) ? '#b36b2e' : '#6e3a24', .6));
      b.position.set(x, altura(x, z) + .07, z);
      g.add(b);
    }
    return g;
  }
  if (tem(nome, /tofu/)) {
    for (let i = 0; i < 7; i++) {
      const c = malha(new THREE.BoxGeometry(.13, .1, .13), mat(i % 2 ? '#f4ecd6' : '#ead9b0', .6));
      const a = rnd() * Math.PI * 2, d = rnd() * r * .55;
      c.position.set(Math.cos(a) * d, .05 + (i > 4 ? .09 : 0), Math.sin(a) * d);
      c.rotation.y = rnd() * Math.PI;
      g.add(c);
    }
    return g;
  }
  if (tem(nome, /peixe|tilapia|merluza|pescada|file de|atum|empanad/)) {
    const empanado = tem(nome, /empanad|milanesa/);
    for (let i = 0; i < 2; i++) {
      const f = malha(new THREE.SphereGeometry(1, 24, 12).scale(r * .62, .07, r * .3), mat(empanado ? '#d9a04f' : '#f1d9b0', empanado ? .9 : .5));
      f.position.set((i - .5) * r * .2, .06 + i * .07, (i - .5) * r * .55);
      f.rotation.y = .3 + i * .5;
      g.add(f);
    }
    return g;
  }
  if (tem(nome, /coxa|sobrecoxa|assad/) && tem(nome, /frango|coxa|galinha/)) {
    for (let i = 0; i < 2; i++) {
      const c = new THREE.Group();
      c.add(malha(new THREE.SphereGeometry(1, 24, 14).scale(.22, .13, .16), mat('#c9803a', .45)));
      const osso = malha(new THREE.CylinderGeometry(.025, .03, .2, 10), mat('#f3e6cf', .5));
      osso.rotation.z = Math.PI / 2;
      osso.position.x = .27;
      c.add(osso);
      c.position.set((i - .5) * r * .5, .11, (i - .5) * r * .4);
      c.rotation.y = i ? 2.4 : .3;
      g.add(c);
    }
    return g;
  }
  // Grelhado (frango, carne, porco): dois ou três filés empilhados, como no modelo.
  const carne = tem(nome, /carne|bife|bovin|alcatra|patinho|acem|maminha|cupim|fraldinha|churrasco/);
  const porco = tem(nome, /suin|porco|lombo|bisteca|pernil/);
  const [cor, marca] = carne ? ['#8c4a2c', '#3e1a0e'] : porco ? ['#c98b62', '#6c3a1c'] : ['#e0a456', '#8a4f1c'];
  const quantos = tem(nome, /isca|tiras|cubos/) ? 5 : 3;
  for (let i = 0; i < quantos; i++) {
    const f = grelhado(cor, marca, quantos > 3 ? r * .3 : r * .48, quantos > 3 ? r * .14 : r * .3);
    const a = i / quantos * Math.PI * 2 + rnd(), d = r * (quantos > 3 ? .42 : .3);
    f.position.set(Math.cos(a) * d, .07 + i * .045, Math.sin(a) * d);
    f.rotation.set((rnd() - .5) * .25, rnd() * Math.PI, (rnd() - .5) * .25);
    g.add(f);
  }
  return g;
}

function guarnicao(nome: string, r: number, rnd: () => number): THREE.Group {
  const g = new THREE.Group();
  if (tem(nome, /macarra|espaguete|talharim|penne|parafuso|nhoque/)) {
    const {obj, altura} = montinho(r * .92, r * .38, '#e9c45f', rnd, .5);
    const fio = new THREE.TorusGeometry(1, .09, 6, 18, Math.PI * 1.1);
    g.add(obj, espalhar(fio, ['#f7df98', '#f2d27a', '#fbe7a8'], 120, r, altura, rnd, [.06, .08], .45, false));
    if (tem(nome, /sugo|bolonhesa|tomate/)) g.add(espalhar(bolinha, ['#c0392b', '#b03224'], 18, r * .7, altura, rnd, [.03, .045], .3));
    if (tem(nome, /alho|oleo|ervas|salsa/)) g.add(espalhar(bolinha, ['#4f8a3a'], 30, r * .8, altura, rnd, [.008, .012]));
    return g;
  }
  if (tem(nome, /farofa|cuscuz/)) {
    const {obj, altura} = montinho(r * .9, r * .32, tem(nome, /cuscuz/) ? '#f3c94b' : '#d6b06a', rnd, 1);
    g.add(obj, espalhar(bolinha, ['#b88b45', '#f2dca8', '#c99d58'], 260, r, altura, rnd, [.01, .016], 1));
    if (tem(nome, /cenoura/)) g.add(espalhar(tirinha, ['#f07f1c'], 40, r * .8, altura, rnd, [.04, .05]));
    return g;
  }
  if (tem(nome, /pure|creme|escondidinho|quibebe|sufle/)) {
    const cor = tem(nome, /abobora|quibebe|cenoura/) ? '#f0a742' : tem(nome, /mandioca|aipim|macaxeira/) ? '#f5ecc8' : '#f4dc8e';
    g.add(montinho(r * .9, r * .45, cor, rnd, .45).obj);
    return g;
  }
  if (tem(nome, /palha/)) {
    const {obj, altura} = montinho(r * .85, r * .3, '#e9be55', rnd, .9);
    g.add(obj, espalhar(tirinha, ['#f3d27a', '#e2b04e', '#f7df98'], 260, r, altura, rnd, [.06, .09], .8, false));
    return g;
  }
  if (tem(nome, /batata|fritas|mandioca|aipim|macaxeira|polenta|saute/)) {
    const cubo = tem(nome, /saute|sautee|cubos|assada|corada/);
    const cor = tem(nome, /doce/) ? ['#e8954a', '#d9853c'] : tem(nome, /polenta/) ? ['#f2c94c', '#e6b93a'] : ['#f3d27a', '#e8c062'];
    const geo = cubo ? new THREE.BoxGeometry(1, 1, 1) : new THREE.BoxGeometry(1, .28, .28);
    g.add(espalhar(geo, cor, cubo ? 40 : 34, r * .9, (x, z) => .06 * (1 - Math.hypot(x, z) / r) + .02, rnd, cubo ? [.07, .09] : [.16, .22], .6, false));
    return g;
  }
  return legume(nome, r, rnd);
}

function legume(nome: string, r: number, rnd: () => number): THREE.Group {
  const g = new THREE.Group();
  const base = (x: number, z: number) => .04 * Math.max(0, 1 - Math.hypot(x, z) / r);
  if (tem(nome, /brocolis|couve-flor|couve flor/)) {
    const flor = tem(nome, /couve-flor|couve flor/) ? '#f2ecd9' : '#3f8f34';
    for (let i = 0; i < 7; i++) {
      const b = new THREE.Group();
      const talo = malha(new THREE.CylinderGeometry(.025, .035, .1, 10), mat('#9cc56b', .7));
      talo.position.y = .05;
      b.add(talo);
      for (let k = 0; k < 5; k++) {
        const s = malha(new THREE.SphereGeometry(.045, 12, 10), mat(flor, .9));
        s.position.set(Math.cos(k * 1.3) * .04, .11 + (k % 2) * .02, Math.sin(k * 1.3) * .04);
        b.add(s);
      }
      const a = i / 7 * Math.PI * 2 + rnd(), d = i ? r * .5 : 0;
      b.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
      b.rotation.set((rnd() - .5) * 1.2, rnd() * 3, (rnd() - .5) * 1.2);
      g.add(b);
    }
    return g;
  }
  if (tem(nome, /abobrinha|pepino/)) {
    const inst = espalhar(rodela, ['#4c8a35'], 14, r * .85, base, rnd, [.06, .07], .5);
    const miolo = espalhar(new THREE.CylinderGeometry(.85, .85, .2, 18), ['#e6f0c4'], 14, r * .85, base, sorteio(`abob:${semAcento(nome)}`), [.06, .07], .6);
    g.add(inst, miolo);
    return g;
  }
  if (tem(nome, /vagem/) && !tem(nome, /cenoura/)) {
    g.add(espalhar(new THREE.CapsuleGeometry(.12, 1, 4, 8).rotateZ(Math.PI / 2), ['#5f9e3a', '#6fae45'], 24, r * .85, base, rnd, [.1, .12], .6));
    return g;
  }
  if (tem(nome, /couve|espinafre|acelga|repolho/)) {
    const {obj, altura} = montinho(r * .9, r * .2, '#2a6022', rnd, .6);
    g.add(obj, espalhar(tirinha, ['#3f8a33', '#2f6e27', '#4c9a3a'], 160, r, altura, rnd, [.08, .11], .6, false));
    return g;
  }
  if (tem(nome, /^cenoura/) && !tem(nome, /vagem|ervilha/)) {
    g.add(espalhar(rodela, ['#e8761e', '#f08a2c'], 22, r * .85, base, rnd, [.045, .055], .5));
    return g;
  }
  if (tem(nome, /chuchu/)) { g.add(espalhar(cubinho, ['#cfe5a8', '#bfd98f'], 34, r * .85, base, rnd, [.06, .075], .6)); return g; }
  if (tem(nome, /abobora|moranga/)) { g.add(espalhar(cubinho, ['#f0962e', '#e48420'], 30, r * .85, base, rnd, [.07, .08], .6)); return g; }
  // Seleta / legumes refogados: cubinhos de cenoura, vagem, milho e ervilha.
  g.add(espalhar(cubinho, ['#e8761e', '#5f9e3a', '#f2c94c', '#e8761e'], 60, r * .85, base, rnd, [.045, .055], .6));
  g.add(espalhar(bolinha, ['#6fbf4a'], 30, r * .85, base, rnd, [.022, .026], .5));
  return g;
}

function pao(nome: string, r: number, rnd: () => number): THREE.Group {
  const g = new THREE.Group();
  if (tem(nome, /cuscuz/)) return guarnicao(nome, r, rnd);
  if (tem(nome, /forma|integral|torrada|fatia/)) {
    for (let i = 0; i < 2; i++) {
      const f = malha(new THREE.BoxGeometry(r * .9, .05, r * .85), [mat('#c98a45'), mat('#c98a45'), mat(tem(nome, /integral/) ? '#c9a274' : '#f5e2c0'), mat('#c98a45'), mat('#c98a45'), mat('#c98a45')] as unknown as THREE.Material);
      f.position.set(i * .06, .03 + i * .05, i * .04);
      f.rotation.y = i * .4;
      g.add(f);
    }
    return g;
  }
  // (08/12) Pão francês: pãozinho alongado, dourado embaixo e mais escuro em cima, com a
  // "pestana" (o corte que abre no forno) em relevo claro. Maior: no café ele é o prato.
  for (let i = 0; i < 2; i++) {
    const L = r * .78, W = r * .44, H = r * .36;
    const geo = new THREE.SphereGeometry(1, 32, 18);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const cores: number[] = [];
    const base = new THREE.Color('#e2a85a'), topo = new THREE.Color('#b8692a'), c = new THREE.Color();
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k);
      // pontas afinadas e base achatada
      const afina = 1 - .35 * x * x;
      pos.setXYZ(k, x * L, (y < 0 ? y * .35 : y) * H * afina, z * W * afina);
      c.copy(base).lerp(topo, Math.max(0, y) ** .8);
      cores.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
    geo.computeVertexNormals();
    const p = malha(geo, new THREE.MeshStandardMaterial({vertexColors: true, roughness: .78}));
    const pestana = malha(new THREE.CapsuleGeometry(W * .1, L * .95, 4, 10).rotateZ(Math.PI / 2).scale(1, .5, 1), mat('#e6bf83', .9));
    pestana.position.y = H * .92;
    pestana.rotation.y = .12;
    p.add(pestana);
    p.position.set((i - .5) * r * .5, H * .36, (i - .5) * r * .55);
    p.rotation.y = .5 + i * .7;
    g.add(p);
  }
  return g;
}

function complemento(nome: string, r: number, rnd: () => number): THREE.Group {
  const g = new THREE.Group();
  if (tem(nome, /queijo|mussarela|minas/)) {
    const forma = new THREE.Shape([new THREE.Vector2(-.2, -.12), new THREE.Vector2(.2, -.12), new THREE.Vector2(.08, .16)]);
    const q = malha(new THREE.ExtrudeGeometry(forma, {depth: .08, bevelEnabled: true, bevelSize: .01, bevelThickness: .01}).rotateX(-Math.PI / 2), mat('#f6d365', .5));
    q.position.y = .01;
    g.add(q);
  }
  if (tem(nome, /presunto|peito de peru|mortadela/)) {
    const p = malha(new THREE.CylinderGeometry(r * .6, r * .6, .02, 30), mat('#f1a6a6', .6));
    p.position.set(r * .2, .015, r * .1);
    g.add(p);
  }
  if (tem(nome, /ovo/)) return proteina({categoria: 'principal', nome}, r, rnd);
  if (!g.children.length) {
    // manteiga/margarina: tablete com a quina chanfrada num pires, e a faquinha
    const pires = malha(new THREE.CylinderGeometry(r * .62, r * .5, .035, 32), mat('#ffffff', .3));
    pires.position.y = .018;
    const tab = malha(new THREE.BoxGeometry(r * .62, r * .26, r * .42, 2, 2, 2), mat('#fbe08a', .35));
    tab.position.set(-r * .05, .035 + r * .13, 0);
    tab.rotation.y = .3;
    const faca = malha(new THREE.BoxGeometry(r * 1.1, .012, .05), mat('#c9ced4', .25, {metalness: .6}));
    faca.position.set(r * .12, .05 + r * .26, r * .05);
    faca.rotation.set(0, -.5, .12);
    g.add(pires, tab, faca);
  }
  return g;
}

function fruta(nome: string, r: number): THREE.Group {
  const g = new THREE.Group();
  if (tem(nome, /banana/)) {
    // (08/12) banana de verdade: curva, mais grossa no meio, cinco faces suaves, pontas marrons
    const L = Math.max(.42, r * 1.05);
    const curva = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-L, .1, 0), new THREE.Vector3(0, .06, L * .75), new THREE.Vector3(L, .14, 0));
    const tubo = new THREE.TubeGeometry(curva, 32, 1, 5);
    const pos = tubo.attributes.position as THREE.BufferAttribute;
    const cores: number[] = [];
    const amarela = new THREE.Color('#f6cf3c'), ponta = new THREE.Color('#6b4a22'), c = new THREE.Color();
    const centro = new THREE.Vector3();
    for (let k = 0; k < pos.count; k++) {
      const t = Math.floor(k / 6) / 32;                    // 6 vértices por anel (5 lados + costura)
      curva.getPoint(t, centro);
      const grossura = .095 * Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** .55 + .012;
      const v = new THREE.Vector3(pos.getX(k), pos.getY(k), pos.getZ(k)).sub(centro).normalize().multiplyScalar(grossura);
      pos.setXYZ(k, centro.x + v.x, centro.y + v.y * .9, centro.z + v.z);
      c.copy(amarela).lerp(ponta, Math.max(0, Math.abs(t - .5) * 2 - .82) / .18);
      cores.push(c.r, c.g, c.b);
    }
    tubo.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
    tubo.computeVertexNormals();
    const b = malha(tubo, new THREE.MeshStandardMaterial({vertexColors: true, roughness: .55, flatShading: false}));
    b.position.z = -L * .3;
    g.add(b);
    return g;
  }
  if (tem(nome, /melancia/)) {
    const fatia = malha(new THREE.CylinderGeometry(r * .7, r * .7, .07, 24, 1, false, 0, Math.PI / 2.4), mat('#e94b4b', .5));
    fatia.position.y = .04;
    g.add(fatia);
    return g;
  }
  if (tem(nome, /laranja|tangerina|mexerica|ponkan/)) {
    for (let i = 0; i < 2; i++) {
      // Meia laranja com o corte para cima: casca (meia esfera virada) e a polpa por cima.
      const casca = malha(new THREE.SphereGeometry(.13, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat('#f39c12', .5));
      const polpa = malha(new THREE.CircleGeometry(.122, 24).rotateX(-Math.PI / 2), mat('#fbc04f', .4));
      casca.position.set((i - .5) * .3, .13, 0);
      polpa.position.set((i - .5) * .3, .131, 0);
      g.add(casca, polpa);
    }
    return g;
  }
  if (tem(nome, /mamao|papaia|melao/)) {
    g.add(malha(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(.24, .1, .14), mat('#f28c38', .5)));
    return g;
  }
  const cor = tem(nome, /pera|goiaba|limao/) ? '#b5d66a' : tem(nome, /uva/) ? '#6b2d5c' : '#d63031';
  const f = malha(new THREE.SphereGeometry(.14, 24, 16), mat(cor, .35));
  f.position.y = .14;
  g.add(f);
  return g;
}

export function grupo3D(grupo: string, item: Item, r: number): THREE.Group {
  const rnd = sorteio(`3d:${grupo}:${semAcento(item.nome)}`);
  switch (grupo) {
    case 'arroz': return arroz(item.nome, r, rnd);
    case 'feijao': return feijao(item.nome, r, rnd);
    case 'salada': return salada(item.nome, r, rnd);
    case 'proteina': return proteina(item, r, rnd);
    case 'guarnicao': return guarnicao(item.nome, r, rnd);
    case 'legume': return legume(item.nome, r, rnd);
    case 'pao': return pao(item.nome, r, rnd);
    case 'complemento': return complemento(item.nome, r, rnd);
    case 'fruta': return fruta(item.nome, r);
    default: return guarnicao(item.nome, r, rnd);
  }
}

/* Copo, tigelinha de sobremesa e potinho de molho, na mesa ao lado do prato. */
const SUCOS: [RegExp, string][] = [[/cafe com leite|pingado/, '#b98a5f'], [/cafe/, '#4a2c1d'], [/achocolatado|chocolate/, '#6b3e26'],
  [/\bleite\b/, '#f5efe4'], [/\bcha\b|mate/, '#c58a3a'], [/uva|acai/, '#5c2550'], [/laranja|tangerina/, '#f5a623'],
  [/maracuja|abacaxi|manga/, '#f2c94c'], [/limao/, '#bcd96a'], [/acerola|morango|melancia|hibisco/, '#d93a45'],
  [/goiaba|pitanga/, '#ef7f78'], [/caju|caja/, '#f4b55a']];

export function extra3D(item: Item): THREE.Group {
  const g = new THREE.Group();
  if (item.categoria === 'bebida') {
    const quente = tem(item.nome, /cafe|cha\b|achocolatado|leite/);
    if (quente) {
      const xic = malha(new THREE.CylinderGeometry(.17, .13, .2, 28, 1, true), mat('#ffffff', .3, {side: THREE.DoubleSide}));
      xic.position.y = .1;
      const alca = malha(new THREE.TorusGeometry(.06, .018, 8, 16), mat('#ffffff', .3));
      alca.position.set(.19, .11, 0);
      g.add(xic, alca);
    } else {
      const copo = new THREE.Mesh(new THREE.CylinderGeometry(.15, .12, .42, 28, 1, true),
        new THREE.MeshPhysicalMaterial({color: '#ffffff', roughness: .05, transmission: 0, transparent: true, opacity: .28, side: THREE.DoubleSide}));
      copo.position.y = .21;
      g.add(copo);
    }
    const cor = SUCOS.find(([re]) => tem(item.nome, re))?.[1] || '#f0a04b';
    const liquido = malha(new THREE.CylinderGeometry(quente ? .155 : .14, quente ? .13 : .118, quente ? .15 : .32, 28), mat(cor, .2));
    liquido.position.y = quente ? .085 : .165;
    g.add(liquido);
    return g;
  }
  const r = item.categoria === 'molho' ? .14 : .2;
  const tigela = new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(r * .6, 0), new THREE.Vector2(r, r * .7), new THREE.Vector2(r * 1.04, r * .72)], 32);
  g.add(malha(tigela, mat('#ffffff', .3, {side: THREE.DoubleSide})));
  const nome = item.nome;
  let cor = '#e9c98a';
  if (item.categoria === 'molho') cor = tem(nome, /vinagrete/) ? '#e5463b' : tem(nome, /mostarda|mel|iogurte/) ? '#f2e3a0' : '#e0c06d';
  else if (tem(nome, /pudim|flan/)) cor = '#c47a2c';
  else if (tem(nome, /gelatina/)) cor = tem(nome, /uva/) ? '#7b2d6c' : tem(nome, /limao/) ? '#9bd36a' : '#e74c3c';
  else if (tem(nome, /chocolate|brigadeiro/)) cor = '#5a3221';
  else if (tem(nome, /maracuja/)) cor = '#f2d16b';
  else if (tem(nome, /doce de leite/)) cor = '#c88e4f';
  else if (tem(nome, /arroz doce|canjica/)) cor = '#f6efdc';
  if (tem(nome, /banana|maca|laranja|tangerina|mamao|melancia|melao|abacaxi|uva|goiaba|pera|fruta|mexerica/) && item.categoria === 'sobremesa') {
    const f = fruta(nome, .3);
    f.scale.setScalar(.8);
    f.position.y = .08;
    g.add(f);
    return g;
  }
  const conteudo = malha(new THREE.SphereGeometry(r * .92, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .45, 1), mat(cor, tem(nome, /gelatina|pudim/) ? .15 : .5));
  conteudo.position.y = r * .55;
  g.add(conteudo);
  return g;
}
