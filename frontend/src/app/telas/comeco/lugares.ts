/* Universidades e campi do começo. Por enquanto só o Campus Gama da UnB tem mapa; os outros aparecem como
   "em breve". Coordenadas aproximadas do centro de cada campus, só para achar o mais perto. */
export interface Ponto {lat: number; lon: number}
interface Campus extends Ponto {id: string; nome: string; extenso: string; pronto: boolean}
interface Universidade {id: string; nome: string; completo: string; campi: Campus[]}

export const UNIVERSIDADES: Universidade[] = [
  {id: 'unb', nome: 'UnB', completo: 'Universidade de Brasília', campi: [
    {id: 'gama', nome: 'Gama', extenso: 'FCTE, tecnologias e engenharia', pronto: true, lat: -15.9897, lon: -48.0446},
    {id: 'darcy', nome: 'Darcy Ribeiro', extenso: 'Asa Norte', pronto: false, lat: -15.7631, lon: -47.8706},
    {id: 'ceilandia', nome: 'Ceilândia', extenso: 'FCE', pronto: false, lat: -15.8446, lon: -48.1006},
    {id: 'planaltina', nome: 'Planaltina', extenso: 'FUP', pronto: false, lat: -15.6006, lon: -47.6567},
  ]},
];

/** Distância em km entre dois pontos (haversine). */
export function km(a: Ponto, b: Ponto): number {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
export const textoKm = (d: number) => (d < 1 ? `a ${Math.round(d * 1000)} m` : `a ${d.toLocaleString('pt-BR', {maximumFractionDigits: d < 10 ? 1 : 0})} km`);
export const distanciaAte = (u: Universidade, onde: Ponto | null) => (onde ? Math.min(...u.campi.map((c) => km(onde, c))) : Infinity);
