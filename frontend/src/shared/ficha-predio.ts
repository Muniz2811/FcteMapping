/* Ficha do prédio aberto no mapa. O motor (mapa3d/navegar.ts) calcula e publica aqui; o React
   (app/telas/DetalhePredio.tsx) lê com useSyncExternalStore e desenha com o kit. Um lado não conhece o outro. */
import type {Movimento} from '../campus/movimento.ts';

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

let ficha: FichaDoPredio | null = null;
const ouvintes = new Set<() => void>();

export const lerFicha = () => ficha;
export function ouvirFicha(f: () => void): () => void {
  ouvintes.add(f);
  return () => { ouvintes.delete(f); };
}
export function publicarFicha(nova: FichaDoPredio): void {
  ficha = nova;
  for (const f of ouvintes) f();
}
/** Muda só um pedaço, e só se o prédio ainda é o mesmo (a resposta de um pedido antigo não vale). */
export function completarFicha(predio: string, parte: Partial<FichaDoPredio>): void {
  if (ficha?.predio === predio) publicarFicha({...ficha, ...parte});
}
