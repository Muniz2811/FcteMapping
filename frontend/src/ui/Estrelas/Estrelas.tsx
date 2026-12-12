/* Estrelas. Três jeitos: dar a nota (aoMudar), mostrar uma nota inteira (padrão) e mostrar a média de
   verdade (exata: 3,5 enche a quarta estrela pela metade), como nos cartões de nota. */
import {Icone} from '../Icone/Icone.tsx';
import './Estrelas.css';

/** A nota como se lê no app: "4,0". */
export const textoNota = (n: number) => n.toLocaleString('pt-BR', {minimumFractionDigits: 1, maximumFractionDigits: 1});

export interface EstrelasProps {
  valor: number;
  aoMudar?: (v: number) => void;
  /** Lado do ícone em px (só nas que não são exatas). */
  tamanho?: number;
  /** Enche a última estrela só até a fração da nota. */
  exata?: boolean;
  /** Nome para o leitor de tela, quando "X de 5 estrelas" não serve. */
  rotulo?: string;
}

const CINCO = [1, 2, 3, 4, 5];

export function Estrelas({valor, aoMudar, tamanho = 18, exata, rotulo}: EstrelasProps) {
  if (exata) {
    return (
      <span className="k-estrelas k-estrelas--exata" role="img" aria-label={rotulo ?? `${textoNota(valor)} de 5 estrelas`}>
        {CINCO.map((i) => <i key={i} style={{'--cheio': `${Math.round(Math.max(0, Math.min(1, valor - i + 1)) * 100)}%`} as React.CSSProperties} />)}
      </span>
    );
  }
  if (!aoMudar) {
    return (
      <span className="k-estrelas" role="img" aria-label={rotulo ?? `${valor.toLocaleString('pt-BR')} de 5 estrelas`}>
        {CINCO.map((i) => <Icone key={i} nome="acoes/estrela" tamanho={tamanho} className={i <= Math.round(valor) ? '' : 'apagada'} />)}
      </span>
    );
  }
  return (
    <span className="k-estrelas k-estrelas--editar" role="radiogroup" aria-label={rotulo ?? 'Nota'}>
      {CINCO.map((i) => (
        <button key={i} type="button" role="radio" aria-checked={valor === i} aria-label={`${i} ${i === 1 ? 'estrela' : 'estrelas'}`} onClick={() => aoMudar(i)}>
          <Icone nome="acoes/estrela" tamanho={tamanho} className={i <= valor ? '' : 'apagada'} />
        </button>
      ))}
    </span>
  );
}
