/* Ações: a fileira de botões de um cartão, folha ou formulário, com o espaço e a quebra de sempre.
   bloco: um embaixo do outro, largura inteira · fixa: presa no rodapé da tela (entrevistas). */
import type {ReactNode} from 'react';
import './Acoes.css';

export function Acoes({children, alinhar = 'inicio', bloco, fixa, className = ''}: {children: ReactNode; alinhar?: 'inicio' | 'fim' | 'centro' | 'espalhar'; bloco?: boolean; fixa?: boolean; className?: string}) {
  return <div className={`k-acoes k-acoes--${alinhar} ${bloco ? 'k-acoes--bloco' : ''} ${fixa ? 'k-acoes--fixa' : ''} ${className}`.trim()}>{children}</div>;
}
