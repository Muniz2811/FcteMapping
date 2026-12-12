/* Prato do RU em 3D (Three.js), no estilo cartoon dos modelos de comida do Sketchfab.

   Nada é baixado nem escaneado: cada porção é montada por código a partir do nome do item do
   cardápio do dia ("arroz integral", "feijão preto", "frango grelhado"...). Montinhos com volume
   (arroz, feijão, purê) levam grãos por cima; proteína e legumes são pedaços inteiros. O mesmo
   nome monta sempre a mesma porção (sorteio fixo pelo nome).

   O prato gira devagar sozinho e com o dedo, só na horizontal: o arrasto vertical continua
   rolando a página (touch-action: pan-y). Tocar numa porção chama onTocar(grupo). Sem WebGL,
   montarPrato3D devolve null e a tela fica com o desenho em SVG (prato.ts).
   Partes: prato3d/base.ts (materiais e formas) e prato3d/comidas.ts (cada porção). */
import * as THREE from 'three';
import {pilhas, sorteio, type Item, type Pilha} from './prato.ts';
import {modeloDe, porcaoModelo} from './comida3d.ts';
import {semAcento} from '../shared/texto.ts';
import {GEOMETRIAS_COMPARTILHADAS} from './prato3d/base.ts';
import {extra3D, grupo3D} from './prato3d/comidas.ts';

export interface Opcoes3D {grupos: string[]; escolha: Record<string, Item | null>; extras: Item[]}
export interface Prato3D {atualizar(o: Opcoes3D): void; destacar(grupo: string | null): void; apresentar(atraso?: number): void; destruir(): void}

const ESCALA = 1 / 150;           // 150 px do layout 2D (prato.ts) = 1 unidade
const reduzir = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- cena ---------- */

