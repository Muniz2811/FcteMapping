/* (11/12) O que a pessoa gosta de comer no RU (entrevista do RU, passo "Do que você mais gosta?").
   A folha do mapa e o RU usam para dizer "tem X hoje", sempre respeitando a dieta e as alergias. */
import type {PerfilRu} from '../ru/perfil.ts';

export const GOSTOS: {id: string; rotulo: string; casa: RegExp}[] = [
  {id: 'frango', rotulo: 'Frango', casa: /frango|coxa|sobrecoxa/},
  {id: 'carne', rotulo: 'Carne', casa: /carne|almondega|bife|picadinho/},
  {id: 'peixe', rotulo: 'Peixe', casa: /peixe|tilapia|merluza/},
  {id: 'strogonoff', rotulo: 'Strogonoff', casa: /strogonoff|estrogonofe/},
  {id: 'massa', rotulo: 'Massa', casa: /macarrao|massa|lasanha|nhoque/},
  {id: 'grao', rotulo: 'Grão de bico', casa: /grao de bico/},
  {id: 'leguminosas', rotulo: 'Lentilha e feijões', casa: /lentilha|feijoada|ervilha/},
  {id: 'tofu', rotulo: 'Tofu e soja', casa: /tofu|soja/},
  {id: 'batata', rotulo: 'Batata', casa: /batata|pure/},
  {id: 'ovo', rotulo: 'Ovo', casa: /ovo|omelete/},
  {id: 'doce', rotulo: 'Sobremesa doce', casa: /pudim|mousse|doce|gelatina/},
  {id: 'fruta', rotulo: 'Fruta', casa: /banana|laranja|mamao|maca|melancia|abacaxi|fruta/},
];

const sem = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// alergia da entrevista -> etiqueta do cardápio (backend/ru.py)
const ETIQUETA: Record<string, string> = {Glúten: 'glúten', Lactose: 'leite', Ovo: 'ovo', Soja: 'soja', Amendoim: 'oleaginosas'};

interface Item {nome: string; categoria?: string; tags?: string[]}

/** O primeiro item do cardápio que a pessoa curte e pode comer, ou null. */
export function pratoQueCurte(itens: Item[], p: PerfilRu | null): Item | null {
  const gostos = GOSTOS.filter((g) => p?.gostos?.includes(g.id));
  if (!gostos.length) return null;
  const evitar = (p?.alergias || []).map((a) => ETIQUETA[a]).filter(Boolean);
  const semCarne = p && p.dieta !== 'tudo';
  const pode = (i: Item) => !(semCarne && i.categoria === 'principal') && !(p?.dieta === 'vegano' && i.categoria === 'vegetariano' && !(i.tags || []).includes('vegano'))
    && !(i.tags || []).some((t) => evitar.includes(t));
  // a ordem dos gostos da pessoa manda: o primeiro que ela marcou e tem hoje
  for (const g of gostos) {
    const achou = itens.find((i) => pode(i) && g.casa.test(sem(i.nome)));
    if (achou) return achou;
  }
  return null;
}
