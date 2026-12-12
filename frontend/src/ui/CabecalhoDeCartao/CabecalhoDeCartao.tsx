/* Cabeçalho de cartão: ícone/avatar + título + legenda + algo à direita (etiqueta, botão). */
import type {ReactNode} from 'react';
import {Icone} from '../Icone/Icone.tsx';
import './CabecalhoDeCartao.css';

export interface CabecalhoDeCartaoProps {
  titulo: ReactNode;
  legenda?: ReactNode;
  /** Nome de ícone ou qualquer nó (Avatar, Milton, DataHora). */
  inicio?: string | ReactNode;
  direita?: ReactNode;
  /** Nível do título no documento. */
  como?: 'h2' | 'h3' | 'h4' | 'p';
  /** O título é o valor em destaque ("~12 min", "Fechado"), no peso do Titulo 2, com a legenda embaixo. */
  destaque?: boolean;
}

export function CabecalhoDeCartao({titulo, legenda, inicio, direita, como: H = 'h3', destaque}: CabecalhoDeCartaoProps) {
  return (
    <div className={`k-cab-cartao ${destaque ? 'k-cab-cartao--destaque' : ''}`.trim()}>
      {typeof inicio === 'string' ? <Icone nome={inicio} tamanho="badge" /> : inicio}
      <div className="k-cab-cartao-texto"><H>{titulo}</H>{legenda && <small>{legenda}</small>}</div>
      {direita}
    </div>
  );
}
