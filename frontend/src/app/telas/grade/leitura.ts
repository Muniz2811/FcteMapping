/* Da leitura para a grade: o documento (histórico ou comprovante, lido pelo RAG do Grupo 09) e a importação
   pelo SIGAA gravam curso, grade, faltas e fluxo, e deixam aqui o que as telas seguintes mostram. */
import {CHAVES, gravar, ler} from '../../../shared/armazem.ts';
import {semAcento} from '../../../shared/texto.ts';
import {deduzirCurso} from '../../curso_do_documento.ts';
import {CURSOS} from '../../dados.ts';
import {CHAVE_FALTAS, juntarFrequenciaSigaa, type RegistroFaltas} from '../../faltas.ts';
import {CHAVE_ORIGEM_GRADE, CHAVE_SEMESTRE_GRADE, aulasDoComprovante, gravarGrade, juntarGrade, lerComprovante, lerGrade, turmasSemHorario, type AulaGrade, type ImportacaoSigaa} from '../../grade.ts';

/** O que a última leitura achou: o curso (para conferir no passo 2) e os avisos (na "Sua semana"). */
export const leitura: {curso: {nome: string; semestre: number; disciplinas: number} | null; avisos: string[]} = {curso: null, avisos: []};

const semSala = (aulas: AulaGrade[]) => {
  const nomes = [...new Set(aulas.filter((a) => !a.sala).map((a) => a.nome))];
  return nomes.length ? [`Não achei no mapa a sala de ${nomes.join(', ')}. Toque na aula para escolher.`] : [];
};

/** Fotos que não são PNG/JPEG (HEIC do iPhone, WebP) viram JPEG no próprio navegador. */
async function emJpegSePreciso(f: File): Promise<File> {
  if (f.type === 'application/pdf' || f.type === 'image/png' || f.type === 'image/jpeg') return f;
  if (!f.type.startsWith('image/')) return f;
  try {
    const img = await createImageBitmap(f);
    const escala = Math.min(1, 3000 / Math.max(img.width, img.height));
    const tela = document.createElement('canvas');
    tela.width = Math.round(img.width * escala); tela.height = Math.round(img.height * escala);
    tela.getContext('2d')!.drawImage(img, 0, 0, tela.width, tela.height);
    const blob = await new Promise<Blob | null>((ok) => tela.toBlob(ok, 'image/jpeg', .92));
    return blob ? new File([blob], 'grade.jpg', {type: 'image/jpeg'}) : f;
  } catch { return f; }
}

/** Lê o arquivo e grava o que achou. Devolve a próxima tela. */
export async function lerDocumento(arquivo: File, jaLida: boolean, sinal: AbortSignal): Promise<'grade/semana' | 'grade/curso'> {
  if (arquivo.size > 8 * 1024 * 1024) throw new Error('O arquivo passa de 8 MB. Mande um print ou o PDF do SIGAA.');
  const grade = await lerComprovante(await emJpegSePreciso(arquivo), sinal);
  const codigos = grade.turmas.map((t) => t.codigoComponente).filter(Boolean);
  if (!codigos.length) throw new Error('Não achei nenhuma disciplina nesse arquivo. Confira se é o histórico ou o comprovante de matrícula do SIGAA, ou preencha à mão.');
  const aulas = await aulasDoComprovante(grade);
  // Do histórico, as turmas de agora são as "matriculado"; do comprovante, todas.
  const agora = grade.turmas.filter((t) => t.encontros.length || /matric|cursando/i.test(t.situacaoOriginal || '')).map((t) => t.codigoComponente);
  leitura.curso = await deduzirCurso(codigos, agora).catch(() => null);
  if (leitura.curso) gravar(CHAVES.curso, {nome: leitura.curso.nome, semestre: leitura.curso.semestre});
  if (grade.semestre) gravar(CHAVE_SEMESTRE_GRADE, grade.semestre);
  if (aulas.length) gravarGrade(juntarGrade(lerGrade(), aulas));
  const semHora = turmasSemHorario(grade);
  leitura.avisos = aulas.length ? [
    `Li ${aulas.length === 1 ? '1 aula' : `${aulas.length} aulas`} do documento${grade.semestre ? ` de ${grade.semestre}` : ''}. Confira os horários e as salas.`,
    ...(semHora.length && semHora.length < 12 ? [`Sem horário no documento: ${semHora.join(', ')}.`] : []),
    ...semSala(aulas),
  ] : ['O documento não traz os horários das aulas (o histórico não tem). Adicione as aulas deste semestre aqui, ou mande também o comprovante de matrícula.'];
  // Quem só reenviou o comprovante pela "Sua semana" volta direto para ela.
  return jaLida && !leitura.curso ? 'grade/semana' : 'grade/curso';
}