function pratoBranco(): THREE.Mesh {
  const perfil = [[0, 0], [1.02, 0], [1.1, .025], [1.2, .07], [1.29, .095], [1.31, .085], [1.26, .065], [1.14, .02], [1.0, -.03], [0, -.03]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const p = new THREE.Mesh(new THREE.LatheGeometry(perfil, 96), new THREE.MeshStandardMaterial({color: '#fbfcfd', roughness: .28, metalness: 0, side: THREE.DoubleSide}));
  p.receiveShadow = true;
  p.castShadow = true;
  // (08/12) filete azul na aba, como a louça do RU: o prato deixa de ser um disco branco liso
  const filete = new THREE.Mesh(new THREE.TorusGeometry(1.235, .007, 6, 120).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({color: '#7fa3c9', roughness: .4}));
  filete.position.y = .083;
  p.add(filete);
  return p;
}

// Copos e tigelinhas na mesa, encostados no prato, na frente (onde a câmera alcança em qualquer tela).
const LUGARES_EXTRAS: [number, number][] = [[1.38, .92], [-1.38, .92], [1.45, -.62]];
const MEIA_LARGURA = 1.72;   // metade da largura da cena (prato + copos), para caber na tela
const assinatura = (o: Opcoes3D) => JSON.stringify([o.grupos, o.grupos.map((g) => o.escolha[g]?.nome ?? null), o.extras.map((e) => e.nome)]);

export function montarPrato3D(caixa: HTMLElement, onTocar: (grupo: string) => void): Prato3D | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({antialias: true, alpha: true, powerPreference: 'low-power'});
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const tela = renderer.domElement;
  tela.className = 'ru-3d-tela';
  tela.setAttribute('role', 'img');
  tela.setAttribute('aria-label', 'Prato montado em 3D com o cardápio');
  caixa.append(tela);

  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, .1, 50);

  cena.add(new THREE.HemisphereLight('#ffffff', '#c9d6e6', 1.25));
  const sol = new THREE.DirectionalLight('#fff6e8', 2.3);
  sol.position.set(-2.2, 5, 2.6);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  Object.assign(sol.shadow.camera, {left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: .5, far: 12});
  sol.shadow.radius = 6;
  sol.shadow.bias = -.0008;
  cena.add(sol);
  const mesa = new THREE.Mesh(new THREE.CircleGeometry(4, 48).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({opacity: .16}));
  mesa.position.y = -.031;
  mesa.receiveShadow = true;
  cena.add(mesa);

  const giro = new THREE.Group();     // prato e comida: giram juntos
  giro.add(pratoBranco());
  cena.add(giro);
  const comida = new THREE.Group();
  giro.add(comida);
  const mesaExtras = new THREE.Group();
  cena.add(mesaExtras);

  let porcoes: {grupo: string; obj: THREE.Group; nasce: number; base: number; toque?: number}[] = [];
  /* (08/12) Vapor saindo da comida quente (arroz, feijão, proteína, legumes cozidos, café):
     fiapos claros que sobem, balançam e somem. Sprites leves, um punhado por porção. */
  const texVapor = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d')!;
    const gr = x.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const vapor = new THREE.Group();
  giro.add(vapor);
  const QUENTES = new Set(['arroz', 'feijao', 'proteina', 'legume', 'guarnicao']);
  function soltarVapor(): void {
    vapor.clear();
    const fontes = porcoes.filter((p) => QUENTES.has(p.grupo));
    for (const p of fontes) for (let k = 0; k < 3; k++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({map: texVapor, transparent: true, opacity: 0, depthWrite: false}));
      sp.userData = {x: p.obj.position.x + (k - 1) * .09, z: p.obj.position.z + (k % 2 ? .05 : -.04), fase: k / 3 + Math.random() * .2, vel: .18 + Math.random() * .08};
      sp.scale.setScalar(.16);
      vapor.add(sp);
    }
  }
  let ultima = '', destaque: string | null = null, sobre: string | null = null;
  let impulso = 0;
  let angulo = -.35, velocidade = reduzir.matches ? 0 : .12, arrastando = false, xAntes = 0, moveu = 0;

  function limpar(g: THREE.Object3D): void {
        g.traverse((o) => { const geo = (o as THREE.Mesh).geometry; if (geo && !GEOMETRIAS_COMPARTILHADAS.includes(geo) && !o.userData.compartilhada) geo.dispose(); });
    g.removeFromParent();
  }

  function atualizar(o: Opcoes3D): void {
    const ass = assinatura(o);
    if (ass === ultima) return;
    ultima = ass;
    porcoes.forEach((p) => limpar(p.obj));
    [...mesaExtras.children].forEach(limpar);
    porcoes = [];
    const lista: Pilha[] = pilhas(o.grupos);
    // Proteína por último (por cima das outras), como no modelo.
    const ordem = ['arroz', 'feijao', 'legume', 'guarnicao', 'salada', 'proteina', 'pao', 'complemento', 'fruta'];
    const agora = performance.now();
    lista.sort((a, b) => ordem.indexOf(a.grupo) - ordem.indexOf(b.grupo)).forEach((p, i) => {
      const item = o.escolha[p.grupo];
      if (!item) return;
      const r = p.r * ESCALA * 1.05;
      // (08/12) comida do Food Kit (Kenney) quando o item tem modelo; senão, o montinho feito aqui
      const modelo = modeloDe(p.grupo, item.nome, item.categoria);
      const obj = modelo ? porcaoModelo(modelo, r * 2, sorteio(`kit:${p.grupo}:${semAcento(item.nome)}`), acordar) : grupo3D(p.grupo, item, r);
      obj.position.set((p.cx - 200) * ESCALA, .0, (p.cy - 200) * ESCALA);
      obj.userData.grupo = p.grupo;
      obj.traverse((x) => { x.userData.grupo = p.grupo; });
      obj.scale.setScalar(.001);
      comida.add(obj);
      porcoes.push({grupo: p.grupo, obj, nasce: agora + i * 140, base: 0});
    });
    soltarVapor();
    o.extras.slice(0, LUGARES_EXTRAS.length).forEach((item, i) => {
      const modeloExtra = modeloDe('extra', item.nome, item.categoria);
      const e = modeloExtra ? porcaoModelo(modeloExtra, 1, sorteio(`kit:extra:${semAcento(item.nome)}`), acordar) : extra3D(item);
      e.position.set(LUGARES_EXTRAS[i][0], -.03, LUGARES_EXTRAS[i][1]);
      e.scale.setScalar(.001);
      e.userData.nasce = agora + (porcoes.length + i) * 90;
      mesaExtras.add(e);
    });
    acordar();
  }

  /* ---------- toque, arrasto e destaque ---------- */

  const raio = new THREE.Raycaster(), ponteiro = new THREE.Vector2();
  function grupoEm(ev: PointerEvent): string | null {
    const caixaTela = tela.getBoundingClientRect();
    ponteiro.set((ev.clientX - caixaTela.left) / caixaTela.width * 2 - 1, -((ev.clientY - caixaTela.top) / caixaTela.height) * 2 + 1);
    raio.setFromCamera(ponteiro, camera);
    const acerto = raio.intersectObjects(comida.children, true)[0];
    return (acerto?.object.userData.grupo as string) || null;
  }

  tela.addEventListener('pointerdown', (ev) => { arrastando = true; xAntes = ev.clientX; moveu = 0; acordar(); });
  addEventListener('pointerup', (ev) => {
    if (!arrastando) return;
    arrastando = false;
    if (moveu < 6 && ev.target === tela) {
      const g = grupoEm(ev);
      if (g) { const p = porcoes.find((x) => x.grupo === g); if (p) p.toque = performance.now(); onTocar(g); acordar(); }
    }
  });
  tela.addEventListener('pointermove', (ev) => {
    if (arrastando) {
      const dx = ev.clientX - xAntes;
      xAntes = ev.clientX;
      moveu += Math.abs(dx);
      angulo += dx * .012;
      acordar();
      return;
    }
    if (ev.pointerType === 'mouse') {
      const g = grupoEm(ev);
      if (g !== sobre) { sobre = g; tela.style.cursor = g ? 'pointer' : 'grab'; acordar(); }
    }
  });
  tela.addEventListener('pointerleave', () => { sobre = null; acordar(); });

  /* ---------- tamanho e laço de desenho ---------- */

  // O tamanho vem do CSS (.ru-mesa tem proporção fixa); aqui só se lê. Antes a altura era
  // definida pelo JS: a barra de rolagem aparecia, a largura mudava e o prato piscava em laço.
  let medidas = '';
  function medir(): void {
    const w = Math.round(caixa.clientWidth), h = Math.round(caixa.clientHeight);
    if (!w || !h || `${w}x${h}` === medidas) return;
    medidas = `${w}x${h}`;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Distância que faz a cena inteira (prato e copos) caber na largura, em qualquer tela.
    const meioH = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
    const dist = Math.max(5.4, MEIA_LARGURA / Math.tan(meioH) + .9);
    const dir = new THREE.Vector3(0, .8, .6).normalize();
    camera.position.copy(dir.multiplyScalar(dist));
    camera.lookAt(0, -.05, .25);
    camera.updateProjectionMatrix();
    acordar();
  }
  const observaTamanho = new ResizeObserver(medir);
  observaTamanho.observe(caixa);

  let rodando = false, visivel = true, antes = performance.now();
  const salto = (t: number) => { const s = 1.70158; return 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2; };  // easeOutBack
  // Quique de comida caindo no prato (easeOutBounce).
  const quique = (t: number) => { const n1 = 7.5625, d1 = 2.75;
    if (t < 1 / d1) return n1 * t * t;
    if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + .75;
    if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + .9375;
    return n1 * (t -= 2.625 / d1) * t + .984375; };

  function quadro(agora: number): void {
    const dt = Math.min(.05, (agora - antes) / 1000);
    antes = agora;
    if (!arrastando) angulo += (velocidade + impulso) * dt;
    impulso *= Math.pow(.18, dt);
    if (impulso < .01) impulso = 0;
    giro.rotation.y = angulo;
    let animando = velocidade > 0 || arrastando || impulso > 0;
    for (const p of porcoes) {
      // Servindo: cada porção cai do alto e quica no prato, uma depois da outra.
      const t = Math.min(1, Math.max(0, (agora - p.nasce) / 760));
      const alvo = p.grupo === destaque || p.grupo === sobre ? 1.08 : 1;
      if (agora < p.nasce) { p.obj.visible = false; animando = true; continue; }
      p.obj.visible = true;
      const atual = t < 1 ? .55 + .45 * Math.min(1, t * 2.2) : p.obj.scale.x + (alvo - p.obj.scale.x) * .2;
      // amassa ao bater no prato e volta (squash & stretch), e balança quando tocada
      const bate = t > .36 && t < 1 && !reduzir.matches ? Math.sin((t - .36) * 15) * Math.exp(-(t - .36) * 4.5) * .22 : 0;
      p.obj.scale.set(atual * (1 + bate * .5), atual * (1 - bate), atual * (1 + bate * .5));
      const dtq = p.toque ? (agora - p.toque) / 1000 : 9;
      p.obj.rotation.z = dtq < .8 ? Math.sin(dtq * 22) * .09 * (1 - dtq / .8) : 0;
      if (dtq < .8) animando = true;
      p.obj.position.y = t < 1 ? (1 - quique(t)) * 1.1
        : p.grupo === destaque || p.grupo === sobre ? p.obj.position.y + (.06 - p.obj.position.y) * .2 : p.obj.position.y * .8;
      if (t < 1 || Math.abs(atual - alvo) > .002 || Math.abs(p.obj.position.y) > .002 && p.grupo !== destaque && p.grupo !== sobre) animando = true;
    }
    // vapor: sobe ~.5 de altura, abre e some; recomeça (só com o prato já servido)
    if (!reduzir.matches) for (const v of vapor.children as THREE.Sprite[]) {
      const u = v.userData as {x: number; z: number; fase: number; vel: number};
      const ciclo = ((agora / 1000) * u.vel + u.fase) % 1;
      const servido = porcoes.every((p) => agora > p.nasce + 760);
      v.position.set(u.x + Math.sin(ciclo * 6 + u.fase * 9) * .04, .18 + ciclo * .55, u.z);
      v.scale.setScalar(.12 + ciclo * .22);
      (v.material as THREE.SpriteMaterial).opacity = servido ? Math.sin(Math.PI * ciclo) * .32 : 0;
    }
    for (const e of mesaExtras.children) {
      const t = Math.min(1, Math.max(0, (agora - (e.userData.nasce as number)) / 520));
      e.visible = agora >= (e.userData.nasce as number);
      e.scale.setScalar(Math.max(.001, salto(t)));
      if (t < 1) animando = true;
    }
    renderer.render(cena, camera);
    if (!animando || !visivel || document.hidden) { renderer.setAnimationLoop(null); rodando = false; }
  }

  function acordar(): void {
    if (rodando || !visivel || document.hidden) return;
    rodando = true;
    antes = performance.now();
    renderer.setAnimationLoop(quadro);
  }

  const observaTela = new IntersectionObserver(([e]) => { visivel = e.isIntersecting; if (visivel) acordar(); });
  observaTela.observe(tela);
  const aoVoltar = () => { if (!document.hidden) acordar(); };
  document.addEventListener('visibilitychange', aoVoltar);
  const aoMudarMovimento = () => { velocidade = reduzir.matches ? 0 : .12; acordar(); };
  reduzir.addEventListener('change', aoMudarMovimento);
  medir();

  return {
    atualizar,
    destacar(g) { destaque = g; acordar(); },
    apresentar(atraso = 0) {
      const agora = performance.now() + atraso;
      porcoes.forEach((p, i) => { p.nasce = agora + i * 140; p.obj.scale.setScalar(.001); });
      mesaExtras.children.forEach((e, i) => { e.userData.nasce = agora + (porcoes.length + i) * 140; e.scale.setScalar(.001); });
      // O prato entra girando e desacelera até o giro lento de sempre.
      impulso = reduzir.matches ? 0 : 2.6;
      acordar();
    },
    destruir() {
      renderer.setAnimationLoop(null);
      observaTamanho.disconnect();
      observaTela.disconnect();
      document.removeEventListener('visibilitychange', aoVoltar);
      reduzir.removeEventListener('change', aoMudarMovimento);
      porcoes.forEach((p) => limpar(p.obj));
      renderer.dispose();
      tela.remove();
    },
  };
}
