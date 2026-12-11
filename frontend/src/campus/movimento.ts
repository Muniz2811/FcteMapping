/* (11/12) Movimento de um prédio ou de uma sala na ficha do mapa, só com dado de verdade:
   - aulas: as turmas da FCTE na consulta pública do SIGAA (turmas-sigaa.json, scripts/sigaa_turmas.py),
     com horário, sala, docente e vagas ocupadas. Quantas pessoas devem estar em aula agora é a soma
     das vagas ocupadas das turmas com aula neste minuto (é a matrícula, não uma contagem de quem
     foi: a ficha diz "previstas"). Turma em duas salas ("S2/I9") conta uma vez no prédio e, na
     sala, aparece "entre S2 e I9": o SIGAA não diz qual sala vale em qual dia;
   - RU: a fila que quem está lá marcou nos últimos 40 min (/api/ru/fila).
   Fora do semestre, no domingo ou sem sala conhecida no prédio, não mostra nada. Lógica pura
   (menos carregarTurmas, que só busca o JSON). */

export type Nivel = 'calmo' | 'moderado' | 'cheio';

export interface TurmaSigaa {
  codigo: string; nome: string; turma: string; docentes: string[]; horario: string;
  /** [dia, ini, fim] em minutos; dia 1 = segunda */
  encontros: [number, number, number][];
  vagas: number; ocupadas: number; salas: string[];
  /** quando o SIGAA diz o dia de cada sala ("LDS(segunda)") */
  dias_da_sala?: Record<string, number[]>;
}
export interface TurmasSigaa {fonte: string; coletado_em: string; ano: number; periodo: number; turmas: TurmaSigaa[]}

/** Turma com aula num momento: as salas dela no lugar pedido e as outras (turma em duas salas). */
export interface AulaAgora {turma: TurmaSigaa; ini: number; fim: number; salas: string[]; outras: string[]}

export interface MovimentoAulas {
  tipo: 'aulas'; nivel: Nivel; pessoas: number; aulas: AulaAgora[]; comAula: number; total: number;
  /** pessoas previstas em aula em cada hora, de HORA_INI até HORA_FIM - 1 */
  porHora: number[]; horaAgora: number | null;
  /** salas com aula em cada hora (mesmas horas de porHora) */
  salasPorHora: number[];
}
export interface MovimentoFila {tipo: 'fila'; nivel: Nivel; texto: string}
export type Movimento = MovimentoAulas | MovimentoFila;
export interface MovimentoSala {agora: AulaAgora | null; proxima: AulaAgora | null}

export const HORA_INI = 7, HORA_FIM = 23;
/** Semestre 2026.2 da UnB (o mesmo da oferta: 10/08 a 14/12). */
export const PERIODO: [string, string] = ['2026-08-10', '2026-12-14'];

/* Sala do SIGAA -> prédio e sala da planta. Salas I e S: as da UAC (uac.geojson tem "I1".."I10",
   "S1".."S10" com esses nomes). Os labs só quando o nome da planta é o mesmo lugar, sem chute:
   NEI, MOCAP, NIT, LDS, Termo... não estão nas plantas e ficam fora da conta do prédio. */
const SALA_DA_PLANTA: Record<string, {predio: string; sala?: string; nome: string}> = {
  I1: {predio: 'uac', sala: 'T-007', nome: 'I1'}, I2: {predio: 'uac', sala: 'T-001', nome: 'I2'}, I3: {predio: 'uac', sala: 'T-002', nome: 'I3'},
  I4: {predio: 'uac', sala: 'T-008', nome: 'I4'}, I5: {predio: 'uac', sala: 'T-009', nome: 'I5'}, I6: {predio: 'uac', sala: 'T-003', nome: 'I6'},
  I7: {predio: 'uac', sala: 'T-004', nome: 'I7'}, I8: {predio: 'uac', sala: 'T-010', nome: 'I8'}, I9: {predio: 'uac', sala: 'T-006', nome: 'I9'},
  I10: {predio: 'uac', sala: 'T-043', nome: 'I10'},
  S1: {predio: 'uac', sala: 'S-003', nome: 'S1'}, S2: {predio: 'uac', sala: 'S-004', nome: 'S2'}, S3: {predio: 'uac', sala: 'S-005', nome: 'S3'},
  S4: {predio: 'uac', sala: 'S-006', nome: 'S4'}, S5: {predio: 'uac', sala: 'S-008', nome: 'S5'}, S6: {predio: 'uac', sala: 'S-001', nome: 'S6'},
  S7: {predio: 'uac', sala: 'S-002', nome: 'S7'}, S8: {predio: 'uac', sala: 'S-009', nome: 'S8'}, S9: {predio: 'uac', sala: 'S-007', nome: 'S9'},
  S10: {predio: 'uac', sala: 'S-029', nome: 'S10'},
  'AUDITÓRIO': {predio: 'uac', nome: 'Auditório'},
  'LAB SS': {predio: 'ued', sala: 'T-007', nome: 'Lab. de Software e Simulação'},
  'LAB MATERIAIS': {predio: 'ued', sala: 'T-049', nome: 'Lab. de Materiais'},
  'LAB ELETRICIDADE': {predio: 'ued', sala: 'T-048', nome: 'Lab. de Eletricidade e Energia'},
  'SALA 302 LDTEA': {predio: 'ldtea', sala: '302', nome: 'Sala 302'},
  'SALA 303 LDTEA': {predio: 'ldtea', sala: '303', nome: 'Sala 303'},
  'CONTAINER 02': {predio: 'praca-containers-norte', sala: 'C02', nome: 'Container 02'},
};
export const lugarDaSala = (nome: string) => SALA_DA_PLANTA[nome.trim().toUpperCase()] || null;

