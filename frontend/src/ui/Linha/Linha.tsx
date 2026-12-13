/* Linha de lista: algo à esquerda (ícone, avatar, imagem) + título + texto de apoio + algo à direita
   (valor, etiqueta, interruptor, seta). Vira link com href, botão com onClick, ou <label> com `rotulo`
   (para o toque no texto ligar o Interruptor/Marcador da direita). Com `marcado` é uma opção de rádio
   (dentro de <Lista escolha>). Com `progresso`, uma barra fina sob o texto. Sozinha tem fundo de cartão; dentro de uma Lista a lista desenha a moldura. */
import type {MouseEvent, ReactNode} from 'react';
import {Etiqueta, type TomEtiqueta} from '../Etiqueta/Etiqueta.tsx';
import {Icone} from '../Icone/Icone.tsx';
import {Milton} from '../Milton/Milton.tsx';
import {BarraDeProgresso, type TomBarra} from '../BarraDeProgresso/BarraDeProgresso.tsx';
import './Linha.css';

export interface LinhaProps {
  titulo: ReactNode;
  texto?: ReactNode;
  /** Etiqueta embaixo do texto ("Combina com você"). */
  selo?: ReactNode;
  /** Cor do selo (padrão: sucesso). */
  tomSelo?: TomEtiqueta;
  /** Ícone de linha/figura à esquerda (32 px). */
  icone?: string;
  /** Ícone da IA (o pet de capelo) à esquerda: só em linhas que levam ao Milton. */
  milton?: boolean;
  /** Qualquer outra coisa à esquerda (Avatar, Imagem). */
  inicio?: ReactNode;
  /** Valor atual, em texto de apoio, antes da seta ("Claro", "Sair"). */
  valor?: ReactNode;
  direita?: ReactNode;
  /** Seta ">" à direita (vai para outra tela). */
  seta?: boolean;
  onClick?: (e: MouseEvent<HTMLButtonElement>) => void;
  href?: string;
  /** Com href: abre em outra aba. */
  novaAba?: boolean;
  /** Renderiza <label>: o toque na linha aciona o controle da direita. */
  rotulo?: boolean;
  /** Opção de uma escolha única (role=radio): o rádio aparece à direita. */
  marcado?: boolean;
  desligado?: boolean;
  /** O item em que a pessoa está (passo atual da rota): fundo sutil e título na cor da ação. */
  atual?: boolean;
  /** Barra fina sob o texto (0 a 1): missão, meta, lotação. */
  progresso?: number;
  tomProgresso?: TomBarra;
  className?: string;
}

export function Linha({titulo, texto, selo, tomSelo = 'sucesso', icone, milton, inicio, valor, direita, seta, onClick, href, novaAba, rotulo, marcado, desligado, atual, progresso, tomProgresso, className = ''}: LinhaProps) {
  const cls = `k-linha ${atual ? 'k-linha--atual' : ''} ${className}`.replace(/\s+/g, ' ').trim();
  const radio = marcado !== undefined;
  const miolo = (
    <>
      {icone && <Icone nome={icone} tamanho={32} />}
      {milton && <Milton tamanho={32} seguir={false} ia />}
      {inicio}
      <span className="k-linha-texto"><strong>{titulo}</strong>{texto && <small>{texto}</small>}{selo && <span className="k-linha-selo"><Etiqueta tom={tomSelo} tamanho="p">{selo}</Etiqueta></span>}
        {progresso !== undefined && <BarraDeProgresso valor={progresso} tom={tomProgresso} rotulo={typeof titulo === 'string' ? titulo : 'Progresso'} />}</span>
      {valor !== undefined && <span className="k-linha-valor">{valor}</span>}
      {direita}
      {radio && <span className={`k-marcador k-marcador--radio ${marcado ? 'k-marcador--marcado' : ''}`.trim()} aria-hidden="true" />}
      {seta && <Icone nome="acoes/avancar" tamanho="m" className="k-linha-seta" />}
    </>
  );
  if (href) return <a className={cls} href={href} {...(novaAba ? {target: '_blank', rel: 'noopener'} : {})}>{miolo}</a>;
  if (onClick || radio) {
    return <button type="button" className={cls} onClick={onClick} disabled={desligado}
      role={radio ? 'radio' : undefined} aria-checked={radio ? marcado : undefined}>{miolo}</button>;
  }
  if (rotulo) return <label className={cls}>{miolo}</label>;
  return <div className={cls} aria-current={atual ? 'step' : undefined}>{miolo}</div>;
}
