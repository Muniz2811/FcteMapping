/* Os dados da grade do próximo semestre (a montagem é campus/grade_sugerida.ts):
   - o curso e o currículo: o do fluxo, senão o do Perfil (shared/rumo.ts, curriculoInicial);
   - o que a pessoa já cursou (marcado no fluxo) e o que cursa agora (a grade do aparelho);
   - o grafo do currículo e o progresso, do RUmo (Grupo 04), sem LLM: liberadas, com dúvida, destravadas;
   - a oferta de turmas do SIGAA pelo RUmo; fora do ar, a cópia do app (turmas-sigaa.json).
   Nada sai do aparelho além dos códigos das disciplinas, que o RUmo não guarda. */
import {lerGrade, type AulaGrade} from '../app/grade.ts';
import {CHAVES, gravar, ler} from '../shared/armazem.ts';
import {curriculoInicial, rumoGet, rumoPost, type CurriculoResumo, type FonteRumo, type GrafoCompleto, type Progresso} from '../shared/rumo.ts';
import {hhmm, minutosDe} from '../shared/tempo.ts';
import {semAcento} from '../shared/texto.ts';
import {montarGrade, type EntradaDaGrade, type GradeSugerida, type TurmaOfertada} from './grade_sugerida.ts';
import {carregarTurmas, lugarDaSala} from './movimento.ts';
import type {Fonte} from './origem.ts';

/** O que falta para montar: curso (sem currículo) ou grade (não sei o que cursa agora). */
export type FaltaDoSemestre = 'curso' | 'grade';

export interface PropostaDoSemestre {
  entrada: EntradaDaGrade; grade: GradeSugerida;
  curso: string; curriculo: string;
  /** "2027.1" */
  semestre: string;
  /** de onde veio a oferta: "2026.2, RUmo" */
  oferta: {periodo: string; fonte: 'rumo' | 'app'};
  aprovadas: number; cursando: string[];
  fontes: Fonte[];
}

interface TurmaRumo {codigo: string; turma: string; aulas: {dia: string; inicio?: string; fim?: string}[]; salas: string[]; docentes?: string[]}
interface OfertaRumo {ano_periodo?: string; turmas: TurmaRumo[]; fonte?: FonteRumo}
interface Equivalencia {codigo: string; equivalentes: string[]}

const DIA: Record<string, number> = {segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6};
const diaDe = (d: string) => DIA[semAcento(d).replace(/-feira$/, '')] || 0;

/** "2026.2" -> "2027.1" */
export const semestreSeguinte = (p: string): string => { const [a, s] = p.split('.').map(Number); return s === 2 ? `${a + 1}.1` : `${a}.2`; };

/** Oferta do RUmo; fora do ar, a do app (mesmo SIGAA público, coletada por scripts/sigaa_turmas.py). */
async function oferta(): Promise<{periodo: string; fonte: 'rumo' | 'app'; turmas: Omit<TurmaOfertada, 'disciplina'>[]; doc?: FonteRumo}> {
  const predios = (salas: string[]) => salas.map((s) => lugarDaSala(s)?.predio || null);
  try {
    const o = await rumoGet<OfertaRumo>('turmas', {limite: '500'});
    return {periodo: o.ano_periodo || '', fonte: 'rumo', doc: o.fonte, turmas: o.turmas.map((t) => ({
      codigo: t.codigo, turma: t.turma, salas: t.salas || [], predios: predios(t.salas || []), docentes: t.docentes,
      encontros: t.aulas.map((a) => [diaDe(a.dia), minutosDe(a.inicio || ''), minutosDe(a.fim || '')] as [number, number, number]).filter(([d, i, f]) => d && f > i),
    }))};
  } catch {
    const o = await carregarTurmas();
    if (!o) throw new Error('Não consegui a oferta de turmas agora.');
    return {periodo: `${o.ano}.${o.periodo}`, fonte: 'app', turmas: o.turmas.map((t) => ({
      codigo: t.codigo, turma: t.turma, salas: t.salas, predios: predios(t.salas), docentes: t.docentes, encontros: t.encontros,
    }))};
  }
}

/** O que falta antes de montar; vazio: dá para montar. */
export function faltaParaMontar(): FaltaDoSemestre[] {
  const fluxo = ler<{curriculo_id?: string} | null>(CHAVES.fluxo, null);
  const curso = ler<{nome?: string} | null>(CHAVES.curso, null)?.nome;
  const falta: FaltaDoSemestre[] = [];
  if (!fluxo?.curriculo_id && !curso) falta.push('curso');
  if (!lerGrade().some((a) => a.codigo)) falta.push('grade');
  return falta;
}

const fonteDe = (f: FonteRumo | undefined, n: number, extra: Partial<Fonte> = {}): Fonte[] =>
  f?.titulo ? [{n, titulo: f.titulo, url: f.url, orgao: f.orgao, doc_id: f.doc_id, pagina: f.pagina ?? undefined, ...extra}] : [];

