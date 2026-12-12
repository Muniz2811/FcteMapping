/* Base do prato do RU (prato.ts): o item do cardápio, o sorteio fixo pelo nome e os montinhos. */
import {semAcento} from '../../shared/texto.ts';

export interface Item {categoria: string; nome: string; tags?: string[]; fontes?: number[]; rotulo?: string}

/** Os itens com nome (o RUmo às vezes manda item vazio). */
export const itensValidos = (itens: Item[] | undefined | null): Item[] => (itens || []).filter((i) => i && typeof i.nome === 'string');

// Sorteio com semente (mulberry32): o mesmo nome desenha sempre o mesmo prato.
export function sorteio(texto: string): () => number {
  let h = 2166136261;
  for (const c of texto) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const n = (v: number) => Math.round(v * 10) / 10;

// Monte irregular (arroz, feijão, purê): círculo com a borda ondulada.
export function monte(rnd: () => number, r: number, cor: string, borda: string): string {
  const pontos = 14;
  const raios = Array.from({length: pontos}, () => r * (0.86 + rnd() * 0.16));
  let d = '';
  for (let i = 0; i <= pontos; i++) {
    const a = (i % pontos) / pontos * Math.PI * 2, ra = raios[i % pontos];
    const x = n(Math.cos(a) * ra), y = n(Math.sin(a) * ra);
    if (i === 0) d += `M${x} ${y}`;
    else {
      const am = (i - 0.5) / pontos * Math.PI * 2, rm = (ra + raios[i - 1]) / 2 * 1.04;
      d += `Q${n(Math.cos(am) * rm)} ${n(Math.sin(am) * rm)} ${x} ${y}`;
    }
  }
  return `<path d="${d}Z" fill="${cor}" stroke="${borda}" stroke-width="1.5"/>`;
}

// Pontos espalhados num disco (grãos, folhas, pedaços).
export function espalhar(rnd: () => number, quantos: number, raio: number, f: (x: number, y: number, giro: number, i: number) => string): string {
  let s = '';
  for (let i = 0; i < quantos; i++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * raio;
    s += f(n(Math.cos(a) * d), n(Math.sin(a) * d), Math.round(rnd() * 180), i);
  }
  return s;
}

export const tem = (nome: string, re: RegExp) => re.test(semAcento(nome));
