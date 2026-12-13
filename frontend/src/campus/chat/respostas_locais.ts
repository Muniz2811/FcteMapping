/* O que o chat responde no próprio aparelho, sem mandar a pergunta ao servidor: o que depende da grade, das
   faltas, do fluxo marcado e da lista de eventos (campus/chat/intencao.ts diz qual é). Aqui só se buscam os
   dados; o texto sai das funções puras de respostas_grade.ts e respostas_eventos.ts. */
import {interpretarPedidoDia} from '../../app/dia.ts';
import {fonte} from '../../app/FonteDeDados.ts';
import {lerGrade, proximaAula} from '../../app/grade.ts';
import {salasVazias} from '../../app/ilha/lugares.ts';
import {lerEspera} from '../../app/ruEspera.ts';
import {periodoLetivo} from '../../app/salas_livres.ts';
import {guia} from '../../pets/guia.ts';
import {CHAVES, ler} from '../../shared/armazem.ts';
import {rumoGet, rumoPost, curriculoInicial, type CurriculoResumo, type Progresso} from '../../shared/rumo.ts';
import {dataISO, hhmm, minutoDoDia} from '../../shared/tempo.ts';
import {plural, semAcento} from '../../shared/texto.ts';
import {prepararDia} from '../dia_chat.ts';
import {intencaoLocal} from './intencao.ts';
import {respostaEventos, respostaInscricao} from './respostas_eventos.ts';
import {parteLocal, respostaDaAula, respostaDiaLivre, respostaFaltas, respostaImportarGrade, respostaIntervalos} from './respostas_grade.ts';
import type {Parte, Resposta} from './tipos.ts';

const minhaParte = (parte: Partial<Parte>): Resposta => ({partes: [{grupo: 'assistente', rotulo: guia().nome, encontrou_base: true, fontes: [], ...parte}]});
const so = (parte: Parte): Resposta => ({partes: [{...parte, rotulo: guia().nome}]});

/** "Tem aula agora na I10?": a sala citada está sem turma no SIGAA? (A lista de salas livres é do consultar.ts.) */
async function respostaDaSala(codigo: RegExpMatchArray): Promise<Resposta> {
  const todas = (await salasVazias(dataISO(), minutoDoDia()).catch(() => null))?.filter((x) => x.lugar) || null;
  const etapas = parteLocal('', [], 'a oferta de turmas do SIGAA', 'Salas da UAC sem turma neste horário').estrategia;
  const nome = `${codigo[1].toUpperCase()}${codigo[2]}`;
  if (!todas) return minhaParte({estrategia: etapas, resposta: `Hoje não tem oferta de turmas para comparar (fora do semestre ou domingo): a ${nome} deve estar sem aula.`});
  const sala = todas.find((x) => semAcento(x.nome).replace(/[^a-z0-9]/g, '') === `${codigo[1]}${codigo[2]}`);
  return minhaParte({estrategia: etapas, resposta: sala ? `A **${sala.nome}** está sem turma agora (${sala.ate === null ? 'pelo resto do dia' : `até ${hhmm(sala.ate)}`}), pelo SIGAA. Pode estar trancada, mas vale tentar.`
    : `A ${nome} tem turma agora pelo SIGAA (ou não é sala de aula da UAC). Pergunta "tem sala livre agora?" que eu listo as vazias.`,
  acoes: sala?.lugar ? [{url: `/#${sala.lugar.predio}/${sala.lugar.sala}`, rotulo: `Ver ${sala.nome} no mapa`}] : []});
}

/** Intervalos de hoje (ou do dia citado), e se cabe o RU neles. */
async function respostaDosIntervalos(pergunta: string, ru: boolean): Promise<Resposta> {
  const pedido = interpretarPedidoDia(`meu dia ${pergunta}`)!;
  return so(respostaIntervalos(await prepararDia(pedido), ru));
}

