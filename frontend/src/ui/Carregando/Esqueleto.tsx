/* Esqueleto: barras no formato do conteúdo que ainda vem (lista, cartão, texto), com brilho correndo.
   Para espera curta dentro da tela; a logo animada (Carregando) é para a tela inteira. */
import './Esqueleto.css';

export interface EsqueletoProps {
  /** Quantas linhas de texto. */
  linhas?: number;
  /** Bloco alto antes das linhas (foto, cartão). */
  bloco?: boolean;
  rotulo?: string;
}

export function Esqueleto({linhas = 3, bloco = false, rotulo = 'Carregando…'}: EsqueletoProps) {
  return (
    <div className="k-esqueleto" role="status" aria-label={rotulo}>
      {bloco && <i className="k-esqueleto-bloco" />}
      {Array.from({length: linhas}, (_, i) => <i key={i} />)}
    </div>
  );
}
