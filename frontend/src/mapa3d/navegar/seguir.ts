/* Seguir a rota: câmera de navegação, passo atual, prévia andando sem GPS e a chegada. */
import {paraLngLat, paraLocal} from '../geo.ts';
import {type Rota} from '../../campus/rotas.ts';
import {type LngLat} from '../../shared/tipos.ts';
import {emitir} from '../../shared/eventos.ts';
import {metros} from '../../shared/geo.ts';
import {$} from './comum.ts';
import {passosDaRota} from '../../shared/passos-rota.ts';
import type {Nav} from './estado.ts';

export function instalarSeguir(nav: Nav): void {
  const {mapa} = nav;
  /* ---- seguir a rota ---- */
  let previa = 0;
  /* Câmera da navegação (cena.ts: seguir): acompanha a posição sem trancos e vira para onde a
     rota vai, olhando ~12 m à frente (as curvas giram a vista antes, sem chicotear). */
  let caminhoNav: {pts: [number, number][]; acum: number[]} | null = null;
  function prepararCaminho(r: Rota) {
    const pts = nav.trechosDa(r).pontos.map((p) => paraLocal([p[0], p[1]]) as [number, number]);
    const acum = [0];
    for (let i = 1; i < pts.length; i++) acum.push(acum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    caminhoNav = {pts, acum};
  }
  function pontoEm(s: number): [number, number] {
    const c = caminhoNav!;
    let i = c.acum.findIndex((v) => v >= s);
    if (i === 0) i = 1; else if (i < 0) i = c.pts.length - 1;
    const k = Math.max(0, Math.min(1, (s - c.acum[i - 1]) / ((c.acum[i] - c.acum[i - 1]) || 1)));
    return [c.pts[i - 1][0] + (c.pts[i][0] - c.pts[i - 1][0]) * k, c.pts[i - 1][1] + (c.pts[i][1] - c.pts[i - 1][1]) * k];
  }
  /** Quanto da rota já foi andado até o ponto da rota mais perto de (x, z) locais. */
  function distanciaNaRota(px: number, pz: number): number {
    const c = caminhoNav!;
    let melhor = 0, min = Infinity;
    for (let i = 1; i < c.pts.length; i++) {
      const [ax, az] = c.pts[i - 1], [bx, bz] = c.pts[i], dx = bx - ax, dz = bz - az;
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / ((dx * dx + dz * dz) || 1)));
      const d = Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
      if (d < min) { min = d; melhor = c.acum[i - 1] + t * (c.acum[i] - c.acum[i - 1]); }
    }
    return melhor;
  }
  /** Rumo (graus, 0 = norte, sentido horário) da rota a partir de s, olhando adiante. */
  function rumoNaRota(s: number): number | null {
    if (!caminhoNav || caminhoNav.pts.length < 2) return null;
    const total = caminhoNav.acum[caminhoNav.acum.length - 1];
    const a = pontoEm(Math.min(s, Math.max(0, total - 1))), b = pontoEm(Math.min(total, s + 12));
    const dx = b[0] - a[0], dz = b[1] - a[1];
    if (Math.hypot(dx, dz) < .8) return null;
    return Math.atan2(dx, -dz) * 180 / Math.PI;   // local: x para leste, z para o sul
  }
  /* (13/12) Entrando ou saindo de um prédio (dentro dele, ou a menos de ~10 m da porta pela rota), a câmera
     chega perto para mostrar o interior; no campus volta à distância de andar. */
  const ZOOM_CAMPUS = 19, ZOOM_DENTRO = 20.4;
  function pertoDeDentro(s: number): boolean {
    if (!caminhoNav) return false;
    const total = caminhoNav.acum[caminhoNav.acum.length - 1];
    return [-10, 0, 10].some((d) => { const [x, z] = pontoEm(Math.max(0, Math.min(total, s + d))); return nav.predioEm(paraLngLat(x, z)) !== ''; });
  }
  function seguirPosicao(p: LngLat, altura = .3, s?: number) {
    let rumo: number | null = null, zoom = ZOOM_CAMPUS;
    if (caminhoNav) {
      const [x, z] = paraLocal(p), andado = s ?? distanciaNaRota(x, z);
      rumo = rumoNaRota(andado);
      if (pertoDeDentro(andado)) zoom = ZOOM_DENTRO;
    }
    mapa.seguir({ponto: [p[0], p[1], altura], rumo, zoom, inclinacao: 56});
  }
  mapa.aoPausarSeguir(() => { if (nav.navegando) $('r-seguir').hidden = false; });
  $('r-seguir').addEventListener('click', () => { $('r-seguir').hidden = true; mapa.retomarSeguir(); });
  function marcarPasso(percorrido: number) {
    const r = nav.rota?.resultado;
    if (!r) return;
    let soma = 0, atual = r.passos.length - 1;
    for (let i = 0; i < r.passos.length; i++) { soma += r.passos[i].metros || 0; if (soma >= percorrido) { atual = i; break; } }
    if (passosDaRota.ler().atual !== atual) passosDaRota.publicar({...passosDaRota.ler(), atual});
  }
  /** O Milton que anda na rota: um Wobnimo pequeno num marcador do mapa (criado uma vez). */
  let elMiltonRota: HTMLElement | null = null;
  function miltonDaRota(): HTMLElement {
    if (elMiltonRota) return elMiltonRota;
    // (29/11) Quem anda na rota é um ponto (como o "você está aqui"), não o Milton: o boneco
    // andando por cima das etiquetas ficava estranho.
    elMiltonRota = document.createElement('div');
    elMiltonRota.className = 'tres-ponto-rota';
    return elMiltonRota;
  }
  /** Chegou: o Milton comemora no mapa, confete e o aviso. */
  function chegou() {
    const fim = nav.rota?.resultado ? nav.trechosDa(nav.rota.resultado).pontos.at(-1) : null;
    pararNavegacao();
    if (fim) {
      const el = miltonDaRota();
      mapa.marcador('previa', fim, el);
      setTimeout(() => mapa.marcador('previa', null), 2600);
    }
    emitir('milton-gesto', 'comemorar');
    emitir('milton-humor', 'feliz');
    void import('../../app/confete.ts').then((m) => m.estourarConfete(innerWidth / 2, innerHeight * .4));
    nav.aviso(`Chegamos! ${nav.rota?.destino?.nome || ''}`, 5000);
  }
  function pararNavegacao() {
    nav.navegando = false;
    nav.seguirGps = false;
    cancelAnimationFrame(previa);
    mapa.seguir(null);
    caminhoNav = null;
    $('r-seguir').hidden = true;
    document.body.classList.remove('navegando');
    delete document.body.dataset.rotaDestino; delete document.body.dataset.rotaMinutos;
    mapa.marcador('previa', null);
    $('r-iniciar').hidden = false;
    $('r-parar').hidden = true;
  }
  $('r-iniciar').addEventListener('click', () => {
    const r = nav.rota?.resultado;
    if (!r) return;
    nav.navegando = true;
    document.body.classList.add('navegando');
    // (11/12) para o aviso "tô chegando" do RU (app/ruEspera.ts): onde a rota termina e quanto falta
    if ('destino' in r) { document.body.dataset.rotaDestino = r.destino.join(','); document.body.dataset.rotaMinutos = String(Math.round(r.minutos)); }
    $('r-iniciar').hidden = true;
    $('r-parar').hidden = false;
    marcarPasso(0);
    prepararCaminho(r);
    if (nav.rota!.origem?.nome === 'Sua localização' && navigator.geolocation) {
      nav.seguirGps = true;
      nav.vigiar();
      if (nav.meuPonto) seguirPosicao(nav.meuPonto);
      nav.aviso('Siga a linha azul. O mapa acompanha você.');
      return;
    }
    // Sem GPS: prévia andando pela linha (6x a velocidade de caminhada).
    const {pontos, onde} = nav.trechosDa(r);
    nav.andarAtual = '';
    const acum = [0];
    for (let i = 1; i < pontos.length; i++) acum.push(acum[i - 1] + metros([pontos[i - 1][0], pontos[i - 1][1]], [pontos[i][0], pontos[i][1]]));
    const total = acum[acum.length - 1] || 1;
    const t0 = performance.now();
    const passo = (agora: number) => {
      if (!nav.navegando) return;
      const s = Math.min(total, ((agora - t0) / 1000) * 1.3 * 6);
      let i = acum.findIndex((v) => v >= s);
      if (i <= 0) i = 1;
      const k = (s - acum[i - 1]) / ((acum[i] - acum[i - 1]) || 1);
      const a = pontos[i - 1], b = pontos[i];
      const p: [number, number, number] = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k + .4];
      // O Milton (Wobnimo) vai andando pela rota; a câmera acompanha.
      mapa.marcador('previa', p, miltonDaRota());
      marcarPasso(s);
      nav.acompanharAndar(onde[k < .5 ? i - 1 : i]);
      // a câmera desliza junto a cada quadro (cena.ts amortece): sem o tranco de um voo novo a cada 650 ms
      seguirPosicao([p[0], p[1]], p[2], s);
      if (s >= total) { chegou(); return; }
      previa = requestAnimationFrame(passo);
    };
    previa = requestAnimationFrame(passo);
    nav.aviso('Mostrando o trajeto a pé, passo a passo.');
  });
  $('r-parar').addEventListener('click', pararNavegacao);

  Object.assign(nav, {seguirPosicao, miltonDaRota, chegou, pararNavegacao, prepararCaminho});
}
