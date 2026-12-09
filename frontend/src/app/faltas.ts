/* Contador de faltas: um toque depois da aula ("fui" ou "faltei") e o app conta quantas ainda
   cabem nos 25% de faltas da UnB. Fica no aparelho (localStorage) e, com conta, em
   preferencias.dados (app/conta.ts). Quem importou do SIGAA recebe as faltas lançadas pelos
   professores (juntarFrequenciaSigaa); o "Fui / Faltei" continua valendo para os dias depois.
   O total de encontros vem do período letivo e dos dias da aula na grade, sem descontar feriados:
   é uma estimativa, e a tela diz isso. Lógica pura, testada em tests/test_ilha.py. */

export interface Registro {faltas: string[]; presencas: string[]}
export type RegistroFaltas = Record<string, Registro>;
export type Nivel = 'ok' | 'atencao' | 'risco' | 'estourou';
export interface Situacao {faltas: number; presencas: number; total: number; limite: number; restam: number; nivel: Nivel}

export const CHAVE_FALTAS = 'fcte-faltas';
export const chaveDaAula = (a: {codigo?: string; nome: string}) => (a.codigo || a.nome).trim().toLowerCase();

/** Quantos dias do período [ini, fim] caem num dos dias da semana da aula (1 = segunda). */
export function encontros(dias: number[], periodo: [string, string]): number {
  const [a, m, d] = periodo[0].split('-').map(Number);
  const dia = new Date(a, m - 1, d);
  let n = 0;
  const iso = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  for (let i = 0; i < 400 && iso(dia) <= periodo[1]; i++) {
    if (dias.includes(dia.getDay())) n++;
    dia.setDate(dia.getDate() + 1);
  }
  return n;
}

export function situacao(reg: RegistroFaltas, aula: {codigo?: string; nome: string; dias: number[]}, periodo: [string, string]): Situacao {
  const r = reg[chaveDaAula(aula)] || {faltas: [], presencas: []};
  // total corrigido à mão em Perfil > Contagem de faltas (telas/Faltas.tsx), se houver
  let ajuste = 0;
  try { ajuste = Number((JSON.parse(localStorage.getItem('fcte-faltas-ajuste') || '{}') as Record<string, number>)[chaveDaAula(aula)]) || 0; } catch { /* Node, testes */ }
  const total = ajuste || encontros(aula.dias, periodo);
  const limite = Math.floor(total * 0.25);
  const restam = limite - r.faltas.length;
  const nivel: Nivel = restam < 0 ? 'estourou' : restam <= 1 ? 'risco' : r.faltas.length * 2 >= limite ? 'atencao' : 'ok';
  return {faltas: r.faltas.length, presencas: r.presencas.length, total, limite, restam, nivel};
}

/** Marca (ou troca) a resposta do dia; devolve um registro novo. */
export function marcar(reg: RegistroFaltas, aula: {codigo?: string; nome: string}, data: string, foi: boolean): RegistroFaltas {
  const k = chaveDaAula(aula);
  const r = reg[k] || {faltas: [], presencas: []};
  const faltas = r.faltas.filter((x) => x !== data), presencas = r.presencas.filter((x) => x !== data);
  (foi ? presencas : faltas).push(data);
  return {...reg, [k]: {faltas: faltas.sort(), presencas: presencas.sort()}};
}

export function marcado(reg: RegistroFaltas, aula: {codigo?: string; nome: string}, data: string): 'foi' | 'faltei' | null {
  const r = reg[chaveDaAula(aula)];
  return r?.presencas.includes(data) ? 'foi' : r?.faltas.includes(data) ? 'faltei' : null;
}

export function textoSituacao(s: Situacao): string {
  if (s.nivel === 'estourou') return `${s.faltas} faltas: passou do limite de ${s.limite}`;
  if (s.restam === 0) return `${s.faltas} de ${s.limite} faltas: nenhuma sobrando`;
  return `${s.faltas} de ${s.limite} faltas · ainda cabem ${s.restam}`;
}

/** Frequência lançada no SIGAA substitui as marcações manuais até o último dia lançado; marcações
    depois dele (aulas que o professor ainda não lançou) continuam. */
export function juntarFrequenciaSigaa(reg: RegistroFaltas, turmas: {codigo: string; faltas: string[]; presencas: string[]}[]): RegistroFaltas {
  const novo = {...reg};
  for (const t of turmas) {
    const k = chaveDaAula({codigo: t.codigo, nome: t.codigo});
    const ultimo = [...t.faltas, ...t.presencas].sort().pop() || '';
    const antes = novo[k] || {faltas: [], presencas: []};
    const depois = (l: string[]) => l.filter((d) => d > ultimo);
    const faltas = [...new Set([...t.faltas, ...depois(antes.faltas)])].sort();
    const presencas = [...new Set([...t.presencas, ...depois(antes.presencas)])].filter((d) => !faltas.includes(d)).sort();
    novo[k] = {faltas, presencas};
  }
  return novo;
}
