/* Cartão "seu dia" no chat: junta a grade (do aparelho), o RU e os eventos, monta a linha do tempo
   (app/dia.ts) e calcula os minutos a pé com o motor de rotas do mapa. A fala do guia vem depois,
   do Gemini (/api/dia/fala), com o texto por regras valendo enquanto isso ou se ele não responder. */
import {chegadaNoCampus, comoVem, horaDeSair, lerCasa, minutosIda, minutosVolta} from '../app/casa.ts';
import {lerGrade} from '../app/grade.ts';
import {LUGARES, PARADAS, hm, min, montarDia, resumoParaFala, sugerirSalas, type Bloco, type ClimaDia, type EventoDia, type PlanoDia, type RefeicaoDia} from '../app/dia.ts';
import {salasVazias, type SalaVazia} from '../app/ilha/lugares.ts';
import {climaDoCodigo} from './sol.ts';
import {minutosAPe} from './navegacao_chat.ts';
import type {Alvo} from './rotas.ts';
import {guia} from '../pets/guia.ts';
import {cardapio, falaDoDia as pedirFala, previsaoDoTempo, talvez} from '../shared/api.ts';
import {CHAVES, ler} from '../shared/armazem.ts';

const sala = (chave: string): Alvo => { const [predio, id] = chave.split('/'); return id ? {tipo: 'sala', predio, id} : {tipo: 'sala', predio, id: ''}; };
const paradas: Alvo[] = PARADAS.map((p) => ({tipo: 'ponto', lngLat: p.lngLat, nome: p.nome}));

async function ru(data: string): Promise<{refeicoes: RefeicaoDia[]; pratos: Record<string, string>}> {
  // Almoço e jantar têm cardápios próprios: cada sugestão mostra o prato da sua refeição.
  const uma = async (refeicao: string) => {
    return talvez(cardapio<{refeicoes?: RefeicaoDia[]; cardapio?: {itens?: {categoria: string; nome: string}[]}}>({data, refeicao}));
  };
  const [almoco, jantar] = await Promise.all([uma('almoco'), uma('jantar')]);
  const principal = (d: typeof almoco) => d?.cardapio?.itens?.find((i) => i.categoria === 'principal')?.nome || '';
  return {refeicoes: almoco?.refeicoes || jantar?.refeicoes || [], pratos: {almoco: principal(almoco), jantar: principal(jantar)}};
}

// Previsão do Open-Meteo: a mesma que o mapa já guardou (clima.ts, fcte-clima-v1) se tiver até 3 h;
// senão busca de novo, só com o que o cartão usa.
const URL_PREVISAO = 'https://api.open-meteo.com/v1/forecast?latitude=-15.989&longitude=-48.044'
  + '&hourly=temperature_2m,precipitation_probability,weather_code'
  + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=America%2FSao_Paulo&forecast_days=7';
interface Previsao {daily?: {time: string[]; weather_code: number[]; temperature_2m_max: number[]; temperature_2m_min: number[]; precipitation_probability_max: (number | null)[]};
  hourly?: {time: string[]; temperature_2m: number[]; precipitation_probability: (number | null)[]}}

export async function climaDoDia(data: string): Promise<ClimaDia | null> {
  const guardado = ler<{quando: number; json: Previsao} | null>(CHAVES.clima, null);
  const vale = guardado && Date.now() - guardado.quando < 3 * 3600e3 && guardado.json?.daily?.time?.includes(data);
  const json = vale ? guardado.json : await talvez(previsaoDoTempo<Previsao>(URL_PREVISAO));
  const d = json?.daily, i = d?.time.indexOf(data) ?? -1;
  if (!d || i < 0) return null;
  const c = climaDoCodigo(d.weather_code[i]);
  const h = json!.hourly;
  const horas = h ? h.time.flatMap((t, k) => (t.startsWith(data) ? [{hora: Number(t.slice(11, 13)), chuva: h.precipitation_probability[k] ?? 0, temp: h.temperature_2m[k]}] : [])) : [];
  return {rotulo: c.rotulo, tipo: c.tipo, min: d.temperature_2m_min[i], max: d.temperature_2m_max[i], chuva: d.precipitation_probability_max[i] ?? 0, horas};
}

async function eventos(): Promise<EventoDia[]> {
  try {
    const {listarEventos} = await import('../app/conta.ts');
    return (await listarEventos()).map((e) => ({titulo: e.titulo, inicio: e.inicio, fim: e.fim, local: e.local, url: e.inscricao_url}));
  } catch { return []; }
}

async function menorAte(origens: Alvo[], destino: Alvo): Promise<{minutos: number; i: number} | null> {
  const t = await Promise.all(origens.map((o) => minutosAPe(o, destino)));
  let melhor: {minutos: number; i: number} | null = null;
  t.forEach((m, i) => { if (m !== null && (!melhor || m < melhor.minutos)) melhor = {minutos: m, i}; });
  return melhor;
}

