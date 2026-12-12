/* Molde de toda tela: largura máxima, respiro das bordas (com a área segura do celular), espaço
   entre blocos, topo no alto e rodapé preso embaixo quando há. É o .pagina de hoje. */
import type {ReactNode} from 'react';
import './Tela.css';

export interface TelaProps {
  /** Um <Topo> (ou o cabeçalho próprio da tela). */
  topo?: ReactNode;
  /** Ações que ficam no pé da tela (continuar, salvar). */
  rodape?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function Tela({topo, rodape, className = '', children}: TelaProps) {
  return (
    <div className={`k-tela ${className}`.trim()}>
      {topo}
      {children}
      {rodape && <div className="k-tela-rodape">{rodape}</div>}
    </div>
  );
}
