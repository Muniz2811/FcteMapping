/* O pet escolhido no pacotinho assume o lugar do Milton em todo o app: o componente <Milton>,
   os retratos pequenos (busca, dicas, conversa), o carregamento e o boneco que anda na rota.
   Os humores e gestos que o app já emite (milton-humor, milton-gesto) viram animações da
   biblioteca do OpenMascot. O robô antigo saiu de vez: antes da escolha (introdução, carregamento
   da primeira visita), quem aparece é o Milton (a baratinha), ou o bicho que a tela pedir (prévia do pacotinho). */
import {urlFigma} from '../ui/figma-urls.ts';
import {CHAVES, ler} from '../shared/armazem.ts';
import {carregarPet, carregarPlayer, petPorId, type PetId} from './index.ts';
import type {MascotPlayer} from './openmascot.js';
import {ouvir} from '../shared/eventos.ts';

/** O pet desta pessoa, ou null se ainda não escolheu. */
export const petAtual = (): PetId | null => petPorId(ler<string | null>(CHAVES.pet, null))?.id ?? null;
/** Quem aparece agora: o pet escolhido ou, antes do pacotinho, o Milton (a baratinha, guia padrão). */
export const petDoGuia = (): PetId => petAtual() ?? 'bia';

const reduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Anima {clip: string; loop?: boolean}
/** Humores do app -> animação. Os que duram (pensando, ouvindo...) ficam em laço até o próximo. */
const HUMOR: Record<string, Anima> = {
  neutro: {clip: 'idle'}, idle: {clip: 'idle'},
  feliz: {clip: 'emote-happy'}, happy: {clip: 'emote-happy'}, comemorando: {clip: 'emote-celebrate'},
  pensando: {clip: 'think', loop: true}, thinking: {clip: 'think', loop: true},
  apontando: {clip: 'point-right'}, pointing: {clip: 'point-right'},
  ouvindo: {clip: 'listen', loop: true}, listening: {clip: 'listen', loop: true},
  falando: {clip: 'nod-yes', loop: true}, speaking: {clip: 'nod-yes', loop: true},
  trabalhando: {clip: 'dance-bop', loop: true}, working: {clip: 'dance-bop', loop: true},
  erro: {clip: 'wrong'}, confuso: {clip: 'emote-confused'}, offline: {clip: 'emote-sad'}, triste: {clip: 'emote-sad'},
  surpreso: {clip: 'emote-surprised'}, dormindo: {clip: 'emote-sleepy', loop: true}, sleeping: {clip: 'emote-sleepy', loop: true},
};
/** Gestos que o app emite (evento milton-gesto) -> animação. */
const GESTO: Record<string, Anima> = {
  comemorar: {clip: 'emote-celebrate'}, acenar: {clip: 'wave'}, pular: {clip: 'jump'}, apontar: {clip: 'point-right'},
  virar: {clip: 'turn-around'}, sim: {clip: 'nod-yes'}, nao: {clip: 'shake-no'}, andar: {clip: 'dance-hop', loop: true},
};

export interface PetMontado {humor(h: string): void; gesto(g: string): void; destruir(): void}

// O pet da barra/folha inicial (global) responde ao humor e aos gestos do app inteiro.
const globais = new Set<PetMontado>();
ouvir('milton-humor', (h) => { for (const g of globais) g.humor(h || 'neutro'); });
ouvir('milton-gesto', (h) => { for (const g of globais) g.gesto(h); });

const carregar = (id: PetId) => Promise.all([carregarPlayer(), carregarPet(id)]);

/* O player já para fora da tela (IntersectionObserver) e com a aba escondida, mas não quando o
   pet fica atrás de outra tela (visibility:hidden, display:none, opacidade 0): ali ele seguia
   desenhando a 60 fps sem ninguém ver. Uma conferência por segundo pausa e retoma esses. */
interface Vigiado {el: HTMLElement; player: MascotPlayer; pausado: boolean}
const vigiados = new Set<Vigiado>();
let vigia: ReturnType<typeof setInterval> | undefined;
const visivel = (el: HTMLElement) => typeof el.checkVisibility === 'function' ? el.checkVisibility({visibilityProperty: true, opacityProperty: true}) : true;
function conferirVisiveis(): void {
  if (!vigiados.size) { clearInterval(vigia); vigia = undefined; return; }
  for (const v of vigiados) {
    // Saiu da página sem destruir (tela desmontada): para de vez e larga a referência.
    if (!v.el.isConnected) { v.player.stop(); vigiados.delete(v); continue; }
    const ver = visivel(v.el);
    if (!ver && !v.pausado) { v.player.stop(); v.pausado = true; }
    else if (ver && v.pausado) { v.player.start(); v.pausado = false; }
  }
}
function vigiar(v: Vigiado): () => void {
  vigiados.add(v);
  vigia ??= setInterval(conferirVisiveis, 1000);
  conferirVisiveis();
  return () => { vigiados.delete(v); };
}

/** Pula quadros do player (pets/openmascot.js) para ele desenhar no máximo a 30 por segundo. */
function aTrinta(player: MascotPlayer): void {
  const p = player as unknown as {tick: (t: number) => void; last: number; raf: number; running: boolean};
  const desenhar = p.tick;
  p.tick = (t) => { if (p.running && t - p.last < 30) p.raf = requestAnimationFrame(p.tick); else desenhar(t); };
}

