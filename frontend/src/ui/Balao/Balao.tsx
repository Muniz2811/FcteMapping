/* Balão de conversa: a fala do guia (à esquerda, com o rosto) ou a sua (à direita, na cor da aba). */
import type {ReactNode} from 'react';
import {Milton} from '../Milton/Milton.tsx';
import './Balao.css';

export interface BalaoProps {
  autor: 'guia' | 'voce';
  /** Acoes ou chips de resposta embaixo da fala do guia. */
  acoes?: ReactNode;
  /** Outro rosto no lugar do guia. */
  avatar?: ReactNode;
  children: ReactNode;
}

export function Balao({autor, acoes, avatar, children}: BalaoProps) {
  return (
    <div className={`k-balao k-balao--${autor}`}>
      {autor === 'guia' && (avatar ?? <Milton tamanho={32} seguir={false} ia />)}
      <div className="k-balao-bolha">
        {children}
        {acoes}
      </div>
    </div>
  );
}
