/* Separador: "·" entre informações na mesma linha, ou linha fina entre blocos. */
import './Separador.css';

export function Separador({tipo = 'ponto'}: {tipo?: 'ponto' | 'linha'}) {
  return tipo === 'ponto' ? <span className="k-separador k-separador--ponto" aria-hidden="true">·</span> : <hr className="k-separador k-separador--linha" />;
}
