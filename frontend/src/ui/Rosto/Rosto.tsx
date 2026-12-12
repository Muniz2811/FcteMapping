import './Rosto.css';

/* ---------- Rostos de avaliação rápida (Ruim · Ok · Bom) ---------- */

export type Nota3 = 'ruim' | 'ok' | 'bom';
const ROSTOS: {id: Nota3; rotulo: string; humor: string}[] = [
  {id: 'ruim', rotulo: 'Ruim', humor: 'erro'}, {id: 'ok', rotulo: 'Ok', humor: 'neutro'}, {id: 'bom', rotulo: 'Bom', humor: 'feliz'},
];
/** (11/12) Rosto da nota: antes eram três logos iguais (o ícone pequeno do guia), e não dava para
    saber qual era Ruim e qual era Bom sem ler. Agora a boca diz. */
const BOCA: Record<Nota3, string> = {ruim: 'M15 32 Q24 25 33 32', ok: 'M15 30 H33', bom: 'M15 28 Q24 36 33 28'};
export function Rosto({nota, tamanho = 44}: {nota: Nota3; tamanho?: number}) {
  return (
    <svg className={`k-rosto k-rosto--${nota}`} width={tamanho} height={tamanho} viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="21" />
      <circle className="k-rosto-olho" cx="17" cy="20" r="2.6" /><circle className="k-rosto-olho" cx="31" cy="20" r="2.6" />
      <path className="k-rosto-boca" d={BOCA[nota]} />
    </svg>
  );
}
export const notaParaRosto = (nota: number): Nota3 => (nota >= 4 ? 'bom' : nota >= 2.5 ? 'ok' : 'ruim');

export function Rostos({valor, aoMudar}: {valor: Nota3 | null; aoMudar: (v: Nota3) => void}) {
  return (
    <div className="k-rostos" role="radiogroup" aria-label="Como foi">
      {ROSTOS.map((r) => (
        <button key={r.id} type="button" role="radio" aria-checked={valor === r.id} className={valor === r.id ? 'ativo' : ''} onClick={() => aoMudar(r.id)}>
          <Rosto nota={r.id} />
          <span>{r.rotulo}</span>
        </button>
      ))}
    </div>
  );
}
