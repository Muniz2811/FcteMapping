/* (11/12) Como a pessoa chega ao campus: endereço (ou só o bairro), meio de transporte e quanto
   tempo leva de casa até a FCTE. Fica só neste aparelho. Com o Google Maps ligado no servidor
   (backend/trajeto.py), o endereço escolhido vai ao Google para calcular o tempo de cada dia, com o
   trânsito previsto para a hora da aula (ida) e do fim da última aula (volta); sem ele, o tempo é o
   que a pessoa digita. Com isso a folha do mapa diz a hora de sair de casa para a primeira aula do
   dia, e à noite quanto tempo leva para voltar. */
import {ler} from './armazem.ts';
import {PARADAS} from './dia.ts';

export type Modo = 'onibus' | 'carro' | 'carona' | 'moto' | 'bicicleta' | 'a-pe';
export interface LugarCasa {id: string; nome: string; regiao: string}
export interface Casa {
  bairro: string; modo: Modo;
  /** tempo típico de ida (o que a pessoa digitou, ou a mediana dos dias calculados) */
  minutos: number;
  /** endereço escolhido na busca do Google Maps */
  lugar?: LugarCasa | null;
  /** minutos por dia da semana (1 = segunda), calculados pelo Google com o trânsito do horário */
  ida?: Record<number, number>; volta?: Record<number, number>;
  fonte?: 'google' | 'exemplo' | 'manual';
}

/** Tempo de ida e de volta num dia: o calculado para aquele dia, senão o típico. */
export const minutosIda = (c: Casa, dia: number) => c.ida?.[dia] || c.minutos;
export const minutosVolta = (c: Casa, dia: number) => c.volta?.[dia] || c.ida?.[dia] || c.minutos;

export const CHAVE_CASA = 'fcte-casa';
const CAMPUS = '-15.9893,-48.0445';

export const MODOS: {id: Modo; rotulo: string; icone: string; maps: string}[] = [
  {id: 'onibus', rotulo: 'Ônibus', icone: 'glifos/onibus', maps: 'transit'},
  {id: 'carro', rotulo: 'Carro', icone: 'predios/garagem', maps: 'driving'},
  {id: 'carona', rotulo: 'Carona', icone: 'predios/garagem', maps: 'driving'},
  {id: 'moto', rotulo: 'Moto', icone: 'predios/garagem', maps: 'driving'},
  {id: 'bicicleta', rotulo: 'Bicicleta', icone: 'predios/esporte', maps: 'bicycling'},
  {id: 'a-pe', rotulo: 'A pé', icone: 'acoes/passo-a-passo', maps: 'walking'},
];

/** Regiões administrativas perto do Gama primeiro (sugestões do campo; dá para digitar outro). */
export const BAIRROS = ['Gama', 'Santa Maria', 'Valparaíso de Goiás', 'Novo Gama', 'Recanto das Emas', 'Riacho Fundo', 'Samambaia',
  'Park Way', 'Núcleo Bandeirante', 'Taguatinga', 'Ceilândia', 'Águas Claras', 'Guará', 'Plano Piloto', 'Cidade Ocidental', 'Luziânia'];

export const lerCasa = (): Casa | null => {
  const c = ler<Casa | null>(CHAVE_CASA, null);
  return c && c.bairro && c.minutos > 0 ? c : null;
};

export const modoDe = (c: Casa) => MODOS.find((m) => m.id === c.modo) || MODOS[0];

/** Trajeto no Google Maps: ida (casa → campus) ou volta (campus → casa). */
export function linkMaps(c: Pick<Casa, 'bairro' | 'modo'>, volta = false): string {
  const casa = `${c.bairro}, DF`;
  const q = new URLSearchParams({api: '1', origin: volta ? CAMPUS : casa, destination: volta ? casa : CAMPUS, travelmode: modoDe(c as Casa).maps});
  return `https://www.google.com/maps/dir/?${q}`;
}

/** Onde a pessoa chega no campus: de ônibus, na parada da entrada norte; senão, na entrada. */
export const chegadaNoCampus = (c: Casa): {tipo: 'ponto'; lngLat: [number, number]; nome: string} =>
  c.modo === 'onibus' ? {tipo: 'ponto', lngLat: PARADAS[0].lngLat, nome: PARADAS[0].nome} : {tipo: 'ponto', lngLat: [-48.0446741, -15.9878694], nome: 'entrada do campus'};

/** Minuto do dia em que sair de casa: aula − trajeto − caminhada até a sala − 5 de folga. */
export const horaDeSair = (c: Casa, inicioAula: number, aPe: number | null, dia?: number) =>
  inicioAula - (dia === undefined ? c.minutos : minutosIda(c, dia)) - (aPe ?? 0) - 5;

/** "de ônibus", "de carona", "a pé". */
export const comoVem = (c: Casa) => (c.modo === 'a-pe' ? 'a pé' : `de ${modoDe(c).rotulo.toLowerCase()}`);

const minDoDia = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return (h || 0) * 60 + (m || 0); };

/** Fim da última aula do dia na grade ("17:50"), ou null. */
export function fimDasAulas(grade: {dias: number[]; fim: string}[], dia: number): string | null {
  const fins = grade.filter((a) => a.dias.includes(dia)).map((a) => a.fim).sort();
  return fins.length ? fins[fins.length - 1] : null;
}

/** Minuto do dia em que a pessoa costuma ir embora: o fim da última aula do dia, pela grade. */
export function horaDeVolta(grade: {dias: number[]; fim: string}[], dia: number): number | null {
  const fim = fimDasAulas(grade, dia);
  return fim ? minDoDia(fim) : null;
}
