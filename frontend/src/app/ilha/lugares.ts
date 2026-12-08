/* Salas da oferta do SIGAA (I1, S8...) -> salas das plantas do mapa (UAC), e as salas livres
   agora já com o lugar no mapa. Usado pela ilha e pelo cartão do dia. */
import {carregarSalas} from '../../shared/salas.ts';
import {carregarOferta, salasLivres} from '../salas_livres.ts';
import type {Lugar} from '../dia.ts';

export interface SalaVazia {nome: string; ate: number | null; lugar?: Lugar}

export async function salasVazias(data: string, ini: number, fim?: number): Promise<SalaVazia[] | null> {
  const [oferta, salas] = await Promise.all([carregarOferta(), carregarSalas().catch(() => [])]);
  if (!oferta) return null;
  const livres = salasLivres(oferta, data, ini, fim);
  if (!livres) return null;
  return livres.map((l) => {
    const s = salas.find((x) => x.predio === 'uac' && x.nome.toUpperCase() === l.sala);
    return {nome: l.sala, ate: l.ate, lugar: s ? {predio: s.predio, sala: s.codigo, nome: `Sala ${l.sala}`} : undefined};
  });
}
