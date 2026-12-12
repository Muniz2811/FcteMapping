/* Passo a passo da rota aberta. O motor (mapa3d/navegar/rota.ts e seguir.ts) publica; o React desenha
   a lista (app/telas/mapa/PassosDaRota.tsx) e a faixa da rota em andamento (RotaAndando.tsx). */
import {criarLoja} from './loja.ts';

export interface PassoDaRota {
  texto: string;
  metros?: number;
  /** Manobra do motor de rotas (inicio, direita, escada…), traduzida em ícone por shared/manobra.ts. */
  manobra: string;
}

export const passosDaRota = criarLoja<{passos: PassoDaRota[]; atual: number}>({passos: [], atual: -1});
