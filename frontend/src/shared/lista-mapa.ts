/* Lista de resultados e atalhos da busca do mapa. O motor (mapa3d/navegar/busca.ts) monta os itens;
   o React (app/telas/mapa/ListaDoMapa.tsx) desenha com Linha e Chip. */
import {criarLoja} from './loja.ts';

export interface ItemDaLista {
  titulo: string;
  texto: string;
  /** Nome do ícone do kit (Icone). Sem ícone: a linha do Milton (milton). */
  icone?: string;
  milton?: boolean;
  ir: () => void;
}

export interface ListaDoMapa {
  itens: ItemDaLista[];
  /** Linha de ajuda acima dos itens ("Toque num prédio ou digite…"). */
  dica?: string;
  /** Sem item nenhum: o que dizer no lugar. */
  vazio?: string;
}

export interface AtalhoDoMapa {nome: string; icone: string; ativo: boolean; ir: () => void}

export const listaDoMapa = criarLoja<ListaDoMapa>({itens: []});
export const atalhosDoMapa = criarLoja<AtalhoDoMapa[]>([]);
