/* Ficha do prédio aberto no mapa. O motor (mapa3d/navegar/detalhe.ts) calcula e publica aqui; o React
   (app/telas/mapa/DetalhePredio.tsx) lê com useSyncExternalStore e desenha com o kit. Um lado não conhece o outro. */
import type {Movimento} from '../campus/movimento.ts';
import {criarLoja} from './loja.ts';

export interface FichaDoPredio {
  predio: string;
  /** "Ensino", "Restaurante"… */
  tipo: string;
  acessivel: boolean;
  /** O que a planta tem de verdade, com o ícone de cada linha. */
  fatos: {icone: string; texto: string}[];
  /** null: sem dado de movimento (a linha não aparece). */
  movimento: Movimento | null;
  rota: {titulo: string; texto?: string; calculando?: boolean; abrir: () => void};
}

const loja = criarLoja<FichaDoPredio | null>(null);

export const lerFicha = loja.ler;
export const ouvirFicha = loja.ouvir;
export const publicarFicha = (nova: FichaDoPredio): void => loja.publicar(nova);
/** Muda só um pedaço, e só se o prédio ainda é o mesmo (a resposta de um pedido antigo não vale). */
export function completarFicha(predio: string, parte: Partial<FichaDoPredio>): void {
  const ficha = loja.ler();
  if (ficha?.predio === predio) publicarFicha({...ficha, ...parte});
}
