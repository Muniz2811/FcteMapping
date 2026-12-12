/* Molde de detalhe (evento, disciplina, sala): topo, capa, as seções e as ações presas no pé. */
import type {ReactNode} from 'react';
import {Topo, type TopoProps} from '../Topo/Topo.tsx';
import {Acoes} from '../Acoes/Acoes.tsx';
import {Tela} from './Tela.tsx';

export interface TelaDeDetalheProps extends Omit<TopoProps, 'className'> {
  /** Uma Imagem de capa. */
  capa?: ReactNode;
  /** Botões do pé (fixos ao rolar). */
  acoes?: ReactNode;
  children: ReactNode;
}

export function TelaDeDetalhe({capa, acoes, children, ...topo}: TelaDeDetalheProps) {
  return (
    <Tela topo={<Topo {...topo} />} rodape={acoes ? <Acoes bloco fixa>{acoes}</Acoes> : undefined}>
      {capa}
      {children}
    </Tela>
  );
}
