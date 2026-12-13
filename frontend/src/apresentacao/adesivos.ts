/* Adesivos da marca desenhados traço a traço: o contorno de cada traço corre, a cor preenche, o adesivo gira
   devagar e some. Vêm da folha vetorial da marca (docs/marca/adesivos/folha-adesivos.svg); cada adesivo é o
   conjunto de traços que se tocam. Usado na tela de espera e na troca de capítulo. */
import folha from './folha-adesivos.svg?raw';

const SVG = 'http://www.w3.org/2000/svg';

interface Adesivo {no: Element; caixa: DOMRect; cor: RGB}
type RGB = [number, number, number];

/** Monta a folha escondida (os gradientes dela valem para os adesivos copiados) e mede cada adesivo. */
/** '#RRGGBB' ou 'rgb(r, g, b)' em [r, g, b] (0–255). */
function rgb(cor: string): RGB | null {
  const h = /^#([0-9a-f]{6})$/i.exec(cor.trim());
  if (h) { const n = parseInt(h[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  const m = /rgba?\(([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/.exec(cor);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** Combina com o fundo? Precisa de contraste de luz (WCAG) e de matiz: rosa sobre terracota não serve. */
function contrasta(c: RGB, fundo: RGB): boolean {
  const lum = ([r, g, b]: RGB) => {
    const f = (v: number) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
    return .2126 * f(r) + .7152 * f(g) + .0722 * f(b);
  };
  const [a, b] = [lum(c), lum(fundo)];
  const razao = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  const matiz = ([r, g, b]: RGB) => (Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180 / Math.PI + 360) % 360;
  const dif = Math.abs(matiz(c) - matiz(fundo)), dm = Math.min(dif, 360 - dif);
  return razao >= 1.9 || (razao >= 1.4 && dm >= 60);
}

function lerFolha(onde: HTMLElement): {adesivos: Adesivo[]; corDe(fill: string): string} {
  const doc = new DOMParser().parseFromString(folha, 'image/svg+xml');
  const raiz = document.importNode(doc.documentElement, true) as unknown as SVGSVGElement;
  raiz.setAttribute('width', '0'); raiz.setAttribute('height', '0');
  raiz.setAttribute('aria-hidden', 'true');
  raiz.classList.add('ap-espera-folha');
  onde.append(raiz);
  // Cor do traço: a do preenchimento, ou a primeira parada do gradiente.
  const corDe = (fill: string) => {
    const id = /url\(#([^)]+)\)/.exec(fill)?.[1];
    return id ? raiz.querySelector(`#${id} stop`)?.getAttribute('stop-color') || 'currentColor' : fill;
  };
  // Cada adesivo = os traços que se tocam. Os grupos da folha às vezes juntam vários adesivos de uma família,
  // então eles são separados pela vizinhança das caixas, não pelos grupos.
  const tracos = [...raiz.querySelectorAll('path')].map((p) => ({p, c: p.getBBox()}));
  const pai = tracos.map((_, i) => i);
  const achar = (i: number): number => (pai[i] === i ? i : (pai[i] = achar(pai[i])));
  const perto = (a: DOMRect, b: DOMRect, f = 6) => a.x - f < b.x + b.width && b.x - f < a.x + a.width && a.y - f < b.y + b.height && b.y - f < a.y + a.height;
  for (let i = 0; i < tracos.length; i++) for (let j = i + 1; j < tracos.length; j++) if (perto(tracos[i].c, tracos[j].c)) pai[achar(i)] = achar(j);
  const juntos = new Map<number, typeof tracos>();
  tracos.forEach((t, i) => { const r = achar(i); juntos.set(r, [...(juntos.get(r) ?? []), t]); });
  const adesivos: Adesivo[] = [];
  for (const lista of juntos.values()) {
    const x0 = Math.min(...lista.map((t) => t.c.x)), y0 = Math.min(...lista.map((t) => t.c.y));
    const x1 = Math.max(...lista.map((t) => t.c.x + t.c.width)), y1 = Math.max(...lista.map((t) => t.c.y + t.c.height));
    if (x1 - x0 < 40 || y1 - y0 < 40 || x1 - x0 > 900 || y1 - y0 > 900) continue;
    const g = document.createElementNS(SVG, 'g');
    for (const t of lista) g.append(t.p.cloneNode(true));
    // Cor do adesivo: a média das cores dos traços, pesada pela área de cada um.
    let soma: RGB = [0, 0, 0], peso = 0;
    for (const t of lista) {
      const c = rgb(corDe(t.p.getAttribute('fill') || '')), a = t.c.width * t.c.height;
      if (c) { soma = [soma[0] + c[0] * a, soma[1] + c[1] * a, soma[2] + c[2] * a]; peso += a; }
    }
    if (peso) adesivos.push({no: g, caixa: new DOMRect(x0, y0, x1 - x0, y1 - y0), cor: soma.map((v) => v / peso) as RGB});
  }
  return {adesivos, corDe};
}


export interface Desenhista {desenhar(x: number, y: number, opcoes?: {escala?: number; vida?: number; fundo?: string}): void}

/** Prepara a folha (uma vez) dentro de `camada` e devolve quem desenha um adesivo sorteado num ponto da tela. */
export function criarDesenhista(camada: HTMLElement): Desenhista {
  const {adesivos, corDe} = lerFolha(camada);
  return {
    desenhar(x, y, {escala = .8 + Math.random() * 1.1, vida: vidaPedida, fundo} = {}) {
      // Sorteia só entre os que contrastam com o fundo (a cor real dele, já resolvida pelo navegador).
      const f = fundo ? rgb(fundo) : null;
      const bons = f ? adesivos.filter((a) => contrasta(a.cor, f)) : adesivos;
      const lista = bons.length ? bons : adesivos;
      const a = lista[Math.floor(Math.random() * lista.length)];
      const folga = Math.max(a.caixa.width, a.caixa.height) * .08;
      const el = document.createElementNS(SVG, 'svg');
      el.setAttribute('viewBox', `${a.caixa.x - folga} ${a.caixa.y - folga} ${a.caixa.width + folga * 2} ${a.caixa.height + folga * 2}`);
      el.classList.add('ap-adesivo-desenhado');
      el.style.left = `${x}px`; el.style.top = `${y}px`;
      el.style.width = `calc(var(--ap-espera-adesivo) * ${escala.toFixed(2)})`;
      el.append(a.no.cloneNode(true));
      camada.append(el);
      const largura = Math.max(a.caixa.width, a.caixa.height);
      const desenho = 2200 + Math.random() * 1200, vida = vidaPedida ?? desenho + 3800 + Math.random() * 2400;
      const partes = [...el.querySelectorAll('path')];
      partes.forEach((p, k) => {
        const n = p.getTotalLength();
        const cor = corDe(p.getAttribute('fill') || 'currentColor');
        Object.assign(p.style, {stroke: cor, strokeWidth: String(largura * .025), strokeLinecap: 'round', strokeLinejoin: 'round', strokeDasharray: String(n)});
        p.animate([
          {strokeDashoffset: n, fillOpacity: 0, strokeOpacity: 1},
          {strokeDashoffset: 0, fillOpacity: 0, strokeOpacity: 1, offset: .6},
          {strokeDashoffset: 0, fillOpacity: 1, strokeOpacity: 0},
        ], {duration: desenho * .75, delay: (k / partes.length) * desenho * .45, easing: 'ease-in-out', fill: 'both'});
      });
      const r0 = (Math.random() - .5) * 60, giro = (Math.random() < .5 ? -1 : 1) * (30 + Math.random() * 90);
      el.animate([
        {transform: `translate(-50%, -50%) rotate(${r0}deg) scale(.9)`, opacity: 1},
        {transform: `translate(-50%, -50%) rotate(${r0 + giro * .8}deg) scale(1)`, opacity: 1, offset: .85},
        {transform: `translate(-50%, -50%) rotate(${r0 + giro}deg) scale(0)`, opacity: 0},
      ], {duration: vida, easing: 'ease-in-out'}).finished.then(() => el.remove());
    },
  };
}
