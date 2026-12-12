/* Interruptor (liga/desliga). Só a chave: o texto ao lado vem da Linha (<Linha direita={<Interruptor…/>}>)
   ou de um rótulo. `rotulo` é obrigatório para o leitor de tela quando não há texto visível ligado a ele. */
import './Interruptor.css';

export interface InterruptorProps {
  ligado: boolean;
  aoMudar: (v: boolean) => void;
  rotulo?: string;
  id?: string;
  desligado?: boolean;
}

export function Interruptor({ligado, aoMudar, rotulo, id, desligado}: InterruptorProps) {
  return <input id={id} className="k-interruptor" type="checkbox" role="switch" checked={ligado} disabled={desligado} aria-label={rotulo}
    onChange={(e) => aoMudar(e.target.checked)} />;
}
