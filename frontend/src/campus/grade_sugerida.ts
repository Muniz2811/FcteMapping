/* "O que eu pego semestre que vem?": monta a grade do próximo semestre supondo aprovação em tudo que a pessoa
   cursa agora. Lógica pura (sem rede, sem tela), testada em tests/test_grade_sugerida.py. Quem busca os dados
   (fluxo do RUmo, oferta do SIGAA) é campus/proximo_semestre.ts.

   Critérios, nesta ordem de peso:
   1. Destravar o curso: a disciplina que abre mais disciplinas depois dela (direta e indiretamente), gargalo ou
      caminho crítico do fluxograma, vem primeiro. Atrasar uma delas atrasa a formatura.
   2. Não ficar para trás: disciplinas do semestre mais antigo ainda pendente no fluxo vêm antes das mais adiantadas.
   3. Combinar entre si: co-requisitos entram juntos (ou nenhum dos dois).
   4. Caber na semana: turmas sem choque de horário e carga perto da média de créditos por semestre do currículo.
   5. Semana boa de viver: menos dias indo ao campus (o Gama é longe), poucos buracos entre aulas, sem dia pesado
      demais, sem trocar de prédio no intervalo de 10 minutos, e evitando sábado e noite.
   Liberada "com dúvida" (o RUmo não tem certeza do pré-requisito) entra com peso menor e o aviso de conferir. */
import {DIAS, hhmm} from '../shared/tempo.ts';
import {plural} from '../shared/texto.ts';

export interface DisciplinaDoFluxo {codigo: string; nome: string; creditos: number; semestre: number | null}
export interface Requisito {origem: string; destino: string; relacao?: string; alternativas?: string[]}
/** Uma turma da oferta, já ligada à disciplina do currículo (`disciplina`; o código da oferta pode ser o novo). */
export interface TurmaOfertada {
  disciplina: string; codigo: string; turma: string;
  /** [dia, início, fim] em minutos; dia 1 = segunda */
  encontros: [number, number, number][];
  salas: string[];
  /** prédio de cada sala, quando conhecido ("uac"); null: não sei onde fica */
  predios: (string | null)[];
  docentes?: string[];
}

/** Tudo o que a montagem usa. Só dados (vai junto da resposta guardada na conversa, para trocar turma depois). */
export interface EntradaDaGrade {
  disciplinas: DisciplinaDoFluxo[];
  requisitos: Requisito[];
  /** Códigos que dá para cursar no próximo semestre, supondo aprovação no que cursa agora. */
  liberadas: string[];
  /** Liberadas em que o RUmo tem dúvida do pré-requisito: entram com aviso. */
  incertas: string[];
  /** As que passam a ser liberadas só se passar no que cursa agora. */
  novas: string[];
  gargalos: string[];
  caminhoCritico: string[];
  turmas: TurmaOfertada[];
  /** Teto de créditos; sem ele, a média por semestre do currículo. */
  limiteCreditos?: number;
}

export interface EscolhaDaGrade {
  codigo: string; nome: string; creditos: number; semestre: number | null;
  turma: TurmaOfertada;
  /** Por que entrou, em frases curtas, da mais forte para a mais fraca. */
  motivos: string[];
  /** Por que esta turma. */
  porQueTurma: string;
  incerta: boolean;
}
export interface DeFora {codigo: string; nome: string; motivo: string}
export interface GradeSugerida {
  escolhas: EscolhaDaGrade[];
  creditos: number; limite: number;
  /** liberadas que ficaram de fora, com o motivo */
  deFora: DeFora[];
  /** liberadas sem turma na oferta */
  semTurma: DeFora[];
  dias: number[];
  buracoMin: number; trocasDePredio: number; maisPesado: {dia: number; minutos: number} | null;
}

const INTERVALO = 20;   // até 20 min entre aulas é o intervalo normal, não buraco
const MAX_DISCIPLINAS = 7, MAX_CANDIDATAS = 14, ORCAMENTO = 250_000;
/** TCC e estágio pedem carga mínima de créditos, que o grafo não traz: não entram sozinhos na sugestão. */
const PEDE_CARGA = /trabalho de conclus|\btcc\b|est[aá]gio/i;
const sugerivel = (d: DisciplinaDoFluxo | undefined) => Boolean(d && !PEDE_CARGA.test(d.nome));

/* ---------- prioridade (o que cada disciplina vale no fluxo) ---------- */

