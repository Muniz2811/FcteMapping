/* A lista de eventos (alunos + SIGAA, ou a de exemplo) pela FonteDeDados, guardada entre a lista e o
   detalhe, e os formatos de data que as subtelas usam. */
import {useEffect, useState} from 'react';
import {fonte} from '../../FonteDeDados.ts';
import {CHAVES, gravar, ler} from '../../../shared/armazem.ts';
import type {EventoPublico} from '../../conta.ts';
import type {EventoComSigaa} from '../../eventos-sigaa.ts';
import {ZONA} from '../../../shared/tempo.ts';

export type Evento = EventoComSigaa;

export const dataLocal = (iso: string) => new Date(iso).toLocaleDateString('sv-SE', {timeZone: ZONA});
export const hojeLocal = () => new Date().toLocaleDateString('sv-SE', {timeZone: ZONA});
export const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
export const hora = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', {timeZone: ZONA, hour: '2-digit', minute: '2-digit'}).replace(':00', 'h').replace(':', 'h');

/** "Hoje, 18h às 23h", "Amanhã, 14h", "Sábado, 29 de nov., manhã" (SIGAA sem horário). */
export function quando(e: Evento): string {
  const d = dataLocal(e.inicio);
  const amanha = new Date(Date.now() + 864e5).toLocaleDateString('sv-SE', {timeZone: ZONA});
  const dia = d === hojeLocal() ? 'Hoje' : d === amanha ? 'Amanhã'
    : new Date(e.inicio).toLocaleDateString('pt-BR', {timeZone: ZONA, weekday: 'long', day: 'numeric', month: 'short'}).replace(/^./, (c) => c.toUpperCase());
  if (e.sigaa?.semHora) return e.sigaa.turno ? `${dia}, ${e.sigaa.turno.toLowerCase()}` : dia;
  return `${dia}, ${hora(e.inicio)}${e.fim ? ` às ${hora(e.fim)}` : ''}`;
}

/** Dia e mês do selo de data ("hoje" no lugar do número quando é hoje). */
export function diaEMes(iso: string): {dia: string; mes: string} {
  if (dataLocal(iso) === hojeLocal()) return {dia: 'hoje', mes: ''};
  const d = new Date(iso);
  return {dia: d.toLocaleDateString('pt-BR', {timeZone: ZONA, day: '2-digit'}), mes: d.toLocaleDateString('pt-BR', {timeZone: ZONA, month: 'short'}).replace('.', '').toUpperCase()};
}

/** Na lista, os eventos do SIGAA dizem o prazo da inscrição e as vagas que sobram. */
export function inscricaoSigaa({sigaa: s}: Evento): string {
  if (!s) return '';
  return [s.inscricao_fim ? `inscrição até ${ddmm(s.inscricao_fim)}` : '', s.vagas_restantes != null ? `${s.vagas_restantes} vagas` : ''].filter(Boolean).join(', ');
}

/** Ícone do tema do evento (capa sem foto e linha da lista). */
export function iconeDoTema(temas: string[]): string {
  const t = (temas[0] || '').toLowerCase();
  return /esport/.test(t) ? 'predios/esporte' : /bolsa|edital/.test(t) ? 'sistema/grade' : /tecno|rob/.test(t) ? 'predios/inovacao' : 'badges/evento';
}

/** "Quero ir": guarda quando o evento termina, para o guia perguntar como foi (app/gatilhos.ts). */
export function lembrarIda(e: EventoPublico, vou: boolean) {
  const lista = ler<{id: string; fim: string; titulo: string}[]>(CHAVES.eventosVouLista, []).filter((x) => x.id !== e.id);
  if (vou) lista.push({id: e.id, fim: e.fim || new Date(new Date(e.inicio).getTime() + 3 * 3600e3).toISOString(), titulo: e.titulo});
  gravar(CHAVES.eventosVouLista, lista);
  lembrarNome(e);
}

/** O nome do evento, para a avaliação de depois (avaliar/evento/<id>) mostrar o título. */
export function lembrarNome(e: EventoPublico) {
  gravar(CHAVES.eventosNomes, {...ler<Record<string, string>>(CHAVES.eventosNomes, {}), [e.id]: e.titulo});
}

/* Lista guardada entre as telas (lista -> detalhe) sem buscar de novo; publicar limpa. */
let guardada: Evento[] | null = null;
export const esquecerEventos = () => { guardada = null; };

export function useEventos(): {eventos: Evento[] | null; erro: boolean} {
  const [eventos, setEventos] = useState<Evento[] | null>(guardada);
  const [erro, setErro] = useState(false);
  useEffect(() => {
    let vivo = true;
    fonte.eventos.listar().then((l) => { guardada = l; if (vivo) setEventos(l); }).catch(() => { if (vivo) setErro(true); });
    return () => { vivo = false; };
  }, []);
  return {eventos, erro};
}
