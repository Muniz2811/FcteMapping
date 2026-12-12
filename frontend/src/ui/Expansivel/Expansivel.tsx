/* Expansível (sanfona): uma chave que abre e fecha uma gaveta com altura animada. O conteúdo só existe
   enquanto aberto (ou fechando). Controlado (aberto + aoAlternar) ou sozinho (abertoInicial).
   A tela pode tingir o realce do toque com --expansivel-realce. */
import {useId, useState, type ReactNode} from 'react';
import {Icone} from '../Icone/Icone.tsx';
import './Expansivel.css';

export interface ExpansivelProps {
  /** O que aparece na chave (título, resumo, ícones). */
  chave: ReactNode;
  children: ReactNode;
  aberto?: boolean;
  aoAlternar?: (aberto: boolean) => void;
  abertoInicial?: boolean;
  /** Seta à direita da chave (padrão: sim). */
  seta?: boolean;
  className?: string;
  /** Classe extra da chave, para o layout do conteúdo dela. */
  classeChave?: string;
}

export function Gaveta({aberta, id, children}: {aberta: boolean; id?: string; children: ReactNode}) {
  const [montada, setMontada] = useState(aberta);
  if (aberta && !montada) setMontada(true);
  return (
    <div id={id} className={`k-gaveta ${aberta ? 'aberta' : ''}`} inert={!aberta}
      onTransitionEnd={(e) => { if (e.target === e.currentTarget && !aberta) setMontada(false); }}>
      <div>{montada ? children : null}</div>
    </div>
  );
}

export function Expansivel({chave, children, aberto, aoAlternar, abertoInicial = false, seta = true, className = '', classeChave = ''}: ExpansivelProps) {
  const id = useId();
  const [sozinho, setSozinho] = useState(abertoInicial);
  const aberta = aberto ?? sozinho;
  const alternar = () => { aoAlternar?.(!aberta); if (aberto === undefined) setSozinho(!aberta); };
  return (
    <div className={`k-expansivel ${aberta ? 'aberto' : ''} ${className}`.trim()}>
      <button type="button" className={`k-expansivel-chave ${classeChave}`.trim()} aria-expanded={aberta} aria-controls={id} onClick={alternar}>
        {chave}
        {seta && <Icone nome="acoes/avancar" tamanho="m" className="k-expansivel-seta" />}
      </button>
      <Gaveta aberta={aberta} id={id}>{children}</Gaveta>
    </div>
  );
}
