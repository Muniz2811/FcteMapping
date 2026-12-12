/* Tipos e utilitários da montagem da geometria (construir.worker.ts e construir/*). */
import type {LngLat} from '../geo.ts';

export type Anel = LngLat[];
export interface Feicao {type: 'Feature'; geometry: {type: string; coordinates: unknown}; properties: Record<string, unknown>}
export interface Colecao {features: Feicao[]}

export const aneis = (g: Feicao['geometry']): Anel[][] => {
  if (g.type === 'Polygon') return [g.coordinates as Anel[]];
  if (g.type === 'MultiPolygon') return g.coordinates as Anel[][];
  return [];
};
