/* Campo com rótulo em cima, ajuda embaixo e a mensagem de erro no lugar da ajuda.
   O controle (Campo, Seletor, AreaDeTexto) recebe id e aria-describedby sozinho. */
import {cloneElement, isValidElement, useId, type ReactElement, type ReactNode} from 'react';
import './CampoRotulado.css';

export interface CampoRotuladoProps {
  rotulo: ReactNode;
  children: ReactElement<{id?: string; erro?: boolean; 'aria-describedby'?: string}>;
  ajuda?: ReactNode;
  erro?: ReactNode;
  className?: string;
}

export function CampoRotulado({rotulo, children, ajuda, erro, className = ''}: CampoRotuladoProps) {
  const id = useId(), idNota = `${id}-nota`;
  const nota = erro || ajuda;
  const controle = isValidElement(children)
    ? cloneElement(children, {id: children.props.id ?? id, erro: Boolean(erro) || children.props.erro, 'aria-describedby': nota ? idNota : undefined})
    : children;
  return (
    <div className={`k-campo-rotulado ${className}`.trim()}>
      <label htmlFor={children.props.id ?? id}>{rotulo}</label>
      {controle}
      {nota && <small id={idNota} className={erro ? 'k-campo-rotulado-erro' : ''} role={erro ? 'alert' : undefined}>{nota}</small>}
    </div>
  );
}

/** Dois campos lado a lado (data e hora, início e fim). */
export function CamposLadoALado({children}: {children: ReactNode}) {
  return <div className="k-campos-lado">{children}</div>;
}
