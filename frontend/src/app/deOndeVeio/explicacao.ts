/* O que a folha "De onde veio" explica sobre uma resposta ou recomendação de IA, e o pedido para abri-la.
   Quem desenha a IA (chat, resumo das avaliações, recado do Milton, leitura de foto) monta a explicação;
   a folha é uma só, no app (DeOndeVeio.tsx). */
import type {ParteComOrigem} from '../../campus/Origem.tsx';
import {emitir} from '../../shared/eventos.ts';
import type {CartaoProativo} from '../../shared/rumo.ts';
import {plural} from '../../shared/texto.ts';
import type {ResumoIA} from '../conta.ts';

/** Uma etapa de como foi feito (backend/estrategia.py no chat): o que, com que dado ou modelo, e se usou IA. */
export interface EtapaDaIa {etapa: string; como: string; detalhe?: string; ia: boolean}

export interface FonteDaIa {titulo: string; url?: string; detalhe?: string}

export interface ExplicacaoDaIa {
  /** O que é ("Resumo das avaliações"): o subtítulo da folha. */
  oQue: string;
  /** Quem fez ("IA do Kampi", "RUmo, Grupo 04"): também a legenda da linha "De onde veio". */
  quem: string;
  /** Como foi feito, numa frase. */
  como: string;
  /** Em que se baseou ("12 comentários publicados"). */
  base?: string;
  fontes?: FonteDaIa[];
  /** Como foi feito, etapa por etapa: a estratégia (regras, RAG, busca, modelo, conferência). */
  etapas?: EtapaDaIa[];
  /** Resposta do chat: a folha mostra as fontes com a linha marcada e o caminho da pergunta. */
  parte?: ParteComOrigem; pergunta?: string; roteamento?: string;
}

/** Com x/y (toque longo, botão direito) abre o menu ali; sem, abre a folha direto. */
export interface PedidoDeOrigem {explicacao: ExplicacaoDaIa; x?: number; y?: number}

export const pedirDeOndeVeio = (pedido: PedidoDeOrigem): void => emitir('de-onde-veio', pedido);

/** O resumo das avaliações (backend/moderacao.py): com IA, a frase lida dos comentários; sem, as marcas. */
export function explicacaoDoResumo(ia: ResumoIA): ExplicacaoDaIa {
  const {comentarios, marcas} = ia.base;
  return {
    oQue: 'Resumo das avaliações', quem: ia.ia ? 'IA do Kampi' : 'Regras do Kampi, sem IA',
    como: ia.ia ? 'A IA leu os comentários publicados e resumiu o que mais aparece. Quem avaliou não aparece.'
      : 'Juntei as marcas que mais apareceram nas avaliações.',
    base: [comentarios ? plural(comentarios, 'comentário publicado', 'comentários publicados') : '', marcas ? plural(marcas, 'marca escolhida', 'marcas escolhidas') : ''].filter(Boolean).join(' e ') || undefined,
  };
}

/** Recado que o Milton puxa sozinho (RUmo /proativo): regras do RUmo, com as fontes do cartão. */
export function explicacaoDoRecado(c: CartaoProativo): ExplicacaoDaIa {
  return {
    oQue: 'Recado do Milton', quem: 'RUmo, Grupo 04',
    como: 'O RUmo olha o cardápio, o calendário e o seu fluxo de hoje e escolhe o que vale avisar. A frase sai dos documentos abaixo.',
    fontes: c.fontes.filter((f) => f.titulo).map((f) => ({titulo: f.titulo!, url: f.url, detalhe: [f.orgao, f.pagina ? `página ${f.pagina}` : ''].filter(Boolean).join(', ') || undefined})),
  };
}

/** Leitura de foto pelo Gemini (cartaz de evento, placa de sala): o que a pessoa confere antes de seguir. */
export function explicacaoDaFoto(oQue: string, lido: string): ExplicacaoDaIa {
  return {
    oQue, quem: 'Gemini, pela IA do Kampi',
    como: `A IA leu o texto da foto e ${lido}. Rostos são borrados antes, e a foto não fica guardada.`,
    base: 'A foto que você tirou agora',
  };
}
