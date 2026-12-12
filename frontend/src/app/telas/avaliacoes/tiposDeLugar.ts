/* O que se avalia em cada tipo de lugar: o alvo no banco, o ícone e as marcas (as positivas entram em verde
   no resumo). */
import type {AlvoTipo} from '../../conta.ts';
import type {SalaAberta} from '../../../shared/sala-aberta.ts';

interface TipoDeLugar {alvo: AlvoTipo; icone: string; positivas: string[]; negativas: string[]}

export function tipoDoLugar(l: SalaAberta): TipoDeLugar {
  const t = `${l.categoria} ${l.nome}`.toLowerCase();
  if (/banheiro|sanit|wc|vesti/.test(t)) return {alvo: 'local', icone: 'badges/banheiro', positivas: ['Limpo', 'Tinha papel', 'Acessível'], negativas: ['Sem sabonete', 'Fila', 'Cheiro']};
  if (/sala|aula|laborat|lab\b|audit|anfit/.test(t)) return {alvo: 'sala', icone: 'badges/aula', positivas: ['Ar funcionando', 'Projetor ok', 'Muitas tomadas'], negativas: ['Projetor falhou', 'Poucas tomadas', 'Barulho', 'Cadeiras ruins']};
  if (/cantina|lanch|caf|copa|restaur/.test(t)) return {alvo: 'local', icone: 'badges/ru', positivas: ['Comida boa', 'Preço justo', 'Rápido'], negativas: ['Fila', 'Caro', 'Fechado']};
  return {alvo: 'local', icone: 'destaques/local', positivas: ['Limpo', 'Tranquilo', 'Aberto'], negativas: ['Cheio', 'Barulho', 'Fechado']};
}
