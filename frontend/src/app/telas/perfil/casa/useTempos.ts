/* Tempo de cada dia pelo Google Routes, com o trânsito previsto para a hora de chegar na primeira aula e de
   sair da última. Recalcula quando muda o endereço ou o meio de transporte; o tempo digitado manda. */
import {useEffect, useState} from 'react';
import {temposDeTrajeto, type ErroDeApi} from '../../../../shared/api.ts';
import {dataISO, diaDaSemana, somarDias} from '../../../../shared/tempo.ts';
import {fimDasAulas, type Casa} from '../../../casa.ts';
import type {AulaGrade} from '../../../grade.ts';

export const DIAS_UTEIS = [1, 2, 3, 4, 5, 6];
/** Início da primeira aula do dia ("08:00"), ou null. */
export const inicioDasAulas = (grade: AulaGrade[], dia: number) => grade.filter((a) => a.dias.includes(dia)).map((a) => a.inicio).sort()[0] || null;

/** Próxima data daquele dia da semana (hoje não conta), naquela hora: "2026-12-14T08:00:00-03:00". */
function proximo(dia: number, hora: string): string {
  const hoje = dataISO();
  return `${somarDias(hoje, (dia - diaDaSemana(hoje) + 7) % 7 || 7)}T${hora.padStart(5, '0')}:00-03:00`;
}
const mediana = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] || 0;

export function useTempos(c: Casa, grade: AulaGrade[], mudar: (parte: Partial<Casa>) => void, aoFaltarGoogle: () => void) {
  const [calculando, setCalculando] = useState(false);
  const [erro, setErro] = useState('');
  useEffect(() => {
    if (!c.lugar || c.fonte === 'manual') return;
    const dias = DIAS_UTEIS.filter((d) => inicioDasAulas(grade, d));
    const viagens = dias.length
      ? dias.flatMap((d) => [{id: `ida-${d}`, sentido: 'ida', quando: proximo(d, inicioDasAulas(grade, d)!)},
                             {id: `volta-${d}`, sentido: 'volta', quando: proximo(d, fimDasAulas(grade, d)!)}]).slice(0, 12)
      // sem grade: uma ida às 8h e uma volta às 18h de segunda, como referência
      : [{id: 'ida-1', sentido: 'ida', quando: proximo(1, '08:00')}, {id: 'volta-1', sentido: 'volta', quando: proximo(1, '18:00')}];
    let vivo = true;
    setCalculando(true); setErro('');
    temposDeTrajeto({lugar: c.lugar.id, modo: c.modo, viagens})
      .then((d) => {
        if (!vivo) return;
        const ida: Record<number, number> = {}, volta: Record<number, number> = {};
        for (const t of d.tempos) {
          if (!t.minutos) continue;
          const [sentido, dia] = t.id.split('-');
          (sentido === 'ida' ? ida : volta)[Number(dia)] = t.minutos;
        }
        const idas = Object.values(ida);
        if (!idas.length) { setErro('O Google não achou um caminho desse jeito. Tente outro meio de transporte.'); return; }
        mudar({ida, volta, minutos: mediana(idas), fonte: d.fonte});
      })
      .catch((e: ErroDeApi) => {
        if (!vivo) return;
        if (e.status === 503) { aoFaltarGoogle(); return; }
        setErro(e.offline ? 'Sem conexão. Digite o tempo ou tente de novo.' : 'Não consegui calcular agora. Digite o tempo ou tente de novo.');
      })
      .finally(() => { if (vivo) setCalculando(false); });
    return () => { vivo = false; };
  }, [c.lugar?.id, c.modo, c.fonte === 'manual']);   // eslint-disable-line react-hooks/exhaustive-deps
  return {calculando, erro};
}
