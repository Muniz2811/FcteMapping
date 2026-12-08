/* Borda do que está mapeado no 3D: dentro dela o mapa; fora, a névoa (nevoa.ts). Gerada dos
   GeoJSON do mapa (prédios, praças, estacionamentos e viaduto, concave hull + ~30 m de folga).
   A oeste ia até o canteiro central da rodovia (02/12); desde 07/12 inclui a rodovia inteira e o
   terminal do BRT Gama, a sudoeste. É estrelada em relação ao CENTRO: cada raio cruza a borda uma vez só. */
import {contem} from './plantas.ts';
import {paraLocal, paraLngLat, type LngLat} from './geo.ts';

/* (08/12) A borda virou um círculo em volta do campus: o contorno de antes esticava uma ponta até
   o terminal do BRT, a sudoeste, e a névoa ficava com um formato esquisito. O terminal fica
   sob as nuvens. O círculo cobre do portão norte ao estacionamento sul com folga. */
export const CENTRO_BORDA: LngLat = [-48.0451, -15.9892];
export const RAIO_BORDA = 360;
export const CONTORNO: LngLat[] = (() => {
  const [cx, cz] = paraLocal(CENTRO_BORDA);
  return Array.from({length: 96}, (_, i) => {
    const a = (i / 96) * Math.PI * 2;
    return paraLngLat(cx + Math.cos(a) * RAIO_BORDA, cz + Math.sin(a) * RAIO_BORDA);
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
const AREA_VISIVEL = expandido(22);

/** O ponto ainda aparece (dentro da borda ou na beirada onde a névoa começa)? Fora disso fica
    sob a névoa: árvores, carros, postes e luzes de lá nem são desenhados. */
export const visivelNaBorda = (p: LngLat) => contem(AREA_VISIVEL, p);
