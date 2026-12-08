/* Borda do que está mapeado no 3D: dentro dela o mapa, uma maquete recortada (recorte.ts); fora,
   nada além do céu. É convexa em volta do CENTRO_BORDA. */
import {contem} from './plantas.ts';
import {paraLocal, paraLngLat, type LngLat} from './geo.ts';

/* (08/12) A borda virou uma maquete: o campus é um bloco de terra recortado (recorte.ts), com
   a forma de um quadrado de cantos bem arredondados (superelipse, expoente 4) alinhado às ruas
   do campus (rumo -32,3°, o mesmo da câmera de abertura). É convexa: cada lado vira um plano de
   corte. Antes era um círculo de nuvens, que ficava artificial e com falhas. */
export const CENTRO_BORDA: LngLat = [-48.0451, -15.9892];
/** Meia largura do bloco, em metros (nos lados; nos cantos chega a ~1,19 disso). */
export const MEIA_BORDA = 350;
export const RUMO_BORDA = -32.3;
const LADOS = 24;
/** Planos de corte: normal (x, z) apontando para dentro e distância ao centro, no plano local. */
export const PLANOS_BORDA: {nx: number; nz: number; d: number}[] = (() => {
  const h = RUMO_BORDA * Math.PI / 180;
  const u = [Math.sin(h), -Math.cos(h)], v = [-u[1], u[0]];
  return Array.from({length: LADOS}, (_, k) => {
    const a = (k / LADOS) * Math.PI * 2, cu = Math.cos(a), cv = Math.sin(a);
    // função suporte da superelipse |u|^4 + |v|^4 = s^4 na direção (cu, cv): s·‖(cu, cv)‖_{4/3}
    const d = MEIA_BORDA * Math.pow(Math.pow(Math.abs(cu), 4 / 3) + Math.pow(Math.abs(cv), 4 / 3), 3 / 4);
    const nx = cu * u[0] + cv * v[0], nz = cu * u[1] + cv * v[1];
    return {nx: -nx, nz: -nz, d};
  });
})();
/** Cantos do bloco (interseção de planos vizinhos), em volta do centro. */
export const CONTORNO: LngLat[] = (() => {
  const [cx, cz] = paraLocal(CENTRO_BORDA);
  return PLANOS_BORDA.map((p, i) => {
    const q = PLANOS_BORDA[(i + 1) % PLANOS_BORDA.length];
    // -n·x = d (normal para fora = -n): resolve as duas retas
    const a1 = -p.nx, b1 = -p.nz, a2 = -q.nx, b2 = -q.nz, det = a1 * b2 - a2 * b1;
    const x = (p.d * b2 - q.d * b1) / det, z = (a1 * q.d - a2 * p.d) / det;
    return paraLngLat(cx + x, cz + z);
  });
})();
/** Ponto de referência do relevo (relevo.ts). */
export const CENTRO: LngLat = [-48.0450185, -15.9895291];

/** Contorno empurrado `folga` metros para fora, a partir do centro. */
function expandido(folga: number): LngLat[] {
  const [cx, cz] = paraLocal(CENTRO_BORDA);
  return CONTORNO.map((p) => {
    const [x, z] = paraLocal(p), dx = x - cx, dz = z - cz, r = Math.hypot(dx, dz) || 1;
    return paraLngLat(x + dx / r * folga, z + dz / r * folga);
  });
}
const AREA_VISIVEL = expandido(4);

/** O ponto está no bloco (com 4 m de folga)? Fora dele, árvores, carros, postes e luzes nem são
    desenhados: o corte (recorte.ts) os esconderia de qualquer jeito. */
export const visivelNaBorda = (p: LngLat) => contem(AREA_VISIVEL, p);
