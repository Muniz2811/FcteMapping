/* (11/12) Como a pessoa chega ao campus: bairro, meio de transporte e quanto tempo leva de casa
   até a FCTE. Fica só neste aparelho. O app não tem roteamento de cidade (nem manda o endereço a
   um serviço de fora): o tempo é o que a pessoa conta, e o botão "Conferir no Google Maps" abre o
   trajeto lá para ela ver. Com isso a folha do mapa diz a hora de sair de casa para a primeira
   aula do dia, e à noite quanto tempo leva para voltar. */
import {ler} from './armazem.ts';
import {PARADAS} from './dia.ts';

export type Modo = 'onibus' | 'carro' | 'carona' | 'moto' | 'bicicleta' | 'a-pe';
export interface Casa {bairro: string; modo: Modo; minutos: number}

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
export const horaDeSair = (c: Casa, inicioAula: number, aPe: number | null) => inicioAula - c.minutos - (aPe ?? 0) - 5;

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
