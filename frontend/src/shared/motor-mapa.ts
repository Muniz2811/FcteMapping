/* Motor do mapa: só Three.js. A troca para o MapLibre (configurações e ?motor= na URL) foi
   retirada em 10/12/2026; o código do motor 2D (campus/campus.ts) continua no repositório,
   mas não é mais carregado. A página /planta segue usando o MapLibre. */
export const motorMapa = 'three' as const;
