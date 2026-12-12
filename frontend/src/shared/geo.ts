/** [longitude, latitude], com ou sem altura. */
type Ponto = readonly [number, number, ...number[]];

/** Metros em linha reta entre dois pontos próximos (mesma cidade). */
export const metros = ([a, b]: Ponto, [c, d]: Ponto): number =>
  Math.hypot((c - a) * 111320 * Math.cos((b * Math.PI) / 180), (d - b) * 110574);

/** Distância a pé em texto curto: "35 m", "1,2 km" (arredonda de 5 em 5 metros, mínimo 5). */
export const distTexto = (m: number): string => (m < 1000 ? `${Math.max(5, Math.round(m / 5) * 5)} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`);
