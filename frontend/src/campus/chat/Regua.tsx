/* A régua do tempo em miniatura: faixas de aula (e de vão livre) entre `ini` e `fim`, em minutos do dia.
   O dia na conversa (Dia.tsx) usa uma; a grade do próximo semestre (GradeSugerida.tsx), uma por dia, alinhadas. */
export interface FaixaDaRegua {tipo: 'aula' | 'buraco'; ini: number; fim: number}

export function Regua({faixas, ini, fim}: {faixas: FaixaDaRegua[]; ini: number; fim: number}) {
  const pos = (m: number) => ((m - ini) / (fim - ini)) * 100;
  return <div className="chat-regua" aria-hidden="true">{faixas.map((f, i) => <i key={i} className={`chat-faixa--${f.tipo}`} style={{left: `${pos(f.ini)}%`, width: `${pos(f.fim) - pos(f.ini)}%`}} />)}</div>;
}
