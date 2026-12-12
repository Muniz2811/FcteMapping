/* Aviso: uma frase curta com ícone ou o rostinho do guia, e uma ação opcional ("Desfazer", "Ver").
   tom: sutil (dica), info, sucesso, alerta, perigo, ia (fala do Milton). */
import type {ReactNode} from 'react';
import {Icone} from '../Icone/Icone.tsx';
import {Milton} from '../Milton/Milton.tsx';
import {Botao} from '../Botao/Botao.tsx';
import './Aviso.css';

export type TomAviso = 'sutil' | 'info' | 'sucesso' | 'alerta' | 'perigo' | 'ia';

export interface AvisoProps {
  children: ReactNode;
  tom?: TomAviso;
  icone?: string;
  /** Rostinho do guia à esquerda (padrão no tom ia). */
  milton?: boolean;
  humor?: string;
  acao?: {rotulo: string; onClick: () => void};
  /** Texto menor (legenda). */
  compacto?: boolean;
  /** Anuncia ao leitor de tela quando aparece. */
  anunciar?: boolean;
  className?: string;
}

export function Aviso({children, tom = 'sutil', icone, milton, humor = 'neutro', acao, compacto, anunciar, className = ''}: AvisoProps) {
  const comMilton = milton ?? (tom === 'ia' && !icone);
  return (
    <div className={`k-aviso k-aviso--${tom} ${compacto ? 'k-aviso--compacto' : ''} ${className}`.trim()}
      role={anunciar ? (tom === 'perigo' || tom === 'alerta' ? 'alert' : 'status') : undefined}>
      {comMilton ? <Milton tamanho={compacto ? 28 : 32} humor={humor} seguir={false} ia={tom === 'ia'} /> : icone ? <Icone nome={icone} tamanho="m" className="k-aviso-icone" tinta /> : null}
      <p>{children}</p>
      {acao && <Botao tipo="texto" tamanho="sm" onClick={acao.onClick}>{acao.rotulo}</Botao>}
    </div>
  );
}
