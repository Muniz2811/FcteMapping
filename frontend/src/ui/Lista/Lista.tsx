/* Lista de Linhas (ou de Cartões). agrupada: tudo num cartão só, com divisor entre os itens (o
   .grupo-lista do Perfil); simples: itens soltos com espaço entre eles (.lista-simples). */
import {Children, type ReactNode} from 'react';
import './Lista.css';

export interface ListaProps {
  variante?: 'agrupada' | 'simples';
  /** Nome da lista para o leitor de tela. */
  rotulo?: string;
  className?: string;
  children: ReactNode;
}

export function Lista({variante = 'simples', rotulo, className = '', children}: ListaProps) {
  return (
    <ul className={`k-lista k-lista--${variante} ${className}`.trim()} aria-label={rotulo}>
      {Children.toArray(children).map((filho, i) => <li key={i}>{filho}</li>)}
    </ul>
  );
}
