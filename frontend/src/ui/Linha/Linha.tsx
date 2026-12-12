/* Linha de lista: algo à esquerda (ícone, avatar, imagem) + título + texto de apoio + algo à direita
   (etiqueta, valor, interruptor, seta). Vira link com href, botão com onClick, ou <label> com `rotulo`
   (para o toque no texto ligar o Interruptor/Marcador da direita). Sozinha tem fundo de cartão;
   dentro de uma Lista a lista desenha a moldura. */
import type {ReactNode} from 'react';
import {Icone} from '../Icone/Icone.tsx';
import {Milton} from '../Milton/Milton.tsx';
import './Linha.css';

export interface LinhaProps {
  titulo: ReactNode;
  texto?: ReactNode;
  /** Ícone de linha/figura à esquerda (32 px). */
  icone?: string;
  /** Ícone da IA (o pet de capelo) à esquerda: só em linhas que levam ao Milton. */
  milton?: boolean;
  /** Qualquer outra coisa à esquerda (Avatar, Imagem). */
  inicio?: ReactNode;
  direita?: ReactNode;
  /** Seta ">" à direita (vai para outra tela). */
  seta?: boolean;
  onClick?: () => void;
  href?: string;
  /** Renderiza <label>: o toque na linha aciona o controle da direita. */
  rotulo?: boolean;
  className?: string;
}

export function Linha({titulo, texto, icone, milton, inicio, direita, seta, onClick, href, rotulo, className = ''}: LinhaProps) {
  const cls = `k-linha ${className}`.trim();
  const miolo = (
    <>
      {icone && <Icone nome={icone} tamanho={32} />}
      {milton && <Milton tamanho={32} seguir={false} ia />}
      {inicio}
      <span className="k-linha-texto"><strong>{titulo}</strong>{texto && <small>{texto}</small>}</span>
      {direita}
      {seta && <Icone nome="acoes/avancar" tamanho="m" className="k-linha-seta" />}
    </>
  );
  if (href) return <a className={cls} href={href}>{miolo}</a>;
  if (onClick) return <button type="button" className={cls} onClick={onClick}>{miolo}</button>;
  if (rotulo) return <label className={cls}>{miolo}</label>;
  return <div className={cls}>{miolo}</div>;
}
