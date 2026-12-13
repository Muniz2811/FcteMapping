/* As sugestões do dia pela IA do app: o app acha os vãos por regras (app/agenda.ts) e manda as sugestões, com os
   dados que juntou (grade, trajeto de casa, cardápio, notas das avaliações, eventos, salas vazias, clima), para
   /api/agenda/sugestoes. A IA escreve o porquê de cada uma e pode tirar a que bate com aula; cada sugestão leva a
   explicação do "De onde veio". Sem IA no servidor, ficam as das regras, e a explicação diz isso. */
import {useEffect, useState} from 'react';
import {sugestoesDoDia} from '../../../shared/api.ts';
import {hhmm} from '../../../shared/tempo.ts';
import type {EventoDoDia, ItemAgenda, RefeicaoDoDia, SalaLivre, TipoSugestao} from '../../agenda.ts';
import {resumoDe} from '../../conta.ts';
import type {ClimaDia} from '../../dia.ts';
import {textoDoClima} from '../../dia.ts';
import type {EtapaDaIa, ExplicacaoDaIa, FonteDaIa} from '../../deOndeVeio/explicacao.ts';
import type {AulaGrade} from '../../grade.ts';

type Fonte = 'grade' | 'casa' | 'cardapio' | 'avaliacoes' | 'eventos' | 'salas' | 'clima';
interface Revisada {id: string; mostrar: boolean; texto: string; fontes: Fonte[]; texto_da_ia: boolean}
interface RespostaIa {sugestoes: Revisada[]; modelo: string; estrategia: EtapaDaIa[]}

export interface DadosDoDia {
  aulas: AulaGrade[];
  casa: {como: string; minutos: number; volta: number} | null;
  refeicoes: RefeicaoDoDia[];
  eventos: EventoDoDia[];
  livres: SalaLivre[];
  clima: ClimaDia | null;
}

const FONTE: Record<Fonte, FonteDaIa> = {
  grade: {titulo: 'Sua grade', detalhe: 'Guardada no seu celular'},
  casa: {titulo: 'Como você chega', detalhe: 'Perfil, com o tempo do ônibus ou do carro'},
  cardapio: {titulo: 'Cardápio do RU', detalhe: 'RUmo (Grupo 04), lido do PDF da DRU', url: '/?tela=ru'},
  avaliacoes: {titulo: 'Notas das avaliações', detalhe: 'O que a galera deu no Kampi'},
  eventos: {titulo: 'Eventos do dia', detalhe: 'Publicados no Kampi'},
  salas: {titulo: 'Salas vazias', detalhe: 'Oferta de turmas do SIGAA'},
  clima: {titulo: 'Previsão do tempo', detalhe: 'Open-Meteo'},
};
/** Sem IA: os dados que a regra de cada sugestão usa. */
const DAS_REGRAS: Record<TipoSugestao, Fonte[]> = {
  cafe: ['grade', 'cardapio', 'casa'], almoco: ['grade', 'cardapio'], jantar: ['grade', 'cardapio', 'casa'],
  estudo: ['grade', 'salas'], evento: ['eventos', 'grade'],
};
const REGRAS: EtapaDaIa = {etapa: 'Achar os vãos', como: 'Regras do app cruzaram a grade com os horários do RU, as salas vazias e os eventos', detalhe: 'Sem IA nesta etapa', ia: false};

/** "7:25" vira "07:25": a API pede a hora com dois dígitos. */
const h2 = (t: string) => t.padStart(5, '0');
const hm = (m: number) => hhmm(m, true);

