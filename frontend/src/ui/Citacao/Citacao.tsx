/* Citação: o número pequeno dentro do texto de uma resposta que abre a fonte dele. */
import './Citacao.css';

export function Citacao({n, titulo, aoAbrir}: {n: number | string; titulo: string; aoAbrir: () => void}) {
  return <button type="button" className="k-citacao" title={titulo} aria-label={`Ver a fonte ${n}: ${titulo}`} onClick={aoAbrir}>{n}</button>;
}
