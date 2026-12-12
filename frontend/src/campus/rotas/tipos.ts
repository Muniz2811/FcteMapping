/* Tipos internos do motor de rotas (campus/rotas.ts). */
import type {Feicao, Geometria, LngLat, Planta} from '../../shared/tipos.ts';

export type Ponto = [number, number];       // metros no plano local, ou pixel/célula
export type Px = (q: LngLat) => Ponto;

/* Grade fina (5 cm) das paredes de um andar. */
export interface Fina {c0: number; r0: number; c1: number; r1: number; fw: number; fh: number; m: Uint8Array; marquise: Uint8Array | null}
/* Grade grossa (50 cm): custo e classe de cada célula, mais o que o A* precisa. */
export interface Grade {
  custo: Float32Array; classe: Uint8Array; finas: Fina[];
  arestas: Uint8Array; folga: Float32Array; ef: Float32Array; comp: Int32Array; tamanho: number[];
}
export interface Ponta {
  andar: number; predio: Planta | null; plantaDoPredio?: Planta | null | ''; geom: Geometria; ponto: LngLat; nome: string;
  andavel?: boolean; sala?: boolean; contorno?: boolean; pontual?: boolean; erro?: undefined;
  entradas?: Geometria[];   // prédio como ponta: acessos do térreo (a rota sai/chega só por eles)
}
export interface Par {baixo: Feicao; cima: Feicao; nome: string; categoria: string; trajeto?: Ponto[] | null}
export interface Opcao {celulas?: number[]; pontual?: Ponto; semPorta?: boolean}
export interface Fonte {celulas: number[]; g0: number}
export interface Destino {celulas: number[]; termo?: number}
export interface Caminho {celulas: number[]; custo: number; custoCaminho: number; alvo: number; fonte: number}
export type Chao = Record<string, number>;
export interface Perna {
  andar?: number; predio?: Planta | null; pontosM?: Ponto[]; classes?: number[]; chaos?: Chao[]; ligacao?: boolean;
  troca?: {de: number; para: number; via: Par}; erro?: string;
}
export interface Pincel {
  ctx: Contexto2D;
  poligono: (geom: Geometria, v: number, bordaM?: number) => void;
  linha: (coords: LngLat[], larguraM: number, v: number) => void;
  contorno: (geom: Geometria, larguraM: number, v: number) => void;
  cor: (v: number) => string;
  W: number; H: number;
}

/* Contexto 2D mínimo que o motor usa (o Raster de utilidades.ts). */
export interface Contexto2D {
  fillStyle: string; strokeStyle: string; lineWidth: number; lineCap: string; lineJoin: string;
  beginPath(): void; moveTo(x: number, y: number): void; lineTo(x: number, y: number): void; closePath(): void;
  arc(x: number, y: number, r: number, a0?: number, a1?: number): void;
  fill(regra?: string): void; stroke(): void; fillRect(x: number, y: number, w: number, h: number): void;
  getImageData(x: number, y: number, w: number, h: number): {data: Uint8ClampedArray};
}
