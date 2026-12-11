/* Obstáculos fotografados na coleta (/api/obstaculos) perto da rota calculada.
   O motor de rotas não muda: a rota é conferida depois e o mapa avisa ("obra aqui, fotografada em 05/12").
   Conta plana em metros (o campus é pequeno: o erro da projeção é de centímetros). */

export interface Obstaculo {id: string; tipo: string; nome: string; predio: string; andar: string; lat: number; lon: number; quando: string}
type LngLat = [number, number];

const M_POR_GRAU_LAT = 111_320;

function distanciaAoSegmento(p: LngLat, a: LngLat, b: LngLat): number {
  const kx = M_POR_GRAU_LAT * Math.cos(p[1] * Math.PI / 180), ky = M_POR_GRAU_LAT;
  const [px, py, ax, ay, bx, by] = [p[0] * kx, p[1] * ky, a[0] * kx, a[1] * ky, b[0] * kx, b[1] * ky];
  const dx = bx - ax, dy = by - ay;
  const t = dx || dy ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** Obstáculos a até `raio` metros de alguma linha da rota, do mais perto ao mais longe. */
export function obstaculosNaRota(linhas: {geometry: {coordinates: LngLat[]}}[], obstaculos: Obstaculo[], raio = 8): (Obstaculo & {metros: number})[] {
  const perto: (Obstaculo & {metros: number})[] = [];
  for (const o of obstaculos) {
    let melhor = Infinity;
    for (const l of linhas) {
      const c = l.geometry.coordinates;
      for (let i = 1; i < c.length; i++) melhor = Math.min(melhor, distanciaAoSegmento([o.lon, o.lat], c[i - 1], c[i]));
    }
    if (melhor <= raio) perto.push({...o, metros: Math.round(melhor)});
  }
  return perto.sort((a, b) => a.metros - b.metros);
}

export function textoDoObstaculo(o: Obstaculo, acessivel: boolean): string {
  const quando = o.quando ? ` em ${o.quando.slice(8, 10)}/${o.quando.slice(5, 7)}` : '';
  const onde = [o.nome, o.predio].filter(Boolean).join(', ');
  return `${acessivel ? 'Atenção, sem escadas: ' : 'Atenção: '}${o.tipo} no caminho (${onde}), fotografado${quando}. Pode já ter mudado.`;
}

let cache: {quando: number; lista: Obstaculo[]} | null = null;
export async function carregarObstaculos(): Promise<Obstaculo[]> {
  if (cache && Date.now() - cache.quando < 10 * 60_000) return cache.lista;
  try {
    const r = await fetch('/api/obstaculos');
    const lista = r.ok ? ((await r.json()).obstaculos as Obstaculo[]) : [];
    cache = {quando: Date.now(), lista};
    return lista;
  } catch { return []; }
}
