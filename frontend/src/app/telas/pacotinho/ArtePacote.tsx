/* O desenho do pacotinho (SVG): o corpo azul com a logo, as sombras que espiam e a fita que rasga com o
   `progresso` (0 a 1). */
import type {CSSProperties} from 'react';
import {COPA, FAISCA, TABUA} from '../../../pets/capelo.js';
import {AZUL} from './arte.ts';

const Y_PICOTE = 44, X0 = 16, X1 = 204;
const CORPO = `M ${X0} ${Y_PICOTE} C 9 110 9 210 ${X0} 274 L ${X1} 274 C 211 210 211 110 ${X1} ${Y_PICOTE} Z`;

/** Borda ondulada das pontas (o picote, com a forma arredondada do app). */
function ondinha(x0: number, x1: number, y: number, n: number, altura: number): string {
  const p = (x1 - x0) / n;
  return Array.from({length: n}, (_, i) => ` Q ${(x0 + (i + 0.5) * p).toFixed(2)} ${y + altura} ${(x0 + (i + 1) * p).toFixed(2)} ${y}`).join('');
}

const Fita = () => (
  <>
    <path d={`M ${X0} 20${ondinha(X0, X1, 20, 16, -9)} L ${X1} ${Y_PICOTE} L ${X0} ${Y_PICOTE} Z`} fill={AZUL.selo} />
    <g className="pacote-puxe">
      <rect x="26" y="22" width="62" height="17" rx="8.5" fill="#fdc53a" />
      <text x="57" y="34.6" textAnchor="middle">puxe →</text>
    </g>
  </>
);

/** O símbolo da marca em negativo (capelo branco, faísca amarela). */
export const Simbolo = () => <><path d={TABUA} fill="#fff" /><path d={COPA} fill="#fff" /><path d={FAISCA} fill="#fdc53a" className="pacote-faisca" /></>;

/** Cinco sombras espiando de dentro: dá pra adivinhar quem é, mas não dá pra ver. */
const SOMBRAS: [x: number, y: number, extra: string][] = [
  [48, 258, 'M 31 246 a 7 7 0 1 1 11 -8 M 54 238 a 7 7 0 1 1 11 8'],
  [79, 251, 'M 72 236 C 70 225 66 221 60 220 M 86 236 C 88 225 92 221 98 220'],
  [110, 257, 'M 93 250 L 93 227 L 106 240 Z M 127 250 L 127 227 L 114 240 Z'],
  [141, 252, 'M 126 243 a 5 5 0 1 1 8 -6 M 148 237 a 5 5 0 1 1 8 6'],
  [172, 259, 'M 157 250 L 159 238 L 167 244 Z M 187 250 L 185 238 L 177 244 Z'],
];

export function ArtePacote({progresso}: {progresso: number}) {
  const corte = X0 - 4 + progresso * (X1 - X0 + 12);
  return (
    <svg className="pacote-arte" viewBox="0 0 220 304" aria-hidden="true">
      <defs>
        <clipPath id="pac-corpo"><path d={CORPO} /></clipPath>
        <clipPath id="pac-preso"><rect x={corte} y="0" width="240" height={Y_PICOTE + 2} /></clipPath>
        <clipPath id="pac-solto"><rect x="-20" y="0" width={corte + 20} height={Y_PICOTE + 2} /></clipPath>
      </defs>
      <path d={`M ${X0} 271 L ${X1} 271 L ${X1} 293${ondinha(X1, X0, 293, 16, 9)} Z`} fill={AZUL.selo} />
      <g clipPath="url(#pac-corpo)">
        <rect x="0" y={Y_PICOTE} width="220" height="232" fill={AZUL.base} />
        <path d={`M 178 ${Y_PICOTE} L 220 ${Y_PICOTE} L 220 274 L 178 274 C 186 210 186 110 178 ${Y_PICOTE} Z`} fill={AZUL.sombra} />
        <path d="M 25 62 C 21 120 21 180 24 222" fill="none" stroke={AZUL.luz} strokeWidth="7" strokeLinecap="round" />
        <g className="pacote-camada" style={{'--d': 2} as CSSProperties}>
          {SOMBRAS.map(([x, y, extra], i) => (
            <g key={x} className="pacote-sombra" style={{'--i': i} as CSSProperties}>
              <path d={extra} fill={i === 1 ? 'none' : AZUL.escuro} stroke={AZUL.escuro} strokeWidth={i === 1 ? 3.4 : 2} strokeLinecap="round" strokeLinejoin="round" />
              <circle cx={x} cy={y + 6} r="19" fill={AZUL.escuro} />
              <g className="pacote-olhos"><circle cx={x - 6.5} cy={y + 2} r="2.7" fill="#fff" /><circle cx={x + 6.5} cy={y + 2} r="2.7" fill="#fff" /></g>
            </g>
          ))}
        </g>
      </g>
      <g className="pacote-camada" style={{'--d': 1} as CSSProperties}>
        <g transform="translate(56 68) scale(.0525) translate(-928 -309)"><Simbolo /></g>
        <text x="110" y="178" textAnchor="middle" className="pacote-nome">Pacotinho</text>
        <text x="110" y="197" textAnchor="middle" className="pacote-sub">5 pets, escolha 1</text>
      </g>
      <line x1={X0 + 4} y1={Y_PICOTE} x2={X1 - 4} y2={Y_PICOTE} stroke="#fff" strokeOpacity=".75" strokeWidth="2" strokeLinecap="round" strokeDasharray="1 6" />
      <g clipPath="url(#pac-preso)"><Fita /></g>
      <g className="pacote-fita-voa">
        <g transform={`rotate(${(progresso * 24).toFixed(2)} ${corte} ${Y_PICOTE}) translate(0 ${(-progresso * 5).toFixed(2)})`}>
          <g clipPath="url(#pac-solto)"><Fita /></g>
        </g>
      </g>
    </svg>
  );
}
