/* Tempo no campus agora: o clima do mapa (campus/clima.ts) publica a cada mudança; o React desenha o
   cartão do topo (telas/mapa/Topo.tsx) e o painel com a previsão (telas/mapa/PainelDoTempo.tsx). */
import type {Ambiente, Tempo} from '../campus/sol.ts';
import {criarLoja} from './loja.ts';

/** Resposta do Open-Meteo como chegou (formato aberto) e quando foi buscada. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface PrevisaoGuardada {quando: number; json: any}

export interface EstadoDoTempo {
  dados: PrevisaoGuardada | null;
  amb: Ambiente;
  tempo: (Tempo & {simulado?: boolean}) | null;
  /** Outra hora, tempo ou estação ligados (Ajustes ou o próprio painel). */
  simulado: boolean;
  reativo: boolean;
  erro: string | null;
}

export const tempoDoCampus = criarLoja<EstadoDoTempo | null>(null);