/** Preenche os minutos a pé de cada bloco. Sem mapa carregado, o cartão sai sem os tempos. */
async function tempos(plano: PlanoDia, comSugestoes: boolean): Promise<void> {
  const aulas = plano.blocos.filter((b): b is Extract<Bloco, {tipo: 'aula'}> => b.tipo === 'aula');
  let anterior: Extract<Bloco, {tipo: 'aula'}> | null = null;
  const tarefas: Promise<void>[] = [];
  for (const b of plano.blocos) {
    if (b.tipo === 'aula') anterior = b;
    if (b.tipo === 'chegada' && aulas[0]?.predio) {
      tarefas.push(menorAte(paradas, sala(`${aulas[0].predio}/${aulas[0].sala}`)).then((m) => { if (m) { b.minutos = m.minutos; b.parada = PARADAS[m.i].nome; } }));
    } else if (b.tipo === 'saida' && anterior?.predio) {
      const de = sala(`${anterior.predio}/${anterior.sala}`);
      tarefas.push(Promise.all(paradas.map((p) => minutosAPe(de, p))).then((t) => {
        const i = t.reduce<number>((m, x, k) => (x !== null && (m < 0 || x < (t[m] as number)) ? k : m), -1);
        if (i >= 0) { b.minutos = t[i]; b.parada = PARADAS[i].nome; }
      }));
    } else if (b.tipo === 'trajeto') {
      tarefas.push(minutosAPe(sala(b.origem), sala(b.destino)).then((m) => { b.minutos = m; }));
    } else if (comSugestoes && b.tipo === 'buraco' && anterior?.predio) {
      const de = sala(`${anterior.predio}/${anterior.sala}`);
      for (const s of b.sugestoes) {
        if (s.lugar) tarefas.push(minutosAPe(de, {tipo: 'sala', predio: s.lugar.predio, id: s.lugar.sala}).then((m) => { s.minutos = m; }));
      }
    }
  }
  await Promise.all(tarefas);
}

/** Hora de sair e de chegar em casa na mesma conta da folha do mapa e da Sua semana (app/casa.ts): o tempo
    daquele dia da semana e a caminhada até a sala. */
async function horasDeCasa(plano: PlanoDia, dia: number): Promise<void> {
  const casa = lerCasa();
  const aulas = plano.blocos.filter((b): b is Extract<Bloco, {tipo: 'aula'}> => b.tipo === 'aula');
  const primeira = aulas[0], ultima = aulas.at(-1);
  if (!casa || !primeira || !ultima) return;
  const aPe = primeira.predio && primeira.sala ? await minutosAPe(chegadaNoCampus(casa), sala(`${primeira.predio}/${primeira.sala}`)).catch(() => null) : null;
  for (const b of plano.blocos) {
    if (b.tipo === 'chegada') b.sairDeCasa = hm(Math.max(0, horaDeSair(casa, min(primeira.inicio), aPe, dia)));
    if (b.tipo === 'saida') b.chegaEmCasa = hm((min(ultima.fim) + minutosVolta(casa, dia) + 5) % 1440);
  }
}

/** `paraOMapa`: sem os minutos até cada sugestão, que só a conversa mostra (são as contas mais demoradas). */
export async function prepararDia(pedido: {data: string; rotulo: string; dia: number}, {paraOMapa = false} = {}): Promise<PlanoDia> {
  const [cardapio, lista, previsao] = await Promise.all([ru(pedido.data), eventos(), climaDoDia(pedido.data)]);
  const plano = montarDia({grade: lerGrade(), pedido, refeicoes: cardapio.refeicoes, pratos: cardapio.pratos, eventos: lista, clima: previsao,
    casa: (() => { const c = lerCasa(); return c ? {minutos: minutosIda(c, pedido.dia), como: comoVem(c), bairro: c.bairro} : null; })()});
  // Salas de aula sem turma no SIGAA durante cada buraco (só as que existem no mapa).
  const vazias = new Map<string, SalaVazia[]>();
  await Promise.all(plano.blocos.map(async (b) => {
    if (b.tipo !== 'buraco') return;
    const l = await salasVazias(plano.data, min(b.inicio), min(b.fim)).catch(() => null);
    vazias.set(`${min(b.inicio)}-${min(b.fim)}`, (l || []).filter((s) => s.lugar));
  }));
  sugerirSalas(plano, (ini, fim) => vazias.get(`${ini}-${fim}`) || []);
  // Os lugares das sugestões existem nas plantas atuais? Se o mapa mudar, a sugestão fica sem rota.
  await Promise.all([tempos(plano, !paraOMapa), horasDeCasa(plano, pedido.dia)]);
  return plano;
}

/** Fala do guia escrita pelo Gemini, com a personalidade do chat. null: fica o texto por regras. */
export async function falaDoDia(plano: PlanoDia): Promise<string | null> {
  const d = await talvez(pedirFala({guia: guia().id, dia: resumoParaFala(plano)}));
  return typeof d?.fala === 'string' && d.fala.trim() ? d.fala.trim() : null;
}

export {LUGARES};
