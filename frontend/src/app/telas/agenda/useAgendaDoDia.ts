/* Os itens de um dia da agenda: junta grade, casa, cardápio, salas vazias e eventos, e guarda o que a pessoa
   respondeu a cada sugestão. A ordem e as sugestões são do app/agenda.ts. */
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
import type {AulaGrade} from '../../grade.ts';
import {salasVazias} from '../../ilha/lugares.ts';
import {useGuardado} from '../../useGuardado.ts';
import {refeicoesDoDia} from './refeicoes.ts';

export type Resposta = 'sim' | 'nao';
interface Extra {data: string; refeicoes: RefeicaoDoDia[]; eventos: EventoDoDia[]; livres: Record<string, SalaLivre[]>}

async function eventosDoDia(data: string): Promise<EventoDoDia[]> {
  return (await fonte.eventos.listar()).filter((e) => dataISO(new Date(e.inicio)) === data)
    .map((e) => ({id: e.id, titulo: e.titulo, ini: minutoDoDia(new Date(e.inicio)), local: (e.local || '').split(',')[0]}));
}

export function useAgendaDoDia(data: string, grade: AulaGrade[]) {
  const dia = diaDaSemana(data);
  const [todas, setTodas] = useGuardado<Respostas>(CHAVES.agenda, {});
  const [vou, setVou] = useGuardado<string[]>(CHAVES.eventosVou, []);
  const [extra, setExtra] = useState<Extra | null>(null);
  // a caminhada até a sala chega depois (o mapa pode ainda estar carregando): não segura o dia
  const [aPe, setAPe] = useState<{data: string; min: number | null} | null>(null);
  const [tempo, setTempo] = useState<{data: string; clima: ClimaDia | null} | null>(null);
  const aulas = useMemo(() => grade.filter((a) => a.dias.includes(dia)), [grade, dia]);

  useEffect(() => {
    let vivo = true;
    setExtra(null);
    void (async () => {
      const ordenadas = [...aulas].sort((a, b) => a.inicio.localeCompare(b.inicio));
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
  }, [data, aulas]);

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
  const itens: ItemAgenda[] | null = extra && extra.data === data ? montarAgenda({
    aulas, refeicoes: extra.refeicoes, eventos: extra.eventos, respostas,
    casa: casa ? {minutos: minutosIda(casa, dia), volta: minutosVolta(casa, dia), aPe: aPe?.data === data ? aPe.min : null, como: maiuscula(comoVem(casa))} : null,
    querRefeicoes: perfil?.feito ? perfil.refeicoes : undefined,
    livres: (a, b) => Object.entries(extra.livres).find(([k]) => { const [x, y] = k.split('-').map(Number); return x <= a && y >= b - 10; })?.[1] || [],
  }) : null;

  const responder = (it: ItemAgenda, r: Resposta | null) => {
    const doDia = {...respostas};
    if (r) doDia[it.id] = r; else delete doDia[it.id];
    setTodas({...todas, [data]: doDia});
    // evento aceito entra no "vou" (lembrete e Eventos)
    if (it.sugestao === 'evento' && it.ref) setVou(r === 'sim' ? [...new Set([...vou, it.ref])] : vou.filter((x) => x !== it.ref));
  };
  return {itens, clima: tempo?.data === data ? tempo.clima : null, respostas, responder};
}
