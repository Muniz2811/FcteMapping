/* Salas livres agora: as salas de aula da UAC (I1–I10 e S1–S10) sem turma marcada no SIGAA
   naquele horário. A ocupação vem da oferta pública de turmas (scripts/oferta_salas.py gera
   /assets/data/oferta-salas.json). "Livre" quer dizer "sem aula no SIGAA": a sala pode estar
   trancada ou com outro uso, e o app diz isso. Lógica pura, testada em tests/test_ilha.py. */

import {dados, talvez} from '../shared/api.ts';
import {diaDaSemana} from '../shared/tempo.ts';

export interface OfertaSalas {
  fonte: string; coletado_em: string | null; periodo: [string, string] | null;
  /** sala -> blocos [dia (1 = segunda), início, fim] em minutos do dia */
  salas: Record<string, [number, number, number][]>;
}
export interface SalaLivre {sala: string; ate: number | null}   // ate: minuto da próxima aula; null = sem mais aulas no dia

const SALA_DE_AULA = /^[IS]\d{1,2}$/;

export const noPeriodo = (o: OfertaSalas, data: string) => !o.periodo || (data >= o.periodo[0] && data <= o.periodo[1]);

const natural = (a: string, b: string) => a[0].localeCompare(b[0]) || Number(a.slice(1)) - Number(b.slice(1));

/** Salas de aula sem turma no intervalo [ini, fim) do dia. null: fora do semestre ou domingo. */
export function salasLivres(oferta: OfertaSalas, data: string, ini: number, fim = ini + 1): SalaLivre[] | null {
  const dia = diaDaSemana(data);
  if (!noPeriodo(oferta, data) || dia === 0) return null;
  const livres: SalaLivre[] = [];
  for (const [sala, blocos] of Object.entries(oferta.salas)) {
    if (!SALA_DE_AULA.test(sala)) continue;
    const hoje = blocos.filter((b) => b[0] === dia);
    if (hoje.some(([, a, b]) => a < fim && b > ini)) continue;
    const depois = hoje.filter(([, a]) => a >= fim).map(([, a]) => a);
    livres.push({sala, ate: depois.length ? Math.min(...depois) : null});
  }
  // Primeiro as que ficam livres por mais tempo.
  return livres.sort((a, b) => (b.ate ?? 1e4) - (a.ate ?? 1e4) || natural(a.sala, b.sala));
}

let carregada: Promise<OfertaSalas | null> | null = null;
export function carregarOferta(): Promise<OfertaSalas | null> {
  carregada ||= talvez(dados<OfertaSalas>('oferta-salas.json'));
  return carregada;
}

/** Semestre letivo da oferta (início e fim), para contar encontros e faltas; sem oferta, o de 2026/2. */
export const PERIODO_PADRAO: [string, string] = ['2026-08-17', '2026-12-19'];
export const periodoLetivo = async (): Promise<[string, string]> => (await carregarOferta().catch(() => null))?.periodo || PERIODO_PADRAO;
