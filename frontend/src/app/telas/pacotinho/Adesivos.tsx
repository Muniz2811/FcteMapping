/* Os adesivos da abertura do Kampi (index.html, .ab-adesivos) saindo de dentro do pacotinho: sobem
   pela boca, abrem em arco e pousam em volta da tela, onde ficam flutuando. */
import type {CSSProperties} from 'react';
import type {Motivo as TipoMotivo} from '../../../pets/index.ts';

/** nome, pouso (% da tela), largura, inclinação e a ordem de saída */
const LISTA: [nome: string, x: number, y: number, t: number, r: number][] = [
  ['coracao-rosa', 11, 18.5, 54, -14],
  ['faisca-roxa', 89, 77.5, 36, -8],
  ['estrela-laranja', 88, 17.5, 52, 12],
  ['coracao-azul', 12, 77, 46, 10],
  ['faisca-azul', 92, 28, 38, 8],
  ['risquinhos-amarelos', 8, 28.5, 42, -20],
  ['onda-amarela', 51, 80, 66, 4],
  ['estrela-azul', 50, 17.5, 38, -6],
];

export function Adesivos({origem}: {origem: {x: number; y: number} | null}) {
  if (!origem) return null;
  return (
    <div className="adesivos" aria-hidden="true">
      {LISTA.map(([nome, x, y, t, r], i) => {
        const dx = origem.x - innerWidth * x / 100, dy = origem.y - innerHeight * y / 100;
        // sobe até passar da boca do pacote; quem pousa mais baixo que ela abre para o lado antes de descer
        const pico = (dy < 0 ? dy - 90 : dy * .6 - 60) - (i % 3) * 34;
        return (
          <div key={nome} className={`adesivo-x${dy < 0 ? ' adesivo-x--desce' : ''}`} style={{left: `${x}%`, top: `${y}%`, '--n': i, '--dx': `${dx}px`, '--dy': `${dy}px`, '--pico': `${pico}px`, '--t': `${t}px`, '--r': `${r}deg`} as CSSProperties}>
            <div className="adesivo-y"><img src={`/assets/marca/adesivos/${nome}.png`} alt="" draggable={false} /></div>
          </div>
        );
      })}
    </div>
  );
}

/** O fundo da carta: um adesivo da marca, grande e tom sobre tom, ligado à frase de cada pet. */
export function Motivo({tipo}: {tipo: TipoMotivo}) {
  return (
    <svg className="motivo" viewBox="0 0 200 200" aria-hidden="true" fill="currentColor">
      {tipo === 'onda' && [52, 96, 140].map((y, i) => <path key={y} d={`M ${-20 + i * 8} ${y} C 22 ${y - 34} 52 ${y + 30} 100 ${y} C 148 ${y - 30} 176 ${y + 30} 224 ${y - 4}`} fill="none" stroke="currentColor" strokeWidth="20" strokeLinecap="round" />)}
      {tipo === 'faisca' && <><path d="M100 2C110 62 138 90 198 100C138 110 110 138 100 198C90 138 62 110 2 100C62 90 90 62 100 2Z" stroke="currentColor" strokeWidth="10" strokeLinejoin="round" /><path d="M170 14C173 32 180 39 196 42C180 45 173 52 170 70C167 52 160 45 144 42C160 39 167 32 170 14Z" /><path d="M28 136C30 149 36 155 48 157C36 159 30 165 28 178C26 165 20 159 8 157C20 155 26 149 28 136Z" /></>}
      {tipo === 'respingo' && <g fill="none" stroke="currentColor" strokeWidth="20" strokeLinecap="round"><path d="M-10 58C30 44 62 46 92 56" /><path d="M14 100C70 84 130 86 190 104" /><path d="M-10 146C40 132 84 134 118 144" /><path d="M140 50L176 46M154 148L206 144" /></g>}
      {tipo === 'estrela' && <path d="M100 18C108 18 113 60 124 68C135 76 182 70 185 80C188 90 152 108 148 121C144 134 162 172 154 178C146 184 114 158 100 158C86 158 54 184 46 178C38 172 56 134 52 121C48 108 12 90 15 80C18 70 65 76 76 68C87 60 92 18 100 18Z" stroke="currentColor" strokeWidth="12" strokeLinejoin="round" />}
      {tipo === 'coracao' && <path d="M100 186C62 160 8 118 10 70C11 36 40 16 66 22C84 26 94 38 100 54C106 38 118 24 138 22C166 19 191 40 190 72C188 120 138 160 100 186Z" />}
    </svg>
  );
}
