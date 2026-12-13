/* O contrato da conversa: o que o orquestrador devolve (/api/chat) e o que fica guardado na sessão. */
import type {Item} from '../../ru/prato.ts';
import type {PlanoDia} from '../../app/dia.ts';
import type {EscolhasNavegacao, PlanoNavegacao, ResolucaoNavegacao} from '../navegacao_chat.ts';
import type {Afirmacao, Fonte} from '../origem.ts';
import type {TraceRumo} from '../Origem.tsx';

/** Prato do RU que vem junto da resposta do RUmo sobre cardápio (backend/ru.py, prato_do_chat). */
export interface PratoRU {data: string; dia_semana: string; refeicao: {id: string; nome: string; inicio: string; fim: string}; itens: Item[]; url: string}

export interface Parte {
  grupo?: string; dominio?: string; rotulo?: string; resposta?: string; encontrou_base?: boolean; indisponivel?: boolean;
  fontes?: Fonte[]; alertas?: string[]; acoes?: {url: string; rotulo: string}[];
  /** Falta um detalhe (refeição, curso): cada opção manda a pergunta completa de volta (backend/esclarecer.py). */
  escolha?: {rotulo: string; pergunta: string; legenda?: string; valor?: string}[];
  /** Com `multipla`, marca várias e o botão monta uma pergunta só: modelo com {itens}, unidos por `juntar`. */
  multipla?: {modelo: string; juntar: string};
  /** Perguntas para puxar assunto sobre o mesmo lugar. */
  seguir?: string[];
  /** O serviço do grupo falhou e, na demonstração, respondeu a base de exemplo (backend/demo.py). */
  demonstracao?: boolean;
  request_id?: string; base_version?: string; modelo?: string; backend?: string;
  prato?: PratoRU;
  /** A subpergunta que o backend mandou para este grupo. */
  pergunta?: string;
  trace?: TraceRumo;
  afirmacoes?: Afirmacao[]; trechos?: Fonte[]; tempo_ms?: number; fallback?: boolean;
  navegacao?: PlanoNavegacao;
  navegacao_pendente?: ResolucaoNavegacao['pendencia'];
  navegacao_escolhas?: EscolhasNavegacao;
  dia?: PlanoDia;
}
export interface Resposta {partes?: Parte[]; milton?: {fala: string; humor: string}; erro?: string; offline?: boolean; roteamento?: string}
export interface Turno {pergunta: string; resposta: Resposta | null}
