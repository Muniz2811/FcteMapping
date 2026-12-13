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
  /** A figura na cor da aba, em vez da cor do desenho. */
  tinta?: boolean;
  ativo?: boolean;
  onClick?: () => void;
  /** Dentro de um radiogroup: role=radio em vez de botão de alternar. */
  radio?: boolean;
  direita?: ReactNode;
  desligado?: boolean;
  /** Figura em cima e título embaixo, centrados (grade de escolhas da entrevista). */
  vertical?: boolean;
  className?: string;
}

export function Opcao({titulo, texto, icone, figura, tinta, ativo, onClick, radio, direita, desligado, vertical, className = ''}: OpcaoProps) {
  return (
    <button type="button" disabled={desligado} className={['k-opcao', ativo && 'k-opcao--ativa', vertical && 'k-opcao--vertical', className].filter(Boolean).join(' ')}
      role={radio ? 'radio' : undefined} aria-checked={radio ? Boolean(ativo) : undefined} aria-pressed={radio ? undefined : ativo} onClick={onClick}>
      {icone && <span className="k-opcao-figura"><Icone nome={icone} tamanho={36} /></span>}
      {figura && <span className="k-opcao-figura"><Icone nome={figura} tinta={tinta} tamanho={vertical ? 56 : 48} /></span>}
      <span className="k-opcao-texto"><strong>{titulo}</strong>{texto && <small>{texto}</small>}</span>
      {direita}
    </button>
  );
}
