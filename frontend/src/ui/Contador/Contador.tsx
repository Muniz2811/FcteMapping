import type {ReactNode} from 'react';
import './Contador.css';

/* ---------- Contador (−  5º  +) ---------- */

export interface ContadorProps {rotulo: string; valor: number; aoMudar: (v: number) => void; min?: number; max?: number; sufixo?: string;
  /** Mostra o valor como texto (ex.: 0 → "Pequena"). */
  formatar?: (v: number) => ReactNode}

export function Contador({rotulo, valor, aoMudar, min = 1, max = 20, sufixo = '', formatar}: ContadorProps) {
  return (
    <div className="k-contador" role="group" aria-label={rotulo}>
      <button type="button" aria-label="Menos" disabled={valor <= min} onClick={() => aoMudar(valor - 1)}>−</button>
      <span><small>{rotulo}</small><strong aria-live="polite">{formatar ? formatar(valor) : <>{valor}{sufixo}</>}</strong></span>
      <button type="button" aria-label="Mais" disabled={valor >= max} onClick={() => aoMudar(valor + 1)}>+</button>
    </div>
  );
}
