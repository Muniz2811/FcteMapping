/* Segmentado: escolher uma entre poucas opções num trilho (filtro, abas de uma tela, andar).
   Um fundo só desliza até a escolhida (app/movimento.ts). `abas` muda a semântica para tablist. */
import type {ReactNode} from 'react';
import {Icone} from '../Icone/Icone.tsx';
import './Segmentado.css';

export interface OpcaoSegmentado<T extends string> {id: T; rotulo: ReactNode; icone?: string}

export interface SegmentadoProps<T extends string> {
  opcoes: OpcaoSegmentado<T>[];
  valor: T;
  aoMudar: (v: T) => void;
  rotulo: string;
  /** trilho: fundo sutil e a escolhida em superfície · pilula: a escolhida na cor de ação. */
  variante?: 'trilho' | 'pilula';
  abas?: boolean;
  className?: string;
}

export function Segmentado<T extends string>({opcoes, valor, aoMudar, rotulo, variante = 'trilho', abas, className = ''}: SegmentadoProps<T>) {
  return (
    <div className={`k-segmentado k-segmentado--${variante} ${className}`.trim()} role={abas ? 'tablist' : 'radiogroup'} aria-label={rotulo}>
      {opcoes.map((o) => {
        const ativo = o.id === valor;
        return (
          <button key={o.id} type="button" className={ativo ? 'ativo' : ''} onClick={() => aoMudar(o.id)}
            role={abas ? 'tab' : 'radio'} aria-selected={abas ? ativo : undefined} aria-checked={abas ? undefined : ativo}>
            {o.icone && <Icone nome={o.icone} tamanho="p" />}{o.rotulo}
          </button>
        );
      })}
    </div>
  );
}
