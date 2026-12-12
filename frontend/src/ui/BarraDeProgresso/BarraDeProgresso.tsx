/* Barra de progresso (faltas, conclusão, lotação) e Colunas (movimento por hora). */
import './BarraDeProgresso.css';

export type TomBarra = 'acao' | 'sucesso' | 'alerta' | 'perigo' | 'neutro';

export interface BarraDeProgressoProps {valor: number; max?: number; tom?: TomBarra; espessura?: 'fina' | 'grossa'; rotulo: string}

export function BarraDeProgresso({valor, max = 1, tom = 'acao', espessura = 'fina', rotulo}: BarraDeProgressoProps) {
  const p = Math.max(0, Math.min(1, max ? valor / max : 0));
  return (
    <span className={`k-barra k-barra--${espessura} k-barra--${tom}`} role="progressbar" aria-label={rotulo} aria-valuemin={0} aria-valuemax={max} aria-valuenow={valor}>
      <i style={{width: `${p * 100}%`}} />
    </span>
  );
}

export interface ColunasProps {
  /** Um valor por coluna, de 0 a 1. */
  valores: number[];
  /** Coluna em destaque (agora). */
  destaque?: number;
  rotulo: string;
  altura?: number;
}

export function Colunas({valores, destaque, rotulo, altura = 32}: ColunasProps) {
  return (
    <span className="k-colunas" role="img" aria-label={rotulo} style={{height: altura}}>
      {valores.map((v, i) => <i key={i} className={i === destaque ? 'agora' : ''} style={{height: `${Math.max(.08, Math.min(1, v)) * 100}%`}} />)}
    </span>
  );
}
