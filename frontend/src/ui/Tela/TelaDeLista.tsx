/* Molde de lista (eventos, avaliações, equipe, faltas): topo, filtros em chips, a lista e, sem
   itens, o estado vazio. */
import {Children, type ReactNode} from 'react';
import {Topo, type TopoProps} from '../Topo/Topo.tsx';
import {Estado, type EstadoProps} from '../Estado/Estado.tsx';
import {Tela} from './Tela.tsx';

export interface TelaDeListaProps extends Omit<TopoProps, 'className'> {
  /** Uma fileira Chips de filtro. */
  filtros?: ReactNode;
  /** O que mostrar quando a lista está vazia. */
  vazio: EstadoProps;
  rodape?: ReactNode;
  children?: ReactNode;
}

export function TelaDeLista({filtros, vazio, rodape, children, ...topo}: TelaDeListaProps) {
  const temItens = Children.toArray(children).length > 0;
  return (
    <Tela topo={<Topo {...topo} />} rodape={rodape}>
      {filtros}
      {temItens ? children : <Estado {...vazio} />}
    </Tela>
  );
}
