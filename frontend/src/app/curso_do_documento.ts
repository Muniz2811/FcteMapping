/* Curso e semestre a partir do histórico ou do comprovante do SIGAA (08/12).
   O leitor do documento (grade.ts: lerComprovante) devolve os códigos das disciplinas. Aqui eles
   são cruzados com os fluxogramas dos cursos do RUmo (GET /grafo, sem LLM): o curso é o
   currículo com mais disciplinas próprias em comum (as do ciclo básico, comuns a todos, não
   decidem), e o semestre é o meio dos semestres em que essas disciplinas ficam no fluxograma.
   É uma sugestão: a pessoa confere e corrige na tela seguinte. */
import {CURSOS} from './dados.ts';
import {rumoGet, type CurriculoResumo, type GrafoCompleto} from '../shared/rumo.ts';

export interface CursoDeduzido {nome: string; semestre: number; disciplinas: number}

const normal = (t: string) => (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Nome do curso como o app usa (CURSOS), a partir do nome do currículo do RUmo. */
function nomeDoCurso(curso: string): string {
  const n = normal(curso);
  return CURSOS.find((c) => n.includes(normal(c).replace('engenharia ', '')) || normal(c) === n) || curso;
}

/**
 * @param codigos todos os códigos do documento (histórico: cursadas e em curso)
 * @param cursando códigos das turmas do semestre atual (comprovante, ou "matriculado" no histórico)
 */
export async function deduzirCurso(codigos: string[], cursando: string[] = []): Promise<CursoDeduzido | null> {
  const todos = [...new Set(codigos.map((c) => c.toUpperCase()))];
  if (!todos.length) return null;
  const {curriculos} = await rumoGet<{curriculos: CurriculoResumo[]}>('grafo');
  // um currículo por curso: o vigente (ou o mais recente)
  const porCurso = new Map<string, CurriculoResumo>();
  for (const c of curriculos || []) {
    const atual = porCurso.get(c.curso);
    if (!atual || (c.vigencia.ativa && !atual.vigencia.ativa)) porCurso.set(c.curso, c);
  }
  const grafos = (await Promise.all([...porCurso.values()].map((c) => rumoGet<GrafoCompleto>('grafo', {curriculo_id: c.curriculo_id}).catch(() => null))))
    .filter((g): g is GrafoCompleto => Boolean(g));
  if (!grafos.length) return null;
  // em quantos cursos cada código aparece: o que está em todos (ciclo básico) não desempata
  const presenca = new Map<string, number>();
  for (const g of grafos) for (const n of new Set(g.nos.map((x) => x.codigo))) presenca.set(n, (presenca.get(n) || 0) + 1);
  let melhor: {g: GrafoCompleto; proprias: number; comuns: number} | null = null;
  for (const g of grafos) {
    const nos = new Set(g.nos.map((x) => x.codigo));
    const comuns = todos.filter((c) => nos.has(c));
    const proprias = comuns.filter((c) => (presenca.get(c) || 0) < grafos.length).length;
    if (!melhor || proprias > melhor.proprias || (proprias === melhor.proprias && comuns.length > melhor.comuns)) melhor = {g, proprias, comuns: comuns.length};
  }
  if (!melhor || !melhor.comuns) return null;
  // semestre: mediana dos semestres do fluxograma das disciplinas de agora (senão, de todas,
  // puxando para cima: no histórico, as últimas cursadas dizem mais que as primeiras)
  const semestreDe = new Map(melhor.g.nos.map((n) => [n.codigo, n.semestre || 0]));
  const agora = cursando.map((c) => semestreDe.get(c.toUpperCase()) || 0).filter(Boolean).sort((a, b) => a - b);
  const historico = todos.map((c) => semestreDe.get(c) || 0).filter(Boolean).sort((a, b) => a - b);
  const base = agora.length ? agora : historico;
  const k = agora.length ? .5 : .85;
  const estimado = base.length ? base[Math.min(base.length - 1, Math.floor(base.length * k))] : 1;
  return {nome: nomeDoCurso(melhor.g.curso), semestre: Math.max(1, Math.min(20, estimado)), disciplinas: melhor.comuns};
}
