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
  como?: 'h2' | 'h3' | 'h4';
}

export function CabecalhoDeCartao({titulo, legenda, inicio, direita, como: H = 'h3'}: CabecalhoDeCartaoProps) {
  return (
    <div className="k-cab-cartao">
      {typeof inicio === 'string' ? <Icone nome={inicio} tamanho="badge" /> : inicio}
      <div className="k-cab-cartao-texto"><H>{titulo}</H>{legenda && <small>{legenda}</small>}</div>
      {direita}
    </div>
  );
}
