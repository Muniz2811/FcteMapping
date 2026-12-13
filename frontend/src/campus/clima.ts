/* Luz e tempo de verdade no mapa do campus.
   - Sol (e lua, à noite) na posição real para a hora atual: sombreamento dos blocos
     (map.setLight), cor do céu (map.setSky) e tinta do chão por fase do dia.
   - À noite os postes, as luminárias dos pátios e as janelas acendem.
   - Tempo atual e previsão do Open-Meteo (sem chave), renovados a cada 10 min e guardados
     no aparelho; sem rede, fica só a luz do sol. Chuva, garoa, neblina e trovoada viram
     efeito no mapa (partículas num canvas por cima, chão molhado, véu de neblina, relâmpago).
   - Publica o tempo em shared/tempo-agora.ts; o React desenha o cartão e o painel (telas/mapa/PainelDoTempo.tsx).
   - Prévia: ?clima=chuva|garoa|neblina|nublado|tempestade|limpo|noite e &hora=HH:MM
     (&vel=60 faz o relógio andar 60x mais rápido).
   Contas puras em sol.js. Chamado por campus.js depois de montar as camadas. */

import {JANELA, VIDROS, pontosDeLuz} from './luzes.ts';
import {posicaoSol, posicaoLua, ambiente, climaDoCodigo, SIMULACOES, horaHoje, misturar} from './sol.ts';
import type {Ambiente, Tempo} from './sol.ts';
// Só os tipos: o mapa 3D (mapa3d/main.ts) entrega um adaptador com a mesma forma.
import type * as MapLibre from 'maplibre-gl';
import type {FeatureCollection} from 'geojson';
import type {Colecao} from '../shared/tipos.ts';
import {ouvir} from '../shared/eventos.ts';
import {CHAVES, gravar, gravarLigado, ler, ligado} from '../shared/armazem.ts';
import {previsaoDoTempo} from '../shared/api.ts';
import {ouvirTema} from '../shared/tema.ts';
import {ZONA} from '../shared/tempo.ts';
import {tempoDoCampus, type PrevisaoGuardada} from '../shared/tempo-agora.ts';

// Resposta do Open-Meteo e expressões do MapLibre: formatos abertos.
type Json = any;
type Guardado = PrevisaoGuardada;
type TempoSim = Tempo & {simulado?: boolean};
export type ControleClima = NonNullable<ReturnType<typeof instalarClima>>;

const LAT = -15.989, LON = -48.044;
const URL_TEMPO = 'https://api.open-meteo.com/v1/forecast?latitude=-15.989&longitude=-48.044'
  + '&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,weather_code,cloud_cover,visibility,wind_speed_10m,wind_direction_10m'
  + '&hourly=temperature_2m,precipitation_probability,weather_code'
  + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset'
  + '&timezone=America%2FSao_Paulo&forecast_days=7';
const RENOVAR_MS = 10 * 60e3;
const VELHO_MS = 3 * 3600e3;          // previsão guardada com mais de 3 h não vira efeito no mapa

// Camadas que escurecem/molham por expressão (as do chão ficam sob um véu único, sem recalcular).
const BLOCOS = ['chao-3d', 'viaduto', 'predios', 'predios-telhado', 'exteriores'];
const COR: Record<string, string> = {'fill-extrusion': 'fill-extrusion-color', fill: 'fill-color', line: 'line-color', background: 'background-color'};
const LAMPADA = '#ffe9b0';
// Peças que são lâmpadas ou vidro (chao3d.js e scripts/modelos_paisagismo.py).
const ACENDE: Record<string, [Json, string, string]> = {
  'chao-3d': [['all', ['==', ['get', 'tipo'], 'poste'], ['==', ['get', 'cor_hex'], '#e9e6d8']], LAMPADA, 'luzes'],
  exteriores: [['all', ['==', ['get', 'parte'], 'detalhe'], ['in', ['get', 'cor_hex'], ['literal', ['#d9dcd8', '#f6f3e8']]]], LAMPADA, 'luzes'],
};

const reduzMovimento = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const lerCache = () => ler<Guardado | null>(CHAVES.clima, null);
const gravarCache = (v: Guardado) => gravar(CHAVES.clima, v, false);

