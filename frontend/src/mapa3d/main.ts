/* Entrada do mapa 3D em Three.js (?motor=three enquanto a migração não termina).
   Monta a geometria no Worker, cria a cena no #mapa e fecha a abertura no primeiro quadro.
   Por enquanto: visual, câmera e clique em prédio. Busca, rotas, andares e GPS continuam no
   motor MapLibre até serem portados (fase 2). */
import {criarMapa, type Geometria} from './cena.ts';
import ConstruirWorker from './construir.worker.ts?worker';
import {contem} from './plantas.ts';
import {carregarRelevo} from './relevo.ts';
import {instalarNavegacao} from './navegar/index.ts';
import {instalarMaquete} from './maquete.ts';
import type {Mapa3D} from './cena.ts';
import {terminarEntrada} from '../campus/entrada.ts';
import {emitir, ouvir} from '../shared/eventos.ts';
import {climaDoMapa, registrarClima} from '../shared/clima-controle.ts';

/* Clima (src/campus/clima.ts) no mapa Three.js: o mesmo módulo do MapLibre, com um adaptador.
   Sol e lua na posição real, cor do céu e da névoa por hora e tempo, e os efeitos que já eram
   camadas HTML por cima do mapa (chuva, neblina, relâmpago) mais o chip e o painel do tempo.
   Camadas do MapLibre (luzes dos postes, tinta do chão) não existem aqui e são ignoradas. */
function instalarClima3D(mapa: Mapa3D) {
  const ouvintes: Record<string, (() => void)[]> = {};
  let fimDoGesto: ReturnType<typeof setTimeout> | undefined;
  mapa.canvas.addEventListener('pointerup', () => {
    clearTimeout(fimDoGesto);
    fimDoGesto = setTimeout(() => { for (const f of [...(ouvintes.pitchend || []), ...(ouvintes.rotateend || [])]) f(); }, 300);
  });
  const adaptador = {
    getLayer: () => undefined, addLayer() {}, addSource() {}, getPaintProperty: () => undefined,
    // Única pintura que o clima faz direto (sem checar a camada): o pisca das lâmpadas com defeito.
    setPaintProperty: (id: string, _prop: string, valor: unknown) => { if (id === 'clima-pisca' && typeof valor === 'number') mapa.pisca(valor / .3); },
    setLight: (l: {position?: number[]; color?: string; intensity?: number}) => mapa.luz(l),
    setSky: (c: Record<string, unknown>) => {
      mapa.ceu(c);
      // A tinta (noite, chuva, neblina) vem do mesmo ambiente; lida depois que o clima.ts devolve o controle.
      setTimeout(() => {
        const a = climaDoMapa()?.ambiente;
        if (!a) return;
        mapa.tinta(a.tinta.cor, a.tinta.forca);
        mapa.luzes(a.luzes, a.janelas);
      }, 0);
    },
    getContainer: () => document.getElementById('mapa')!,
    getPitch: () => mapa.inclinacao(),
    getBearing: () => mapa.rumo(),
    on: (evento: string, f: () => void) => { (ouvintes[evento] ||= []).push(f); },
  };
  import('../campus/clima.ts').then(({instalarClima}) => {
    // O clima.ts foi escrito para o MapLibre; o adaptador cobre só o que ele usa.
    registrarClima(instalarClima(adaptador as unknown as Parameters<typeof instalarClima>[0]));
  }).catch((e) => console.warn('clima indisponível', e));
}

function progresso(frac: number, texto?: string) {
  const ab = document.getElementById('abertura');
  ab?.style.setProperty('--ab-progresso', `${Math.round(frac * 100)}%`);
  const t = document.getElementById('abertura-texto');
  if (t && texto) t.textContent = texto;
}

function aviso(texto: string) {
  const el = document.getElementById('aviso');
  if (!el) return;
  el.textContent = texto;
  el.hidden = false;
  clearTimeout((aviso as unknown as {t?: number}).t);
  (aviso as unknown as {t?: number}).t = window.setTimeout(() => { el.hidden = true; }, 3000);
}

