/* Avaliar: a pergunta + rostos (Ruim/Ok/Bom) ou 5 estrelas. Um só jeito de dar nota no app. */
import type {ReactNode} from 'react';
import {Rostos, type Nota3} from '../Rosto/Rosto.tsx';
import {Estrelas} from '../Estrelas/Estrelas.tsx';
import './Avaliar.css';

export type AvaliarProps =
  | {tipo: 'rostos'; pergunta?: ReactNode; valor: Nota3 | null; aoMudar: (v: Nota3) => void}
  | {tipo: 'estrelas'; pergunta?: ReactNode; valor: number; aoMudar: (v: number) => void};

export function Avaliar(p: AvaliarProps) {
  return (
    <div className={`k-avaliar k-avaliar--${p.tipo}`}>
      {p.pergunta && <p className="k-avaliar-pergunta">{p.pergunta}</p>}
      {p.tipo === 'rostos' ? <Rostos valor={p.valor} aoMudar={p.aoMudar} /> : <Estrelas valor={p.valor} aoMudar={p.aoMudar} tamanho={32} />}
    </div>
  );
}