/* Pontos de luz: src/campus/luzes.ts (também usado pelo mapa Three.js). */
export {pontosDeLuz};


/* ================================================================ cor dos blocos */

const q = (x: number, passo: number) => Number((Math.round(x / passo) * passo).toFixed(3));
// Cor alvo em passos de 8 por canal: a tinta só muda de fato quando a diferença aparece.
const qCor = (hex: string) => '#' + [1, 3, 5].map((i) => Math.min(255, q(parseInt(hex.slice(i, i + 2), 16), 8)).toString(16).padStart(2, '0')).join('');
const mistura = (orig: Json, alvo: string, f: number): Json => {
  if (f <= 0.001) return orig;
  if (typeof orig === 'string') return misturar(orig, alvo, f);
  return ['interpolate', ['linear'], f, 0, ['to-color', orig], 1, alvo];
};

/**
 * Cor de uma camada de blocos (valor original da pintura) sob o ambiente `a`: tinta da noite,
 * do céu fechado ou da chuva; lâmpadas e vidraças acesas à noite. Valores em passos (3% na
 * tinta, 10% nas luzes) para não recalcular as peças a cada minuto.
 */
export function corDosBlocos(id: string, valor: Json, a: Ambiente): Json {
  const forca = q(a.tinta.forca, 0.03), luzes = q(a.luzes, 0.1), janelas = q(a.janelas, 0.1);
  let expr: Json = mistura(valor, qCor(a.tinta.cor), forca);
  const acende = ACENDE[id];
  if (acende && luzes > 0) expr = ['case', acende[0], mistura(valor, acende[1], luzes), expr];
  if (id === 'exteriores' && janelas > 0) {
    expr = ['case', ['in', ['get', 'parte'], ['literal', VIDROS]], mistura(valor, JANELA, janelas), expr];
  }
  return expr;
}

/* ================================================================ tempo (Open-Meteo) */

function tempoDosDados(d: Json): Tempo | null {
  const c = d?.current;
  if (!c) return null;
  return {codigo: c.weather_code, nuvens: c.cloud_cover, vento: c.wind_speed_10m, rumoVento: c.wind_direction_10m,
    visibilidade: c.visibility, chuva: c.precipitation ?? c.rain ?? 0};
}

// Tempo inventado para a prévia (?clima=...).
function tempoSimulado(nome: string): TempoSim | null {
  const codigo = SIMULACOES[nome];
  if (codigo == null) return null;
  const tipo = climaDoCodigo(codigo).tipo;
  return {codigo, nuvens: ({limpo: 0, poucas_nuvens: 20, parcial: 50} as Record<string, number>)[tipo] ?? 100, vento: tipo === 'tempestade' ? 38 : 14,
    rumoVento: 110, visibilidade: tipo === 'neblina' ? 350 : tipo === 'tempestade' ? 5000 : 12000,
    chuva: ({garoa: 0.4, chuva: codigo === 65 ? 9 : 3, pancadas: 6, tempestade: 12} as Record<string, number>)[tipo] || 0, simulado: true};
}

/* ================================================================ instalação */

/**
 * Liga luz, céu, luzes noturnas e tempo no mapa. Chame depois de montar as camadas do campus.
 * Devolve {atualizar, simular(nome, hora), parar}.
 */
/* Tema escuro do app: mapa azul-noite, como o modo noturno do Waze, mesmo de dia.
   Escurece o chão e os blocos e acende janelas e postes de leve; à noite de verdade
   vale o que for mais escuro. */
/* Quanto de seca (0 = chuvas, 1 = auge da seca) no DF: a seca vai de maio a setembro, com o
   capim mais amarelo em julho-agosto; outubro ainda é transição. */
export function secaDoMes(data: Date | number | string): number {
  const m = Number(new Date(data).toLocaleString('en-US', {month: 'numeric', timeZone: ZONA})) - 1;
  return [0, 0, 0, 0.1, 0.45, 0.8, 1, 1, 0.9, 0.5, 0.15, 0][m] ?? 0;
}

