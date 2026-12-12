/* Cartão de lugar: a prévia de como chegar (tempo e distância, tocável) e o que o lugar tem, em linhas com
   ícone. É a ficha do prédio no mapa; a nota e o movimento são peças à parte (CartaoDeNota, Movimento). */
import {Icone} from '../Icone/Icone.tsx';
import './CartaoDeLugar.css';

export interface CartaoDeLugarProps {
  rota: {titulo: string; texto?: string; calculando?: boolean; onClick?: () => void};
  fatos: {icone: string; texto: string}[];
}

export function CartaoDeLugar({rota, fatos}: CartaoDeLugarProps) {
  return (
    <div className="k-lugar">
      <button type="button" className="k-lugar-rota" aria-busy={rota.calculando || undefined} onClick={rota.onClick}>
        <span className="k-lugar-bola"><Icone nome="acoes/a-pe" tamanho="m" /></span>
        <span className="k-lugar-texto"><strong>{rota.titulo}</strong><small>{rota.texto}</small></span>
        <Icone nome="acoes/avancar" tamanho={18} className="k-lugar-seta" />
      </button>
      <ul>{fatos.map((f) => <li key={f.texto}><Icone nome={f.icone} tamanho={22} /><span>{f.texto}</span></li>)}</ul>
    </div>
  );
}
