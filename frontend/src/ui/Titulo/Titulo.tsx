/* Título: 1 = da tela (um por tela, no Topo), 2 = de seção ou folha, 3 = de cartão ou linha.
   A tag segue o nível (h1/h2/h3); `como` troca só a tag, nunca o visual. */
import type {ReactNode} from 'react';
import '../Texto/Texto.css';
import './Titulo.css';

export interface TituloProps {
  nivel?: 1 | 2 | 3;
  como?: 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'span' | 'strong';
  tom?: 'primario' | 'secundario' | 'herdado';
  alinhar?: 'inicio' | 'centro' | 'fim';
  linhas?: number;
  id?: string;
  className?: string;
  children: ReactNode;
}

export function Titulo({nivel = 1, como, tom = 'primario', alinhar, linhas, id, className = '', children}: TituloProps) {
  const Tag = como ?? (`h${nivel}` as 'h1' | 'h2' | 'h3');
  const classes = ['k-titulo', `k-titulo--${nivel}`, `k-tom--${tom}`, alinhar && `k-alinhar--${alinhar}`, linhas && 'k-texto--cortar', className].filter(Boolean).join(' ');
  return <Tag id={id} className={classes} style={linhas ? {WebkitLineClamp: linhas} : undefined}>{children}</Tag>;
}
