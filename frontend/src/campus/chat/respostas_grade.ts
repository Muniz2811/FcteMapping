/* Respostas do chat que saem da grade e das faltas guardadas no aparelho: próxima aula e onde ela é, o dia
   mais livre, faltas que ainda cabem, intervalos e se dá tempo de ir ao RU. Lógica pura (grade, registro e
   hora entram como parâmetro), testada no Node em tests/intencao_chat_node.mjs. Sem grade, a resposta diz
   como pôr a grade em vez de inventar. */
import type {Bloco, PlanoDia} from '../../app/dia.ts';
import {chaveDaAula, situacao, textoSituacao, type RegistroFaltas} from '../../app/faltas.ts';
import type {AulaGrade, Ocorrencia} from '../../app/grade.ts';
import {DIAS_LONGOS, minutosDe} from '../../shared/tempo.ts';
import {plural, semAcento} from '../../shared/texto.ts';
import type {Parte} from './tipos.ts';

type Acao = NonNullable<Parte['acoes']>[number];
const GRADE: Acao = {rotulo: 'Abrir minha grade', url: '/?tela=grade'};
const FALTAS: Acao = {rotulo: 'Ver minhas faltas', url: '/?tela=perfil/faltas'};

/** "8h", "9h50" */
export const horaFalada = (hhmm: string): string => { const m = minutosDe(hhmm); return `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`; };
/** "40 min", "2h10" */
const duracao = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}`);
const onde = (a: AulaGrade) => a.local || [a.predio.toUpperCase(), a.sala].filter(Boolean).join(', ') || 'local não informado na grade';
const diasDa = (a: AulaGrade) => a.dias.map((d) => DIAS_LONGOS[d]).join(', ');

/** As etapas do "De onde veio" de uma resposta montada no aparelho, sem IA. */
export function etapasLocais(o: string, base: string): NonNullable<Parte['estrategia']> {
  return [{etapa: 'Entendi o pedido', como: 'Regras do app, no seu aparelho', ia: false},
    {etapa: `Li ${o}`, como: base, ia: false}, {etapa: 'Resposta pronta', como: 'Montada pelo app, sem IA e sem servidor', ia: false}];
}

export const parteLocal = (resposta: string, acoes: Acao[], o: string, base: string): Parte =>
  ({grupo: 'assistente', rotulo: 'Kampi', encontrou_base: true, fontes: [], resposta, acoes, estrategia: etapasLocais(o, base)});

const semGrade = (): Parte => parteLocal('Ainda não tenho sua grade. Importa do SIGAA (ou do comprovante de matrícula) na tela da grade que eu passo a dizer suas aulas, salas e intervalos.',
  [GRADE], 'a grade', 'Nenhuma aula guardada neste aparelho');

/** Aulas citadas pelo nome ou código ("cálculo 1", "apc", "FGA0083"); vazio se a pergunta não cita nenhuma. */
export function aulasCitadas(grade: AulaGrade[], pergunta: string): AulaGrade[] {
  const t = ` ${semAcento(pergunta).replace(/[^a-z0-9 ]/g, ' ')} `;
  const numero = (s: string) => s.replace(/\b1\b/g, 'i').replace(/\b2\b/g, 'ii').replace(/\b3\b/g, 'iii');
  return grade.filter((a) => {
    const nome = semAcento(a.nome).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
    const sigla = nome.split(' ').filter((p) => p.length > 2 && !['de', 'da', 'do', 'dos', 'das', 'e'].includes(p)).map((p) => p[0]).join('');
    return (a.codigo && t.includes(` ${a.codigo.toLowerCase()} `)) || t.includes(` ${nome} `) || numero(t).includes(` ${numero(nome)} `)
      || (sigla.length >= 3 && t.includes(` ${sigla} `)) || (nome.split(' ')[0].length >= 6 && t.includes(` ${nome.split(' ')[0]} `));
  });
}

const acoesDaSala = (a: AulaGrade): Acao[] => (a.predio ? [{rotulo: 'Me leva lá', url: `/#rota=|${a.predio}${a.sala ? `/${a.sala}` : ''}`},
  {rotulo: `Ver ${a.sala || a.predio.toUpperCase()} no mapa`, url: `/#${a.predio}${a.sala ? `/${a.sala}` : ''}`}] : []);