/** Quem depende de quem: origem -> destinos (pré-requisito e cada alternativa de um "OU"). */
function sucessores(e: EntradaDaGrade): Map<string, Set<string>> {
  const m = new Map<string, Set<string>>();
  for (const r of e.requisitos) {
    if (r.relacao && r.relacao !== 'pre_requisito') continue;
    for (const o of [r.origem, ...(r.alternativas || [])]) {
      if (!m.has(o)) m.set(o, new Set());
      m.get(o)!.add(r.destino);
    }
  }
  return m;
}

function descendentes(codigo: string, suc: Map<string, Set<string>>): Set<string> {
  const vistos = new Set<string>(), fila = [codigo];
  while (fila.length) for (const d of suc.get(fila.pop()!) || []) if (!vistos.has(d)) { vistos.add(d); fila.push(d); }
  return vistos;
}

/** Co-requisitos: os pares que vão juntos (a -> b e b -> a). */
function correquisitos(e: EntradaDaGrade): Map<string, string[]> {
  const m = new Map<string, string[]>();
  for (const r of e.requisitos) {
    if (!r.relacao || !/^co.?requisito$/.test(r.relacao)) continue;
    m.set(r.origem, [...(m.get(r.origem) || []), r.destino]);
    m.set(r.destino, [...(m.get(r.destino) || []), r.origem]);
  }
  return m;
}

interface Analise {
  porCodigo: Map<string, DisciplinaDoFluxo>; peso: Map<string, number>; diretos: Map<string, string[]>; total: Map<string, number>;
  semBase: number | null; corr: Map<string, string[]>; limite: number;
}

/** A média de créditos por semestre do currículo, entre 16 e 30: carga cheia, sem passar do que o curso prevê. */
function limitePadrao(e: EntradaDaGrade): number {
  const porSem = new Map<number, number>();
  for (const d of e.disciplinas) if (d.semestre) porSem.set(d.semestre, (porSem.get(d.semestre) || 0) + d.creditos);
  if (!porSem.size) return 24;
  const media = [...porSem.values()].reduce((a, b) => a + b, 0) / porSem.size;
  return Math.max(16, Math.min(30, Math.round(media)));
}

function analisar(e: EntradaDaGrade): Analise {
  const porCodigo = new Map(e.disciplinas.map((d) => [d.codigo, d]));
  const suc = sucessores(e), corr = correquisitos(e);
  const sems = e.liberadas.map((c) => porCodigo.get(c)?.semestre).filter((s): s is number => typeof s === 'number' && s > 0);
  const semBase = sems.length ? Math.min(...sems) : null;
  const criticos = new Set([...e.gargalos, ...e.caminhoCritico]), incertas = new Set(e.incertas);
  const peso = new Map<string, number>(), diretos = new Map<string, string[]>(), total = new Map<string, number>();
  for (const c of e.liberadas) {
    const d = porCodigo.get(c);
    if (!d) continue;
    const dir = [...(suc.get(c) || [])], tot = descendentes(c, suc).size;
    const atraso = semBase && d.semestre ? Math.max(0, 4 - (d.semestre - semBase)) : 0;
    peso.set(c, 10 + 3 * tot + 2 * dir.length + (criticos.has(c) ? 5 : 0) + atraso - (incertas.has(c) ? 4 : 0));
    diretos.set(c, dir);
    total.set(c, tot);
  }
  return {porCodigo, peso, diretos, total, semBase, corr, limite: e.limiteCreditos || limitePadrao(e)};
}

/* ---------- a semana (choque, buracos, prédios) ---------- */

const chocam = (a: TurmaOfertada, b: TurmaOfertada) =>
  a.encontros.some(([d, i, f]) => b.encontros.some(([d2, i2, f2]) => d === d2 && i < f2 && i2 < f));

interface Bloco {ini: number; fim: number; predio: string | null}
function porDia(turmas: TurmaOfertada[]): Map<number, Bloco[]> {
  const m = new Map<number, Bloco[]>();
  for (const t of turmas) {
    const predio = t.predios.find(Boolean) || null;
    for (const [d, ini, fim] of t.encontros) m.set(d, [...(m.get(d) || []), {ini, fim, predio}]);
  }
  for (const l of m.values()) l.sort((a, b) => a.ini - b.ini);
  return m;
}

