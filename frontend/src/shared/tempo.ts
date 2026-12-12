/* Datas e horas do campus: sempre no fuso de Brasília, mesmo com o aparelho em outro. */
export const ZONA = 'America/Sao_Paulo';

/** "2026-12-14" */
export const dataISO = (d: Date = new Date()): string => d.toLocaleDateString('sv-SE', {timeZone: ZONA});

/** Minutos desde a meia-noite. */
export function minutoDoDia(d: Date = new Date()): number {
  const [h, m] = d.toLocaleTimeString('pt-BR', {timeZone: ZONA, hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).split(':').map(Number);
  return h * 60 + m;
}

/** "08:30" -> 510 */
export function minutosDe(hora: string): number {
  const [h, m] = hora.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** 510 -> "8:30"; com zero: "08:30" */
export const hhmm = (minutos: number, zero = false): string =>
  `${String(Math.floor(minutos / 60)).padStart(zero ? 2 : 1, '0')}:${String(Math.round(minutos % 60)).padStart(2, '0')}`;

/** "2026-12-14" -> 1 (segunda; domingo é 0) */
export const diaDaSemana = (data: string): number => new Date(`${data}T12:00:00`).getDay();
