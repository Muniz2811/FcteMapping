/* Métrica: um número grande com a legenda embaixo ("4,2 · nota", "12 min · fila"). Metricas põe 2 a 4 lado a lado. */
import type {ReactNode} from 'react';
import './Metrica.css';

export function Metrica({valor, legenda, tom, moldura = true}: {valor: ReactNode; legenda: ReactNode; tom?: 'acao' | 'sucesso' | 'alerta' | 'perigo'; moldura?: boolean}) {
  return (
    <div className={`k-metrica ${moldura ? 'k-metrica--moldura' : ''} ${tom ? `k-tom--${tom}` : ''}`.trim()}>
      <strong>{valor}</strong><small>{legenda}</small>
    </div>
  );
}

export function Metricas({children, colunas = 3}: {children: ReactNode; colunas?: 2 | 3 | 4}) {
  return <div className="k-metricas" style={{'--colunas': colunas} as React.CSSProperties}>{children}</div>;
}