interface Semana {dias: number[]; buracoMin: number; trocas: number; maisPesado: {dia: number; minutos: number} | null; penalidade: number}
function medirSemana(turmas: TurmaOfertada[]): Semana {
  const dias = porDia(turmas);
  let buraco = 0, trocas = 0, pen = 0, maisPesado: Semana['maisPesado'] = null;
  for (const [dia, blocos] of dias) {
    const minutos = blocos.reduce((s, b) => s + b.fim - b.ini, 0);
    if (!maisPesado || minutos > maisPesado.minutos) maisPesado = {dia, minutos};
    pen += 1.5 + Math.max(0, minutos - 360) * 0.012;             // cada ida ao campus; dia com mais de 6 h de aula
    if (dia === 6) pen += 2 * blocos.length;                      // sábado
    pen += blocos.filter((b) => b.fim > 19 * 60).length * 0.6;    // aula à noite
    for (let i = 1; i < blocos.length; i++) {
      const vao = blocos[i].ini - blocos[i - 1].fim;
      if (vao > INTERVALO) buraco += vao;
      else if (blocos[i].predio && blocos[i - 1].predio && blocos[i].predio !== blocos[i - 1].predio) trocas++;
    }
  }
  pen += buraco * 0.015 + trocas * 1.5;
  return {dias: [...dias.keys()].sort(), buracoMin: buraco, trocas, maisPesado, penalidade: pen};
}

/* ---------- busca da melhor combinação ---------- */

interface Escolhida {codigo: string; turma: TurmaOfertada}

function turmasDe(e: EntradaDaGrade, codigo: string): TurmaOfertada[] {
  return e.turmas.filter((t) => t.disciplina === codigo && t.encontros.length);
}

/** Co-requisito liberado que ficou de fora quebra a regra: vão os dois ou nenhum. */
function corrOk(a: Analise, e: EntradaDaGrade, escolhidas: Escolhida[]): boolean {
  const tem = new Set(escolhidas.map((x) => x.codigo)), liberadas = new Set(e.liberadas);
  return escolhidas.every((x) => (a.corr.get(x.codigo) || []).every((c) => tem.has(c) || !liberadas.has(c)));
}

function pontuar(a: Analise, escolhidas: Escolhida[]): number {
  const valor = escolhidas.reduce((s, x) => s + (a.peso.get(x.codigo) || 0), 0);
  return valor - medirSemana(escolhidas.map((x) => x.turma)).penalidade;
}

function buscar(e: EntradaDaGrade, a: Analise): Escolhida[] {
  const candidatas = e.liberadas.filter((c) => sugerivel(a.porCodigo.get(c)) && turmasDe(e, c).length)
    .sort((x, y) => (a.peso.get(y) || 0) - (a.peso.get(x) || 0) || x.localeCompare(y)).slice(0, MAX_CANDIDATAS);
  const resto = candidatas.map((_, i) => candidatas.slice(i).reduce((s, c) => s + (a.peso.get(c) || 0), 0));
  let melhor: Escolhida[] = [], melhorPontos = -Infinity, passos = 0;
  const atual: Escolhida[] = [];
  const andar = (i: number, creditos: number, valor: number) => {
    if (++passos > ORCAMENTO) return;
    if (i === candidatas.length || atual.length === MAX_DISCIPLINAS) {
      if (!corrOk(a, e, atual)) return;
      const p = pontuar(a, atual);
      if (p > melhorPontos) { melhorPontos = p; melhor = [...atual]; }
      return;
    }
    if (valor + resto[i] <= melhorPontos) return;   // nem pegando todas as que faltam passa da melhor
    const c = candidatas[i], d = a.porCodigo.get(c)!;
    if (creditos + d.creditos <= a.limite) {
      // turmas que deixam a semana melhor primeiro: a primeira folha já é boa e poda o resto
      const cabem = turmasDe(e, c).filter((t) => atual.every((x) => !chocam(x.turma, t)))
        .map((t) => ({t, p: medirSemana([...atual.map((x) => x.turma), t]).penalidade})).sort((x, y) => x.p - y.p);
      for (const {t} of cabem) {
        atual.push({codigo: c, turma: t});
        andar(i + 1, creditos + d.creditos, valor + (a.peso.get(c) || 0));
        atual.pop();
      }
    }
    andar(i + 1, creditos, valor);
  };
  andar(0, 0, 0);
  return melhor;
}

/* ---------- explicar ---------- */

