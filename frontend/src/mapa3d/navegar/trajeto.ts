/* Traçado da rota no 3D: no chão fora dos prédios, no piso dentro, e o andar que acompanha a rota. */
import {type TrechoRota} from '../cena.ts';
import {alturaEm} from '../relevo.ts';
import {paraLocal} from '../geo.ts';
import type {Linha, Rota} from '../../campus/rotas.ts';
import {dentroDe} from '../../campus/rotas/utilidades.ts';
import {type LngLat} from '../../shared/tipos.ts';
import {metros} from '../../shared/geo.ts';
import {anelDe} from './comum.ts';
import type {Nav} from './estado.ts';

export function instalarTrajeto(nav: Nav): void {
  const {mapa} = nav;
  /* (08/12) A faixa da rota acompanha o terreno: fora dos prédios, um ponto a cada ~2 m na
     altura do chão (antes ia reta de vértice a vértice e flutuava ou afundava no relevo); dentro,
     na altura do piso, que sobe inteiro até o ponto mais alto do terreno sob o prédio (como
     relevo.ts, relevarAndar). */
  const topoDoPredio = new Map<string, number>();
  function topoSob(predio: string): number {
    let topo = topoDoPredio.get(predio);
    if (topo !== undefined) return topo;
    const it = nav.indice.find((x) => x.alvo.tipo === 'predio' && x.predio === predio);
    const anel = it && it.alvo.tipo === 'predio' ? anelDe(it.alvo.feicao).map((p) => paraLocal(p as LngLat)) : [];
    topo = 0;
    if (anel.length) {
      const xs = anel.map((p) => p[0]), zs = anel.map((p) => p[1]);
      const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
      topo = -Infinity;
      for (let x = x0; x <= x1; x += 3) for (let z = z0; z <= z1; z += 3) topo = Math.max(topo, alturaEm(x, z));
      for (const [x, z] of anel) topo = Math.max(topo, alturaEm(x, z));
      topo += .03;
    }
    topoDoPredio.set(predio, topo);
    return topo;
  }
  function noChao(pts: [number, number][], y: number, predio: string): TrechoRota {
    if (predio && nav.plantas.has(predio)) { const t = topoSob(predio); return pts.map(([x, z]) => [x, y + t, z]); }
    const saida: TrechoRota = [];
    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i];
      if (i) {
        const [px, pz] = pts[i - 1], n = Math.floor(Math.hypot(x - px, z - pz) / 2);
        for (let k = 1; k < n; k++) { const qx = px + (x - px) * k / n, qz = pz + (z - pz) * k / n; saida.push([qx, y + alturaEm(qx, qz), qz]); }
      }
      saida.push([x, y + alturaEm(x, z), z]);
    }
    return saida;
  }
  /** Prédio com mapa interno sob o ponto ('' se nenhum). */
  function predioEm(c: LngLat): string {
    for (const [id, p] of nav.plantas) if (dentroDe(c, p.predio.geometry.coordinates[0] as LngLat[])) return id;
    return '';
  }
  /** Corta a linha onde ela entra e sai de prédios com mapa interno (os pontos são amostrados a
      cada ~2 m, para achar a borda); cada pedaço sabe sob qual prédio está. */
  function partesPorPredio(coords: LngLat[]): {predio: string; coords: LngLat[]}[] {
    const finos: LngLat[] = [];
    coords.forEach((c, i) => {
      if (i) {
        const a = coords[i - 1], n = Math.floor(metros(a, c) / 2);
        for (let k = 1; k < n; k++) finos.push([a[0] + (c[0] - a[0]) * k / n, a[1] + (c[1] - a[1]) * k / n]);
      }
      finos.push(c);
    });
    const partes: {predio: string; coords: LngLat[]}[] = [];
    for (const c of finos) {
      const predio = predioEm(c), ultima = partes[partes.length - 1];
      if (ultima && ultima.predio === predio) { ultima.coords.push(c); continue; }
      // o ponto da troca entra nos dois pedaços, para a faixa não ficar com buraco
      if (ultima) ultima.coords.push(c);
      partes.push({predio, coords: ultima ? [ultima.coords[ultima.coords.length - 2], c] : [c]});
    }
    return partes;
  }
  function trechosDa(r: Rota): {trechos: TrechoRota[]; internos: boolean[]; pontos: [number, number, number][]; onde: {predio: string; andar: number}[]} {
    const trechos: TrechoRota[] = [], internos: boolean[] = [], pontos: [number, number, number][] = [], onde: {predio: string; andar: number}[] = [];
    for (const l of r.linhas as Linha[]) {
      const y = nav.alturaPiso(l.properties.predio, l.properties.andar);
      for (const c of l.geometry.coordinates) {
        pontos.push([c[0], c[1], y]);
        onde.push({predio: l.properties.predio, andar: l.properties.andar});
      }
      /* (11/12) Trecho "de fora" que corre dentro do contorno de um prédio com mapa interno (pátio,
         corredor aberto da UED): o piso do mapa interno fica por cima do chão ali e escondia a rota.
         Vai na altura desse piso e desenhado como trecho interno. */
      if (l.properties.predio) {
        trechos.push(noChao(l.geometry.coordinates.map((c) => paraLocal(c)), y, l.properties.predio));
        internos.push(nav.plantas.has(l.properties.predio));
        continue;
      }
      for (const {predio, coords} of partesPorPredio(l.geometry.coordinates as LngLat[])) {
        trechos.push(noChao(coords.map((c) => paraLocal(c)), predio ? .17 : y, predio));
        internos.push(Boolean(predio));
      }
    }
    return {trechos, internos, pontos, onde};
  }
  /* Andar acompanha a rota: entrando num prédio ou trocando de andar (escada, rampa,
     elevador), o interior mostra o piso daquele trecho. */
  function acompanharAndar(o: {predio: string; andar: number} | undefined) {
    if (!o || !o.predio) { nav.andarAtual = ''; return; }
    const chave = `${o.predio}:${o.andar}`;
    if (chave === nav.andarAtual) return;
    nav.andarAtual = chave;
    mapa.andar(o.predio, o.andar);
  }
  function trechoMaisPerto(p: LngLat, r: Rota) {
    const {pontos, onde} = trechosDa(r);
    let melhor = 0, min = Infinity;
    for (let i = 0; i < pontos.length; i++) {
      const d = metros(p, [pontos[i][0], pontos[i][1]]);
      if (d < min) { min = d; melhor = i; }
    }
    return onde[melhor];
  }

  Object.assign(nav, {trechosDa, trechoMaisPerto, acompanharAndar});
}
