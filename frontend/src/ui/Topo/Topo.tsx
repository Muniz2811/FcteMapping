/* Topo da tela: voltar + título da tela + subtítulo + algo à direita (BotaoIcone, Botao, Avatar).
   Um por tela; o título é o h1. */
import type {ReactNode} from 'react';
import {BotaoIcone} from '../BotaoIcone/BotaoIcone.tsx';
import {Milton} from '../Milton/Milton.tsx';
import './Topo.css';

export interface TopoProps {
  titulo: ReactNode;
  subtitulo?: ReactNode;
  aoVoltar?: () => void;
  /** Rostinho do guia antes do título. */
  milton?: boolean;
  /** Avatar ou ícone antes do título. */
  inicio?: ReactNode;
  direita?: ReactNode;
  className?: string;
}

export function Topo({titulo, subtitulo, aoVoltar, milton, inicio, direita, className = ''}: TopoProps) {
  return (
    <header className={`k-topo ${className}`.trim()}>
      {aoVoltar && <BotaoIcone icone="acoes/voltar" rotulo="Voltar" onClick={aoVoltar} />}
      {milton && <Milton tamanho={40} />}
      {inicio}
      <div className="k-topo-texto">
        <h1>{titulo}</h1>
        {subtitulo && <p>{subtitulo}</p>}
      </div>
      {direita}
    </header>
  );
}
