/* Perfil de comida (a entrevista do RU, guardada neste aparelho) e o prato que sai dele: tira o que
   tem alergênico marcado e troca a proteína pela opção vegetariana quando a pessoa não come carne.
   A troca manual ("Montar do meu jeito") vale só para a mesma refeição do mesmo dia. */
import {EXTRAS, GRUPOS_DESJEJUM, GRUPOS_PRATO, NOME_GRUPO, grupoDe, type Item} from './prato.ts';

export interface PerfilRu {objetivo: string; dieta: string; porcao: number; alergias: string[]; refeicoes: string[]; feito: boolean; gostos?: string[]}
export const PERFIL_PADRAO: PerfilRu = {objetivo: 'leve', dieta: 'tudo', porcao: 1, alergias: [], refeicoes: ['almoco', 'jantar'], feito: false};
export const PORCOES = ['Pequena', 'Normal', 'Grande'];
/** Alergias da entrevista -> etiquetas que o backend põe nos itens. */
export const ALERGENO: Record<string, string> = {Glúten: 'glúten', Lactose: 'leite', Ovo: 'ovo', Amendoim: 'amendoim', 'Frutos do mar': 'frutos do mar', Soja: 'soja'};
export const ROTULO_REFEICAO: Record<string, string> = {desjejum: 'Café', almoco: 'Almoço', jantar: 'Jantar'};

/** A etiqueta do item que bate com uma alergia marcada ("leite"), ou undefined. */
export const alergenoDe = (item: Item, p: PerfilRu): string | undefined =>
  (item.tags || []).find((t) => p.alergias.some((a) => (ALERGENO[a] || a).toLowerCase() === t.toLowerCase()));

export function resumoPerfil(p: PerfilRu): string {
  const partes = [];
  if (p.objetivo === 'leve') partes.push('leve');
  if (p.dieta !== 'tudo') partes.push(p.dieta === 'sem-carne' ? 'sem carne' : p.dieta);
  for (const a of p.alergias) partes.push(`sem ${a.toLowerCase()}`);
  return partes.join(', ');
}

/** Monta o prato do perfil: um item por grupo, respeitando dieta e alergias. */
export function montarPrato(itens: Item[], desjejum: boolean, p: PerfilRu) {
  const grupos = desjejum ? GRUPOS_DESJEJUM : GRUPOS_PRATO;
  const semCarne = p.dieta !== 'tudo';
  const escolha: Record<string, Item | null> = {};
  const tirados: Item[] = [];
  for (const g of grupos) {
    let opcoes = itens.filter((i) => grupoDe(i.categoria) === g);
    if (g === 'proteina') {
      opcoes = opcoes.sort((a, b) => Number(a.categoria === 'vegetariano') - Number(b.categoria === 'vegetariano'));
      if (semCarne) opcoes = opcoes.filter((i) => i.categoria === 'vegetariano' && (p.dieta !== 'vegano' || (i.tags || []).includes('vegano')));
    }
    tirados.push(...opcoes.filter((i) => alergenoDe(i, p)));
    escolha[g] = opcoes.find((i) => !alergenoDe(i, p)) || null;
  }
  const extras = itens.filter((i) => EXTRAS.includes(i.categoria) && !alergenoDe(i, p));
  return {grupos, escolha, extras, tirados};
}

/* ---------- montar do meu jeito (Grupo 04, #58 e #63) ---------- */

/** Um item por compartimento da bandeja e no máximo 2 extras: os limites da bandeja do RU. */
export const MAX_EXTRAS = 2;
export const CHAVE_MANUAL = 'fcte-ru-prato-manual';
export interface Manual {chave: string; escolha: Record<string, string | null>; extras: string[] | null}

/** Troca manual por cima do prato sugerido; só vale para a mesma refeição do mesmo dia. */
export function aplicarManual(prato: ReturnType<typeof montarPrato>, itens: Item[], m: Manual | null, chave: string) {
  if (!m || m.chave !== chave) return {...prato, extras: prato.extras.slice(0, MAX_EXTRAS), manual: false};
  const porNome = (n: string | null | undefined) => (n ? itens.find((i) => i.nome === n) || null : null);
  const escolha = {...prato.escolha};
  for (const g of prato.grupos) if (g in m.escolha) escolha[g] = porNome(m.escolha[g]);
  const extras = m.extras ? m.extras.map(porNome).filter((i): i is Item => !!i).slice(0, MAX_EXTRAS) : prato.extras.slice(0, MAX_EXTRAS);
  return {...prato, escolha, extras, manual: true};
}

/** O que o leitor de tela lê: compartimento por compartimento. */
export function descreverPrato(grupos: string[], escolha: Record<string, Item | null>, extras: Item[]) {
  const partes = grupos.map((g) => `${NOME_GRUPO[g] || g}: ${escolha[g]?.nome || 'vazio'}`);
  if (extras.length) partes.push(`Extras: ${extras.map((i) => i.nome).join(', ')}`);
  return partes.join('; ');
}
