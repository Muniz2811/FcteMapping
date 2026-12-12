/* Ícones do app. Ações de interface ("acoes/...") em traço de 2 px na cor do texto
   (icones-linha.ts); o resto são as ilustrações do Figma (badges, clima, prédios, Milton) em
   src/ui/figma. <Icone nome="acoes/buscar" /> ; <Icone nome="badges/ru" tamanho={28} />.
   Decorativos por padrão (alt vazio): o texto ao lado diz o que é. */
import {urlFigma} from '../figma-urls.ts';
import './Icone.css';
import {miolo, temIconeLinha} from './icones-linha.ts';

export const urlIcone = urlFigma;

/** Tamanhos com nome (tokens --icone-*): p 16 · m 20 · g 24 · badge 32. Número só para ilustração. */
export type TamanhoIcone = 'p' | 'm' | 'g' | 'badge' | number;
const PX: Record<string, number> = {p: 16, m: 20, g: 24, badge: 32};

export interface IconeProps {
  nome: string; tamanho?: TamanhoIcone; rotulo?: string; className?: string;
  /** Só o recorte do desenho, pintado na cor do texto (currentColor): o ícone fica da cor do lugar onde está. */
  tinta?: boolean;
}

export function Icone({nome, tamanho: t = 'g', rotulo = '', className = '', tinta}: IconeProps) {
  const tamanho = typeof t === 'number' ? t : PX[t];
  const acao = nome.startsWith('acoes/') ? nome.slice(6) : '';
  if (acao && temIconeLinha(acao)) {
    return (
      <svg className={`icone ic-linha ${className}`} width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" role={rotulo ? 'img' : undefined} aria-label={rotulo || undefined}
        aria-hidden={rotulo ? undefined : true} focusable="false" dangerouslySetInnerHTML={{__html: miolo(acao)}} />
    );
  }
  // (11/12) Fora do mapa, nada de círculo em volta: usa o desenho solto na cor do badge
  // (figma/glifos, gerado dos originais). Os badges do mapa usam imgFigma/imgIlustracao e
  // continuam com o círculo.
  const url = urlFigma(`glifos/${nome}`) || urlFigma(nome);
  if (!url) return null;
  if (tinta) {
    return <span className={`icone icone--tinta ${className}`} role={rotulo ? 'img' : undefined} aria-label={rotulo || undefined} aria-hidden={rotulo ? undefined : true}
      style={{width: tamanho, height: tamanho, '--icone-url': `url("${url}")`} as React.CSSProperties} />;
  }
  return <img className={`icone ${className}`} src={url} width={tamanho} height={tamanho} alt={rotulo} aria-hidden={rotulo ? undefined : true} draggable={false} />;
}
