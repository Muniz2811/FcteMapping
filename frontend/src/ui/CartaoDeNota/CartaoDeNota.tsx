/* Cartão de nota: a média das avaliações de um lugar, refeição, evento ou disciplina, com o resumo da IA.
   resumo: número grande ao lado das estrelas (ficha de sala e de prédio, no mapa).
   galera: com título e a faísca da IA ("O que a galera diz": RU, eventos, disciplinas).
   Só desenha: quem busca é o app/useNota.ts. */
import type {ReactNode} from 'react';
import {Esqueleto} from '../Carregando/Esqueleto.tsx';
import {Estrelas, textoNota} from '../Estrelas/Estrelas.tsx';
import {Icone} from '../Icone/Icone.tsx';
import './CartaoDeNota.css';

export interface PontoDaNota {texto: string; sinal: '+' | '-' | '~'}

export interface CartaoDeNotaProps {
  variante?: 'resumo' | 'galera';
  /** Na galera aparece no alto; no resumo é o nome para o leitor de tela. */
  titulo: string;
  /** Média de 0 a 5; null quando ninguém avaliou. */
  nota: number | null;
  /** "18 avaliações", "Sem avaliações ainda"… */
  legenda: ReactNode;
  /** Resumo da IA: a frase à mostra e os pontos atrás de "Ver o que falaram". */
  resumo?: {frase: string | null; pontos: PontoDaNota[]} | null;
  maxPontos?: number;
  carregando?: boolean;
  /** Embaixo do resumo da IA: a linha "De onde veio" do app. */
  origem?: ReactNode;
  /** Toque nas estrelas (só no resumo): abre todas as avaliações. */
  aoAbrir?: () => void;
  /** Botões do kit: ao lado da nota no resumo, no pé na galera. */
  acoes?: ReactNode;
  /** Etiquetas do lugar (tipo, acessibilidade): no resumo, na linha das estrelas; na galera, no pé. */
  children?: ReactNode;
}

const SINAL = {'+': {tom: 'bom', marca: '+'}, '-': {tom: 'ruim', marca: '−'}, '~': {tom: 'meio', marca: '~'}} as const;

export function CartaoDeNota({variante = 'resumo', titulo, nota, legenda, resumo, maxPontos = 3, carregando, aoAbrir, acoes, origem, children}: CartaoDeNotaProps) {
  const galera = variante === 'galera';
  const tem = nota !== null;
  const pontos = resumo?.pontos.slice(0, maxPontos) ?? [];
  const falas = pontos.length > 0 && (
    <details className="k-nota-mais">
      <summary>Ver o que falaram</summary>
      <ul>{pontos.map((p) => <li key={p.texto} className={`k-nota-ponto k-nota-ponto--${SINAL[p.sinal].tom}`}>{SINAL[p.sinal].marca} {p.texto}</li>)}</ul>
      {galera && <p className="k-nota-base">Quem avaliou não aparece.</p>}
    </details>
  );
  if (galera) {
    return (
      <section className="k-nota k-nota--galera" aria-label={titulo} aria-busy={carregando || undefined}>
        <div className="k-nota-cabeca">
          <Icone nome="acoes/estrela-cheia" tamanho={28} />
          <span><h2>{titulo}</h2><small>{legenda}</small></span>
        </div>
        {carregando && !tem && <Esqueleto linhas={2} rotulo={`Carregando ${titulo.toLowerCase()}`} />}
        {tem && <div className="k-nota-linha"><strong>{textoNota(nota)}</strong><Estrelas exata valor={nota} /></div>}
        {resumo?.frase && <p className="k-nota-frase">{resumo.frase}</p>}
        {falas}
        {resumo?.frase && origem}
        {children}
        {acoes}
      </section>
    );
  }
  if (carregando && !tem) {
    return <section className="k-nota" aria-label={titulo} aria-busy><Esqueleto forma="linha" rotulo={`Carregando ${titulo.toLowerCase()}`} /></section>;
  }
  const meio = <><Estrelas exata valor={nota ?? 0} rotulo={tem ? undefined : 'Sem avaliações'} /><small>{legenda}</small></>;
  return (
    <section className="k-nota" aria-label={titulo} aria-busy={carregando || undefined}>
      <div className="k-nota-topo">
        <strong className="k-nota-num">{tem ? textoNota(nota) : '–'}</strong>
        {aoAbrir ? <button type="button" className="k-nota-meio" onClick={aoAbrir} disabled={!tem}>{meio}</button> : <span className="k-nota-meio">{meio}</span>}
        {children && <span className="k-nota-etiquetas">{children}</span>}
        {acoes && <span className="k-nota-acoes">{acoes}</span>}
      </div>
      {resumo?.frase && (
        <div className="k-nota-ia">
          <span className="k-nota-selo"><Icone nome="abas/milton-ativo" tamanho="p" />Resumo da IA</span>
          <p className="k-nota-frase">{resumo.frase}</p>
          {falas}
          {origem}
        </div>
      )}
    </section>
  );
}
