/* Aviso flutuante (toast): uma frase curta no alto da tela, com ação opcional ("Desfazer"). Some
   sozinho depois de `duracao` ms (0 = fica até fechar). O leitor de tela anuncia. */
import {useEffect, type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {Botao} from '../Botao/Botao.tsx';
import './AvisoFlutuante.css';

export interface AvisoFlutuanteProps {
  aberto: boolean;
  aoFechar: () => void;
  acao?: {rotulo: string; onClick: () => void};
  duracao?: number;
  children: ReactNode;
}

export function AvisoFlutuante({aberto, aoFechar, acao, duracao = 4000, children}: AvisoFlutuanteProps) {
  useEffect(() => {
    if (!aberto || !duracao) return;
    const t = setTimeout(aoFechar, duracao);
    return () => clearTimeout(t);
  }, [aberto, duracao, aoFechar]);
  return createPortal(
    <div className="k-aviso-flutuante-area" role="status" aria-live="polite">
      {aberto && (
        <div className="k-aviso-flutuante">
          <span>{children}</span>
          {acao && <Botao tipo="texto" tamanho="sm" onClick={() => { acao.onClick(); aoFechar(); }}>{acao.rotulo}</Botao>}
        </div>
      )}
    </div>,
    document.body,
  );
}
