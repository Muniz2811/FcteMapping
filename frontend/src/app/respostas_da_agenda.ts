/* A resposta da pessoa a uma sugestão do dia, guardada no aparelho. A Sua semana e a régua do dia no mapa gravam
   por aqui; quem lê com useGuardado se atualiza sozinho. */
import {CHAVES, gravar, ler} from '../shared/armazem.ts';
import type {Respostas} from './agenda.ts';

/** `r` null desfaz. Evento aceito entra no "vou" (lembrete e Eventos). */
export function responderSugestao(data: string, id: string, r: 'sim' | 'nao' | null): void {
  const todas = ler<Respostas>(CHAVES.agenda, {}), doDia = {...todas[data]};
  if (r) doDia[id] = r; else delete doDia[id];
  gravar(CHAVES.agenda, {...todas, [data]: doDia});
  if (!id.startsWith('evento-')) return;
  const evento = id.slice('evento-'.length), vou = ler<string[]>(CHAVES.eventosVou, []).filter((x) => x !== evento);
  gravar(CHAVES.eventosVou, r === 'sim' ? [...vou, evento] : vou);
}
