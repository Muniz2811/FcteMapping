/* Avisos entre partes do app que não se importam (mapa, ilha, chat, telas, pet). Um mapa só diz o nome de
   cada aviso e o que ele leva: errar o nome ou o dado não compila. Por baixo é um CustomEvent no window,
   então o que está fora do TypeScript (apresentação, num iframe) continua funcionando.

     emitir('mapa-foco', 'uac');
     const parar = ouvir('mapa-foco', (predio) => {…});   // no React: useEffect(() => ouvir(…), []) */
import type {PedidoDeOrigem} from '../app/deOndeVeio/explicacao.ts';
import type {Acao} from '../app/missoes.ts';
import type {LngLat} from './tipos.ts';

interface PontaDeSala {tipo: 'sala'; predio: string; id: string; nome: string}

export interface Avisos {
  /** Uma chave do armazém mudou (conta.ts sobe para a conta; useGuardado relê). */
  'fcte-preferencia': string;
  /** Ação que conta para as missões. */
  'fcte-acao': Acao;
  /** Pede uma tela a quem não pode importar a navegação (mapa, chat). */
  'fcte-ir': string;
  /** O navegador liberou ou encerrou a instalação do app. */
  'fcte-instalavel': void;

  'milton-humor': string;
  'milton-gesto': string;
  /** De fora do app (apresentação): pergunta ao guia, fecha a conversa. */
  'milton-perguntar': string;
  'milton-fechar': void;
  /** A conversa abriu (true) ou fechou. */
  'milton-chat': boolean;
  /** Pede o "De onde veio" de uma resposta ou recomendação de IA: com x/y abre o menu ali; sem, a folha direto. */
  'de-onde-veio': PedidoDeOrigem;

  /** O dia da pílula (pedido no chat) ou o dia aberto no mapa mudou. */
  'ilha-dia': void;
  'ilha-chegou': void;
  'ilha-maquete': boolean;
  /** Minuto do dia na régua; null volta para a hora real. */
  'ilha-hora': number | null;

  'clima-pronto': void;
  'folha-inicio-mudou': void;
  /** O mapa ficou coberto ou à vista (body[data-mapa-encoberto]). */
  'mapa-visibilidade': void;
  'mapa-desenhou': void;
  'mapa-pronto': void;
  'mapa-passeio': boolean;
  /** Voa até o prédio. */
  'mapa-mostrar': string;
  'mapa-centrar': LngLat;
  /** Os botões do mapa já respondem (shared/controle-mapa.ts). */
  'mapa-controle-pronto': void;
  /** O botão "Onde estou" acendeu (true) ou o GPS falhou (false). */
  'mapa-gps': boolean;
  /** Abre os Ajustes do mapa (a engrenagem do mapa, ou o Perfil no modo de desenvolvimento). */
  'mapa-ajustes': void;
  /** Prédio com a ficha aberta: só o nome dele fica no mapa. */
  'mapa-foco': string;
  'mapa3d-entrar': {predio: string; nivel: number};
  'mapa3d-fora': {predio: string};
  'mapa3d-rota': PontaDeSala;
  'mapa3d-rota-daqui': PontaDeSala;
  /** A navegação do mapa já pode desenhar o dia (maquete). */
  'maquete-nav': void;
  /** Quantas rotas do dia já foram traçadas no mapa. */
  'maquete-rotas': {prontas: number; total: number};
}

export function emitir<N extends keyof Avisos>(nome: N, ...dado: Avisos[N] extends void ? [] : [Avisos[N]]): void {
  if (typeof dispatchEvent === 'function' && typeof CustomEvent === 'function') dispatchEvent(new CustomEvent(nome, {detail: dado[0]}));
}

/** Devolve a função que para de ouvir. */
export function ouvir<N extends keyof Avisos>(nome: N, f: (dado: Avisos[N]) => void, opcoes?: AddEventListenerOptions): () => void {
  const g = (e: Event) => f((e as CustomEvent<Avisos[N]>).detail);
  addEventListener(nome, g, opcoes);
  return () => removeEventListener(nome, g);
}
