/* Navegação no mapa 3D: tipos e utilitários que todas as partes usam (navegar/*). */
import {paraLocal} from '../geo.ts';
import {semAcento} from '../../shared/texto.ts';
import {PORTARIA_NORTE} from '../../shared/lugares.ts';
import type {Alvo} from '../../campus/rotas.ts';
import type {Feicao, LngLat} from '../../shared/tipos.ts';

export type Ponta = Alvo & {nome: string};
export interface Item {
  rotulo: string; extra: string; icone: string; chave: string; limpa: string;
  alvo: Ponta; centro: LngLat; predio: string; sala?: string; andar?: number;
}
export type Vista = 'v-inicio' | 'v-lista' | 'v-detalhe' | 'v-rota' | 'v-mira';
export interface SpeechRecognitionLike {
  lang: string; start(): void;
  onresult: ((ev: {results: ArrayLike<ArrayLike<{transcript: string}>>}) => void) | null;
  onend: (() => void) | null; onerror: (() => void) | null;
}

export const $ = (id: string) => document.getElementById(id) as HTMLElement;
export const limpar = (t: string) => semAcento(t).replace(/[^a-z0-9]/g, '');
export const LARGO = matchMedia('(min-width: 900px)');

export function anelDe(f: Feicao): LngLat[] {
  const g = f.geometry as {type: string; coordinates: unknown};
  if (g.type === 'Polygon') return (g.coordinates as LngLat[][])[0];
  if (g.type === 'MultiPolygon') return (g.coordinates as LngLat[][][])[0][0];
  return [];
}
export const centroDe = (anel: LngLat[]): LngLat => {
  const xs = anel.map((p) => p[0]), ys = anel.map((p) => p[1]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
};

/* Atalhos (os mesmos do mapa MapLibre). */
export const ATALHOS: {nome: string; cats: string[]; filtro?: RegExp; icone: string}[] = [
  {nome: 'Banheiros', cats: ['banheiro'], icone: 'wc'},
  {nome: 'Lanche e copa', cats: ['convivencia'], icone: 'cafe'},
  {nome: 'Salas de aula', cats: ['sala'], filtro: /aula/i, icone: 'sala'},
  {nome: 'Laboratórios', cats: ['laboratorio'], icone: 'laboratorio'},
  {nome: 'Escadas', cats: ['escada'], icone: 'escada'},
  {nome: 'Acessível', cats: ['elevador', 'rampa'], icone: 'elevador'},
];


export const VISTAS: Vista[] = ['v-inicio', 'v-lista', 'v-detalhe', 'v-rota', 'v-mira'];
export const distanciaM = (a: LngLat, b: LngLat) => { const [ax, az] = paraLocal(a), [bx, bz] = paraLocal(b); return Math.hypot(ax - bx, az - bz); };
export const DA_PORTARIA: Ponta = {tipo: 'ponto', lngLat: PORTARIA_NORTE, nome: 'Portaria norte'};

/** Ponto dentro de um anel (raio que cruza as arestas). */
export function dentroDoAnel([x, y]: LngLat, anel: LngLat[]): boolean {
  let d = false;
  for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
    const [a, b] = anel[i], [c, e] = anel[j];
    if ((b > y) !== (e > y) && x < ((c - a) * (y - b)) / (e - b) + a) d = !d;
  }
  return d;
}

/** Pino do mapa (origem, destino, ponto compartilhado). */
export function pino(classe: string, icone: string): HTMLDivElement {
  const el = document.createElement('div');
  el.className = `tres-pino ${classe}`;
  el.innerHTML = icone;
  return el;
}
