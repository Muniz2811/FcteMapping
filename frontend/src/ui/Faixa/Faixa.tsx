/* Faixa (controle deslizante): escolher um valor num intervalo contínuo (hora simulada, raio de busca).
   O rótulo e o valor atual ficam em cima; `aoMudar` corre enquanto arrasta, `aoSoltar` quando solta
   (para o que é caro de aplicar, como redesenhar o mapa). */
import {useId, type ReactNode} from 'react';
import './Faixa.css';

export interface FaixaProps {
  rotulo: string;
  valor: number;
  min: number;
  max: number;
  passo?: number;
  aoMudar: (v: number) => void;
  aoSoltar?: (v: number) => void;
  /** Como mostrar o valor ("13:30"); sem ele, o número. */
  formatar?: (v: number) => ReactNode;
}

export function Faixa({rotulo, valor, min, max, passo = 1, aoMudar, aoSoltar, formatar}: FaixaProps) {
  const id = useId();
  return (
    <div className="k-faixa">
      <label htmlFor={id}>{rotulo}: <strong>{formatar ? formatar(valor) : valor}</strong></label>
      <input id={id} className="k-faixa-controle" type="range" min={min} max={max} step={passo} value={valor}
        onChange={(e) => aoMudar(Number(e.target.value))}
        onPointerUp={(e) => aoSoltar?.(Number(e.currentTarget.value))} onKeyUp={(e) => aoSoltar?.(Number(e.currentTarget.value))} />
    </div>
  );
}
