/* Seção de uma tela: rótulo em caixa alta (ou título 2) + ação à direita ("Ver tudo") + conteúdo. */
import {useId, type ReactNode} from 'react';
import {Botao} from '../Botao/Botao.tsx';
import './Secao.css';

export interface SecaoProps {
  /** Rótulo pequeno em caixa alta ("PREFERÊNCIAS"). */
  rotulo?: string;
  /** Título 2, quando a seção é o assunto principal. */
  titulo?: ReactNode;
  acao?: {rotulo: string; onClick: () => void};
  className?: string;
  children: ReactNode;
}

export function Secao({rotulo, titulo, acao, className = '', children}: SecaoProps) {
  const id = useId();
  const temCab = rotulo || titulo || acao;
  return (
    <section className={`k-secao ${className}`.trim()} aria-labelledby={rotulo || titulo ? id : undefined}>
      {temCab && (
        <div className="k-secao-cab">
          {titulo ? <h2 id={id} className="k-secao-titulo">{titulo}</h2> : rotulo ? <h2 id={id} className="k-secao-rotulo">{rotulo}</h2> : null}
          {acao && <Botao tipo="discreto" onClick={acao.onClick}>{acao.rotulo}</Botao>}
        </div>
      )}
      {children}
    </section>
  );
}
