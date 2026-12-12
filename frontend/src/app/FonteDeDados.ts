/* Fonte de dados das telas: a mesma interface com duas implementações, a real e a de exemplo (modo
   protótipo, ?prototipo=1), escolhida uma vez aqui. A tela pede o dado e não sabe de onde ele veio;
   `PROTOTIPO` só aparece neste arquivo e em app/prototipo.ts (regra prototipo-espalhado).
   Começou com o Perfil (fase 3, tela 1); Eventos, Avaliações e o resto entram na passada de cada tela. */
import {CONTRIBUICOES} from './dados.ts';
import {PROTOTIPO} from './prototipo.ts';

export interface Aprendido {titulo: string; onde: string}
export type Contribuicoes = typeof CONTRIBUICOES;

export interface FonteDoPerfil {
  /** As telas mostram dado de exemplo (aviso no pé do Perfil, com "Sair"). */
  exemplo: boolean;
  /** Inicial do avatar de quem ainda não entrou com a conta. */
  inicialSemConta: string | null;
  /** Recado do guia sobre o que aprendeu na semana. */
  recadoDaSemana: string | null;
  /** O que o guia aprendeu pelo uso e você confirmou (além do que fica guardado de verdade). */
  aprendidos: Aprendido[];
  /** Números e mudanças das suas contribuições, sem conta e sem avaliação guardada. */
  contribuicoes: Contribuicoes | null;
  /** Ajustes que ainda não têm serviço por trás (interesses, avisos), só com dado de exemplo. */
  ajustesSemServico: boolean;
}

const perfilReal: FonteDoPerfil = {
  exemplo: false, inicialSemConta: null, recadoDaSemana: null, aprendidos: [], contribuicoes: null, ajustesSemServico: false,
};

const perfilDeExemplo: FonteDoPerfil = {
  exemplo: true,
  inicialSemConta: 'M',
  recadoDaSemana: 'Essa semana aprendi: você prefere a UED e almoça às 12h. Certo?',
  aprendidos: [
    {titulo: 'Almoça por volta das 12h', onde: 'Aprendi pelo uso, você confirmou'},
    {titulo: 'Prefere rampas a escadas', onde: 'Aprendi pelo uso, você confirmou'},
  ],
  contribuicoes: CONTRIBUICOES,
  ajustesSemServico: true,
};

export const fonte = {perfil: PROTOTIPO ? perfilDeExemplo : perfilReal};
