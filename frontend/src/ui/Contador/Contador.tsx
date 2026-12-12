import type {ReactNode} from 'react';
import {BotaoIcone} from '../BotaoIcone/BotaoIcone.tsx';
import './Contador.css';

/* ---------- Contador (−  5º  +) ---------- */

export interface ContadorProps {rotulo: string; valor: number; aoMudar: (v: number) => void; min?: number; max?: number; sufixo?: string;
  /** Mostra o valor como texto (ex.: 0 → "Pequena"). */
  formatar?: (v: number) => ReactNode}

export function Contador({rotulo, valor, aoMudar, min = 1, max = 20, sufixo = '', formatar}: ContadorProps) {
  return (
    <div className="k-contador" role="group" aria-label={rotulo}>
      <BotaoIcone icone="acoes/subtrair" rotulo="Menos" tamanho={42} disabled={valor <= min} onClick={() => aoMudar(valor - 1)} />
      <span><small>{rotulo}</small><strong aria-live="polite">{formatar ? formatar(valor) : <>{valor}{sufixo}</>}</strong></span>
      <BotaoIcone icone="acoes/somar" rotulo="Mais" tamanho={42} disabled={valor >= max} onClick={() => aoMudar(valor + 1)} />
    </div>
  );
}