const cursoDoApp = (nome: string | null) => (nome ? CURSOS.find((c) => semAcento(c) === semAcento(nome).trim()) || null : null);

/** Grava o que veio do SIGAA: curso (perfis), grade (grades), faltas e fluxo (preferencias). */
export async function aplicarImportacao(r: ImportacaoSigaa): Promise<string | null> {
  const aulas = await aulasDoComprovante(r.grade);
  const curso = cursoDoApp(r.perfil.curso);
  const anterior = ler<{semestre?: number} | null>(CHAVES.curso, null)?.semestre;
  const formado = Boolean(r.perfil.formado);
  // Sem semestre do SIGAA (e sem um já escolhido), a tela de curso pergunta: nada de "1º" inventado.
  const semestre = r.perfil.semestre || anterior || 0;
  const pct = r.perfil.integralizacao;
  if (curso) gravar(CHAVES.curso, {nome: curso, semestre: semestre || 1, ...(typeof pct === 'number' ? {integralizacao: pct} : {}), ...(formado ? {formado} : {})});
  leitura.curso = curso ? {nome: curso, semestre, disciplinas: r.grade.turmas.length} : null;
  if (r.grade.semestre) gravar(CHAVE_SEMESTRE_GRADE, r.grade.semestre);
  gravar(CHAVE_ORIGEM_GRADE, 'sigaa');
  if (aulas.length) gravarGrade(juntarGrade(lerGrade(), aulas));
  const freq = r.grade.turmas.filter((t) => t.frequencia).map((t) => ({codigo: t.codigoComponente, faltas: t.frequencia!.faltas, presencas: t.frequencia!.presencas}));
  if (freq.length) gravar(CHAVE_FALTAS, juntarFrequenciaSigaa(ler<RegistroFaltas>(CHAVE_FALTAS, {}), freq));
  if (r.fluxo?.aprovadas.length) {
    const atual = ler<{curriculo_id?: string; aprovadas?: string[]} | null>(CHAVES.fluxo, null);
    gravar(CHAVES.fluxo, {curriculo_id: atual?.curriculo_id || '', aprovadas: [...new Set([...(atual?.aprovadas || []), ...r.fluxo.aprovadas])].sort()});
  }
  leitura.avisos = [
    ...(curso ? [formado ? `${curso}: curso concluído, pelo SIGAA.` : `${curso}, ${semestre ? `${semestre}º semestre` : 'semestre a confirmar'}${typeof pct === 'number' ? `, ${pct}% do curso concluído` : ''}, pelo SIGAA. Dá pra corrigir no Perfil.`] : []),
    `Trouxe do SIGAA ${aulas.length === 1 ? '1 aula' : `${aulas.length} aulas`}${r.grade.semestre ? ` de ${r.grade.semestre}` : ''}${r.fluxo?.aprovadas.length ? `, ${r.fluxo.aprovadas.length} disciplinas cursadas para o Fluxo` : ''}${freq.length ? ' e as faltas lançadas' : ''}.${r.conectado ? ' Fica conectado até você fechar o navegador (no máximo 24 h).' : ' Já saí do SIGAA e sua senha não ficou guardada.'}`,
    ...r.grade.pendencias.map((p) => p.mensagem),
    ...semSala(aulas),
  ];
  return curso && (formado || semestre) ? curso : null;
}