/** Prédios com alguma sala conhecida (a ficha só mostra movimento neles, além do RU). */
const PREDIOS = new Set(Object.values(SALA_DA_PLANTA).map((s) => s.predio));
export const temMovimento = (predio: string) => PREDIOS.has(predio) || predio === 'ru';

let carregadas: Promise<TurmasSigaa | null> | null = null;
export function carregarTurmas(): Promise<TurmasSigaa | null> {
  carregadas ||= fetch('/assets/data/turmas-sigaa.json').then((r) => (r.ok ? r.json() as Promise<TurmasSigaa> : null)).catch(() => null);
  return carregadas;
}

const diaDaSemana = (data: string) => new Date(`${data}T12:00:00`).getDay();
const noPeriodo = (data: string) => data >= PERIODO[0] && data <= PERIODO[1];

/** Salas da turma num dia (respeita "LDS(segunda)"). */
function salasNoDia(t: TurmaSigaa, dia: number): string[] {
  const d = t.dias_da_sala;
  return t.salas.filter((s) => !d?.[s] || d[s].includes(dia));
}

/** Turmas com aula no dia, entre `ini` e `fim`, com alguma sala em `onde`. */
function aulasEm(turmas: TurmaSigaa[], dia: number, ini: number, fim: number, onde: (s: string) => boolean): AulaAgora[] {
  const out: AulaAgora[] = [];
  for (const t of turmas) {
    const salas = salasNoDia(t, dia);
    const aqui = salas.filter(onde);
    if (!aqui.length) continue;
    const e = t.encontros.find(([d, a, b]) => d === dia && a < fim && b > ini);
    if (e) out.push({turma: t, ini: e[1], fim: e[2], salas: aqui, outras: salas.filter((s) => !aqui.includes(s))});
  }
  return out;
}

export function nivelDe(fracao: number): Nivel {
  return fracao >= 0.6 ? 'cheio' : fracao >= 0.3 ? 'moderado' : 'calmo';
}

/** Movimento do prédio no dia `data` (AAAA-MM-DD), no minuto `minuto`. null: sem dado. */
export function movimentoDoPredio(dados: TurmasSigaa, predio: string, data: string, minuto: number): MovimentoAulas | null {
  const dia = diaDaSemana(data);
  if (!noPeriodo(data) || dia === 0) return null;
  const doPredio = (s: string) => lugarDaSala(s)?.predio === predio;
  const salas = new Set(dados.turmas.flatMap((t) => t.salas).filter(doPredio));
  if (!salas.size) return null;
  const emAula = (m: number) => aulasEm(dados.turmas, dia, m, m + 1, doPredio);
  const aulas = aulasEm(dados.turmas, dia, minuto, minuto + 1, doPredio).sort((a, b) => b.turma.ocupadas - a.turma.ocupadas);
  const comAula = new Set(aulas.flatMap((a) => a.salas)).size;
  // cada hora no meio da primeira aula dela (8h20, 9h20...)
  const horas = Array.from({length: HORA_FIM - HORA_INI}, (_, i) => emAula((HORA_INI + i) * 60 + 20));
  const porHora = horas.map((l) => l.reduce((n, a) => n + a.turma.ocupadas, 0));
  const salasPorHora = horas.map((l) => new Set(l.flatMap((a) => a.salas)).size);
  const h = Math.floor(minuto / 60);
  return {tipo: 'aulas', nivel: nivelDe(comAula / salas.size), pessoas: aulas.reduce((n, a) => n + a.turma.ocupadas, 0), aulas, comAula,
    total: salas.size, porHora, salasPorHora, horaAgora: h >= HORA_INI && h < HORA_FIM ? h : null};
}