async function iniciar() {
  const t0 = performance.now();
  progresso(.15, 'Desenhando o campus…');
  const worker = new ConstruirWorker();
  // o relevo baixa junto com a montagem no worker (são poucos blocos pequenos)
  const [geo] = await Promise.all([new Promise<Geometria>((ok, erro) => {
    worker.onmessage = (e) => ok(e.data as Geometria);
    worker.onerror = erro;
    worker.postMessage('montar');
  }), carregarRelevo()]);
  worker.terminate();
  progresso(.85, 'Pintando…');
  const container = document.getElementById('mapa')!;
  const mapa = criarMapa(container, geo);
  const nav = instalarNavegacao(mapa, (predio, codigo) => mapa.focarSala(predio, codigo));
  instalarClima3D(mapa);
  instalarMaquete(mapa);
  // Toque num prédio (no mapa ou no rótulo): abre o destino (Figma 11:454). O interior só
  // abre pelo "Ver por dentro".
  mapa.aoClicarPredio((p, ponto) => {
    if (!p) return;
    const edificio = geo.edificios.find(e => e.id === p.id) ??
      (ponto && geo.edificios.find(e => contem(e.anel, ponto)));
    if (nav.abrirPredio(edificio?.id || p.id)) return;
    if (edificio) mapa.irPara({centro: edificio.centro, zoom: 18.6});
    else aviso(p.nome);
  });
  // A tela de carregamento só sai quando o primeiro quadro do mapa já está na tela: antes ela saía
  // logo depois de montar a cena e, no primeiro acesso (shaders compilando, celular mais lento), o
  // que sobrava era tela preta. Se o mapa estiver coberto por uma tela do app (que é opaca), não há
  // o que esperar; e 25 s é o limite para não prender ninguém.
  progresso(.95, 'Quase lá…');
  const coberto = () => document.body.hasAttribute('data-mapa-encoberto');
  await Promise.race([
    mapa.pronto(),
    new Promise<void>((ok) => {
      const ver = () => { if (coberto()) { parar(); ok(); } };
      const parar = ouvir('mapa-visibilidade', ver); ver();
    }),
    new Promise<void>((ok) => setTimeout(ok, 25000)),
  ]);
  // (11/12) O primeiro quadro sai antes de o campus aparecer de fato: a GPU ainda está subindo
  // malhas e texturas e os quadros seguintes travam por alguns segundos. A logo saía ali e sobrava
  // a tela escura só com os rótulos. Agora espera 4 quadros seguidos rápidos (< 50 ms), até 5 s.
  // a introdução (Abertura.tsx) já monta por baixo da logo, para não aparecer vazia quando ela sair
  document.documentElement.classList.add('mapa-desenhou');
  emitir('mapa-desenhou');
  if (!coberto()) {
    const t1 = performance.now();
    await new Promise<void>((ok) => {
      let antes = performance.now(), seguidos = 0;
      const passo = (agora: number) => {
        seguidos = agora - antes < 50 ? seguidos + 1 : 0;
        antes = agora;
        if (seguidos >= 4 || agora - t1 > 5000) ok(); else requestAnimationFrame(passo);
      };
      requestAnimationFrame(passo);
    });
    console.info(`[mapa3d] assentou em ${Math.round(performance.now() - t1)} ms depois do primeiro quadro`);
  }
  // A logo leva ~1,6 s para se montar: fica pelo menos 2,4 s desde a abertura da página. Nas
  // boas-vindas, espera também a folha entrar e o conteúdo aparecer (até 1,2 s) por baixo dela.
  // Com a folha do resumo por cima (campus/entrada.ts) a logo está pequena: não precisa esperar ela se montar.
  const comFolha = document.documentElement.classList.contains('entrada-folha');
  const espera = comFolha ? 0 : Math.max(0, 2400 - performance.now());
  const naIntro = /^\?tela=boas-vindas/.test(location.search) || document.querySelector('.bv-intro');
  await new Promise((ok) => setTimeout(ok, Math.max(espera, naIntro ? 1200 : 0)));
  progresso(1, 'Pronto!');
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const ab = document.getElementById('abertura');
    ab?.classList.add('saindo');
    // a folha desce e os prédios sobem do chão; com o mapa coberto por uma tela, eles só aparecem
    terminarEntrada();
    mapa.subirPredios(coberto() ? 0 : 1800);
    // (08/12) a introdução (Abertura.tsx) só entra com o mapa já desenhado atrás dela
    document.documentElement.classList.add('mapa-pronto');
    emitir('mapa-pronto');
    setTimeout(() => ab?.remove(), 700);
    const total = Math.round(performance.now() - t0);
    console.info(`[mapa3d] pronto em ${total} ms (baixar ${geo.tempos.baixar} ms, montar ${geo.tempos.montar} ms)`);
    (window as unknown as {mapa3d?: unknown}).mapa3d = {mapa, tempos: {...geo.tempos, total}};
  }));
}

iniciar().catch((e) => {
  console.error('mapa3d', e);
  progresso(1, 'Não consegui abrir o mapa 3D. Recarregue a página.');
});
