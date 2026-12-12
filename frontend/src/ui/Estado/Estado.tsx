/* Estado da tela quando não há o que mostrar: vazio, erro, offline ou sem IA. Figura, título,
   texto e uma ação para sair dele ("Tentar de novo", "Ver todos"). */
import type {ReactNode} from 'react';
import {Milton} from '../Milton/Milton.tsx';
import {Botao} from '../Botao/Botao.tsx';
import './Estado.css';

export type TipoEstado = 'vazio' | 'erro' | 'offline' | 'sem-ia';

export interface EstadoProps {
  tipo?: TipoEstado;
  titulo: ReactNode;
  texto?: ReactNode;
  acao?: {rotulo: string; onClick: () => void};
  /** Ilustração no lugar do guia. */
  figura?: ReactNode;
  className?: string;
}

const HUMOR: Record<TipoEstado, string> = {vazio: 'neutro', erro: 'erro', offline: 'pensando', 'sem-ia': 'pensando'};

export function Estado({tipo = 'vazio', titulo, texto, acao, figura, className = ''}: EstadoProps) {
  return (
    <div className={`k-estado k-estado--${tipo} ${className}`.trim()} role={tipo === 'vazio' ? undefined : 'status'}>
      {figura ?? <Milton tamanho={72} humor={HUMOR[tipo]} seguir={false} />}
      <h2 className="k-estado-titulo">{titulo}</h2>
      {texto && <p className="k-estado-texto">{texto}</p>}
      {acao && <Botao tipo={tipo === 'vazio' ? 'secundario' : 'principal'} onClick={acao.onClick}>{acao.rotulo}</Botao>}
    </div>
  );
}
