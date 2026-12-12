/* O clima do mapa (campus/clima.ts), para quem só quer ler o tempo ou simular a hora. Até o mapa montar é
   null; quando fica pronto, sai o aviso "clima-pronto". */
import type {ControleClima} from '../campus/clima.ts';
import {emitir} from './eventos.ts';

let controle: ControleClima | null = null;
export const climaDoMapa = (): ControleClima | null => controle;
export function registrarClima(c: ControleClima | null): void { controle = c; emitir('clima-pronto'); }
