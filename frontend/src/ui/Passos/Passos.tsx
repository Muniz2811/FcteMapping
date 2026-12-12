/* Passos: os pontinhos de uma entrevista + "2 de 4" (atual começa em 0). */
import {Pontos} from '../Pontos/Pontos.tsx';
import './Passos.css';

export function Passos({atual, total, texto = true}: {atual: number; total: number; texto?: boolean}) {
  return (
    <div className="k-passos">
      <Pontos atual={atual} total={total} />
      {texto && <small aria-hidden="true">{atual + 1} de {total}</small>}
    </div>
  );
}
