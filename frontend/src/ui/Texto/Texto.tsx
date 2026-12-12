/* Texto: todo texto corrido do app (corpo, apoio, legenda, rótulo). Tamanho e peso vêm do tipo,
   cor do tom. Nada de <p className="…"> em tela: use <Texto>. Título é <Titulo>. */
import type {ReactNode} from 'react';
import './Texto.css';

export type TipoTexto = 'corpo' | 'corpo-forte' | 'apoio' | 'legenda' | 'rotulo';
export type TomTexto = 'primario' | 'secundario' | 'suave' | 'acao' | 'perigo' | 'sucesso' | 'alerta' | 'herdado';

export interface TextoProps {
  tipo?: TipoTexto;
  tom?: TomTexto;
  como?: 'p' | 'span' | 'small' | 'strong' | 'div' | 'label';
  alinhar?: 'inicio' | 'centro' | 'fim';
  /** Corta em N linhas com reticências. */
  linhas?: number;
  id?: string;
  htmlFor?: string;
  className?: string;
  children: ReactNode;
}

const TOM_PADRAO: Record<TipoTexto, TomTexto> = {corpo: 'primario', 'corpo-forte': 'primario', apoio: 'secundario', legenda: 'secundario', rotulo: 'secundario'};

export function Texto({tipo = 'corpo', tom, como = 'p', alinhar, linhas, id, htmlFor, className = '', children}: TextoProps) {
  const Tag = como;
  const classes = ['k-texto', `k-texto--${tipo}`, `k-tom--${tom ?? TOM_PADRAO[tipo]}`, alinhar && `k-alinhar--${alinhar}`, linhas && 'k-texto--cortar', className].filter(Boolean).join(' ');
  return <Tag id={id} htmlFor={Tag === 'label' ? htmlFor : undefined} className={classes} style={linhas ? {WebkitLineClamp: linhas} : undefined}>{children}</Tag>;
}
