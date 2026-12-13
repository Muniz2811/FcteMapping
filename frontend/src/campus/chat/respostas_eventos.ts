/* Respostas do chat sobre eventos: o que tem hoje, amanhã, na semana, de um tema ("tecnologia", "hackathon"),
   os que a pessoa marcou "vou" e como se inscrever. A lista é a mesma da tela Eventos (alunos + extensão do
   SIGAA); aqui só se filtra e se escreve. Lógica pura, testada no Node (tests/intencao_chat_node.mjs). */
import {DIAS_LONGOS, dataISO, somarDias} from '../../shared/tempo.ts';
import {plural, semAcento} from '../../shared/texto.ts';
import {parteLocal} from './respostas_grade.ts';
import type {Parte} from './tipos.ts';

export interface EventoDoChat {id: string; titulo: string; inicio: string; fim: string | null; local: string; inscricao_url: string | null; temas: string[];
  sigaa?: {inscricao_fim?: string | null; vagas_restantes?: number | null; semHora?: boolean} | null}

/** Palavras da pergunta que não são tema ("tem algum evento essa semana?" não filtra nada). */
const VAZIAS = new Set(('o que tem de do da dos das no na nos nas um uma uns umas algum alguma evento eventos hoje amanha semana essa esta '
  + 'proximos proximas proximo vindo ai vai ter campus fcte unb gama quais qual quando onde rolando pra para fazer mais legal dessa '
  + 'com inscricao aberta abertas e me eu quero ver gratis graca gratuito sobre hj aqui tem').split(' '));
const SINONIMOS: Record<string, string[]> = {
  tecnologia: ['tecnolog', 'software', 'program', 'computa', 'dados', 'ia ', 'inteligencia', 'hackathon', 'robot', 'codigo', 'tech'],
  robotica: ['robot', 'robo'], programacao: ['program', 'codigo', 'hackathon', 'maratona'], jogos: ['jogo', 'game', 'xadrez'],
  festa: ['festa', 'calourada', 'show', 'cultural'], esporte: ['esport', 'futebol', 'volei', 'corrida', 'jogos'],
  empreendedorismo: ['empreend', 'startup', 'inova', 'negocio'], estagio: ['estagio', 'carreira', 'emprego', 'feira'],
  palestra: ['palestra', 'seminario', 'mesa', 'conversa', 'aula magna'], aeroespacial: ['aeroespac', 'foguete', 'satelite', 'espacial'],
};

const dataDe = (iso: string) => new Date(iso).toLocaleDateString('sv-SE', {timeZone: 'America/Sao_Paulo'});
const horaDe = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', {timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit'}).replace(':00', 'h').replace(':', 'h');

function quando(e: EventoDoChat, hoje: string): string {
  const d = dataDe(e.inicio);
  const dia = d === hoje ? 'hoje' : d === somarDias(hoje, 1) ? 'amanhã' : `${DIAS_LONGOS[new Date(`${d}T12:00:00`).getDay()]}, ${d.slice(8, 10)}/${d.slice(5, 7)}`;
  return e.sigaa?.semHora ? dia : `${dia}, ${horaDe(e.inicio)}`;
}

/** O período pedido: [início, fim] em datas ISO, e como falar dele. */
function periodo(t: string, hoje: string): {de: string; ate: string; nome: string} {
  if (/\b(hoje|hj|agora)\b/.test(t)) return {de: hoje, ate: hoje, nome: 'hoje'};
  if (/\bamanha\b/.test(t)) return {de: somarDias(hoje, 1), ate: somarDias(hoje, 1), nome: 'amanhã'};
  if (/\b(semana|fim de semana)\b/.test(t) && !/semana universitaria/.test(t)) return {de: hoje, ate: somarDias(hoje, 7), nome: 'nos próximos 7 dias'};
  return {de: hoje, ate: somarDias(hoje, 60), nome: 'nos próximos 60 dias'};
}

/** O tema citado: chaves dos SINONIMOS ou a palavra solta ("hackathon"); null se não há tema. */
function tema(t: string): string[] | null {
  const palavras = t.replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((p) => p.length > 3 && !VAZIAS.has(p));
  for (const [chave, raizes] of Object.entries(SINONIMOS)) if (palavras.some((p) => p.startsWith(chave.slice(0, 6)) || raizes.some((r) => p.startsWith(r.trim())))) return raizes;
  const resto = palavras.filter((p) => !/^(eventos?|palestras?|tem|teria|algo|alguma?)$/.test(p));
  return resto.length ? resto.map((p) => p.slice(0, 6)) : null;
}