/* (11/12) O mapa segue o sol de verdade em qualquer tema: o modo noturno fixo acendia os
   postes e pintava o campus de azul em pleno dia. Fica desligado por padrão (escuro = false). */
export function modoEscuro(a: Ambiente, escuro = false): Ambiente {
  if (!escuro) return a;
  const forca = Math.max(a.tinta.forca, 0.5);
  return {...a, tinta: {cor: a.tinta.forca >= 0.5 ? a.tinta.cor : '#0b1830', forca},
    luzes: Math.max(a.luzes, 0.3), janelas: Math.max(a.janelas, 0.45)};
}

export function instalarClima(mapa: MapLibre.Map, {chao = null, exteriores = null}:
  {chao?: Colecao | null; exteriores?: Colecao | null} = {}) {
  const busca = new URLSearchParams(location.search);
  const sim: {clima: string | null; hora: string | null; vel: number; estacao?: string | null} = {clima: busca.get('clima'), hora: busca.get('hora'), vel: Math.max(1, Number(busca.get('vel')) || 1)};
  if (sim.clima === 'desligado') return null;
  const inicioSim = Date.now();
  let horaBase = horaHoje(sim.hora) || (sim.clima === 'noite' ? horaHoje('22:00') : null);
  const agora = () => (horaBase ? new Date(horaBase.getTime() + (Date.now() - inicioSim) * sim.vel)
    : new Date(Date.now() + (sim.vel > 1 ? (Date.now() - inicioSim) * (sim.vel - 1) : 0)));

  let dados = lerCache();                    // {quando, json}
  // Configuração: o mapa reage ao tempo e à hora? Desligado, fica num dia claro fixo (a previsão segue no painel).
  let reativo = ligado('clima-reativo');
  let amb: Ambiente | null = null;
  const aplicado = new Map<string, string>();                // camada -> JSON da última pintura (evita recalcular à toa)
  const originais = new Map<string, {prop: string; valor: Json}>();

  /* ---------- camadas do mapa ---------- */
  const existe = (id: string) => Boolean(mapa.getLayer(id));
  for (const id of BLOCOS) {
    if (!existe(id)) continue;
    const prop = COR[mapa.getLayer(id)!.type];
    const valor = mapa.getPaintProperty(id, prop);
    if (valor == null || JSON.stringify(valor).includes('"zoom"')) continue;
    originais.set(id, {prop, valor});
  }
  // Véu único sobre o chão (fundo, satélite, gramado, vias, calçadas): escurece sem recalcular os dados.
  const acima = ['chao-3d', 'predios', 'exteriores'].find(existe);
  mapa.addLayer({id: 'clima-veu', type: 'background',
    paint: {'background-color': '#0a1222', 'background-opacity': 0,
      'background-color-transition': {duration: 1200}, 'background-opacity-transition': {duration: 1200}} as Json}, acima);
  mapa.addSource('clima-luzes', {type: 'geojson', data: pontosDeLuz(chao, exteriores) as FeatureCollection});
  // Raio em metros no chão: px por metro dobra a cada nível de zoom.
  const pxm = (z: number) => (512 * 2 ** z) / (40075016 * Math.cos((LAT * Math.PI) / 180));
  const raio = (k: number, minimo: number): Json => ['interpolate', ['exponential', 2], ['zoom'],
    14, ['max', minimo, ['*', ['get', 'raio'], k * pxm(14)]], 22, ['max', minimo, ['*', ['get', 'raio'], k * pxm(22)]]];
  const semPisca: Json = ['!=', ['get', 'pisca'], true];
  mapa.addLayer({id: 'clima-luzes', type: 'circle', source: 'clima-luzes', minzoom: 15, filter: semPisca,
    paint: {'circle-color': ['get', 'cor'], 'circle-radius': raio(1, 2), 'circle-blur': 1,
      'circle-opacity': 0, 'circle-pitch-alignment': 'map', 'circle-pitch-scale': 'map',
      'circle-opacity-transition': {duration: 1500}} as Json}, acima);
  // Postes que piscam: as mesmas luzes, em camadas próprias sem transição (o pisca é seco).
  mapa.addLayer({id: 'clima-pisca', type: 'circle', source: 'clima-luzes', minzoom: 15, filter: ['==', ['get', 'pisca'], true],
    paint: {'circle-color': ['get', 'cor'], 'circle-radius': raio(1, 2), 'circle-blur': 1, 'circle-opacity': 0,
      'circle-pitch-alignment': 'map', 'circle-pitch-scale': 'map', 'circle-opacity-transition': {duration: 0}} as Json}, acima);
  mapa.addLayer({id: 'clima-lampadas', type: 'circle', source: 'clima-luzes', minzoom: 16, filter: ['all', ['==', ['get', 'nucleo'], true], semPisca],
    paint: {'circle-color': '#fff6dc', 'circle-radius': raio(0.06, 1.2), 'circle-blur': 0.6,
      'circle-opacity': 0, 'circle-pitch-alignment': 'map', 'circle-pitch-scale': 'map',
      'circle-opacity-transition': {duration: 1500}} as Json}, acima);

  // Estação do DF: na seca (jun-set) o capim e os gramados amarelam (cor de palha do cerrado).
  const VERDES: Record<string, string> = {'#a4b47e': '#c9b47c', '#94ad6c': '#b7a874'};
  const chaoOriginal: Record<string, {prop: string; valor: Json}> = {};
  for (const [id, prop] of [['chao', 'fill-color'], ['fundo', 'background-color'], ['chao-canteiro', mapa.getLayer('chao-canteiro')?.type === 'fill' ? 'fill-color' : 'fill-extrusion-color']]) {
    if (existe(id)) chaoOriginal[id] = {prop, valor: mapa.getPaintProperty(id, prop)};
  }
  function pintarEstacao(seca: number): void {
    for (const [id, {prop, valor}] of Object.entries(chaoOriginal)) {
      let json = JSON.stringify(valor);
      for (const [verde, palha] of Object.entries(VERDES)) json = json.split(verde).join(misturar(verde, palha, q(seca, 0.05)));
      pintar(id, prop, JSON.parse(json));
    }
  }

  const pintar = (id: string, prop: string, valor: Json) => {
    const chave = JSON.stringify(valor);
    if (aplicado.get(`${id}|${prop}`) === chave) return;
    aplicado.set(`${id}|${prop}`, chave);
    try { mapa.setPaintProperty(id, prop, valor); } catch (e) { console.warn('clima:', id, e); }
  };
  function pintarMapa(a: Ambiente): void {
    try { mapa.setLight(a.luz as MapLibre.LightSpecification); } catch { /* estilo ainda trocando */ }
    try { mapa.setSky(a.ceu as MapLibre.SkySpecification); } catch { /* versão sem céu */ }
    pintar('clima-veu', 'background-color', a.tinta.cor);
    pintar('clima-veu', 'background-opacity', q(a.tinta.forca, 0.01));
    pintar('clima-luzes', 'circle-opacity', ['*', ['get', 'forca'], q(a.luzes * 0.6, 0.05)]);
    pintar('clima-lampadas', 'circle-opacity', q(a.luzes * 0.85, 0.05));
    luzAgora = q(a.luzes * 0.6, 0.05) * 0.5;
    for (const [id, {prop, valor}] of originais) pintar(id, prop, corDosBlocos(id, valor, a));
  }

  /* ---------- efeitos sobre o mapa: chuva, neblina, relâmpago ---------- */
  const tela = document.createElement('canvas');
  tela.className = 'cl-chuva';
  tela.hidden = true;
  tela.setAttribute('aria-hidden', 'true');
  const veuNeblina = document.createElement('div');
  veuNeblina.className = 'cl-neblina';
  veuNeblina.setAttribute('aria-hidden', 'true');
  const clarao = document.createElement('div');
  clarao.className = 'cl-clarao';
  clarao.setAttribute('aria-hidden', 'true');
  const mapaEl = mapa.getContainer();
  mapaEl.after(tela, veuNeblina, clarao);

  const chuva = criarChuva(tela, mapa);
  let timerRaio: ReturnType<typeof setTimeout> | undefined;
  function agendarRaio() {
    clearTimeout(timerRaio);
    if (!amb?.raios || reduzMovimento || document.hidden) return;
    timerRaio = setTimeout(() => {
      clarao.classList.remove('cl-clarao--ativo');
      void clarao.offsetWidth;            // reinicia a animação
      clarao.classList.add('cl-clarao--ativo');
      try {
        const luz = amb!.luz as MapLibre.LightSpecification;
        mapa.setLight({...luz, color: '#eef2ff', intensity: 0.75});
        setTimeout(() => { try { mapa.setLight(luz); } catch { /* ok */ } }, 180);
      } catch { /* ok */ }
      agendarRaio();
    }, 5000 + Math.random() * 14000);
  }

  let comEfeitos = ligado('clima-efeitos');
  let comPisca = ligado('clima-pisca');
  function efeitos(a: Ambiente): void {
    if (!comEfeitos) a = {...a, neblina: 0, chuva: 0, raios: false};
    const pitch = mapa.getPitch();
    const nevoa = a.neblina * (0.45 + 0.45 * Math.min(1, pitch / 60));
    veuNeblina.style.setProperty('--cl-neblina', a.ceu['fog-color']);
    veuNeblina.style.opacity = nevoa.toFixed(3);
    chuva.definir({intensidade: a.chuva, vento: a.vento, noite: a.noite});
    agendarRaio();
  }

  /* ---------- postes piscando (campus vivo) ---------- */
  let luzAgora = 0, timerPisca: ReturnType<typeof setTimeout> | undefined;
  function piscar() {
    clearTimeout(timerPisca);
    if (!luzAgora || reduzMovimento || document.hidden || !comPisca) {
      try { mapa.setPaintProperty('clima-pisca', 'circle-opacity', luzAgora); } catch { /* ok */ }
      timerPisca = setTimeout(piscar, 5000);
      return;
    }
    // Rajada curta e irregular (lâmpada falhando) e depois acesa por uns segundos.
    const passos: [number, number][] = Array.from({length: 3 + Math.floor(Math.random() * 6)}, () => [Math.random() < 0.55 ? 0.08 : 1, 60 + Math.random() * 180]);
    let i = 0;
    const um = () => {
      if (i >= passos.length) {
        try { mapa.setPaintProperty('clima-pisca', 'circle-opacity', luzAgora); } catch { /* ok */ }
        timerPisca = setTimeout(piscar, 2500 + Math.random() * 9000);
        return;
      }
      const [k, ms] = passos[i++];
      try { mapa.setPaintProperty('clima-pisca', 'circle-opacity', luzAgora * k); } catch { /* ok */ }
      timerPisca = setTimeout(um, ms);
    };
    um();
  }

  let erro: string | null = null;

  /* ---------- ciclo ---------- */
  function atualizar() {
    const quando = agora();
    const sol = posicaoSol(quando, LAT, LON);
    const lua = posicaoLua(quando, LAT, LON);
    const fresco = Boolean(dados && Date.now() - dados.quando < VELHO_MS);
    const simulado = sim.clima && sim.clima !== 'noite' ? tempoSimulado(sim.clima) : null;
    const tempo: TempoSim | null = simulado || (fresco ? tempoDosDados(dados!.json) : null);
    if (reativo || simulado || horaBase) amb = modoEscuro(ambiente({sol, lua, tempo}));
    else {
      // Sem reação: meio-dia de céu limpo (a hora e o tempo reais ficam só no painel).
      const meioDia = new Date(quando); meioDia.setUTCHours(15, 0, 0, 0);
      amb = modoEscuro(ambiente({sol: posicaoSol(meioDia, LAT, LON), lua, tempo: null}));
    }
    pintarMapa(amb);
    efeitos(amb);
    const seca = sim.estacao === 'seca' ? 1 : sim.estacao === 'chuva' ? 0 : (reativo || simulado || horaBase ? secaDoMes(quando) : 0);
    pintarEstacao(seca);
    tempoDoCampus.publicar({dados, amb, tempo, simulado: Boolean(simulado || horaBase || sim.vel > 1 || sim.estacao), reativo, erro});
    document.documentElement.dataset.clima = `${amb.fase} ${amb.clima.tipo}`;
  }

  async function buscar() {
    if (sim.clima && sim.clima !== 'noite' && dados) return;
    if (dados && Date.now() - dados.quando < RENOVAR_MS - 5000) return;
    if (navigator.onLine === false) return;
    try {
      const json = await previsaoDoTempo<Guardado['json']>(URL_TEMPO);
      if (!json?.current) throw new Error('resposta sem tempo atual');
      dados = {quando: Date.now(), json};
      gravarCache(dados);
      erro = null;
    } catch (e) {
      erro = dados ? 'Sem conexão: mostrando a última previsão salva.' : 'Previsão indisponível agora.';
      console.info('clima: previsão indisponível', (e as Error)?.message || e);
    }
    atualizar();
  }

  atualizar();
  buscar();
  piscar();
  // Tema escuro do app (tema.js): o mapa entra no modo noturno do Waze na hora.
  ouvirTema(() => atualizar());
  const relogio = setInterval(atualizar, sim.vel > 1 ? 1000 : 60e3);
  const renovar = setInterval(buscar, RENOVAR_MS);
  const aoVisivel = () => { if (!document.hidden) { buscar(); atualizar(); } else clearTimeout(timerRaio); };
  document.addEventListener('visibilitychange', aoVisivel);
  addEventListener('online', buscar);
  mapa.on('pitchend', () => amb && efeitos(amb));

  const controle = {
    atualizar,
    simular(nome: string | null = null, hora: string | null = null) {
      sim.clima = nome || null; horaBase = horaHoje(hora) || (nome === 'noite' ? horaHoje('22:00') : null);
      buscar(); atualizar();
    },
    parar() {
      clearInterval(relogio); clearInterval(renovar); clearTimeout(timerRaio); clearTimeout(timerPisca); chuva.parar();
      document.removeEventListener('visibilitychange', aoVisivel);
    },
    get ambiente() { return amb; },
    // Configurações (painel de configurações do app).
    get reativo() { return reativo; },
    definirReativo(sim: boolean) { reativo = sim; gravarLigado('clima-reativo', sim); atualizar(); },
    get efeitos() { return comEfeitos; },
    definirEfeitos(sim: boolean) { comEfeitos = sim; gravarLigado('clima-efeitos', sim); atualizar(); },
    get pisca() { return comPisca; },
    definirPisca(sim: boolean) { comPisca = sim; gravarLigado('clima-pisca', sim); piscar(); },
    definirEstacao(e: string | null) { sim.estacao = e || null; atualizar(); },
    get simulacao() { return {clima: sim.clima, hora: horaBase, estacao: sim.estacao || null}; },
  };
  return controle;
}

