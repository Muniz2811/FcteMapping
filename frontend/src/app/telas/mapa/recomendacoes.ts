/* O que o guia recomenda na folha do mapa, só com dado real: o cartão do RUmo, o tempo livre da grade de hoje, os
   eventos próximos, o RU aberto ou abrindo e o que falta personalizar. Uma por visita, em rodízio, trocando
   sozinha a cada 12 s. */
import {useEffect, useState} from 'react';
import {CHAVES, gravar, ler, sessao} from '../../../shared/armazem.ts';
import {cardapioAgora} from '../../../shared/cardapio.ts';
import {ZONA, dataISO, hhmm, minutoDoDia, minutosDe, somarDias} from '../../../shared/tempo.ts';
import {maiuscula} from '../../../shared/texto.ts';
import {MODO_DEMO} from '../../demo.ts';
import {fonte} from '../../FonteDeDados.ts';
import {CHAVE_GRADE, type AulaGrade} from '../../grade.ts';
import {cartaoProativo, semCitacoes, telaDaAcao} from '../../proativo.ts';

export interface Recomendacao {titulo: string; texto: string; ir?: {rotulo: string; tela: string; mapa?: string}; chave?: string}

/** Primeira frase, até ~110 caracteres (corta na palavra): o cartão não pode cobrir o mapa. */
function resumoDoCartao(t: string): string {
  const frase = (t.match(/^.+?[.!?](?=\s|$)/)?.[0] || t).trim();
  return frase.length <= 110 ? frase : `${frase.slice(0, 107).replace(/\s+\S*$/, '')}…`;
}