/** Aula agora e a próxima do dia numa sala da planta (prédio + código da sala). null: sala sem turma no SIGAA. */
export function movimentoDaSala(dados: TurmasSigaa, predio: string, sala: string, data: string, minuto: number): MovimentoSala | null {
  const dia = diaDaSemana(data);
  const nesta = (s: string) => { const l = lugarDaSala(s); return l?.predio === predio && l.sala === sala; };
  if (!noPeriodo(data) || dia === 0 || !dados.turmas.some((t) => t.salas.some(nesta))) return null;
  const agora = aulasEm(dados.turmas, dia, minuto, minuto + 1, nesta)[0] || null;
  const desde = agora ? agora.fim : minuto;
  const proxima = aulasEm(dados.turmas, dia, desde, 24 * 60, nesta).filter((a) => a.ini >= desde).sort((a, b) => a.ini - b.ini)[0] || null;
  return {agora, proxima};
}

/** (11/12) Grade da semana de uma sala: para cada dia (1 = segunda … 6 = sábado), as aulas em
    ordem de horário. Mapa vazio: a sala não tem turma no SIGAA. */
export function gradeDaSala(dados: TurmasSigaa, predio: string, sala: string): Map<number, AulaAgora[]> {
  const nesta = (s: string) => { const l = lugarDaSala(s); return l?.predio === predio && l.sala === sala; };
  const grade = new Map<number, AulaAgora[]>();
  for (const t of dados.turmas) {
    for (const [dia, ini, fim] of t.encontros) {
      const salas = salasNoDia(t, dia);
      const aqui = salas.filter(nesta);
      if (!aqui.length) continue;
      const lista = grade.get(dia) || [];
      lista.push({turma: t, ini, fim, salas: aqui, outras: salas.filter((x) => !aqui.includes(x))});
      grade.set(dia, lista);
    }
  }
  for (const l of grade.values()) l.sort((a, b) => a.ini - b.ini);
  return grade;
}

/** Alunos na sala em cada hora (7h…22h) de um dia da grade. */
export const alunosPorHora = (aulas: AulaAgora[]) =>
  Array.from({length: HORA_FIM - HORA_INI}, (_, i) => { const m = (HORA_INI + i) * 60 + 20; return aulas.filter((a) => a.ini <= m && a.fim > m).reduce((n, a) => n + a.turma.ocupadas, 0); });

export const noSemestre = noPeriodo;

/** "SERGIO ANTONIO ANDRADE DE FREITAS" -> "Sergio Freitas". */
export function nomeCurto(nome: string): string {
  const p = nome.toLowerCase().split(/\s+/).filter(Boolean).map((x) => x.charAt(0).toUpperCase() + x.slice(1));
  return p.length > 1 ? `${p[0]} ${p[p.length - 1]}` : p[0] || '';
}
/** "ALGORITMOS EM GRAFOS" -> "Algoritmos em Grafos". */
export function nomeDaDisciplina(nome: string): string {
  const menores = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'em', 'a', 'o', 'para', 'na', 'no', 'à', 'ao']);
  return nome.toLowerCase().split(/\s+/).map((x, i) => (i && menores.has(x) ? x : x.charAt(0).toUpperCase() + x.slice(1))).join(' ');
}
/** "14:00" a partir de minutos. */
export const hhmm = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;

/** Fila do RU (estimativa de quem está lá). null quando ninguém marcou nada recente. */
export function movimentoDaFila(fila: {nivel: string; texto?: string} | null): MovimentoFila | null {
  const nivel = ({curta: 'calmo', dividida: 'moderado', longa: 'cheio'} as Record<string, Nivel>)[fila?.nivel ?? ''];
  if (!fila || !nivel) return null;
  return {tipo: 'fila', nivel, texto: fila.texto || {calmo: 'Fila curta agora.', moderado: 'Fila média agora.', cheio: 'Fila grande agora.'}[nivel]};
}

export const NOME_NIVEL: Record<Nivel, string> = {calmo: 'Calmo', moderado: 'Movimento médio', cheio: 'Cheio'};
