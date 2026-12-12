/* Opção grande (entrevistas e escolhas de caminho): figura + título + texto. Selecionada: borda de destaque. */
import type {ReactNode} from 'react';
import {Icone} from '../Icone/Icone.tsx';
import './Opcao.css';

export interface OpcaoProps {
  titulo: ReactNode;
  texto?: ReactNode;
  /** Ícone de linha (36 px). */
  icone?: string;
  /** Figura colorida (48 px). */
  figura?: string;
  ativo?: boolean;
  onClick?: () => void;
  /** Dentro de um radiogroup: role=radio em vez de botão de alternar. */
  radio?: boolean;
  direita?: ReactNode;
  className?: string;
}

export function Opcao({titulo, texto, icone, figura, ativo, onClick, radio, direita, className = ''}: OpcaoProps) {
  return (
    <button type="button" className={`k-opcao ${ativo ? 'k-opcao--ativa' : ''} ${className}`.trim()}
      role={radio ? 'radio' : undefined} aria-checked={radio ? Boolean(ativo) : undefined} aria-pressed={radio ? undefined : ativo} onClick={onClick}>
      {icone && <span className="k-opcao-figura"><Icone nome={icone} tamanho={36} /></span>}
      {figura && <span className="k-opcao-figura"><Icone nome={figura} tamanho={48} /></span>}
      <span className="k-opcao-texto"><strong>{titulo}</strong>{texto && <small>{texto}</small>}</span>
      {direita}
    </button>
  );
}
