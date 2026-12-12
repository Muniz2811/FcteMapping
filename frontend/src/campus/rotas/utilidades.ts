/* Utilidades do motor de rotas: rasterizador próprio (sem suavização de borda), geometria e texto. */
import type {Contexto2D, Ponto} from './tipos.ts';
import type {Anel, Geometria, LngLat} from '../../shared/tipos.ts';

// Canvas 2D do navegador; sem navegador (testes no Node), o rasterizador abaixo.
// Sempre o rasterizador próprio (sem suavização de borda), no navegador e nos testes. O canvas
// do navegador suaviza as bordas: a borda de um canteiro (bloqueado) virava um valor
// intermediário lido como "sala" (passável) e a rota escapava por frestas dos jardins da rampa
// da UED, coisa que os testes no Node (sem canvas) não viam.
export function novoContexto(W: number, H: number): Contexto2D {
  return new Raster(W, H);
}

/* Só o pedaço da API do canvas que o motor usa: caminho (moveTo/lineTo/closePath/arc),
   fill par-ímpar, stroke com ponta e emenda redondas, fillRect e getImageData.
   Sem suavização de borda: cada célula vale o centro dela. */
type Sub = Ponto[] & {fechado?: boolean};

export class Raster implements Contexto2D {
  W: number;
  H: number;
  px: Uint8ClampedArray;
  fillStyle = '#000';
  strokeStyle = '#000';
  lineWidth = 1;
  lineCap = 'butt';
  lineJoin = 'miter';
  subs: Sub[] = [];
  atual: Sub | null = null;

  constructor(W: number, H: number) {
    this.W = W; this.H = H;
    this.px = new Uint8ClampedArray(W * H * 4);
    this.beginPath();
  }
  static cor(c: string): [number, number, number] {
    const m = /^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/.exec(c);
    if (m) return [+m[1], +m[2], +m[3]];
    if (c === '#fff' || c === '#ffffff') return [255, 255, 255];
    return [0, 0, 0];
  }
  beginPath() { this.subs = []; this.atual = null; }
  moveTo(x: number, y: number) { this.atual = [[x, y]]; this.subs.push(this.atual); }
  lineTo(x: number, y: number) { if (!this.atual) this.moveTo(x, y); else this.atual.push([x, y]); }
  closePath() { if (this.atual?.length) { this.atual.fechado = true; } }
  arc(x: number, y: number, r: number) {
    this.moveTo(x + r, y);
    for (let i = 1; i <= 24; i++) this.lineTo(x + r * Math.cos(i * Math.PI / 12), y + r * Math.sin(i * Math.PI / 12));
    this.closePath();
  }
  pintar(i: number, rgb: [number, number, number]) {
    const k = i * 4;
    this.px[k] = rgb[0]; this.px[k + 1] = rgb[1]; this.px[k + 2] = rgb[2]; this.px[k + 3] = 255;
  }
  fillRect(x: number, y: number, w: number, h: number) {
    const rgb = Raster.cor(this.fillStyle);
    for (let r = Math.max(0, y | 0); r < Math.min(this.H, y + h); r++) {
      for (let c = Math.max(0, x | 0); c < Math.min(this.W, x + w); c++) this.pintar(r * this.W + c, rgb);
    }
  }
  fill() {
    const rgb = Raster.cor(this.fillStyle);
    const arestas: [Ponto, Ponto][] = [];
    for (const sub of this.subs) {
      for (let i = 0; i < sub.length; i++) {
        const a = sub[i], b = sub[(i + 1) % sub.length];
        if (a[1] !== b[1]) arestas.push(a[1] < b[1] ? [a, b] : [b, a]);
      }
    }
    if (!arestas.length) return;
    const y0 = Math.max(0, Math.floor(Math.min(...arestas.map((e) => e[0][1]))));
    const y1 = Math.min(this.H - 1, Math.ceil(Math.max(...arestas.map((e) => e[1][1]))));
    for (let r = y0; r <= y1; r++) {
      const yc = r + .5, xs: number[] = [];
      for (const [a, b] of arestas) {
        if (yc >= a[1] && yc < b[1]) xs.push(a[0] + (yc - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
      }
      xs.sort((u, v) => u - v);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const c0 = Math.max(0, Math.ceil(xs[k] - .5)), c1 = Math.min(this.W - 1, Math.floor(xs[k + 1] - .5));
        for (let c = c0; c <= c1; c++) this.pintar(r * this.W + c, rgb);
      }
    }
  }
  stroke() {
    const rgb = Raster.cor(this.strokeStyle);
    const m = this.lineWidth / 2, m2 = m * m;
    for (const sub of this.subs) {
      const pts: Ponto[] = sub.fechado ? [...sub, sub[0]] : sub;
      for (let i = 0; i < pts.length - (pts.length > 1 ? 1 : 0); i++) {
        const a = pts[i], b = pts[Math.min(i + 1, pts.length - 1)];
        const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-9;
        const c0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) - m)), c1 = Math.min(this.W - 1, Math.ceil(Math.max(a[0], b[0]) + m));
        const r0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) - m)), r1 = Math.min(this.H - 1, Math.ceil(Math.max(a[1], b[1]) + m));
        for (let r = r0; r <= r1; r++) {
          for (let c = c0; c <= c1; c++) {
            const px = c + .5 - a[0], py = r + .5 - a[1];
            const t0 = (px * dx + py * dy) / L2;
            if (this.lineCap === 'butt' && !sub.fechado && (t0 < 0 || t0 > 1)) continue;
            const t = Math.max(0, Math.min(1, t0));
            const ex = px - t * dx, ey = py - t * dy;
            if (ex * ex + ey * ey <= m2) this.pintar(r * this.W + c, rgb);
          }
        }
      }
    }
  }
  getImageData() { return {data: this.px}; }
}