async function montar(): Promise<{opcoes: Recomendacao[]; temLivre: boolean}> {
  const agora = new Date();
  const opcoes: Recomendacao[] = [];
  const [cartao, evs, d] = await Promise.all([
    cartaoProativo().catch(() => null),
    fonte.eventos.listar().catch(() => []),
    cardapioAgora<{data: string; refeicao: {nome: string; inicio: string; fim: string}; situacao?: {estado: string}; cardapio?: {itens?: {nome: string; categoria?: string}[]}}>().catch(() => null),
  ]);
  if (cartao) {
    const tela = telaDaAcao(cartao.acao_sugerida?.rota);
    // No cartão vai só a primeira frase (a fonte e o resto ficam na conversa): o cartão não pode cobrir o mapa.
    opcoes.push({titulo: cartao.titulo, texto: resumoDoCartao(semCitacoes(cartao.mensagem)),
      ir: tela && cartao.acao_sugerida ? {rotulo: cartao.acao_sugerida.rotulo, tela} : undefined, chave: cartao.chave_dispensa});
  }
  // eventos dos próximos 7 dias (os que batem com os interesses primeiro), até dois
  const interesses = ler<string[]>(CHAVES.interesses, []);
  const hoje = dataISO(agora), amanha = somarDias(hoje, 1);
  const proximos = evs.filter((x) => new Date(x.fim || x.inicio) > agora && new Date(x.inicio).getTime() - agora.getTime() < 7 * 864e5)
    .sort((x, y) => Number(!x.temas?.some((t) => interesses.includes(t))) - Number(!y.temas?.some((t) => interesses.includes(t))) || x.inicio.localeCompare(y.inicio))
    .slice(0, 2);
  for (const e of proximos) {
    const dia = dataISO(new Date(e.inicio));
    const qual = dia === hoje ? 'Hoje' : dia === amanha ? 'Amanhã' : maiuscula(new Date(e.inicio).toLocaleDateString('pt-BR', {timeZone: ZONA, weekday: 'long'}));
    opcoes.push({titulo: e.titulo, texto: `${qual}${'sigaa' in e && e.sigaa?.semHora ? '' : `, ${hhmm(minutoDoDia(new Date(e.inicio)))}`}${e.local ? `, ${e.local}` : ''}`, ir: {rotulo: 'Ver evento', tela: `eventos/${e.id}`}});
  }
  if (d) {
    const m = minutoDoDia(agora);
    const prato = d.cardapio?.itens?.find((i) => /prote|principal/i.test(i.categoria || ''))?.nome;
    const aberto = d.situacao?.estado === 'aberto';
    const logo = d.data === dataISO(agora) && minutosDe(d.refeicao.inicio) - m > 0 && minutosDe(d.refeicao.inicio) - m <= 75;
    if (aberto || logo) opcoes.push({titulo: aberto ? `${d.refeicao.nome} no RU até ${d.refeicao.fim}` : `${d.refeicao.nome} no RU às ${d.refeicao.inicio}`,
      texto: prato ? `Hoje tem ${prato}.` : 'Quer ver o cardápio?', ir: {rotulo: 'Ver cardápio', tela: 'ru'}});
  }
  /* (08/12) Tempo livre: pela grade de hoje, a rota até a próxima aula (saindo da sala da
     última), o que dá pra fazer no intervalo e lugares para conhecer quando o dia está livre. */
  const livres: Recomendacao[] = [];
  {
    const m = minutoDoDia(agora);
    const hojeAulas = ler<AulaGrade[]>(CHAVE_GRADE, []).filter((a) => a.dias.includes(agora.getDay())).sort((a, b) => a.inicio.localeCompare(b.inicio));
    const emAula = hojeAulas.find((a) => minutosDe(a.inicio) <= m && minutosDe(a.fim) > m);
    const proxima = hojeAulas.find((a) => minutosDe(a.inicio) > m);
    const anterior = hojeAulas.filter((a) => minutosDe(a.fim) <= m).pop();
    const fmt = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}` : `${min} min`);
    if (!emAula && proxima) {
      const livre = minutosDe(proxima.inicio) - m;
      if (proxima.predio && proxima.sala && livre <= 240) {
        const de = anterior?.predio && anterior.sala ? `${anterior.predio}/${anterior.sala}` : '';
        livres.push({titulo: `${proxima.nome} às ${proxima.inicio}`, texto: `${proxima.local}${de ? ', rota saindo da sua última sala' : ''}`,
          ir: {rotulo: 'Como chegar', tela: '', mapa: `#rota=${de}|${proxima.predio}/${proxima.sala}`}});
      }
      if (livre >= 40) {
        const fazer = livre >= 90
          ? {t: `${fmt(livre)} livres até a próxima aula`, x: 'Dá pra estudar na Biblioteca da UAC, que é silenciosa.', mapa: '#uac/T-005', r: 'Ver no mapa'}
          : m >= 11 * 60 && m < 14 * 60
            ? {t: `${fmt(livre)} livres: hora do almoço`, x: 'Dá tempo de comer no RU e voltar com calma.', mapa: '', r: 'Ver cardápio'}
            : {t: `${fmt(livre)} livres até a próxima aula`, x: 'Um café na cantina da UED ou uma pausa no jardim da UAC.', mapa: '#ued/T-028', r: 'Ver no mapa'};
        livres.push({titulo: fazer.t, texto: fazer.x, ir: fazer.mapa ? {rotulo: fazer.r, tela: '', mapa: fazer.mapa} : {rotulo: fazer.r, tela: 'ru'}});
      }
    }
    if (!hojeAulas.length || (!proxima && !emAula)) {
      const passeios: Recomendacao[] = [
        {titulo: 'Conheça os laboratórios', texto: 'O LDTEA tem os labs de foguete, energia e nanotecnologia.', ir: {rotulo: 'Ver no mapa', tela: '', mapa: '#ldtea'}},
        {titulo: 'Tarde livre?', texto: 'A Biblioteca da UAC fica aberta até as 22h.', ir: {rotulo: 'Ver no mapa', tela: '', mapa: '#uac/T-005'}},
        {titulo: 'Passeio pelos containers', texto: 'Na praça dos containers ficam os projetos de extensão.', ir: {rotulo: 'Ver no mapa', tela: '', mapa: '#praca-containers-sul'}},
      ];
      livres.push(passeios[agora.getDate() % passeios.length]);
    }
  }
  opcoes.unshift(...livres);
  // Na demonstração o recado proativo vem primeiro: é ele que mostra o guia puxando assunto sozinho.
  const iCartao = MODO_DEMO && cartao ? opcoes.findIndex((o) => o.chave === cartao.chave_dispensa) : -1;
  if (iCartao > 0) opcoes.unshift(...opcoes.splice(iCartao, 1));
  // dicas do que o app faz e o que falta personalizar entram no rodízio junto
  {
    if (!ler<{feito?: boolean} | null>(CHAVES.ru, null)?.feito) opcoes.push({titulo: 'Monte seu prato do RU', texto: 'Aviso quando o cardápio for a sua cara.', ir: {rotulo: 'Montar meu prato', tela: 'ru/entrevista'}});
    if (!ler<string[]>(CHAVES.interesses, []).length) opcoes.push({titulo: 'Eventos do seu jeito', texto: 'Escolha os temas que você curte.', ir: {rotulo: 'Escolher temas', tela: 'eventos/interesses'}});
    opcoes.push(
      {titulo: 'Sala livre perto de você', texto: 'É só me perguntar.', ir: {rotulo: 'Perguntar', tela: 'milton'}},
      {titulo: 'Eventos da semana', texto: 'Palestras, editais e festas.', ir: {rotulo: 'Ver eventos', tela: 'eventos'}},
      {titulo: 'Avalie um lugar', texto: 'Sua nota ajuda a turma.', ir: {rotulo: 'Avaliar', tela: 'avaliar'}},
    );
  }
  return {opcoes, temLivre: livres.length > 0};
}

const PADRAO: Recomendacao = {titulo: 'Pode me perguntar qualquer coisa', texto: 'Lugares, cardápio do RU, eventos, disciplinas e ônibus.'};

/** Uma recomendação nova a cada visita; dentro da mesma visita, a mesma. */
function vezDaVisita(): number {
  let vez = sessao.ler<number | null>(CHAVES.rodizioDaFolha, null);
  if (vez === null) { vez = ler(CHAVES.rodizioDaFolha, 0) + 1; gravar(CHAVES.rodizioDaFolha, vez, false); sessao.gravar(CHAVES.rodizioDaFolha, vez); }
  return vez;
}

export function useRecomendacao(): Recomendacao {
  const [opcoes, setOpcoes] = useState<Recomendacao[]>([]);
  const [vez, setVez] = useState(0);
  useEffect(() => {
    let vivo = true;
    // com tempo livre agora, o rodízio começa por ele
    void montar().then((r) => { if (vivo) { setOpcoes(r.opcoes); setVez(r.temLivre ? 0 : vezDaVisita()); } });
    return () => { vivo = false; };
  }, []);
  useEffect(() => {
    if (opcoes.length < 2) return;
    const t = setInterval(() => setVez((v) => v + 1), 12000);
    return () => clearInterval(t);
  }, [opcoes.length]);
  return opcoes.length ? opcoes[vez % opcoes.length] : PADRAO;
}
