/* O contrato da conversa: o que o orquestrador devolve (/api/chat) e o que fica guardado na sessão. */
import type {Item} from '../../ru/prato.ts';
import type {PlanoDia} from '../../app/dia.ts';
import type {EscolhasNavegacao, PlanoNavegacao, ResolucaoNavegacao} from '../navegacao_chat.ts';
import type {Afirmacao, Fonte} from '../origem.ts';
import type {TraceRumo} from '../Origem.tsx';
import type {EtapaDaIa} from '../../app/deOndeVeio/explicacao.ts';
import type {PropostaDoSemestre} from '../proximo_semestre.ts';

/** Prato do RU que vem junto da resposta do RUmo sobre cardápio (backend/ru.py, prato_do_chat). */
export interface PratoRU {data: string; dia_semana: string; refeicao: {id: string; nome: string; inicio: string; fim: string}; itens: Item[]; url: string}

/** Botão da resposta. Com url do mapa ("/#uac/T-005", "/#rota=…") vira o cartão do lugar: `nome`, `onde` e a
    `categoria` da planta (o ícone) dizem o que mostrar; sem eles, o nome sai do rótulo ("Ver a biblioteca no mapa"). */
export interface LugarNaResposta {nome: string; onde: string; href: string; categoria?: string}
export interface Acao {url: string; rotulo: string; nome?: string; onde?: string; categoria?: string}
export interface Parte {
  grupo?: string; dominio?: string; rotulo?: string; resposta?: string; encontrou_base?: boolean; indisponivel?: boolean;
  fontes?: Fonte[]; alertas?: string[]; acoes?: Acao[];
  /** Falta um detalhe (refeição, curso): cada opção manda a pergunta completa de volta (backend/esclarecer.py). */
  escolha?: {rotulo: string; pergunta: string; legenda?: string; valor?: string}[];
  /** A resposta em peças (backend/componentes.py). origem "leitor": só os cards de disciplina tirados do texto. */
  componentes?: Componentes;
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
  /** "O que eu pego semestre que vem?": a grade proposta, montada no aparelho (campus/proximo_semestre.ts). */
  proximo?: PropostaDoSemestre;
  /** Como foi feita, etapa por etapa (backend/estrategia.py; nas respostas do aparelho, quem as monta). */
  estrategia?: EtapaDaIa[];
}
export interface Resposta {partes?: Parte[]; milton?: {fala: string; humor: string}; erro?: string; offline?: boolean; roteamento?: string}
export interface Turno {pergunta: string; resposta: Resposta | null}

/** Disciplina citada na resposta; `papel` diz o que ela é na pergunta (a que se quer cursar, pré-requisito…). */
export interface DisciplinaNaResposta {nome: string; codigo: string; papel: 'alvo' | 'requisito' | 'alternativa' | 'libera' | 'correquisito' | ''}
export type BlocoDeResposta =
  | {tipo: 'disciplinas'; titulo?: string; itens: DisciplinaNaResposta[]}
  | {tipo: 'grupos'; itens: {titulo: string; texto?: string; itens: string[]}[]}
  | {tipo: 'passos'; itens: string[]}
  | {tipo: 'destaques'; itens: {rotulo: string; valor: string}[]}
  | {tipo: 'dica'; texto: string}
  /** Frases do RAG que as outras peças não cobriram, como ele escreveu. */
  | {tipo: 'texto'; itens: string[]}
  /** Ambientes do mapa (grupo 09): cada um abre o mapa na sala. */
  | {tipo: 'lugares'; itens: LugarNaResposta[]};
/** origem "leitor": cards tirados do texto, que continua; "llm" e "mapa": as peças tomam o lugar do texto. */
export interface Componentes {resumo?: string; blocos: BlocoDeResposta[]; origem: 'llm' | 'leitor' | 'mapa'}
