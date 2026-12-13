/* De onde vem cada resposta. Três pedidos o app resolve sem IA (cartaz, sala livre agora e "como vai ser meu
   dia"); o resto vai ao orquestrador (/api/chat), com as últimas perguntas de contexto. */
import {interpretarPedidoDia, type PlanoDia} from '../../app/dia.ts';
import {salasVazias} from '../../app/ilha/lugares.ts';
import {guia} from '../../pets/guia.ts';
import {ErroDeApi, conversar} from '../../shared/api.ts';
import {CHAVES, ler, sessao} from '../../shared/armazem.ts';
import {dataISO, hhmm, minutoDoDia} from '../../shared/tempo.ts';
import {semAcento} from '../../shared/texto.ts';
import {prepararDia} from '../dia_chat.ts';
import {resolverNavegacao, type EscolhasNavegacao} from '../navegacao_chat.ts';
import type {Parte, Resposta, Turno} from './tipos.ts';

const MAX_TURNOS = 30, PRAZO_MS = 180_000;
export const salvar = (turnos: Turno[]): void => sessao.gravar(CHAVES.conversa, turnos.slice(-MAX_TURNOS));
export const carregar = (): Turno[] => sessao.ler<Turno[]>(CHAVES.conversa, []);

const minhaParte = (parte: Partial<Parte>): Resposta => ({partes: [{grupo: 'assistente', rotulo: guia().nome, encontrou_base: true, fontes: [], ...parte}]});

export const pedeCartaz = (pergunta: string): boolean =>
  /(cartaz|panfleto|flyer)|publicar (um |o )?evento|divulgar (um |o )?evento/i.test(pergunta) && /(foto|tirei|fotograf|public|divulg|cartaz)/i.test(pergunta);
export const respostaDoCartaz = (): Resposta => minhaParte({resposta: 'Bora! Abri a câmera do cartaz: enquadra ele que eu leio o título, a data e o local, e você confere antes de publicar.'});

export const pedeSalaLivre = (pergunta: string): boolean =>
  /salas? (livres?|vazias?|desocupadas?|disponive(l|is))|onde (eu )?(posso|da pra) estudar( agora)?/.test(semAcento(pergunta));

/** "Tem sala livre agora?": salas de aula da UAC sem turma no SIGAA (app/salas_livres.ts). */
export async function respostaDasSalas(): Promise<Resposta> {
  const m = minutoDoDia();
  const lista = (await salasVazias(dataISO(), m).catch(() => null))?.filter((x) => x.lugar).slice(0, 6);
  const biblioteca = 'a biblioteca da UAC tem cabines individuais e mesas para grupo.';
  if (!lista) return minhaParte({resposta: `Hoje não tem oferta de turmas para comparar (fora do semestre ou domingo), mas ${biblioteca}`});
  if (!lista.length) return minhaParte({resposta: `Agora todas as salas de aula da UAC têm turma no SIGAA, mas ${biblioteca}`});
  const salas = lista.map((x) => `**${x.nome}** (${x.ate === null ? 'resto do dia' : `até ${hhmm(x.ate)}`})`).join(', ');
  return minhaParte({
    resposta: `Agora, às ${hhmm(m)}, estas salas da UAC estão sem turma no SIGAA: ${salas}. Pode estar trancada, mas vale a tentativa! Se preferir, ${biblioteca}`,
    acoes: lista.slice(0, 2).map((x) => ({url: `/#${x.lugar!.predio}/${x.lugar!.sala}`, rotulo: `Ver ${x.nome} no mapa`})),
  });
}

/** "Como vai ser meu dia amanhã?": montado aqui, com a grade que fica no aparelho. null: não é esse o pedido. */
export function respostaDoDia(pergunta: string): Promise<Resposta> | null {
  const pedido = interpretarPedidoDia(pergunta);
  if (!pedido) return null;
  return prepararDia(pedido).then((plano: PlanoDia) => minhaParte({resposta: plano.fala, dia: plano}), () => ({erro: 'Não consegui montar seu dia agora. Tente de novo.'}));
}

/** Rotas pedidas na conversa: calcula o caminho no aparelho, ou devolve o que falta escolher. */
export async function prepararNavegacao(p: Parte, escolhas: EscolhasNavegacao = {}): Promise<Parte> {
  if (!p.navegacao || p.navegacao.operacao === 'contar') return p;
  const r = await resolverNavegacao(p.navegacao, escolhas);
  return {...p, resposta: r.texto, acoes: r.acoes || [], navegacao_pendente: r.pendencia, navegacao_escolhas: escolhas};
}

function historico(turnos: Turno[]) {
  return turnos.slice(-5).flatMap((t) => [
    {papel: 'usuario', texto: t.pergunta.slice(0, 4000)},
    ...(t.resposta && !t.resposta.erro ? [{papel: 'assistente', texto: (t.resposta.partes || []).map((p) => p.resposta).join('\n').slice(0, 4000)}] : []),
  ]);
}

export async function consultar(mensagem: string, turnos: Turno[]): Promise<Resposta> {
  const controle = new AbortController();
  const limite = setTimeout(() => controle.abort(), PRAZO_MS);
  try {
    // Pergunta de seguimento sobre serviços: o orquestrador continua a mesma consulta.
    const anterior = (turnos.at(-1)?.resposta?.partes || []).find((p) => p.grupo === 'grupo09' && p.dominio === 'servicos_infraestrutura' && p.encontrou_base
      && !p.navegacao && /^[a-f0-9-]{36}$/i.test(p.request_id || ''));
    // o curso do perfil: "quais disciplinas posso cursar?" já sai no curso certo, sem perguntar de novo
    const curso = ler<{nome?: string} | null>(CHAVES.curso, null)?.nome?.slice(0, 60);
    // guia: o pet que conversa (o backend responde com o nome dele, "Eu sou a Capitu")
    const dados = await conversar<Resposta>({mensagem, historico: historico(turnos), guia: guia().id, contexto: {...(anterior ? {previous_request_id: anterior.request_id} : {}), ...(curso ? {curso} : {})}}, controle.signal);
    if (!Array.isArray(dados.partes)) return {erro: 'Não consegui responder agora. Tente de novo.'};
    return {...dados, partes: await Promise.all(dados.partes.map((p) => prepararNavegacao(p)))};
  } catch (e) {
    if (controle.signal.aborted) return {erro: 'A consulta demorou demais. Uma chamada iniciada pode ainda consumir cota; aguarde antes de repetir.'};
    if (!(e instanceof ErroDeApi) || e.offline) return {erro: 'Estou sem conexão com o servidor agora.', offline: true};
    return {erro: e.status === 429 && !e.detalhe ? 'Ufa, muitas perguntas seguidas! Me dá uns segundinhos.' : e.message};
  } finally { clearTimeout(limite); }
}

/** Falha da IA (servidor fora, 5xx): oferece tentar de novo. Limite de perguntas e demora têm frase própria. */
export const falhaDaIa = (erro: string): boolean => !/muitas perguntas|demorou|segundinhos/i.test(erro);
