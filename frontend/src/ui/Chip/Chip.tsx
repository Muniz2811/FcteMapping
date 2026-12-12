/* Chip: filtro, sugestão ou etiqueta tocável. Com onClick vira botão (aria-pressed), com href vira link,
   sem nenhum dos dois é só um rótulo. Chips agrupa: quebra a linha ou rola de lado. */
import type {ReactNode} from 'react';
import {Icone} from '../Icone/Icone.tsx';
import './Chip.css';

export type TamanhoChip = 'p' | 'm' | 'g';

export interface ChipProps {
  children: ReactNode;
  ativo?: boolean;
  onClick?: () => void;
  href?: string;
  /** Fundo da superfície com borda (padrão: fundo sutil sem borda). */
  contorno?: boolean;
  /** p: filtro compacto · m: padrão · g: escolha grande nas entrevistas (44 px). */
  tamanho?: TamanhoChip;
  icone?: string;
  /** Sugestão da IA (pergunta pronta ao Milton): fundo amarelo da faísca. */
  ia?: boolean;
  className?: string;
}

export function classesDoChip({ativo, contorno, ia, tamanho = 'm', className = ''}: Pick<ChipProps, 'ativo' | 'contorno' | 'ia' | 'tamanho' | 'className'>) {
  return ['k-chip', `k-chip--${tamanho}`, contorno && 'k-chip--contorno', ia && 'k-chip--ia', ativo && 'k-chip--ativo', className].filter(Boolean).join(' ');
}

export function Chip({children, ativo, onClick, href, contorno, tamanho, icone, ia, className}: ChipProps) {
  const cls = classesDoChip({ativo, contorno, ia, tamanho, className});
  const miolo = <>{icone && <Icone nome={icone} tamanho="p" tinta={ia} className={ia ? 'k-chip-ia-icone' : undefined} />}{children}</>;
  if (href) return <a className={cls} href={href}>{miolo}</a>;
  if (onClick) return <button type="button" className={cls} aria-pressed={ativo} onClick={onClick}>{miolo}</button>;
  return <span className={cls}>{miolo}</span>;
}

export function Chips({children, rolar, rotulo, className = ''}: {children: ReactNode; rolar?: boolean; rotulo?: string; className?: string}) {
  return <div className={`k-chips ${rolar ? 'k-chips--rolar' : ''} ${className}`.trim()} role={rotulo ? 'group' : undefined} aria-label={rotulo}>{children}</div>;
}
