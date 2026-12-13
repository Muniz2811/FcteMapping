/* Os itens de um dia da agenda: junta grade, casa, cardápio, salas vazias e eventos, e guarda o que a pessoa
   respondeu a cada sugestão. A ordem e os vãos são do app/agenda.ts; o porquê de cada sugestão, da IA (iaDaAgenda.ts). */
import {useEffect, useMemo, useState} from 'react';
import {CHAVES, ler} from '../../../shared/armazem.ts';
import {dataISO, diaDaSemana, minutoDoDia, minutosDe} from '../../../shared/tempo.ts';
import {maiuscula} from '../../../shared/texto.ts';
import {climaDoDia} from '../../../campus/dia_chat.ts';
import {minutosAPe} from '../../../campus/navegacao_chat.ts';
import type {ClimaDia} from '../../dia.ts';
import type {PerfilRu} from '../../../ru/perfil.ts';
import {montarAgenda, type EventoDoDia, type ItemAgenda, type RefeicaoDoDia, type Respostas, type SalaLivre} from '../../agenda.ts';
import {chegadaNoCampus, comoVem, lerCasa, minutosIda, minutosVolta} from '../../casa.ts';
import {fonte} from '../../FonteDeDados.ts';
import {marcado, type RegistroFaltas} from '../../faltas.ts';
import type {AulaGrade} from '../../grade.ts';
import {salasVazias} from '../../ilha/lugares.ts';
import {responderSugestao} from '../../respostas_da_agenda.ts';
import {useGuardado} from '../../useGuardado.ts';
import {useIaDaAgenda} from './iaDaAgenda.ts';
import {refeicoesDoDia} from './refeicoes.ts';

export type Resposta = 'sim' | 'nao';
interface Extra {data: string; refeicoes: RefeicaoDoDia[]; eventos: EventoDoDia[]; livres: Record<string, SalaLivre[]>}

async function eventosDoDia(data: string): Promise<EventoDoDia[]> {
  return (await fonte.eventos.listar()).filter((e) => dataISO(new Date(e.inicio)) === data)
    .map((e) => ({id: e.id, titulo: e.titulo, ini: minutoDoDia(new Date(e.inicio)), local: (e.local || '').split(',')[0], onde: e.local || undefined}));
}

export function useAgendaDoDia(data: string, grade: AulaGrade[]) {
  const dia = diaDaSemana(data);
  const [todas] = useGuardado<Respostas>(CHAVES.agenda, {});
  const [extra, setExtra] = useState<Extra | null>(null);
  // a caminhada até a sala chega depois (o mapa pode ainda estar carregando): não segura o dia
  const [aPe, setAPe] = useState<{data: string; min: number | null} | null>(null);
  const [tempo, setTempo] = useState<{data: string; clima: ClimaDia | null} | null>(null);
  const [registro] = useGuardado<RegistroFaltas>(CHAVES.faltas, {});
  const aulas = useMemo(() => grade.filter((a) => a.dias.includes(dia)), [grade, dia]);
  // "Não vou": a aula sai das contas do dia (os vãos e as salas vazias se refazem sem ela)
  const faltas = aulas.filter((a) => marcado(registro, a, data) === 'faltei').map((a) => a.id);
  const chaveFaltas = faltas.join();
  const vao = useMemo(() => aulas.filter((a) => !faltas.includes(a.id)), [aulas, chaveFaltas]);   // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let vivo = true;
    // trocou de dia: esqueleto; mesmo dia (uma falta mudou os vãos): fica o que tem e os cartões se mexem
    setExtra((x) => (x?.data === data ? x : null));
    void (async () => {
      const ordenadas = [...vao].sort((a, b) => a.inicio.localeCompare(b.inicio));
      const vaos = ordenadas.slice(1).map((a, i) => [minutosDe(ordenadas[i].fim), minutosDe(a.inicio)] as const).filter(([a, b]) => b - a >= 60);
      const casa = lerCasa();
      const p1 = ordenadas[0];
      if (casa && p1?.predio && p1.sala) void minutosAPe(chegadaNoCampus(casa), {tipo: 'sala', predio: p1.predio, id: p1.sala}, 20000).catch(() => null).then((m) => { if (vivo) setAPe({data, min: m}); });
      const [refeicoes, eventos, ...vazias] = await Promise.all([
        refeicoesDoDia(data).catch(() => []), eventosDoDia(data).catch(() => []),
        ...vaos.map(([a, b]) => salasVazias(data, a, b).catch(() => null)),
      ]);
      const livres: Extra['livres'] = {};
      vaos.forEach(([a, b], i) => { livres[`${a}-${b}`] = (vazias[i] || []).map((s) => ({nome: s.nome, ate: s.ate, lugar: s.lugar ? `${s.lugar.predio}/${s.lugar.sala}` : undefined})); });
      if (vivo) setExtra({data, refeicoes, eventos, livres});
    })();
    return () => { vivo = false; };
  }, [data, vao]);

  // a previsão também não segura o dia, e só existe para os próximos 7
  useEffect(() => {
    if (data < dataISO()) return;
    let vivo = true;
    void climaDoDia(data).catch(() => null).then((clima) => { if (vivo) setTempo({data, clima}); });
    return () => { vivo = false; };
  }, [data]);

  const respostas = todas[data] || {};
  const casa = lerCasa();
  const perfil = ler<PerfilRu | null>(CHAVES.ru, null);
  const comoChega = casa ? {minutos: minutosIda(casa, dia), volta: minutosVolta(casa, dia), como: maiuscula(comoVem(casa))} : null;
  const pronto = extra && extra.data === data ? extra : null;
  const clima = tempo?.data === data ? tempo.clima : null;
  const dasRegras: ItemAgenda[] | null = pronto ? montarAgenda({
    aulas, faltas, refeicoes: pronto.refeicoes, eventos: pronto.eventos, respostas,
    casa: comoChega ? {...comoChega, aPe: aPe?.data === data ? aPe.min : null} : null,
    querRefeicoes: perfil?.feito ? perfil.refeicoes : undefined,
    livres: (a, b) => Object.entries(pronto.livres).find(([k]) => { const [x, y] = k.split('-').map(Number); return x <= a && y >= b - 10; })?.[1] || [],
  }) : null;

  // as sugestões passam pela IA do app, com os dados do dia (iaDaAgenda.ts)
  const itens = useIaDaAgenda(data, dasRegras, pronto && {aulas: vao, casa: comoChega, refeicoes: pronto.refeicoes, eventos: pronto.eventos,
    livres: [...new Map(Object.values(pronto.livres).flat().map((s) => [s.nome, s])).values()], clima});
  const responder = (it: ItemAgenda, r: Resposta | null) => responderSugestao(data, it.id, r);
  return {itens, clima, respostas, responder};
}
