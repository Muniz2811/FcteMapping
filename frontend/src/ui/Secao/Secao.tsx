/* Seção de uma tela: título + ação à direita ("Ver tudo") + conteúdo. Um formato só (13/12: o rótulo em caixa alta
   saiu). Use só quando o bloco não se explica sozinho: cartão que já tem título, ou lista que se entende, fica sem. */
import {useId, type ReactNode} from 'react';
import {Botao} from '../Botao/Botao.tsx';
import './Secao.css';

export interface SecaoProps {
  titulo: ReactNode;
  acao?: {rotulo: string; onClick: () => void};
  className?: string;
  children: ReactNode;
}

export function Secao({titulo, acao, className = '', children}: SecaoProps) {
  const id = useId();
  return (
    <section className={`k-secao ${className}`.trim()} aria-labelledby={id}>
      <div className="k-secao-cab">
        <h2 id={id} className="k-secao-titulo">{titulo}</h2>
        {acao && <Botao tipo="discreto" onClick={acao.onClick}>{acao.rotulo}</Botao>}
      </div>
      {children}
    </section>
  );
}
