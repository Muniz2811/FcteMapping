/* 05 · RU (Figma 19:1307): Seu RU hoje · Cardápio completo; 04 · Entrevista (18:1270).
   Dados reais: GET /api/ru/cardapio (backend/ru.py, RUmo). A entrevista fica guardada neste aparelho e
   monta o prato (ru/perfil.ts). (11/12) Com as funções de IA à vista: a fila que a galera contou, o
   resumo da IA das avaliações, a avaliação com foto da bandeja e perguntas ao guia do cardápio. */
import {RuHoje} from './RuHoje.tsx';
import {CardapioCompleto} from './CardapioCompleto.tsx';
import {Entrevista} from './Entrevista.tsx';

const REFEICOES = ['desjejum', 'almoco', 'jantar'];

export function Ru({tela}: {tela: string}) {
  const [, sub, extra] = tela.split('/');
  if (sub === 'entrevista') return <Entrevista />;
  if (sub === 'cardapio') return <CardapioCompleto refeicao={extra || null} />;
  // (11/12) ru/<refeição>: a aba do RU já aberta naquela refeição ("Ver prato" da agenda)
  return <RuHoje inicial={REFEICOES.includes(sub) ? sub : null} />;
}