/** Põe o pet animado dentro de `el`. `parado`: um quadro só (lugares pequenos e listas).
    `economico`: 30 quadros por segundo (em cima do mapa 3D, redesenhar o bicho a 60 engasgava o celular).
    Sem `id`, é o pet do guia e acompanha a troca: escolher outro no pacotinho, ou entrar na conta
    e o pet dela vencer o do aparelho (conta.ts), troca o bicho na hora em todo lugar montado.
    (Antes só os retratos parados trocavam; o do mapa e o do chat ficavam com o bicho antigo.) */
export function montarPet(el: HTMLElement, {humor = 'neutro', global = false, interativo = true, parado = false, economico = false, id}:
  {humor?: string; global?: boolean; interativo?: boolean; parado?: boolean; economico?: boolean; id?: PetId} = {}): PetMontado {
  let player: MascotPlayer | null = null, vivo = true, atual = humor, soltar = () => {}, montado: PetId | null = null;
  const quieto = parado || reduzido();
  const tocar = (a: Anima | undefined) => { if (a && player && !quieto) player.play(a.clip, a.loop ? {loop: true} : undefined); };
  el.classList.add('pet-mascote');
  const montar = (qual: PetId) => {
    montado = qual;
    void carregar(qual).then(([Player, personagem]) => {
      if (!vivo || montado !== qual) return;   // trocou de novo enquanto carregava
      soltar(); player?.destroy();
      el.replaceChildren();
      player = new Player(el, personagem, {lookAtPointer: interativo && !quieto, padding: 4, autoplay: !quieto});
      if (economico) aTrinta(player);
      if (atual !== 'neutro') tocar(HUMOR[atual]);
      soltar = quieto ? () => {} : vigiar({el, player, pausado: false});
    }).catch((e) => console.warn('Pet indisponível', e));
  };
  montar(id ?? petDoGuia());
  const pararDeOuvir = id ? () => {} : ouvir('fcte-preferencia', (chave) => {
    if (chave !== CHAVES.pet) return;
    const novo = petDoGuia();
    if (novo !== montado) montar(novo);
  });
  const api: PetMontado = {
    humor(h) { atual = h; tocar(HUMOR[h] || HUMOR.neutro); },
    gesto(g) { if (g === 'parar') tocar(HUMOR[atual] || HUMOR.neutro); else tocar(GESTO[g]); },
    destruir() {
      vivo = false; soltar(); globais.delete(api); pararDeOuvir();
      player?.destroy(); player = null; el.classList.remove('pet-mascote');
    },
  };
  if (global) globais.add(api);
  return api;
}

/* ---------- retrato parado, como texto HTML (busca, dicas e listas montadas fora do React) ---------- */

const retratos = new Map<PetId, string>();
const preparando = new Map<PetId, Promise<void>>();

function prepararRetrato(id: PetId): Promise<void> {
  let p = preparando.get(id);
  if (p) return p;
  p = carregar(id).then(([Player, personagem]) => {
    const caixa = document.createElement('div');
    caixa.style.cssText = 'position:fixed;left:-10000px;top:0;width:160px;height:160px;pointer-events:none';
    document.body.append(caixa);
    const player = new Player(caixa, personagem, {autoplay: false, padding: 4});
    retratos.set(id, caixa.querySelector('svg')?.outerHTML || '');
    player.destroy(); caixa.remove();
    // Os retratos que já estavam na tela, ainda vazios, ganham o desenho.
    for (const el of document.querySelectorAll<HTMLElement>(`.pet-retrato[data-pet="${id}"]:empty`)) el.innerHTML = retratos.get(id) || '';
  }).finally(() => preparando.delete(id));
  preparando.set(id, p);
  return p;
}

/* (12/12) Ícone da IA: onde o guia aparece pequeno, como ícone (busca, cabeçalhos, avatar da
   conversa, listas), entra o capelo da logo da Kampi (src/ui/figma/destaques/ia.svg), o mesmo para
   todos os pets. O bicho animado continua nos tamanhos grandes (pacotinho, conversa vazia, rota). */
export const ICONE_PET_MAX = 48;
export const urlIconePet = (_id?: PetId): string => urlFigma('destaques/ia');
export function iconePet(tamanho: number, id: PetId = petDoGuia()): string {
  return `<img class="pet-icone" data-pet="${id}" src="${urlIconePet(id)}" width="${tamanho}" height="${tamanho}" alt="" aria-hidden="true" draggable="false">`;
}

/** Retrato parado do pet (ou do Milton, antes da escolha) para `innerHTML`. */
export function retratoPet(tamanho: number): string {
  if (tamanho <= ICONE_PET_MAX) return iconePet(tamanho);
  const id = petDoGuia();
  const svg = retratos.get(id);
  if (svg === undefined) void prepararRetrato(id);
  return `<span class="pet-retrato" data-pet="${id}" style="width:${tamanho}px;height:${tamanho}px" aria-hidden="true">${svg ?? ''}</span>`;
}

// Escolheu o pet agora (pacotinho): os retratos que já estavam na tela viram ele.
ouvir('fcte-preferencia', (chave) => {
  if (chave !== CHAVES.pet) return;
  const id = petDoGuia();
  for (const el of document.querySelectorAll<HTMLImageElement>(`img.pet-icone:not([data-pet="${id}"])`)) { el.src = urlIconePet(id); el.dataset.pet = id; }
  for (const el of document.querySelectorAll<HTMLElement>(`.pet-retrato:not([data-pet="${id}"]), img.milton-retrato`)) {
    el.outerHTML = retratoPet(Number(el.getAttribute('width')) || el.clientWidth || 40);
  }
});
