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
  /* (13/12) A ligação (os degraus da escada ou a rampa, rotas.ts: trajetoTroca) sobe de verdade: do chão no
     pé até o piso do andar no topo, um ponto por metro. Antes ia plana no térreo e o andar de cima
     começava lá no alto, sem nada ligando os dois. `subindo`: o andar de cima vem depois (chegada). */
  function naEscada(pts: [number, number][], predio: string, andar: number, subindo: boolean): TrechoRota {
    const finos: [number, number][] = [];
    pts.forEach(([x, z], i) => {
      if (i) { const [px, pz] = pts[i - 1], n = Math.max(1, Math.floor(Math.hypot(x - px, z - pz))); for (let k = 1; k < n; k++) finos.push([px + (x - px) * k / n, pz + (z - pz) * k / n]); }
      finos.push([x, z]);
    });
    const acum = [0];
    for (let i = 1; i < finos.length; i++) acum.push(acum[i - 1] + Math.hypot(finos[i][0] - finos[i - 1][0], finos[i][1] - finos[i - 1][1]));
    const total = acum[acum.length - 1] || 1;
    const baixo = nav.alturaPiso(predio, 0) + topoSob(predio), alto = nav.alturaPiso(predio, andar) + topoSob(predio);
    return finos.map(([x, z], i) => { const t = subindo ? acum[i] / total : 1 - acum[i] / total; return [x, baixo + (alto - baixo) * t, z]; });
  }
  /** Leva a ponta da faixa (o fim, se `noFim`) até a altura `h`, misturando nos últimos ~6 m. */
  function suavizar(t: TrechoRota, h: number, noFim: boolean): void {
    const ordem = noFim ? [...t.keys()].reverse() : [...t.keys()];
    let andado = 0;
    for (let n = 0; n < ordem.length; n++) {
      const i = ordem[n];
      if (n) { const a = t[ordem[n - 1]]; andado += Math.hypot(t[i][0] - a[0], t[i][2] - a[2]); }
      if (andado >= 6) break;
      const k = 1 - andado / 6;
      t[i] = [t[i][0], t[i][1] + (h - t[i][1]) * k, t[i][2]];
    }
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
    const linhas = r.linhas as Linha[];
    linhas.forEach((l, i) => {
      const y = nav.alturaPiso(l.properties.predio, l.properties.andar);
      for (const c of l.geometry.coordinates) {
        pontos.push([c[0], c[1], y]);
        onde.push({predio: l.properties.predio, andar: l.properties.andar});
      }
      /* (11/12) Trecho "de fora" que corre dentro do contorno de um prédio com mapa interno (pátio,
         corredor aberto da UED): o piso do mapa interno fica por cima do chão ali e escondia a rota.
         Vai na altura desse piso e desenhado como trecho interno. */
      /* (13/12) A perna do térreo vem marcada com o prédio de destino (rotas.ts: perna(terreo, …, b.predio)),
         mas corre pelo campus: desenhada inteira na altura do piso desse prédio, flutuava sobre o chão
         quando o destino era um andar de cima. No térreo (e na ligação até a escada ou rampa) ela é cortada
         por prédio como a de fora. */
      const depois = linhas.slice(i + 1).find((x) => !x.properties.ligacao), antes = linhas.slice(0, i).reverse().find((x) => !x.properties.ligacao);
      const alto = l.properties.ligacao && [depois, antes].find((x) => x && x.properties.andar > 0 && x.properties.predio === l.properties.predio);
      if (alto && nav.plantas.has(l.properties.predio)) {
        trechos.push(naEscada(l.geometry.coordinates.map((c) => paraLocal(c)), l.properties.predio, alto.properties.andar, alto === depois));
        internos.push(true);
        return;
      }
      if (l.properties.predio && l.properties.andar !== 0) {
        trechos.push(noChao(l.geometry.coordinates.map((c) => paraLocal(c)), y, l.properties.predio));
        internos.push(nav.plantas.has(l.properties.predio));
        return;
      }
      /* Dentro do prédio a faixa fica no piso do térreo (que sobe até o ponto mais alto do chão sob o prédio:
         relevarAndar); na UED o chão da porta fica até ~3 m abaixo dele. Em vez de pular na porta, o trecho de
         fora sobe aos poucos nos últimos ~6 m, como uma rampa de entrada (e desce do mesmo jeito na saída). */
      const partes = partesPorPredio(l.geometry.coordinates as LngLat[]).map(({predio, coords}) => ({predio, t: noChao(coords.map((c) => paraLocal(c)), predio ? .17 : .05, predio)}));
      partes.forEach(({predio, t}, k) => {
        if (predio) return;
        const viz = (j: number) => partes[j]?.predio ? partes[j].t : null;
        const antesDentro = viz(k - 1), depoisDentro = viz(k + 1);
        if (antesDentro) suavizar(t, antesDentro[antesDentro.length - 1][1], false);
        if (depoisDentro) suavizar(t, depoisDentro[0][1], true);
      });
      for (const {predio, t} of partes) { trechos.push(t); internos.push(Boolean(predio)); }
    });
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

  Object.assign(nav, {trechosDa, trechoMaisPerto, acompanharAndar, predioEm});
}
