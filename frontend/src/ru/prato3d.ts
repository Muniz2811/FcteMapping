/* Prato do RU em 3D (Three.js), no estilo cartoon dos modelos de comida do Sketchfab.

   Nada é baixado nem escaneado: cada porção é montada por código a partir do nome do item do
   cardápio do dia ("arroz integral", "feijão preto", "frango grelhado"...). Montinhos com volume
   (arroz, feijão, purê) levam grãos por cima; proteína e legumes são pedaços inteiros. O mesmo
   nome monta sempre a mesma porção (sorteio fixo pelo nome).

   O prato gira devagar sozinho e com o dedo, só na horizontal: o arrasto vertical continua
   rolando a página (touch-action: pan-y). Tocar numa porção chama onTocar(grupo). Sem WebGL,
   montarPrato3D devolve null e a tela fica com o desenho em SVG (prato.ts).
   O prato chega coberto (prato3d/tampa.ts) e a comida só aparece com tudo baixado: ver `servir`.
   Partes: prato3d/base.ts (materiais e formas), comidas.ts (cada porção) e tampa.ts. */
import * as THREE from 'three';
import {pilhas, sorteio, type Item, type Pilha} from './prato.ts';
import {modeloDe, porcaoModelo} from './comida3d.ts';
import {semAcento} from '../shared/texto.ts';
import {GEOMETRIAS_COMPARTILHADAS} from './prato3d/base.ts';
import {extra3D, grupo3D} from './prato3d/comidas.ts';
import {criarTampa} from './prato3d/tampa.ts';

