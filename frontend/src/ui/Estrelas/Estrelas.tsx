/* Estrelas: a nota de 0 a 5 com estrela parcial (4,3 enche 30% da quinta), a mesma do mapa e do RU.
   Com aoMudar vira escolha de 1 a 5 (radiogroup). */
import type {CSSProperties} from 'react';
import './Estrelas.css';

const cheio = (valor: number, i: number) => `${Math.round(Math.max(0, Math.min(1, valor - i)) * 100)}%`;

export function Estrelas({valor, aoMudar, tamanho = 16}: {valor: number; aoMudar?: (v: number) => void; tamanho?: number}) {
  const estilo = {'--estrela': `${tamanho}px`} as CSSProperties;
  if (!aoMudar) {
    return (
      <span className="k-estrelas" style={estilo} role="img" aria-label={`${valor.toLocaleString('pt-BR')} de 5 estrelas`}>
        {[0, 1, 2, 3, 4].map((i) => <i key={i} className="k-estrela" style={{'--cheio': cheio(valor, i)} as CSSProperties} />)}
      </span>
    );
  }
  return (
    <span className="k-estrelas k-estrelas--editar" style={estilo} role="radiogroup" aria-label="Nota">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={valor === n} aria-label={`${n} estrela${n > 1 ? 's' : ''}`} onClick={() => aoMudar(n)}>
          <i className="k-estrela" style={{'--cheio': n <= valor ? '100%' : '0%'} as CSSProperties} />
        </button>
      ))}
    </span>
  );
}
