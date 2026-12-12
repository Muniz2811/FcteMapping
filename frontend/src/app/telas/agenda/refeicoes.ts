/* Refeições do RU num dia, com o prato que a pessoa curte (ou o principal da dieta dela). */
import {cardapio, talvez} from '../../../shared/api.ts';
import {CHAVES, ler} from '../../../shared/armazem.ts';
import type {PerfilRu} from '../../../ru/perfil.ts';
import type {RefeicaoDoDia} from '../../agenda.ts';
import {pratoQueCurte} from '../../gostos.ts';

interface Cardapio {refeicoes?: {id: string; nome: string; inicio: string; fim: string; servida: boolean}[]; cardapio?: {itens?: {nome: string; categoria?: string; tags?: string[]}[]}}

export async function refeicoesDoDia(data: string): Promise<RefeicaoDoDia[]> {
  const perfil = ler<PerfilRu | null>(CHAVES.ru, null);
  const ids = ['desjejum', 'almoco', 'jantar'] as const;
  const r = await Promise.all(ids.map((id) => talvez(cardapio<Cardapio>({data, refeicao: id}))));
  const base = r.find((x) => x?.refeicoes)?.refeicoes || [];
  return ids.flatMap((id, i) => {
    const info = base.find((b) => b.id === id);
    if (!info) return [];
    const itens = r[i]?.cardapio?.itens || [];
    const semCarne = perfil && perfil.dieta !== 'tudo';
    const principal = itens.find((x) => x.categoria === (semCarne ? 'vegetariano' : 'principal'))?.nome;
    return [{id, nome: info.nome, inicio: info.inicio, fim: info.fim, servida: info.servida, prato: pratoQueCurte(itens, perfil)?.nome || principal || null}];
  });
}
