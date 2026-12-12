/* Botão: o único do app. Principal (cor da aba), secundário (fundo sutil), fantasma (contorno),
   perigo, texto (link de ação: "Corrigir", "Ver tudo") e discreto (dispensar: "Pular", "Agora não"). Com `href` vira <a> com o mesmo visual.
   As classes saem de classesDoBotao, que o montador de HTML do mapa também usa. */
import type {AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode} from 'react';
import {Icone} from '../Icone/Icone.tsx';
import './Botao.css';

export type TipoBotao = 'principal' | 'secundario' | 'fantasma' | 'perigo' | 'texto' | 'discreto';
export type TamanhoBotao = 'sm' | 'md' | 'lg';

interface Comum {
  tipo?: TipoBotao;
  tamanho?: TamanhoBotao;
  /** Ocupa a largura toda. */
  bloco?: boolean;
  icone?: string;
  iconeDepois?: string;
  carregando?: boolean;
  children?: ReactNode;
}
export type BotaoProps = Comum & (
  | ({href?: undefined} & ButtonHTMLAttributes<HTMLButtonElement>)
  | ({href: string} & AnchorHTMLAttributes<HTMLAnchorElement>)
);

export function classesDoBotao({tipo = 'principal', tamanho = 'md', bloco = false}: Pick<Comum, 'tipo' | 'tamanho' | 'bloco'> = {}): string {
  return `k-botao k-botao--${tipo} k-botao--${tamanho}${bloco ? ' k-botao--bloco' : ''}`;
}

export function Botao({tipo, tamanho, bloco, icone, iconeDepois, carregando = false, className = '', children, ...resto}: BotaoProps) {
  const classes = `${classesDoBotao({tipo, tamanho, bloco})}${carregando ? ' k-botao--carregando' : ''} ${className}`.trim();
  const tam = tamanho === 'sm' ? 'p' : 'm';
  const miolo = <>
    {icone && <Icone nome={icone} tamanho={tam} />}
    {children !== undefined && <span className="k-botao-texto">{children}</span>}
    {iconeDepois && <Icone nome={iconeDepois} tamanho={tam} />}
  </>;
  if ('href' in resto && resto.href !== undefined) {
    return <a className={classes} {...(resto as AnchorHTMLAttributes<HTMLAnchorElement>)}>{miolo}</a>;
  }
  const b = resto as ButtonHTMLAttributes<HTMLButtonElement>;
  return <button type="button" className={classes} aria-busy={carregando || undefined} {...b} disabled={b.disabled || carregando}>{miolo}</button>;
}