/** "Quanto falta pra formar?", "o que posso pegar agora?": o progresso do RUmo com o que a pessoa marcou no Fluxo. */
async function respostaDoFluxo(): Promise<Resposta> {
  const marcado = ler<{curriculo_id?: string; aprovadas?: string[]} | null>(CHAVES.fluxo, null);
  const aprovadas = marcado?.aprovadas || [];
  const fluxo = {rotulo: 'Abrir meu fluxo', url: '/?tela=fluxo'};
  if (!aprovadas.length) {
    return so(parteLocal('Ainda não sei o que você já cursou: marca as disciplinas aprovadas no seu Fluxo que eu digo quanto falta, o que já está liberado e o que cada uma destrava.',
      [fluxo], 'seu fluxo', 'Nenhuma disciplina marcada neste aparelho'));
  }
  try {
    const curriculos = (await rumoGet<{curriculos: CurriculoResumo[]}>('grafo')).curriculos || [];
    const curriculo_id = curriculoInicial(curriculos, marcado?.curriculo_id || '');
    const cursando = [...new Set(lerGrade().map((a) => a.codigo).filter(Boolean) as string[])];
    const p = await rumoPost<Progresso>('grafo/progresso', {curriculo_id, aprovadas, cursando});
    const r = p.resumo, liberadas = p.liberadas_confirmadas.slice(0, 6).map((n) => n.nome);
    const texto = `Você marcou **${r.concluidas} de ${r.total_disciplinas_matriz}** disciplinas da matriz (${Math.round(r.percentual_disciplinas)}%), `
      + `${r.creditos_concluidos} de ${r.creditos_matriz} créditos. Faltam ${plural(r.total_disciplinas_matriz - r.concluidas, 'disciplina', 'disciplinas')}`
      + `${r.cursando ? `, ${r.cursando} em curso` : ''}.${liberadas.length ? `\nJá liberadas para você: ${liberadas.join(', ')}.` : ''}`;
    return so({...parteLocal(texto, [fluxo], 'seu fluxo e o currículo do RUmo', `${aprovadas.length} marcadas neste aparelho; grafo de pré-requisitos do RUmo`), grupo: 'grupo04'});
  } catch {
    return so(parteLocal(`Você marcou ${plural(aprovadas.length, 'disciplina cursada', 'disciplinas cursadas')}, mas o RUmo não respondeu agora para eu cruzar com o currículo. O Fluxo mostra o que já está liberado.`,
      [fluxo], 'seu fluxo', 'RUmo fora do ar'));
  }
}

/** "O RU tá cheio?": a espera estimada (backend/ru_espera.py, turmas do SIGAA e quem avisou no app). */
async function respostaDaFila(): Promise<Resposta> {
  const e = await lerEspera(null);
  const ver = {rotulo: 'Ver a fila no RU', url: '/?tela=ru'};
  const base = 'Estimativa pelas turmas do SIGAA que saem perto do RU e por quem avisou no app';
  if (!e) return so(parteLocal('Não consegui ler a estimativa da fila agora. A tela do RU mostra quando voltar.', [ver], 'a fila do RU', base));
  if (!e.aberto) {
    const prox = e.previsao.find((x) => x.espera !== null);
    return so(parteLocal(`O RU está fechado agora${prox ? `; quando abrir, por volta das ${prox.hora}, a espera prevista é de ${prox.espera} min` : ''}.`, [ver], 'a fila do RU', base));
  }
  const melhor = [...e.previsao].filter((x) => x.espera !== null).sort((a, b) => (a.espera as number) - (b.espera as number))[0];
  const pico = e.pico?.espera ? ` O pico é por volta das ${e.pico.hora} (${e.pico.espera} min).` : '';
  return so(parteLocal(`No ${e.refeicao} a espera agora é de uns **${e.espera ?? '?'} min**.${pico}${melhor ? ` Menor fila prevista: às ${melhor.hora} (${melhor.espera} min).` : ''}`,
    [ver, {rotulo: 'Como chegar ao RU', url: '/#rota=|ru'}], 'a fila do RU', base));
}

/** A resposta que o app monta sozinho, ou null (a pergunta vai ao /api/chat). */
export function respostaLocal(pergunta: string, agora = new Date()): Promise<Resposta> | null {
  const intencao = intencaoLocal(pergunta);
  const grade = () => lerGrade();
  switch (intencao) {
    case 'cartaz': return Promise.resolve(so(parteLocal('Para divulgar, tira uma foto do cartaz: eu leio título, data e local, você confere e o evento entra na lista de todo mundo.',
      [{rotulo: 'Publicar um cartaz', url: '/?tela=eventos/cartaz'}], 'como publicar', 'Tela de eventos')));
    // "seu dia" e a lista de salas livres seguem em consultar.ts; aqui só a sala citada pelo código
    case 'sala_livre': { const c = semAcento(pergunta).match(/\bsala ([a-z]{1,2}) ?-?(\d{1,3})\b/); return c ? respostaDaSala(c) : null; }
    case 'importar_grade': return Promise.resolve(so(respostaImportarGrade()));
    case 'aula_agora': return Promise.resolve(so(respostaDaAula(grade(), pergunta, agora, proximaAula)));
    case 'dia_livre': return Promise.resolve(so(respostaDiaLivre(grade())));
    case 'faltas': return periodoLetivo().then((periodo) => so(respostaFaltas(grade(), ler(CHAVES.faltas, {}), periodo, pergunta)));
    case 'intervalo': return respostaDosIntervalos(pergunta, false);
    case 'ru_entre_aulas': return respostaDosIntervalos(pergunta, true);
    case 'eventos': return fonte.eventos.listar().catch(() => []).then((l) => so(respostaEventos(l, pergunta, agora, ler<string[]>(CHAVES.eventosVou, []))));
    case 'eventos_inscricao': return fonte.eventos.listar().catch(() => []).then((l) => so(respostaInscricao(l, agora)));
    case 'fluxo_progresso': return respostaDoFluxo();
    case 'ru_fila': return respostaDaFila();
    default: return null;
  }
}
