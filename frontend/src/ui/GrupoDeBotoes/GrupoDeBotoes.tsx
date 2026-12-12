/* Botões de ícone empilhados num bloco só, por cima do mapa: zoom, vista, onde estou. Cada filho é um
   BotaoIcone tipo="limpo"; o bloco dá o fundo, a sombra e a linha entre eles. */
import type {ReactNode} from 'react';
import './GrupoDeBotoes.css';

export interface GrupoDeBotoesProps {
  /** Nome do grupo para o leitor de tela ("Zoom", "Vista"). */
  rotulo: string;
  className?: string;
  children: ReactNode;
}

export function GrupoDeBotoes({rotulo, className = '', children}: GrupoDeBotoesProps) {
  return <div role="group" aria-label={rotulo} className={`k-grupo-botoes ${className}`.trim()}>{children}</div>;
}
