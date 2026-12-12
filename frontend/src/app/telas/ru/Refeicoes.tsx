/* Café · Almoço · Jantar: as abas de refeição do RU (hoje e cardápio completo). */
import {Segmentado} from '../../../ui/index.ts';
import {ROTULO_REFEICAO} from '../../../ru/perfil.ts';
import type {Refeicao} from './useCardapio.ts';

const PADRAO = ['desjejum', 'almoco', 'jantar'];

export function Refeicoes({refeicoes, atual, aoEscolher}: {refeicoes: Refeicao[]; atual: string; aoEscolher: (id: string) => void}) {
  const lista = refeicoes.length ? refeicoes.map((r) => ({id: r.id, rotulo: ROTULO_REFEICAO[r.id] || r.nome})) : PADRAO.map((id) => ({id, rotulo: ROTULO_REFEICAO[id]}));
  return <Segmentado abas rotulo="Refeição" opcoes={lista} valor={atual} aoMudar={aoEscolher} />;
}