/** Busca tudo e monta. Lança Error com a frase para a pessoa quando o RUmo não responde. */
export async function prepararProximoSemestre(): Promise<PropostaDoSemestre> {
  const fluxo = ler<{curriculo_id?: string; aprovadas?: string[]} | null>(CHAVES.fluxo, null);
  const aprovadas = Array.isArray(fluxo?.aprovadas) ? fluxo.aprovadas : [];
  const cursando = [...new Set(lerGrade().map((a) => a.codigo).filter(Boolean) as string[])];
  const {curriculos} = await rumoGet<{curriculos: CurriculoResumo[]}>('grafo');
  const id = curriculoInicial(curriculos || [], fluxo?.curriculo_id || '');
  if (!id) throw new Error('Não achei o currículo do seu curso no RUmo.');
  const [grafo, progresso, of] = await Promise.all([
    rumoGet<GrafoCompleto>('grafo', {curriculo_id: id}),
    rumoPost<Progresso>('grafo/progresso', {curriculo_id: id, aprovadas, cursando}),
    oferta(),
  ]);
  const feitas = new Set([...progresso.aprovadas, ...progresso.cursando].map((n) => n.codigo).concat(aprovadas, cursando));
  const arestas = (grafo.arestas || []) as unknown as EntradaDaGrade['requisitos'];
  const comPre = new Set(arestas.filter((r) => !r.relacao || r.relacao === 'pre_requisito').map((r) => r.destino));
  const codigos = (l: {codigo: string}[]) => l.map((n) => n.codigo);
  const incertas = codigos(progresso.liberadas_incertas);
  // liberadas: as que o RUmo libera (já liberadas + as que o que cursa agora destrava) e as sem pré-requisito
  const liberadas = [...new Set([...codigos(progresso.liberadas_confirmadas), ...incertas, ...codigos(progresso.destrava_com_cursando),
    ...grafo.nos.filter((n) => !comPre.has(n.codigo)).map((n) => n.codigo)])].filter((c) => !feitas.has(c));
  // a oferta pode ter o código novo da disciplina (FGA0161 virou FGA0302): a equivalência do currículo liga os dois
  const equivalentes = new Map<string, Set<string>>();
  for (const q of (grafo.equivalencias || []) as Equivalencia[]) {
    for (const c of [q.codigo, ...q.equivalentes]) equivalentes.set(c, new Set([...(equivalentes.get(c) || [c]), q.codigo, ...q.equivalentes]));
  }
  const turmas: TurmaOfertada[] = liberadas.flatMap((c) => {
    const aceitos = equivalentes.get(c) || new Set([c]);
    return of.turmas.filter((t) => aceitos.has(t.codigo)).map((t) => ({...t, disciplina: c}));
  });
  const entrada: EntradaDaGrade = {
    disciplinas: grafo.nos.map((n) => ({codigo: n.codigo, nome: n.nome, creditos: Number(n.creditos) || 0, semestre: n.semestre ?? null})),
    requisitos: arestas, liberadas, incertas, novas: codigos(progresso.destrava_com_cursando),
    gargalos: codigos(grafo.gargalos || []), caminhoCritico: codigos(grafo.caminho_critico || []), turmas,
  };
  return {
    entrada, grade: montarGrade(entrada), curso: grafo.curso, curriculo: grafo.vigencia?.descricao || id,
    semestre: of.periodo ? semestreSeguinte(of.periodo) : 'o próximo semestre',
    oferta: {periodo: of.periodo, fonte: of.fonte}, aprovadas: aprovadas.length, cursando,
    fontes: [...fonteDe(grafo.fonte, 1), ...fonteDe(of.doc, 2), ...(of.fonte === 'app'
      ? [{n: 2, titulo: `Oferta de turmas da FCTE ${of.periodo} (SIGAA público, cópia do app)`, url: 'https://sigaa.unb.br/sigaa/public/turmas/listar.jsf', orgao: 'UnB · SIGAA'}] : [])],
  };
}

/** A grade sugerida no formato da grade do app (mesmo horário junta os dias), para guardar como a do próximo semestre. */
export function aulasDaProposta(g: GradeSugerida): AulaGrade[] {
  return g.escolhas.flatMap((x) => {
    const porHora = new Map<string, number[]>();
    for (const [d, i, f] of x.turma.encontros) porHora.set(`${i}-${f}`, [...(porHora.get(`${i}-${f}`) || []), d]);
    const lugar = x.turma.salas[0] ? lugarDaSala(x.turma.salas[0]) : null;
    return [...porHora].map(([k, dias]) => {
      const [i, f] = k.split('-').map(Number);
      return {id: `${x.codigo}-${x.turma.turma}-${k}`.toLowerCase(), nome: x.nome, dias: [...new Set(dias)].sort(), inicio: hhmm(i, true), fim: hhmm(f, true),
        predio: lugar?.predio || '', sala: lugar?.sala || '', local: x.turma.salas.join('/'), codigo: x.codigo, turma: `Turma ${x.turma.turma}`};
    });
  });
}

export const salvarProximaGrade = (semestre: string, g: GradeSugerida): void =>
  gravar(CHAVES.gradeProxima, {semestre, aulas: aulasDaProposta(g), salva_em: new Date().toISOString()});
