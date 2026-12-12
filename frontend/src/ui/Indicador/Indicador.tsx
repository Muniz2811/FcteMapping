/* Indicador: bolinha de estado ("aberto agora", "ao vivo", cor de uma legenda). */
import './Indicador.css';

export type TomIndicador = 'sucesso' | 'alerta' | 'perigo' | 'acao' | 'neutro';

export function Indicador({tom = 'sucesso', pulsar = false, rotulo}: {tom?: TomIndicador; pulsar?: boolean; rotulo?: string}) {
  return <i className={`k-indicador k-indicador--${tom}${pulsar ? ' k-indicador--pulsar' : ''}`} role={rotulo ? 'img' : undefined} aria-label={rotulo} aria-hidden={rotulo ? undefined : true} />;
}