/** "Que aula eu tenho agora?", "onde é a aula de cálculo?", "tô atrasado?", "quem é o professor de X?". */
export function respostaDaAula(grade: AulaGrade[], pergunta: string, agora: Date, proxima: (g: AulaGrade[], d: Date) => Ocorrencia | null): Parte {
  if (!grade.length) return semGrade();
  const t = semAcento(pergunta);
  const citadas = aulasCitadas(grade, pergunta);
  const professor = /\bprofessor/.test(t) ? ' O nome do professor não vem na grade: ele está na turma, no SIGAA.' : '';
  if (citadas.length) {
    const a = citadas[0];
    return parteLocal(`**${a.nome}** é na **${onde(a)}**, ${diasDa(a)}, das ${horaFalada(a.inicio)} às ${horaFalada(a.fim)}.${professor}`,
      [...acoesDaSala(a), GRADE], 'sua grade', `${plural(grade.length, 'aula guardada', 'aulas guardadas')} neste aparelho`);
  }
  const p = proxima(grade, agora);
  if (!p) return parteLocal(`Não achei aula na sua grade nos próximos 7 dias.${professor}`, [GRADE], 'sua grade', 'Nenhuma aula nos próximos 7 dias');
  const a = p.aula;
  const quando = p.faltaMin <= 0 ? `Agora você está em **${a.nome}**, até as ${horaFalada(a.fim)}`
    : p.hoje ? `Sua próxima aula é **${a.nome}**, hoje às ${horaFalada(a.inicio)} (daqui a ${duracao(p.faltaMin)})`
      : `Sua próxima aula é **${a.nome}**, ${p.dia === (agora.getDay() + 1) % 7 ? 'amanhã' : DIAS_LONGOS[p.dia]} às ${horaFalada(a.inicio)}`;
  const atraso = /atrasad/.test(t) ? (p.faltaMin <= 0 ? ' Já começou: corre!' : p.faltaMin <= 15 ? ' Ainda dá, mas vai andando.' : ' Relaxa, tem tempo.') : '';
  return parteLocal(`${quando}, na **${onde(a)}**.${atraso}${professor}`, [...acoesDaSala(a), GRADE], 'sua grade', `${plural(grade.length, 'aula guardada', 'aulas guardadas')} neste aparelho`);
}

/** "Que dia eu tô mais livre?", "quantas aulas tenho na semana?" */
export function respostaDiaLivre(grade: AulaGrade[]): Parte {
  if (!grade.length) return semGrade();
  const dias = [1, 2, 3, 4, 5].map((d) => {
    const aulas = grade.filter((a) => a.dias.includes(d));
    return {d, n: aulas.length, min: aulas.reduce((s, a) => s + Math.max(0, minutosDe(a.fim) - minutosDe(a.inicio)), 0)};
  });
  const total = dias.reduce((s, x) => s + x.n, 0);
  const livres = dias.filter((x) => !x.n).map((x) => DIAS_LONGOS[x.d]);
  const leve = [...dias].filter((x) => x.n).sort((a, b) => a.min - b.min)[0];
  const resumo = dias.filter((x) => x.n).map((x) => `${DIAS_LONGOS[x.d]} ${x.n}`).join(', ');
  const destaque = livres.length ? `Você não tem aula ${livres.length === 1 ? 'na' : 'em'} **${livres.join(', ')}**.`
    : `Seu dia mais leve é **${DIAS_LONGOS[leve.d]}**: ${plural(leve.n, 'aula', 'aulas')}, ${duracao(leve.min)} em sala.`;
  return parteLocal(`${destaque} Na semana são ${plural(total, 'aula', 'aulas')} (${resumo}).`, [GRADE], 'sua grade', `${plural(grade.length, 'turma', 'turmas')} neste aparelho`);
}

