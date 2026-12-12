/* DataHora: o selo de data (dia grande, mês embaixo) ou de hora ("14:00") ao lado de um evento, aula ou refeição. */
import './DataHora.css';

export type DataHoraProps =
  | {dia: string | number; mes: string; hora?: never; fim?: never; tom?: 'destaque' | 'sutil'; rotulo?: string}
  | {hora: string; fim?: string; dia?: never; mes?: never; tom?: 'destaque' | 'sutil'; rotulo?: string};

export function DataHora({dia, mes, hora, fim, tom = 'destaque', rotulo}: DataHoraProps) {
  if (hora !== undefined) {
    return <span className={`k-datahora k-datahora--hora k-datahora--${tom}`} aria-label={rotulo}><strong>{hora}</strong>{fim && <small>{fim}</small>}</span>;
  }
  return <span className={`k-datahora k-datahora--${tom}`} aria-label={rotulo}><strong>{dia}</strong><small>{mes}</small></span>;
}
