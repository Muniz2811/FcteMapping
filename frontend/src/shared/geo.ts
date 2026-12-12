/** [longitude, latitude], com ou sem altura. */
type Ponto = readonly [number, number, ...number[]];

/** Metros em linha reta entre dois pontos próximos (mesma cidade). */
export const metros = ([a, b]: Ponto, [c, d]: Ponto): number =>
  Math.hypot((c - a) * 111320 * Math.cos((b * Math.PI) / 180), (d - b) * 110574);
