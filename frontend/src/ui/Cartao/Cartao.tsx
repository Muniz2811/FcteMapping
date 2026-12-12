/* Cartão: a superfície de quase tudo. Cabeçalho e ações opcionais; com onClick ou href o cartão
   inteiro vira um botão ou link (e quem lê a tela ouve o rótulo dele).
   variante: padrao, grande (cantos maiores e sombra), destaque (escolhido), ia (fala do guia),
   sutil (área de apoio, sem borda), imagem (foto colada na borda).
   aoTocar: o cartão abre algo mas tem controles dentro (não pode ser <button>): vira role=link, e o
   toque num botão de dentro não abre o cartão. */
import type {KeyboardEvent, MouseEvent, MouseEventHandler, ReactNode} from 'react';
import './Cartao.css';

export type VarianteCartao = 'padrao' | 'grande' | 'destaque' | 'ia' | 'sutil' | 'imagem';

export interface CartaoProps {
  variante?: VarianteCartao;
  /** Um CabecalhoDeCartao (ou qualquer nó) no alto. */
  cabecalho?: ReactNode;
  /** Uma fileira Acoes no pé. */
  acoes?: ReactNode;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  href?: string;
  /** Nome para o leitor de tela quando o cartão inteiro é tocável. */
  rotulo?: string;
  /** Cartão tocável que tem botões dentro (o prato do RU). */
  aoTocar?: () => void;
  /** Carregando: aria-busy. */
  ocupado?: boolean;
  como?: 'div' | 'section' | 'article' | 'li';
  className?: string;
  children?: ReactNode;
}

export function Cartao({variante = 'padrao', cabecalho, acoes, onClick, href, aoTocar, ocupado, rotulo, como: Tag = 'div', className = '', children}: CartaoProps) {
  const classes = ['k-cartao', `k-cartao--${variante}`, (onClick || href || aoTocar) && 'k-cartao--toque', className].filter(Boolean).join(' ');
  const miolo = <>{cabecalho}{children}{acoes}</>;
  if (href) return <a className={classes} href={href} aria-label={rotulo}>{miolo}</a>;
  if (onClick) return <button type="button" className={classes} onClick={onClick} aria-label={rotulo}>{miolo}</button>;
  if (aoTocar) {
    const deDentro = (e: MouseEvent | KeyboardEvent) => (e.target as Element).closest('button, a, input, label, [role=radio], [role=tab]') !== null;
    return (
      <Tag className={classes} role="link" tabIndex={0} aria-label={rotulo} aria-busy={ocupado || undefined}
        onClick={(e) => { if (!deDentro(e)) aoTocar(); }}
        onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !deDentro(e)) { e.preventDefault(); aoTocar(); } }}>{miolo}</Tag>
    );
  }
  return <Tag className={classes} aria-busy={ocupado || undefined}>{miolo}</Tag>;
}