/** "Quantas faltas ainda posso ter (em cálculo)?". O limite da UnB é 25% dos encontros. */
export function respostaFaltas(grade: AulaGrade[], registro: RegistroFaltas, periodo: [string, string], pergunta: string): Parte {
  const regra = 'Na UnB reprova quem falta mais de 25% das aulas.';
  if (!grade.length) {
    return parteLocal(`${regra} Põe sua grade no app que eu conto, matéria por matéria, quantas ainda cabem.`, [GRADE], 'a grade', 'Nenhuma aula guardada neste aparelho');
  }
  const porChave = new Map<string, AulaGrade & {todos: number[]}>();
  for (const a of grade) {
    const k = chaveDaAula(a), ja = porChave.get(k);
    porChave.set(k, ja ? {...ja, todos: [...new Set([...ja.todos, ...a.dias])]} : {...a, todos: a.dias});
  }
  const citadas = new Set(aulasCitadas(grade, pergunta).map(chaveDaAula));
  const lista = [...porChave.values()].filter((a) => !citadas.size || citadas.has(chaveDaAula(a)))
    .map((a) => ({a, s: situacao(registro, {...a, dias: a.todos}, periodo)}))
    .sort((x, y) => x.s.restam - y.s.restam);
  const linhas = lista.slice(0, 6).map(({a, s}) => `- **${a.nome}**: ${textoSituacao(s)}${s.nivel === 'risco' || s.nivel === 'estourou' ? ' ⚠️' : ''}`);
  const marcadas = lista.some(({s}) => s.faltas || s.presencas);
  const aviso = marcadas ? '' : '\nAinda não tem falta marcada: toca em "Faltei" depois da aula, ou importa do SIGAA com as faltas.';
  return parteLocal(`${regra}\n${linhas.join('\n')}${aviso}`, [FALTAS], 'suas faltas', `Marcadas neste aparelho; encontros estimados de ${periodo[0]} a ${periodo[1]}`);
}

export const respostaImportarGrade = (): Parte => parteLocal(
  'Na tela da grade dá para: **entrar com o SIGAA** (traz as turmas e, se quiser, as faltas), **mandar o comprovante de matrícula** (print ou PDF) ou digitar aula por aula. Depois disso eu respondo próxima aula, sala e intervalos.',
  [{rotulo: 'Pôr minha grade', url: '/?tela=grade'}], 'como a grade entra no app', 'Tela da grade');

type Buraco = Extract<Bloco, {tipo: 'buraco'}>;

/** Intervalos do dia e, com `ru`, se dá para almoçar ou jantar no RU dentro deles (o plano vem de prepararDia). */
export function respostaIntervalos(plano: PlanoDia, ru: boolean): Parte {
  if (plano.semGrade) return semGrade();
  const quando = plano.rotulo;
  if (!plano.aulas) return parteLocal(`${quando[0].toUpperCase()}${quando.slice(1)} você não tem aula.`, [GRADE], 'sua grade', `Grade de ${plano.diaSemana}`);
  const buracos = plano.blocos.filter((b): b is Buraco => b.tipo === 'buraco');
  const comRu = buracos.map((b) => ({b, s: b.sugestoes.find((s) => s.tipo === 'ru')})).filter((x) => x.s);
  const base = `Grade de ${plano.diaSemana} e horários do RU`;
  const rota: Acao = {rotulo: 'Como chegar ao RU', url: '/#rota=|ru'};
  if (ru) {
    if (!comRu.length) {
      const motivo = buracos.length ? `seus intervalos ${quando} (${buracos.map((b) => `${horaFalada(b.inicio)}–${horaFalada(b.fim)}`).join(', ')}) não cruzam 35 min com o horário de refeição do RU`
        : `${quando} suas aulas são seguidas, sem intervalo`;
      return parteLocal(`Não dá folgado: ${motivo}. Uma cantina perto da sala é a saída.`, [{rotulo: 'Ver o RU', url: '/?tela=ru'}], 'sua grade e o RU', base);
    }
    const {b, s} = comRu[0];
    const pe = s!.minutos ? `, ${s!.minutos} min a pé` : '';
    return parteLocal(`Dá sim! ${quando[0].toUpperCase()}${quando.slice(1)} você tem ${duracao(b.minutos)} livres entre ${horaFalada(b.inicio)} e ${horaFalada(b.fim)}, e o **${s!.titulo}** é ${s!.detalhe.replace('–', ' às ')}${pe}.`,
      [rota, {rotulo: 'Ver o cardápio', url: '/?tela=ru'}], 'sua grade e o RU', base);
  }
  if (!buracos.length) return parteLocal(`${quando[0].toUpperCase()}${quando.slice(1)} suas ${plano.aulas} aulas são seguidas, sem intervalo.`, [GRADE], 'sua grade', `Grade de ${plano.diaSemana}`);
  const linhas = buracos.map((b) => `- **${horaFalada(b.inicio)} às ${horaFalada(b.fim)}** (${duracao(b.minutos)})${b.sugestoes[0] ? `: dá para ${b.sugestoes[0].titulo.toLowerCase()}` : ''}`);
  return parteLocal(`${quando[0].toUpperCase()}${quando.slice(1)} você tem ${plural(buracos.length, 'intervalo', 'intervalos')}; o maior é de ${duracao(plano.maiorBuraco)}.\n${linhas.join('\n')}`,
    comRu.length ? [rota, GRADE] : [GRADE], 'sua grade', base);
}
