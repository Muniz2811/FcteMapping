/* Marcador: caixa de seleção (várias) ou rádio (uma). Com `rotulo` vira um <label> clicável inteiro. */
import type {ReactNode} from 'react';
import '../Texto/Texto.css';
import './Marcador.css';

export interface MarcadorProps {
  tipo?: 'caixa' | 'radio';
  marcado: boolean;
  aoMudar: (v: boolean) => void;
  rotulo?: ReactNode;
  /** Grupo do rádio. */
  nome?: string;
  desligado?: boolean;
  ariaLabel?: string;
}

export function Marcador({tipo = 'caixa', marcado, aoMudar, rotulo, nome, desligado, ariaLabel}: MarcadorProps) {
  const entrada = <input className={`k-marcador k-marcador--${tipo}`} type={tipo === 'caixa' ? 'checkbox' : 'radio'} name={nome} checked={marcado}
    disabled={desligado} aria-label={rotulo ? undefined : ariaLabel} onChange={(e) => aoMudar(e.target.checked)} />;
  if (!rotulo) return entrada;
  return <label className="k-marcador-rotulo">{entrada}<span className="k-texto k-texto--corpo">{rotulo}</span></label>;
}
