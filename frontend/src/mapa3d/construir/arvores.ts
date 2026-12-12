/* Árvores a mais para a montagem da geometria (construir.worker.ts). */
import {paraLngLat, paraLocal, type LngLat} from '../geo.ts';
import {contem} from '../plantas.ts';
import {visivelNaBorda} from '../borda.ts';
import {aneis, type Anel, type Colecao, type Feicao} from './comum.ts';

/* ---------------------------------------------------------- mais árvores */
// O levantamento só traz as árvores que estão no OSM; o resto da grama ficava pelado.
// Espalha mais árvores (semente fixa: o mapa sai sempre igual) na grama, no lote e mais
// densas na mata, longe de prédios, vias, calçadas, obras, viaduto e das árvores que já existem.
const BLOQUEIA_ARVORE = new Set(['asfalto', 'calcada', 'pergola_solar', 'barro', 'brita', 'area_obra', 'canteiro', 'canteiro_ponta', 'marca']);
const LARGURA_VIA: Record<string, number> = {rodovia: 14, via: 8, caminho: 3};
const MAX_NOVAS = 3600;

export function espalharArvores(arvores: number[], chao: Colecao | null, campus: Colecao | null, viaduto: Colecao | null, exteriores: Colecao | null, outros: LngLat[][] = []) {
  const local = (pol: Anel[]) => pol.map((anel) => anel.map((p) => paraLocal(p) as LngLat));
  const caixaDe = (anel: LngLat[]) => {
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (const [x, z] of anel) { a = Math.min(a, x); b = Math.min(b, z); c = Math.max(c, x); d = Math.max(d, z); }
    return [a, b, c, d];
  };
  type Area = {pol: LngLat[][]; cx: number[]; densidade: number};
  const areas: Area[] = [], bloqueios: {anel: LngLat[]; cx: number[]}[] = [], vias: {a: LngLat; b: LngLat; meia: number}[] = [];
  const bloquear = (g: Feicao['geometry']) => {
    for (const pol of aneis(g)) { const anel = local(pol)[0]; if (anel) bloqueios.push({anel, cx: caixaDe(anel)}); }
  };
  for (const f of chao?.features || []) {
    const tipo = String(f.properties.tipo);
    if (f.geometry.type === 'Point') continue;
    if (tipo === 'grama' || tipo === 'lote' || tipo === 'mata') {
      // árvores por m²: lote é o chão de tudo, então bem ralo; mata bem cheia
      const densidade = tipo === 'mata' ? 1 / 150 : tipo === 'grama' ? 1 / 380 : 1 / 1100;
      for (const pol of aneis(f.geometry)) { const l = local(pol); areas.push({pol: l, cx: caixaDe(l[0]), densidade}); }
    } else if (BLOQUEIA_ARVORE.has(tipo)) bloquear(f.geometry);
  }
  for (const f of campus?.features || []) {
    const tipo = String(f.properties.tipo);
    if (tipo === 'predio' || tipo === 'estacionamento' || tipo === 'praca' || tipo === 'quadra') bloquear(f.geometry);
    const meia = LARGURA_VIA[tipo];
    if (meia && f.geometry.type === 'LineString') {
      const pts = (f.geometry.coordinates as LngLat[]).map((p) => paraLocal(p) as LngLat);
      for (let i = 1; i < pts.length; i++) vias.push({a: pts[i - 1], b: pts[i], meia: meia / 2 + 2});
    }
  }
  for (const f of [...(viaduto?.features || []), ...(exteriores?.features || [])]) bloquear(f.geometry);
  for (const anel of outros) bloqueios.push({anel, cx: caixaDe(anel)});   // corredor do BRT (já em metros)

  // grade de 8 m com as árvores (antigas e novas) para manter distância entre elas
  const CEL = 8, grade = new Map<string, number[]>();
  const chave = (x: number, z: number) => `${Math.floor(x / CEL)},${Math.floor(z / CEL)}`;
  const guardar = (x: number, z: number, r: number) => {
    const k = chave(x, z);
    (grade.get(k) || grade.set(k, []).get(k)!).push(x, z, r);
  };
  for (let i = 0; i < arvores.length; i += 3) guardar(arvores[i], arvores[i + 1], arvores[i + 2]);
  const folga = (x: number, z: number, r: number) => {
    const gx = Math.floor(x / CEL), gz = Math.floor(z / CEL);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const v = grade.get(`${gx + i},${gz + j}`);
      if (v) for (let k = 0; k < v.length; k += 3) if (Math.hypot(v[k] - x, v[k + 1] - z) < (v[k + 2] + r) * 1.15) return false;
    }
    return true;
  };
  const distSeg = (x: number, z: number, [ax, az]: LngLat, [bx, bz]: LngLat) => {
    const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
    const t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)) : 0;
    return Math.hypot(x - ax - t * dx, z - az - t * dz);
  };
  const livre = (x: number, z: number, r: number) => {
    for (const {anel, cx} of bloqueios) {
      if (x < cx[0] - r || x > cx[2] + r || z < cx[1] - r || z > cx[3] + r) continue;
      // o tronco e a copa: o centro e quatro pontos na borda da copa
      if (contem(anel, [x, z]) || contem(anel, [x + r, z]) || contem(anel, [x - r, z]) || contem(anel, [x, z + r]) || contem(anel, [x, z - r])) return false;
    }
    for (const v of vias) if (distSeg(x, z, v.a, v.b) < v.meia + r) return false;
    return true;
  };
  const dentro = (pol: LngLat[][], x: number, z: number) => contem(pol[0], [x, z]) && !pol.slice(1).some((furo) => contem(furo, [x, z]));

  // gerador com semente fixa (mulberry32)
  let semente = 0x5eed1e;
  const aleatorio = () => {
    semente = (semente + 0x6d2b79f5) | 0;
    let t = Math.imul(semente ^ (semente >>> 15), 1 | semente);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // mata primeiro (mais densa), depois grama e por fim o lote; para no limite
  areas.sort((a, b) => b.densidade - a.densidade);
  let novas = 0;
  for (const area of areas) {
    const [x0, z0, x1, z1] = area.cx;
    const alvo = Math.min(MAX_NOVAS - novas, Math.round((x1 - x0) * (z1 - z0) * area.densidade));
    let feitas = 0;
    for (let tentativa = 0; tentativa < alvo * 6 && feitas < alvo; tentativa++) {
      const x = x0 + aleatorio() * (x1 - x0), z = z0 + aleatorio() * (z1 - z0);
      const r = 1.8 + aleatorio() * 1.6;
      if (!dentro(area.pol, x, z) || !visivelNaBorda(paraLngLat(x, z)) || !folga(x, z, r) || !livre(x, z, r)) continue;
      arvores.push(x, z, r);
      guardar(x, z, r);
      feitas++;
    }
    novas += feitas;
    if (novas >= MAX_NOVAS) break;
  }
}

/** Polígono plano na altura y (chão, telhado). */