async function pedido(data: string, sugestoes: ItemAgenda[], d: DadosDoDia) {
  const servidas = d.refeicoes.filter((r) => r.servida);
  const notas = (await Promise.all(servidas.map(async (r) => {
    const n = await resumoDe('ru', `${r.id}-${data}`).catch(() => null);
    return n && n.total > 0 && n.nota !== null ? {refeicao: r.nome, nota: Math.round(n.nota * 10) / 10, total: n.total} : null;
  }))).filter((n) => n !== null);
  return {
    data,
    sugestoes: sugestoes.map((it) => ({id: it.id, tipo: it.sugestao!, inicio: hm(it.ini), fim: it.fim ? hm(it.fim) : null,
      titulo: it.titulo.slice(0, 120), texto: it.sub.slice(0, 240)})),
    fatos: {
      aulas: d.aulas.map((a) => ({nome: a.nome.slice(0, 120), inicio: h2(a.inicio), fim: h2(a.fim), local: a.local.slice(0, 120)})),
      casa: d.casa ? {como: d.casa.como.slice(0, 60), ida_min: d.casa.minutos, volta_min: d.casa.volta} : null,
      refeicoes: servidas.map((r) => ({nome: r.nome, inicio: h2(r.inicio), fim: h2(r.fim), prato: r.prato?.slice(0, 200) || null})),
      notas,
      eventos: d.eventos.slice(0, 10).map((e) => ({titulo: e.titulo.slice(0, 160), hora: hm(e.ini), local: (e.onde || e.local).slice(0, 160)})),
      salas_livres: d.livres.slice(0, 10).map((s) => ({nome: s.nome.slice(0, 80), ate: s.ate === null ? null : hm(s.ate)})),
      clima: d.clima ? textoDoClima(d.clima) : null,
    },
  };
}

function explicacao(it: ItemAgenda, r: RespostaIa | null, rev?: Revisada): ExplicacaoDaIa {
  const oQue = `Sugestão: ${it.titulo}`;
  if (!r) {
    return {oQue, quem: 'Regras do app, sem IA', etapas: [REGRAS],
      como: 'A IA do Kampi não respondeu agora, então a sugestão e o texto saíram só das regras, com os seus dados.',
      fontes: DAS_REGRAS[it.sugestao!].map((f) => FONTE[f])};
  }
  const fontes = rev?.fontes.length ? rev.fontes : DAS_REGRAS[it.sugestao!];
  return {oQue, quem: `IA do Kampi (${r.modelo})`, etapas: r.estrategia, fontes: fontes.map((f) => FONTE[f]),
    como: rev?.texto_da_ia ? 'As regras acharam o vão; a IA leu os dados abaixo e escreveu o porquê desta sugestão.'
      : 'As regras acharam o vão; a IA revisou, mas o texto dela não passou na conferência, e ficou o das regras.'};
}

export type ItemComOrigem = ItemAgenda & {origem?: ExplicacaoDaIa};

/** Os itens do dia com as sugestões revisadas pela IA. Enquanto ela responde, ficam as das regras. */
export function useIaDaAgenda(data: string, itens: ItemAgenda[] | null, dados: DadosDoDia | null): ItemComOrigem[] | null {
  const sugestoes = (itens || []).filter((it) => it.tipo === 'sugestao' && it.sugestao);
  const chave = `${data}|${sugestoes.map((it) => `${it.id}:${it.ini}:${it.sub}`).join('|')}`;
  const [feito, setFeito] = useState<{chave: string; r: RespostaIa | null} | null>(null);
  useEffect(() => {
    if (!dados || !sugestoes.length) return;
    let vivo = true;
    void (async () => {
      const r = await sugestoesDoDia<RespostaIa>(await pedido(data, sugestoes, dados)).catch(() => null);
      if (vivo) setFeito({chave, r});
    })();
    return () => { vivo = false; };
  }, [chave, Boolean(dados)]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (!itens) return null;
  const r = feito?.chave === chave ? feito.r : null;
  const pronto = feito?.chave === chave;
  return itens.flatMap((it): ItemComOrigem[] => {
    if (it.tipo !== 'sugestao' || !it.sugestao) return [it];
    const rev = r?.sugestoes.find((x) => x.id === it.id);
    if (rev && !rev.mostrar) return [];
    const sub = rev?.texto_da_ia ? rev.texto : it.sub;
    return [{...it, sub, origem: pronto ? explicacao(it, r, rev) : undefined}];
  });
}