// Classe da grade -> tipo de chão das instruções.
// Artigo do prédio: "na UED", "no RU", "do LDTEA", "da Quadra".
export function femininoPredio(nome: string | null | undefined): boolean {
  return /^(U[A-Z]{1,3}\b|quadra|pra[cç]a|oficina|subesta|garagem|empresa|casa|cantina|unidade|biblioteca|faculdade)/i.test(String(nome || '').trim());
}
export const em = (nome: string) => `${femininoPredio(nome) ? 'na' : 'no'} ${nome}`;
export const de = (nome: string) => `${femininoPredio(nome) ? 'da' : 'do'} ${nome}`;

export function tipoDaClasse(c: number): string {
  if (c >= 175) return 'dentro';
  if (Math.abs(c - 110) < 12 || Math.abs(c - 130) < 12) return 'rua';
  if (Math.abs(c - 80) < 12) return 'estacionamento';
  if (Math.abs(c - 150) < 12) return 'calcada';
  return 'chao';
}

export function dist(a: Ponto, b: Ponto): number { return Math.hypot(a[0] - b[0], a[1] - b[1]); }

export function comprimento(pts: Ponto[]): number {
  let m = 0;
  for (let i = 1; i < pts.length; i++) m += dist(pts[i - 1], pts[i]);
  return m;
}

export function dentroDe([x, y]: Ponto, anel: Anel): boolean {
  let d = false;
  for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
    const [xi, yi] = anel[i], [xj, yj] = anel[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d;
  }
  return d;
}

export function aneisDe(g: Geometria | null | undefined): Anel[] {
  if (!g) return [];
  if (g.type === 'Polygon') return g.coordinates;
  if (g.type === 'MultiPolygon') return g.coordinates.flat();
  return [];
}

export function centroAnel(g: Geometria): LngLat {
  const anel = aneisDe(g)[0].slice(0, -1);
  return [anel.reduce((s, q) => s + q[0], 0) / anel.length, anel.reduce((s, q) => s + q[1], 0) / anel.length];
}

// Ramer–Douglas–Peucker: só para a linha da escada e da rampa (peças da planta, sem grade).
export function simplificarRDP(pts: Ponto[], tol: number): Ponto[] {
  if (pts.length < 3) return pts;
  const manter = new Uint8Array(pts.length);
  manter[0] = manter[pts.length - 1] = 1;
  const pilha: [number, number][] = [[0, pts.length - 1]];
  while (pilha.length) {
    const [i, j] = pilha.pop()!;
    const [ax, ay] = pts[i], [bx, by] = pts[j];
    const L = Math.hypot(bx - ax, by - ay) || 1;
    let m = -1, k = -1;
    for (let t = i + 1; t < j; t++) {
      const d = Math.abs((bx - ax) * (ay - pts[t][1]) - (ax - pts[t][0]) * (by - ay)) / L;
      if (d > m) { m = d; k = t; }
    }
    if (m > tol) { manter[k] = 1; pilha.push([i, k], [k, j]); }
  }
  return pts.filter((_, i) => manter[i]);
}
