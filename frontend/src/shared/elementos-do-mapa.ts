/* Elementos da tela do mapa que dá para esconder (Ajustes do mapa): cada um é uma classe no <body>,
   e a escolha fica no aparelho. `aplicarElementos` roda na abertura do mapa. */
import {gravarLigado, ligado} from './armazem.ts';

export interface ElementoDoMapa {chave: string; rotulo: string; dica: string; classe: string}

export const ELEMENTOS_DO_MAPA: readonly ElementoDoMapa[] = [
  {chave: 'tela-milton', rotulo: 'Botão do guia (seu pet)', dica: 'O assistente continua no painel e na busca', classe: 'sem-milton'},
  {chave: 'tela-clima', rotulo: 'Botão do tempo', dica: 'Temperatura e previsão no canto do mapa', classe: 'sem-clima'},
  {chave: 'tela-rotulos', rotulo: 'Nomes dos prédios', dica: 'Badges com o ícone de cada prédio', classe: 'sem-rotulos'},
];

export function mostrarElemento(e: ElementoDoMapa, sim: boolean): void {
  gravarLigado(e.chave, sim);
  document.body.classList.toggle(e.classe, !sim);
}

export function aplicarElementos(): void {
  for (const e of ELEMENTOS_DO_MAPA) document.body.classList.toggle(e.classe, !ligado(e.chave));
}
