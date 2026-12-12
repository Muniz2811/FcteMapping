/* Barra de progresso (faltas, conclusão, lotação) e Colunas (movimento por hora). */
import './BarraDeProgresso.css';

/** herdado: a cor do texto em volta (cartão com cor própria, como o do pet). */
export type TomBarra = 'acao' | 'sucesso' | 'alerta' | 'perigo' | 'neutro' | 'herdado';

export interface BarraDeProgressoProps {valor: number; max?: number; tom?: TomBarra; espessura?: 'fina' | 'grossa'; rotulo: string}

export function BarraDeProgresso({valor, max = 1, tom = 'acao', espessura = 'fina', rotulo}: BarraDeProgressoProps) {
  const p = Math.max(0, Math.min(1, max ? valor / max : 0));
  return (
    <span className={`k-barra k-barra--${espessura} k-barra--${tom}`} role="progressbar" aria-label={rotulo} aria-valuemin={0} aria-valuemax={max} aria-valuenow={valor}>
      <i style={{width: `${p * 100}%`}} />
    </span>
  );
}

export interface ColunasProps {
  /** Um valor por coluna, de 0 a 1. */
  valores: number[];
  /** Coluna em destaque (agora). */
  destaque?: number;
  /** O que o gráfico mostra; vazio quando quem está em volta já diz. */
  rotulo: string;
  /** Colunas quase coladas (mini gráfico). */
  junta?: boolean;
  /** Tocáveis: cada coluna vira um botão com a altura toda do gráfico. */
  aoEscolher?: (i: number) => void;
  escolhida?: number;
  /** Nome de cada coluna para o leitor de tela (só nas tocáveis). */
  rotuloDe?: (i: number) => string;
  /** Segunda coluna em destaque, mais forte que a de agora ("você chega"). */
  marca?: number;
  /** Rótulo embaixo de cada coluna ("11h" ou vazio). */
  marcas?: string[];
  /** Legenda das colunas em destaque ("agora", "você chega"); só aparece a de quem existe. */
  legenda?: {destaque?: string; marca?: string};
  /** 56 px de altura, para o gráfico ser o assunto do cartão. */
  alta?: boolean;
}

/** A altura vem de --colunas-altura; as cores, de --colunas-agora e --colunas-fundo. */
export function Colunas({valores, destaque, rotulo, junta, aoEscolher, escolhida, rotuloDe, marca, marcas, legenda, alta}: ColunasProps) {
  const classes = `k-colunas ${junta ? 'k-colunas--junta' : ''} ${alta ? 'k-colunas--alta' : ''}`.replace(/\s+/g, ' ').trim();
  const barra = (v: number, i: number, solta = false) => (
    <i key={solta ? i : undefined} className={[i === marca ? 'marca' : i === destaque && 'agora', !v && aoEscolher && 'vazia'].filter(Boolean).join(' ')} style={{height: `${v ? Math.max(12, Math.round(Math.min(1, v) * 100)) : 6}%`}} />
  );
  if (aoEscolher) {
    return (
      <span className={`${classes} k-colunas--tocavel`} role="group" aria-label={rotulo}>
        {valores.map((v, i) => <button key={i} type="button" aria-label={rotuloDe?.(i)} aria-pressed={i === escolhida} onClick={() => aoEscolher(i)}>{barra(v, i)}</button>)}
      </span>
    );
  }
  const grafico = <span className={classes} role={rotulo ? 'img' : undefined} aria-label={rotulo || undefined}>{valores.map((v, i) => barra(v, i, true))}</span>;
  if (!marcas && !legenda) return grafico;
  const temDestaque = legenda?.destaque && destaque !== undefined && destaque >= 0 && destaque !== marca;
  const temMarca = legenda?.marca && marca !== undefined && marca >= 0;
  return (
    <span className="k-colunas-grafico">
      {grafico}
      {marcas && <span className="k-colunas-marcas" aria-hidden="true">{marcas.map((m, i) => <small key={i}>{m}</small>)}</span>}
      {(temDestaque || temMarca) && (
        <span className="k-colunas-legenda">
          {temDestaque && <small><i className="agora" />{legenda.destaque}</small>}
          {temMarca && <small><i className="marca" />{legenda.marca}</small>}
        </span>
      )}
    </span>
  );
}
