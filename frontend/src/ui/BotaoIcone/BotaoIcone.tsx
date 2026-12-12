/* Botão só com ícone: voltar, fechar, microfone, +/−, setas. `rotulo` é obrigatório (leitor de tela
   e dica ao passar o mouse). Neutro: círculo sutil com borda; contorno: fundo da superfície;
   limpo: sem fundo; principal: cor da aba. */
import type {ButtonHTMLAttributes} from 'react';
import {Icone} from '../Icone/Icone.tsx';
import './BotaoIcone.css';

export type TipoBotaoIcone = 'neutro' | 'contorno' | 'limpo' | 'principal';

export interface BotaoIconeProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icone: string;
  rotulo: string;
  tipo?: TipoBotaoIcone;
  /** Diâmetro em px (padrão 40; o alvo de toque nunca fica abaixo de 44). */
  tamanho?: number;
  /** Botão de liga/desliga (aria-pressed). */
  pressionado?: boolean;
}

export function classesDoBotaoIcone(tipo: TipoBotaoIcone = 'neutro'): string {
  return `k-botao-icone k-botao-icone--${tipo}`;
}

export function BotaoIcone({icone, rotulo, tipo = 'neutro', tamanho = 40, pressionado, className = '', style, ...resto}: BotaoIconeProps) {
  return (
    <button type="button" className={`${classesDoBotaoIcone(tipo)} ${className}`.trim()} style={{width: tamanho, height: tamanho, ...style}}
      aria-label={rotulo} title={rotulo} aria-pressed={pressionado} {...resto}>
      <Icone nome={icone} tamanho={Math.round(tamanho * .6)} />
    </button>
  );
}
