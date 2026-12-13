/* Contexto da navegação no mapa 3D: o estado que as partes dividem e as ações que cada uma publica
   (navegar/index.ts monta; cada instalarX(n) lê o que precisa e devolve as suas em Object.assign). */
import type {Mapa3D, TrechoRota} from '../cena.ts';
import type {ResultadoRota, Rota} from '../../campus/rotas.ts';
import type {criarGpsCampus} from '../../campus/gps.ts';
import type {Colecao, LngLat, Planta} from '../../shared/tipos.ts';
import type {Item, Ponta, Vista} from './comum.ts';

export type Altura = 'mini' | 'baixo' | 'meio' | 'alto';
export type Lado = 'origem' | 'destino';
export interface RotaAberta {origem: Ponta | null; destino: Ponta | null; acessivel: boolean; resultado: Rota | null}
export interface Trechos {trechos: TrechoRota[]; internos: boolean[]; pontos: [number, number, number][]; onde: {predio: string; andar: number}[]}

export interface Nav {
  mapa: Mapa3D;
  focarSala: (predio: string, codigo: string) => void;
  // estado dividido
  campus: Colecao | null;
  plantas: Map<string, Planta>;
  indice: Item[];
  escolhendo: Lado | null;
  rota: RotaAberta | null;
  navegando: boolean;
  /** Conta os pedidos de rota: resposta de um pedido velho é ignorada. */
  vez: number;
  meuPonto: LngLat | null;
  predioNaFicha: Item | null;
  seguirGps: boolean;
  andarAtual: string;
  // folha
  altura(nome: Altura): void;
  mostrar(v: Vista, alt?: 'baixo' | 'meio' | 'alto', empilhar?: boolean): void;
  voltarVista(): void;
  inicio(): void;
  aviso(texto: string, ms?: number): void;
  alturaDaFolha(): number;
  // dados
  carregar(): Promise<void>;
  procurar(q: string): Item[];
  alturaPiso(predio: string, andar: number): number;
  pedirRota(origem: Ponta, destino: Ponta, acessivel: boolean): Promise<ResultadoRota | null>;
  // busca
  mostrarLista(titulo: string, itens: Item[], pergunta?: string): void;
  sairDaBusca(): void;
  escolherCampo(qual: Lado): void;
  listaDeEscolha(): void;
  dicaDaBusca(): string;
  definirPonta(x: Ponta, qual?: Lado | null): void;
  // detalhe
  escolher(it: Item): void;
  abrirDetalhe(it: Item): void;
  preencherPredio(it: Item): void;
  apagarPrevia(): void;
  abrirPredio(id: string): boolean;
  compartilhar(titulo: string, hash: string): void;
  // gps
  gps: ReturnType<typeof criarGpsCampus>;
  vigiar(): void;
  localizar(): Promise<LngLat | null>;
  usarGps(): Promise<void>;
  // trajeto
  trechosDa(r: Rota): Trechos;
  trechoMaisPerto(p: LngLat, r: Rota): {predio: string; andar: number};
  acompanharAndar(o: {predio: string; andar: number} | undefined): void;
  /** Prédio com mapa interno sob o ponto ('' se nenhum). */
  predioEm(c: LngLat): string;
  // rota
  /** "UED, Lab. de Hardware": o lugar de um local escrito por extenso. */
  lugarPorNome(texto: string): Ponta | null;
  abrirRota(destino: Ponta | null, origem?: Ponta | null): void;
  atualizarCampos(): void;
  calcular(): void;
  mostrarResultado(r: Rota): void;
  aplicarHash(): void;
  // seguir
  seguirPosicao(p: LngLat, altura?: number, s?: number): void;
  miltonDaRota(): HTMLElement;
  chegou(): void;
  pararNavegacao(): void;
  prepararCaminho(r: Rota): void;
}
