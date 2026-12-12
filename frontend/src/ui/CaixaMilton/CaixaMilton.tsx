/* "Peça qualquer coisa ao Milton…": rosto do guia + campo + microfone. `topo` a prende no alto da
   tela, no lugar onde a busca fica no mapa. */
import {useRef} from 'react';
import {Milton} from '../Milton/Milton.tsx';
import {BotaoIcone} from '../BotaoIcone/BotaoIcone.tsx';
import {useGuia} from '../../pets/usarGuia.ts';
import './CaixaMilton.css';

export interface CaixaMiltonProps {
  /** "{ao}" vira "ao Milton" (ou o pet escolhido). */
  placeholder?: string;
  aoEnviar: (texto: string) => void;
  aoFalar?: () => void;
  topo?: boolean;
  /** Só compatibilidade: o rosto aparece sempre. */
  milton?: boolean;
}

export function CaixaMilton({placeholder, aoEnviar, aoFalar, topo = false}: CaixaMiltonProps) {
  const g = useGuia();
  const dica = (placeholder ?? 'Peça qualquer coisa {ao}…').replace('{ao}', g.ao);
  const campo = useRef<HTMLInputElement>(null);
  return (
    <form className={`k-caixa-milton ${topo ? 'k-caixa-milton--topo' : ''}`.trim()} onSubmit={(e) => {
      e.preventDefault();
      const t = campo.current?.value.trim();
      if (t) { aoEnviar(t); campo.current!.value = ''; }
    }}>
      {/* (11/12) toda barra do Milton tem o rosto do pet, no mesmo tamanho da busca do mapa */}
      <Milton tamanho={32} seguir={false} ia />
      <input ref={campo} type="text" placeholder={dica} aria-label={dica.replace('…', '')} enterKeyHint="send" autoComplete="off" maxLength={1000} />
      {aoFalar && <BotaoIcone icone="acoes/microfone" rotulo={`Falar ${g.com}`} onClick={aoFalar} tamanho={40} />}
    </form>
  );
}