export interface Opcoes3D {grupos: string[]; escolha: Record<string, Item | null>; extras: Item[]}
export interface Prato3D {
  atualizar(o: Opcoes3D): void;
  /** O cardápio está sendo buscado: cobre o prato e só serve quando a espera acabar. */
  esperar(sim: boolean): void;
  destruir(): void;
}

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
const MIN_COBERTO = 500, MAX_ESPERA = 6000;   // ms: a tampa não pisca, e um arquivo travado não a prende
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
  const tampa = criarTampa(() => reduzir.matches);
  cena.add(tampa.grupo);

  let porcoes: {grupo: string; chave: string; obj: THREE.Group; nasce: number; toque?: number; chegou?: Promise<void>}[] = [];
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
  let ultima = '', sobre: string | null = null;
  let impulso = 0;
  let angulo = -.35, velocidade = reduzir.matches ? 0 : .12, arrastando = false, xAntes = 0, moveu = 0;

  function limpar(g: THREE.Object3D): void {
        g.traverse((o) => { const geo = (o as THREE.Mesh).geometry; if (geo && !GEOMETRIAS_COMPARTILHADAS.includes(geo) && !o.userData.compartilhada) geo.dispose(); });
    g.removeFromParent();
  }

  /* ---------- servir ----------
     1. coberto: a tampa espera o cardápio (`esperar`) e os modelos das porções;
     2. tudo pronto: prepara os materiais na placa de vídeo (é o que engasgava o primeiro quadro) e levanta;
     3. cada porção pula do prato, uma depois da outra.
     Trocar um ou dois itens ("Montar do meu jeito") não cobre: só o que mudou sai e entra. Outra refeição cobre. */
  let pedido: Opcoes3D | null = null, esperando = false, vez = 0, trocaMarcada = 0, cobertoDesde = performance.now();
  const ordem = ['arroz', 'feijao', 'legume', 'guarnicao', 'salada', 'proteina', 'pao', 'complemento', 'fruta'];   // proteína por cima
  const chaveDe = (o: Opcoes3D, p: Pilha) => JSON.stringify([o.grupos, p.grupo, o.escolha[p.grupo]?.nome]);

  function atualizar(o: Opcoes3D): void {
    pedido = o;
    const ass = assinatura(o);
    if (ass === ultima) return;
    ultima = ass;
    const novas = pilhas(o.grupos).filter((p) => o.escolha[p.grupo]);
    const mudam = novas.filter((p) => !porcoes.some((x) => x.chave === chaveDe(o, p))).length;
    clearTimeout(trocaMarcada);
    trocaMarcada = 0;
    if (porcoes.length && mudam > 2) { trocaMarcada = window.setTimeout(trocar, cobrir()); acordar(); } else trocar();
  }

  function cobrir(): number {
    if (tampa.coberta()) return 0;
    cobertoDesde = performance.now();
    return tampa.fechar();
  }

  function trocar(): void {
    trocaMarcada = 0;
    if (!pedido) return;
    const o = pedido, estaVez = ++vez, esperas: Promise<void>[] = [], entram: {nasce: number}[] = [];
    const porcao = (modelo: ReturnType<typeof modeloDe>, diametro: number, semente: string, aMao: () => THREE.Group) => {
      if (!modelo) return aMao();
      let pronto = () => {};
      esperas.push(new Promise<void>((ok) => { pronto = ok; }));
      return porcaoModelo(modelo, diametro, sorteio(semente), pronto);
    };
    const lista = pilhas(o.grupos).filter((p) => o.escolha[p.grupo]).sort((a, b) => ordem.indexOf(a.grupo) - ordem.indexOf(b.grupo));
    const ficam = porcoes.filter((x) => lista.some((p) => chaveDe(o, p) === x.chave));
    porcoes.filter((x) => !ficam.includes(x)).forEach((p) => limpar(p.obj));
    porcoes = lista.map((p) => {
      const chave = chaveDe(o, p), ja = ficam.find((x) => x.chave === chave);
      if (ja) {   // ainda não tinha sido servida: continua na fila desta vez
        if (ja.nasce === Infinity) { entram.push(ja); if (ja.chegou) esperas.push(ja.chegou); }
        return ja;
      }
      const item = o.escolha[p.grupo]!, r = p.r * ESCALA * 1.05;
      // (08/12) comida do Food Kit (Kenney) quando o item tem modelo; senão, o montinho feito aqui
      const antes = esperas.length;
      const obj = porcao(modeloDe(p.grupo, item.nome, item.categoria), r * 2, `kit:${p.grupo}:${semAcento(item.nome)}`, () => grupo3D(p.grupo, item, r));
      obj.position.set((p.cx - 200) * ESCALA, 0, (p.cy - 200) * ESCALA);
      obj.userData.grupo = p.grupo;
      obj.traverse((x) => { x.userData.grupo = p.grupo; });
      obj.visible = false;
      comida.add(obj);
      const nova = {grupo: p.grupo, chave, obj, nasce: Infinity, chegou: esperas[antes]};
      entram.push(nova);
      return nova;
    });
    soltarVapor();
    [...mesaExtras.children].forEach(limpar);
    o.extras.slice(0, LUGARES_EXTRAS.length).forEach((item, i) => {
      const e = porcao(modeloDe('extra', item.nome, item.categoria), 1, `kit:extra:${semAcento(item.nome)}`, () => extra3D(item));
      e.position.set(LUGARES_EXTRAS[i][0], -.03, LUGARES_EXTRAS[i][1]);
      e.visible = false;
      e.userData.nasce = Infinity;
      entram.push(e.userData as {nasce: number});
      mesaExtras.add(e);
    });
    acordar();
    void Promise.race([Promise.all(esperas), new Promise((ok) => setTimeout(ok, MAX_ESPERA))]).then(async () => {
      await renderer.compileAsync(cena, camera).catch(() => undefined);
      if (estaVez === vez) servir(entram);
    });
  }

  /** As que esperam entram agora; com a tampa no lugar, ela levanta antes. */
  let aEntrar: {nasce: number}[] = [];
  function servir(entram: {nasce: number}[]): void {
    aEntrar = entram;
    if (esperando || !porcoes.length) return;   // ainda buscando o cardápio: continua coberto
    let quando = performance.now();
    if (tampa.coberta()) {
      quando = Math.max(quando, cobertoDesde + MIN_COBERTO);
      tampa.abrir(quando);
      impulso = reduzir.matches ? 0 : 1.5;   // o prato gira um pouco ao ser servido
      quando += 110;   // a comida já cresce debaixo da tampa: ela sobe e o prato está cheio
      aEntrar = [...porcoes, ...mesaExtras.children.map((e) => e.userData as {nasce: number})];
    }
    aEntrar.forEach((x, i) => { x.nasce = reduzir.matches ? 0 : quando + i * 75; });
    aEntrar = [];
    acordar();
  }

  function esperar(sim: boolean): void {
    if (sim === esperando) return;
    esperando = sim;
    if (sim) { cobrir(); acordar(); } else if (!trocaMarcada && (aEntrar.length || porcoes.every((p) => p.nasce !== Infinity))) servir(aEntrar);   // senão, a troca marcada ou quem está baixando serve ao chegar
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

  /** A tampa desceu: a comida encolhe embaixo dela (as da beirada sobrariam para fora). */
  const recolher = (o: THREE.Object3D) => { o.scale.multiplyScalar(.72); o.position.y *= .7; if (o.scale.x < .03) o.visible = false; };

  function quadro(agora: number): void {
    const dt = Math.min(.05, (agora - antes) / 1000);
    antes = agora;
    const tampaMexe = tampa.quadro(agora);
    if (!arrastando) angulo += (velocidade + impulso) * dt;
    impulso *= Math.pow(.18, dt);
    if (impulso < .01) impulso = 0;
    giro.rotation.y = angulo;
    let animando = tampaMexe || velocidade > 0 || arrastando || impulso > 0;
    for (const p of porcoes) {
      // Servindo: cada porção pula do prato, assenta amassando um pouco e fica.
      const t = Math.min(1, Math.max(0, (agora - p.nasce) / 560));
      p.obj.visible = agora >= p.nasce;
      if (!p.obj.visible) { if (p.nasce !== Infinity) animando = true; continue; }
      if (tampa.encobre(agora) && agora > p.nasce + 560) { recolher(p.obj); animando = true; continue; }
      const aceso = p.grupo === sobre, alvo = aceso ? 1.08 : 1;
      const atual = t < 1 ? Math.max(.001, salto(Math.min(1, t / .72))) : p.obj.scale.x + (alvo - p.obj.scale.x) * .2;
      const amassa = t > .68 && t < 1 ? Math.sin((t - .68) / .32 * Math.PI) * .13 : 0;
      p.obj.scale.set(atual * (1 + amassa * .5), atual * (1 - amassa), atual * (1 + amassa * .5));
      const dtq = p.toque ? (agora - p.toque) / 1000 : 9;   // balança quando tocada
      p.obj.rotation.z = dtq < .8 ? Math.sin(dtq * 22) * .09 * (1 - dtq / .8) : 0;
      if (dtq < .8) animando = true;
      p.obj.position.y = t < 1 ? Math.sin(Math.min(1, t / .72) * Math.PI) * .3 : aceso ? p.obj.position.y + (.06 - p.obj.position.y) * .2 : p.obj.position.y * .8;
      if (t < 1 || Math.abs(atual - alvo) > .002 || (Math.abs(p.obj.position.y) > .002 && !aceso)) animando = true;
    }
    // vapor: sobe ~.5 de altura, abre e some; recomeça (só com o prato já servido)
    if (!reduzir.matches) for (const v of vapor.children as THREE.Sprite[]) {
      const u = v.userData as {x: number; z: number; fase: number; vel: number};
      const ciclo = ((agora / 1000) * u.vel + u.fase) % 1;
      const servido = porcoes.every((p) => agora > p.nasce + 560);
      v.position.set(u.x + Math.sin(ciclo * 6 + u.fase * 9) * .04, .18 + ciclo * .55, u.z);
      v.scale.setScalar(.12 + ciclo * .22);
      (v.material as THREE.SpriteMaterial).opacity = servido ? Math.sin(Math.PI * ciclo) * .32 : 0;
    }
    for (const e of mesaExtras.children) {
      const t = Math.min(1, Math.max(0, (agora - (e.userData.nasce as number)) / 520));
      e.visible = agora >= (e.userData.nasce as number);
      if (e.visible && t === 1 && tampa.encobre(agora)) { recolher(e); animando = true; continue; }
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
  observaTela.observe(caixa);
  const aoVoltar = () => { if (!document.hidden) acordar(); };
  document.addEventListener('visibilitychange', aoVoltar);
  const aoMudarMovimento = () => { velocidade = reduzir.matches ? 0 : .12; acordar(); };
  reduzir.addEventListener('change', aoMudarMovimento);
  medir();
  // a tela só entra com o primeiro desenho pronto: até lá fica o prato coberto do CSS (ru.css, .prato-3d:empty)
  let vivo = true;
  void renderer.compileAsync(cena, camera).catch(() => undefined).then(() => { if (!vivo) return; renderer.render(cena, camera); caixa.append(tela); acordar(); });

  return {
    atualizar, esperar,
    destruir() {
      vivo = false; vez++; clearTimeout(trocaMarcada);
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
