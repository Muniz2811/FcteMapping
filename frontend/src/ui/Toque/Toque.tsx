/* Toque: um botão sem visual próprio, para quando o desenho é o botão (o pacotinho, as cartas, uma ilustração).
   Cuida do foco, do teclado e do realce do sistema; todo o resto é de quem desenha. Ação comum é Botao. */
import type {ButtonHTMLAttributes, Ref} from 'react';
import './Toque.css';

export function Toque({rotulo, className = '', ref, ...resto}: ButtonHTMLAttributes<HTMLButtonElement> & {rotulo?: string; ref?: Ref<HTMLButtonElement>}) {
  return <button ref={ref} type="button" aria-label={rotulo} className={`k-toque ${className}`.trim()} {...resto} />;
}
