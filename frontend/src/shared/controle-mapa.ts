/* Os botões do mapa (zoom, bússola, 3D, interior, onde estou) para quem não importa o motor 3D. Até a navegação
   do mapa montar é null; quando fica pronta, sai o aviso "mapa-controle-pronto". O GPS avisa por "mapa-gps". */
import {emitir} from './eventos.ts';

export interface ControleMapa {
  /** +1 aproxima, -1 afasta. */
  zoom(passo: number): void;
  /** Norte para cima e o campus inteiro à vista. */
  vistaInicial(): void;
  /** Rumo da câmera em graus (0 é o norte). */
  rumo(): number;
  /** Troca entre 3D e vista de cima; devolve se ficou em 3D. */
  alternarTresD(): boolean;
  /** Interior dos prédios ao aproximar. */
  interior(): boolean;
  definirInterior(ligar: boolean): void;
  /** Centra no GPS (o resultado chega por "mapa-gps"). */
  localizar(): void;
}

let controle: ControleMapa | null = null;
export const controleDoMapa = (): ControleMapa | null => controle;
export function registrarControleMapa(c: ControleMapa): void { controle = c; emitir('mapa-controle-pronto'); }