const juntarNomes = (nomes: string[], max = 3): string => {
  const l = nomes.slice(0, max), resto = nomes.length - l.length;
  if (resto > 0) return `${l.join(', ')} e mais ${resto}`;
  return l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l.at(-1)}` : l[0] || '';
};

/** "Seg e Qua 16:00–17:50"; horários diferentes por dia vão separados. */
export function horarioDaTurma(t: TurmaOfertada): string {
  const porHora = new Map<string, number[]>();
  for (const [d, i, f] of t.encontros) { const k = `${hhmm(i, true)}–${hhmm(f, true)}`; porHora.set(k, [...(porHora.get(k) || []), d]); }
  return [...porHora].map(([h, ds]) => `${juntarNomes([...new Set(ds)].sort().map((d) => DIAS[d]), 6)} ${h}`).join('; ');
}

function motivosDe(a: Analise, e: EntradaDaGrade, codigo: string, escolhidas: Set<string>): string[] {
  const d = a.porCodigo.get(codigo)!, m: string[] = [];
  const nomes = (a.diretos.get(codigo) || []).map((c) => a.porCodigo.get(c)?.nome || c);
  const total = a.total.get(codigo) || 0;
  if (nomes.length) m.push(`Destrava ${juntarNomes(nomes)}${total > nomes.length ? `, e abre caminho para ${plural(total, 'disciplina', 'disciplinas')} no total` : ''}`);
  if (e.gargalos.includes(codigo)) m.push('É gargalo do fluxograma: muita coisa depende dela');
  else if (e.caminhoCritico.includes(codigo)) m.push('Está no caminho crítico: atrasar ela atrasa a formatura');
  if (a.semBase && d.semestre === a.semBase) m.push(`É do ${d.semestre}º semestre, o mais antigo que você tem pendente`);
  const juntas = (a.corr.get(codigo) || []).filter((c) => escolhidas.has(c)).map((c) => a.porCodigo.get(c)?.nome || c);
  if (juntas.length) m.push(`Co-requisito de ${juntarNomes(juntas)}: entram juntas`);
  if (e.novas.includes(codigo)) m.push('Fica liberada quando você passar no que cursa agora');
  if (e.incertas.includes(codigo)) m.push('Confirme o pré-requisito no SIGAA: o fluxo não tem certeza dele');
  if (!m.length) m.push(d.semestre ? `Do ${d.semestre}º semestre e cabe na sua semana` : 'Cabe na sua semana');
  return m;
}

function porQueTurma(e: EntradaDaGrade, escolhidas: Escolhida[], x: Escolhida): string {
  const outras = escolhidas.filter((y) => y !== x).map((y) => y.turma);
  const todas = turmasDe(e, x.codigo);
  const cabem = todas.filter((t) => t !== x.turma && outras.every((o) => !chocam(o, t)));
  const onde = x.turma.salas.length ? `, ${x.turma.salas.join('/')}` : '';
  const base = `Turma ${x.turma.turma}: ${horarioDaTurma(x.turma)}${onde}`;
  if (todas.length === 1) return `${base}. É a única turma ofertada`;
  if (!cabem.length) return `${base}. As outras turmas chocam com o resto da grade`;
  return `${base}. Sem choque e deixa a semana mais enxuta que ${cabem.length === 1 ? 'a outra opção' : `as outras ${cabem.length} opções`}`;
}

function motivoDeFora(a: Analise, e: EntradaDaGrade, codigo: string, escolhidas: Escolhida[], creditos: number): string {
  const d = a.porCodigo.get(codigo)!;
  if (!sugerivel(d)) return 'Pede uma carga mínima de créditos: confira no SIGAA se você já pode';
  const turmas = turmasDe(e, codigo);
  const livres = turmas.filter((t) => escolhidas.every((x) => !chocam(x.turma, t)));
  if (!livres.length) {
    const com = [...new Set(turmas.flatMap((t) => escolhidas.filter((x) => chocam(x.turma, t)).map((x) => a.porCodigo.get(x.codigo)?.nome || x.codigo)))];
    return `Todas as turmas chocam com ${juntarNomes(com)}`;
  }
  if (creditos + d.creditos > a.limite) return `Passaria de ${a.limite} créditos`;
  if (escolhidas.length >= MAX_DISCIPLINAS) return `A grade já tem ${MAX_DISCIPLINAS} disciplinas`;
  return 'Vale menos agora: as escolhidas destravam mais';
}

/** Mede e explica uma combinação (a escolhida pela busca ou a que a pessoa ajustou trocando turma). */
function descrever(e: EntradaDaGrade, a: Analise, escolhidas: Escolhida[]): GradeSugerida {
  const ordem = [...escolhidas].sort((x, y) => (a.peso.get(y.codigo) || 0) - (a.peso.get(x.codigo) || 0));
  const tem = new Set(ordem.map((x) => x.codigo));
  const creditos = ordem.reduce((s, x) => s + a.porCodigo.get(x.codigo)!.creditos, 0);
  const sem = medirSemana(ordem.map((x) => x.turma));
  const liberadas = e.liberadas.filter((c) => a.porCodigo.has(c) && !tem.has(c))
    .sort((x, y) => (a.peso.get(y) || 0) - (a.peso.get(x) || 0));
  const nome = (c: string) => a.porCodigo.get(c)!.nome;
  return {
    escolhas: ordem.map((x) => {
      const d = a.porCodigo.get(x.codigo)!;
      return {codigo: d.codigo, nome: d.nome, creditos: d.creditos, semestre: d.semestre, turma: x.turma,
        motivos: motivosDe(a, e, x.codigo, tem), porQueTurma: porQueTurma(e, ordem, x), incerta: e.incertas.includes(x.codigo)};
    }),
    creditos, limite: a.limite,
    deFora: liberadas.filter((c) => turmasDe(e, c).length).map((c) => ({codigo: c, nome: nome(c), motivo: motivoDeFora(a, e, c, ordem, creditos)})),
    semTurma: liberadas.filter((c) => !turmasDe(e, c).length).map((c) => ({codigo: c, nome: nome(c),
      motivo: sugerivel(a.porCodigo.get(c)) ? 'Sem turma na oferta que eu tenho' : 'Pede carga mínima de créditos e não tem turma na oferta'})),
    dias: sem.dias, buracoMin: sem.buracoMin, trocasDePredio: sem.trocas, maisPesado: sem.maisPesado,
  };
}

/** A grade recomendada para o próximo semestre. */
export function montarGrade(e: EntradaDaGrade): GradeSugerida {
  const a = analisar(e);
  return descrever(e, a, buscar(e, a));
}

/** Turmas da disciplina que cabem no resto da grade (para "trocar turma"); a atual vem marcada. */
export function outrasTurmas(e: EntradaDaGrade, g: GradeSugerida, codigo: string): TurmaOfertada[] {
  const resto = g.escolhas.filter((x) => x.codigo !== codigo).map((x) => x.turma);
  return turmasDe(e, codigo).filter((t) => resto.every((o) => !chocam(o, t)));
}

/** A mesma grade com outra turma numa disciplina (a turma tem de caber no resto). */
export function trocarTurma(e: EntradaDaGrade, g: GradeSugerida, codigo: string, turma: string): GradeSugerida {
  const nova = outrasTurmas(e, g, codigo).find((t) => t.turma === turma);
  if (!nova) return g;
  const escolhidas = g.escolhas.map((x) => ({codigo: x.codigo, turma: x.codigo === codigo ? nova : x.turma}));
  return descrever(e, analisar(e), escolhidas);
}

/** A fala do guia: a suposição sempre na frente, depois o que deu e o porquê do topo da lista. */
export function falaDaGrade(g: GradeSugerida, totalLiberadas: number, semestre: string): string {
  const sup = 'Considerando que você passe em tudo que cursa agora';
  if (!totalLiberadas) return `${sup}, não achei disciplina liberada para ${semestre}. Confira no fluxo se marcou o que já cursou.`;
  if (!g.escolhas.length) return `${sup}, você pode cursar ${plural(totalLiberadas, 'disciplina', 'disciplinas')} em ${semestre}, mas nenhuma tem turma na oferta que eu tenho. Confira a oferta no SIGAA quando sair.`;
  const topo = g.escolhas[0];
  const semana = [plural(g.dias.length, 'dia', 'dias') + ' no campus', g.buracoMin ? `${hhmm(g.buracoMin)} h de buraco na semana` : 'sem buraco entre aulas'];
  return `${sup}, você pode cursar ${plural(totalLiberadas, 'disciplina', 'disciplinas')} em ${semestre}. ` +
    `Montei uma grade com ${plural(g.escolhas.length, 'disciplina', 'disciplinas')} (${g.creditos} créditos), sem choque de horário: ${semana.join(' e ')}. ` +
    `Pus **${topo.nome}** na frente: ${topo.motivos[0].charAt(0).toLowerCase()}${topo.motivos[0].slice(1)}.`;
}
