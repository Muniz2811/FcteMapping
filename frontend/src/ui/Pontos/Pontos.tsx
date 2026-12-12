/* Pontos: em que passo a pessoa está (entrevistas, cartões que passam). O atual é mais largo. */
import './Pontos.css';

export function Pontos({total, atual, rotulo}: {total: number; atual: number; rotulo?: string}) {
  return (
    <div className="k-pontos" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={atual + 1} aria-label={rotulo ?? `Passo ${atual + 1} de ${total}`}>
      {Array.from({length: total}, (_, i) => <i key={i} className={i === atual ? 'atual' : i < atual ? 'feito' : ''} />)}
    </div>
  );
}
