/* Cartão: a superfície de quase tudo. Cabeçalho e ações opcionais; com onClick ou href o cartão
   inteiro vira um botão ou link (e quem lê a tela ouve o rótulo dele).
   variante: padrao, grande (cantos maiores e sombra), destaque (escolhido), ia (fala do guia),
   sutil (área de apoio, sem borda), imagem (foto colada na borda). */
import type {MouseEventHandler, ReactNode} from 'react';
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
  como?: 'div' | 'section' | 'article' | 'li';
  className?: string;
  children?: ReactNode;
}

export function Cartao({variante = 'padrao', cabecalho, acoes, onClick, href, rotulo, como: Tag = 'div', className = '', children}: CartaoProps) {
  const classes = ['k-cartao', `k-cartao--${variante}`, (onClick || href) && 'k-cartao--toque', className].filter(Boolean).join(' ');
  const miolo = <>{cabecalho}{children}{acoes}</>;
  if (href) return <a className={classes} href={href} aria-label={rotulo}>{miolo}</a>;
  if (onClick) return <button type="button" className={classes} onClick={onClick} aria-label={rotulo}>{miolo}</button>;
  return <Tag className={classes}>{miolo}</Tag>;
}
