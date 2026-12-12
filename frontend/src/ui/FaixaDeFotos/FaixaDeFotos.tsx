/* Faixa de fotos: miniaturas que correm para o lado (fotos de uma sala). Tocar abre todas. Sem foto, nada. */
import './FaixaDeFotos.css';

export function FaixaDeFotos({fotos, aoAbrir}: {fotos: string[]; aoAbrir: (i: number) => void}) {
  if (!fotos.length) return null;
  return (
    <div className="k-fotos">
      {fotos.map((url, i) => <button key={url} type="button" onClick={() => aoAbrir(i)} aria-label={`Foto ${i + 1}`}><img src={url} alt="" loading="lazy" /></button>)}
    </div>
  );
}