const linha = (e: EventoDoChat, hoje: string) => {
  const s = e.sigaa;
  const inscricao = s?.inscricao_fim ? `, inscrição até ${s.inscricao_fim.slice(8, 10)}/${s.inscricao_fim.slice(5, 7)}` : e.inscricao_url ? ', com inscrição' : '';
  return `- **${e.titulo}**: ${quando(e, hoje)}, ${e.local || 'local a confirmar'}${inscricao}`;
};

const VER: NonNullable<Parte['acoes']>[number] = {rotulo: 'Ver eventos', url: '/?tela=eventos'};
const base = (n: number) => `${plural(n, 'evento', 'eventos')} na lista do app (publicados por alunos e extensão do SIGAA)`;

export function respostaEventos(lista: EventoDoChat[], pergunta: string, agora: Date, vou: string[] = []): Parte {
  const t = semAcento(pergunta), hoje = dataISO(agora);
  const futuros = lista.filter((e) => dataDe(e.fim || e.inicio) >= hoje).sort((a, b) => a.inicio.localeCompare(b.inicio));
  if (/\b(marquei|vou|confirmei|salvei)\b/.test(t) && /\beventos?\b/.test(t)) {
    const meus = futuros.filter((e) => vou.includes(e.id));
    return parteLocal(meus.length ? `Você marcou que vai em ${plural(meus.length, 'evento', 'eventos')}:\n${meus.slice(0, 5).map((e) => linha(e, hoje)).join('\n')}`
      : 'Você ainda não marcou "Quero ir" em nenhum evento que está por vir.', [VER], 'seus eventos', base(lista.length));
  }
  const p = periodo(t, hoje), raizes = tema(t);
  const noPeriodo = futuros.filter((e) => dataDe(e.inicio) <= p.ate && dataDe(e.fim || e.inicio) >= p.de);
  const doTema = raizes ? noPeriodo.filter((e) => raizes.some((r) => semAcento(`${e.titulo} ${e.temas.join(' ')}`).includes(r))) : noPeriodo;
  const acoes = [VER, ...(doTema[0]?.inscricao_url ? [{rotulo: 'Fazer inscrição', url: doTema[0].inscricao_url}] : [])];
  if (doTema.length) {
    return parteLocal(`${doTema.length === 1 ? 'Achei 1 evento' : `Achei ${doTema.length} eventos`} ${p.nome}:\n${doTema.slice(0, 5).map((e) => linha(e, hoje)).join('\n')}`
      + (doTema.length > 5 ? `\nE mais ${doTema.length - 5} na tela de eventos.` : ''), acoes, 'a lista de eventos', base(lista.length));
  }
  const outros = (raizes ? noPeriodo : futuros).slice(0, 3);
  const nada = raizes ? `Não achei evento desse tema ${p.nome} na lista do app.` : `Não tem evento ${p.nome} na lista do app.`;
  const sugestao = outros.length ? `\nO que vem por aí:\n${outros.map((e) => linha(e, hoje)).join('\n')}` : '\nSe souber de algum, tira foto do cartaz que eu publico.';
  return parteLocal(nada + sugestao, [VER, {rotulo: 'Publicar um cartaz', url: '/?tela=eventos/cartaz'}], 'a lista de eventos', base(lista.length));
}

/** "Como me inscrevo?": cada evento tem o link de inscrição; os de extensão são pelo SIGAA. */
export function respostaInscricao(lista: EventoDoChat[], agora: Date): Parte {
  const hoje = dataISO(agora);
  const abertos = lista.filter((e) => e.inscricao_url && dataDe(e.fim || e.inicio) >= hoje).slice(0, 4);
  const texto = 'Na tela de eventos, abre o evento e toca em **Fazer inscrição**: o link leva ao formulário de quem organiza. '
    + 'Os de extensão (cursos, oficinas) são pelo SIGAA, em Extensão > Inscrições, até a data que aparece no evento.'
    + (abertos.length ? `\nCom inscrição aberta agora:\n${abertos.map((e) => linha(e, hoje)).join('\n')}` : '');
  return parteLocal(texto, [VER, ...(abertos[0] ? [{rotulo: 'Fazer inscrição', url: abertos[0].inscricao_url!}] : [])], 'a lista de eventos', base(lista.length));
}
