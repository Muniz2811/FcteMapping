import {Icone} from '../Icone/Icone.tsx';
import './Estrelas.css';

/* ---------- Estrelas ---------- */

export function Estrelas({valor, aoMudar, tamanho = 18}: {valor: number; aoMudar?: (v: number) => void; tamanho?: number}) {
  if (!aoMudar) {
    return (
      <span className="k-estrelas" role="img" aria-label={`${valor.toLocaleString('pt-BR')} de 5 estrelas`}>
        {[1, 2, 3, 4, 5].map((i) => <Icone key={i} nome="acoes/estrela" tamanho={tamanho} className={i <= Math.round(valor) ? '' : 'apagada'} />)}
      </span>
    );
  }
  return (
    <span className="k-estrelas k-estrelas--editar" role="radiogroup" aria-label="Nota">
      {[1, 2, 3, 4, 5].map((i) => (
        <button key={i} type="button" role="radio" aria-checked={valor === i} aria-label={`${i} ${i === 1 ? 'estrela' : 'estrelas'}`} onClick={() => aoMudar(i)}>
          <Icone nome="acoes/estrela" tamanho={tamanho} className={i <= valor ? '' : 'apagada'} />
        </button>
      ))}
    </span>
  );
}