/* ================================================================ chuva (canvas) */

interface Gota {x: number; y: number; v: number; c: number}
interface Respingo {x: number; y: number; r: number; vida: number}
interface EstadoChuva {intensidade: number; vento: {kmh: number; rumo: number}; noite: number}

function criarChuva(tela: HTMLCanvasElement, mapa: MapLibre.Map) {
  const ctx = tela.getContext('2d')!;
  let gotas: Gota[] = [], respingos: Respingo[] = [], quadro: number | null = null, ultimo = 0;
  let estado: EstadoChuva = {intensidade: 0, vento: {kmh: 0, rumo: 0}, noite: 0};
  let largura = 0, alturaTela = 0, escala = 1;

  function medir() {
    largura = tela.clientWidth; alturaTela = tela.clientHeight;
    escala = largura < 700 ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);   // celular: riscos finos, não precisa de tela cheia em alta
    tela.width = Math.round(largura * escala); tela.height = Math.round(alturaTela * escala);
    ctx.setTransform(escala, 0, 0, escala, 0, 0);
  }

  function quantas() {
    const area = largura * alturaTela;
    const teto = largura < 700 ? 260 : 650;   // celular: menos partículas
    return Math.round(Math.min(teto, (area / 2200) * (0.25 + estado.intensidade)) * (estado.intensidade > 0 ? 1 : 0));
  }

  const nova = (y: number | null = null): Gota => ({x: Math.random() * (largura + 200) - 100, y: y ?? Math.random() * alturaTela,
    v: 0.75 + Math.random() * 0.5, c: 0.6 + Math.random() * 0.8});

  // Inclinação na tela: o vento sopra PARA rumo+180°, girado pelo rumo do mapa.
  function inclinacao() {
    const para = ((estado.vento.rumo + 180 - mapa.getBearing()) * Math.PI) / 180;
    return Math.sin(para) * Math.min(0.7, estado.vento.kmh / 45);
  }

  function desenhar(dt: number): void {
    ctx.clearRect(0, 0, largura, alturaTela);
    const garoa = estado.intensidade < 0.4;
    const vel = (garoa ? 520 : 1050) * (dt / 1000);
    // (08/12) garoa mais curta e clara: riscos longos sobre o céu liso viravam "barrinhas verticais"
    const comp = garoa ? 5 : 13 + estado.intensidade * 8;
    const incl = inclinacao();
    const alfa = (garoa ? 0.2 : 0.32) - estado.noite * 0.08;
    ctx.strokeStyle = `rgba(${estado.noite > 0.5 ? '170,185,210' : '215,225,238'},${alfa.toFixed(2)})`;
    ctx.lineWidth = garoa ? 1 : 1.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const g of gotas) {
      const dy = comp * g.c, dx = dy * incl;
      ctx.moveTo(g.x, g.y); ctx.lineTo(g.x + dx, g.y + dy);
      if (dt) {
        g.y += vel * g.v; g.x += vel * g.v * incl;
        if (g.y > alturaTela) {
          if (!garoa && respingos.length < 60 && Math.random() < 0.35) respingos.push({x: g.x, y: alturaTela * (0.35 + Math.random() * 0.65), r: 0, vida: 1});
          Object.assign(g, nova(-dy - Math.random() * 40));
        }
      }
    }
    ctx.stroke();
    // Respingos: anéis pequenos que somem rápido.
    if (respingos.length) {
      ctx.lineWidth = 1;
      ctx.strokeStyle = `rgba(220,230,240,${(0.25 - estado.noite * 0.1).toFixed(2)})`;
      ctx.beginPath();
      for (const r of respingos) { r.r += dt * 0.012; r.vida -= dt / 380; ctx.moveTo(r.x + r.r, r.y); ctx.ellipse(r.x, r.y, r.r, r.r * 0.4, 0, 0, Math.PI * 2); }
      ctx.stroke();
      respingos = respingos.filter((r) => r.vida > 0);
    }
  }

  function passo(t: number): void {
    quadro = requestAnimationFrame(passo);
    if (ultimo && t - ultimo < 30) return;   // 30 quadros por segundo bastam para a chuva; o resto fica para o mapa
    const dt = Math.min(50, ultimo ? t - ultimo : 16);
    ultimo = t;
    desenhar(dt);
  }

  function parar() { if (quadro) cancelAnimationFrame(quadro); quadro = null; ultimo = 0; }

  function reiniciar() {
    parar();
    const ativo = estado.intensidade > 0;
    tela.hidden = !ativo;
    if (!ativo) { gotas = []; respingos = []; return; }
    if (document.hidden || document.body.hasAttribute('data-mapa-encoberto')) return;
    medir();
    const n = quantas();
    while (gotas.length < n) gotas.push(nova());
    gotas.length = n;
    if (reduzMovimento) desenhar(0);           // chuva parada: só o desenho das gotas
    else quadro = requestAnimationFrame(passo);
  }

  addEventListener('resize', () => estado.intensidade > 0 && reiniciar());
  document.addEventListener('visibilitychange', () => (document.hidden ? parar() : reiniciar()));
  ouvir('mapa-visibilidade', reiniciar);
  mapa.on('rotateend', () => reduzMovimento && estado.intensidade > 0 && desenhar(0));

  return {
    definir(novo: EstadoChuva) {
      const mudou = Math.abs(novo.intensidade - estado.intensidade) > 0.01 || (novo.intensidade > 0) !== (estado.intensidade > 0);
      estado = novo;
      if (mudou || (novo.intensidade > 0 && !quadro && !reduzMovimento)) reiniciar();
    },
    parar,
  };
}
