/* Esqueleto: o formato do conteúdo que ainda vem, no lugar de mensagem de "Carregando…", de tela vazia
   ou da logo. Todo conteúdo assíncrono do app espera assim (decisão de 12/12).
   Um brilho só para todos: o degradê é preso na janela (background-attachment: fixed), então os
   esqueletos da tela inteira brilham juntos, como uma faixa de luz passando por cima.
   Formas: texto (barras), linha (ícone + duas barras), lista (várias linhas), cartao (bloco com texto)
   e tela (cabeçalho, cartão e lista, para a tela que ainda está baixando). */
import './Esqueleto.css';

export type FormaEsqueleto = 'texto' | 'linha' | 'lista' | 'cartao' | 'tela';

export interface EsqueletoProps {
  forma?: FormaEsqueleto;
  /** Quantas barras de texto (texto e cartão). */
  linhas?: number;
  /** Quantas linhas na lista (lista e tela). */
  quantos?: number;
  /** Bloco alto antes das linhas (foto, cartaz). */
  bloco?: boolean;
  /** O que está carregando, para o leitor de tela. */
  rotulo?: string;
  className?: string;
}

const Barras = ({n}: {n: number}) => <>{Array.from({length: n}, (_, i) => <i key={i} className="k-esqueleto-barra" />)}</>;

function Linha() {
  return (
    <span className="k-esqueleto-linha">
      <i className="k-esqueleto-icone" />
      <span className="k-esqueleto-texto"><i className="k-esqueleto-barra" /><i className="k-esqueleto-barra" /></span>
    </span>
  );
}

const Lista = ({n}: {n: number}) => <span className="k-esqueleto-lista">{Array.from({length: n}, (_, i) => <Linha key={i} />)}</span>;

function Cartao({linhas, bloco}: {linhas: number; bloco: boolean}) {
  return (
    <span className="k-esqueleto-cartao">
      {bloco && <i className="k-esqueleto-bloco" />}
      <i className="k-esqueleto-barra k-esqueleto-titulo" />
      <Barras n={linhas} />
    </span>
  );
}

export function Esqueleto({forma = 'texto', linhas = 3, quantos = 3, bloco = false, rotulo = 'Carregando…', className = ''}: EsqueletoProps) {
  return (
    <div className={`k-esqueleto k-esqueleto--${forma} ${className}`.trim()} role="status" aria-busy="true" aria-label={rotulo}>
      {forma === 'texto' && <>{bloco && <i className="k-esqueleto-bloco" />}<Barras n={linhas} /></>}
      {forma === 'linha' && <Linha />}
      {forma === 'lista' && <Lista n={quantos} />}
      {forma === 'cartao' && <Cartao linhas={linhas} bloco={bloco} />}
      {forma === 'tela' && <>
        <span className="k-esqueleto-topo"><i className="k-esqueleto-icone" /><i className="k-esqueleto-barra k-esqueleto-titulo" /></span>
        <Cartao linhas={2} bloco={bloco} />
        <i className="k-esqueleto-barra k-esqueleto-secao" />
        <Lista n={quantos} />
      </>}
    </div>
  );
}
