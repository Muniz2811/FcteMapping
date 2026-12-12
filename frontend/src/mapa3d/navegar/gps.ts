/* GPS: "você está aqui", acompanhar a pessoa na rota e refazer quando ela sai do caminho. */
import {paraLocal} from '../geo.ts';
import {type Linha, type Rota} from '../../campus/rotas.ts';
import {criarGpsCampus} from '../../campus/gps.ts';
import {type LngLat} from '../../shared/tipos.ts';
import {emitir} from '../../shared/eventos.ts';
import {metros, distTexto} from '../../shared/geo.ts';
import {$} from './comum.ts';
import type {Nav} from './estado.ts';

export function instalarGps(nav: Nav): void {
  const {mapa} = nav;
  /* ---------------------------------------------------------------- GPS */
  let vigia: number | null = null;
  const marcaEu = document.createElement('div');
  marcaEu.className = 'tres-eu';
  marcaEu.setAttribute('aria-label', 'Você está aqui');
  const gps = criarGpsCampus(() => navigator.geolocation, ({ponto}) => {
    nav.meuPonto = ponto;
    mapa.marcador('eu', [ponto[0], ponto[1], .3], marcaEu);
    if (nav.navegando && nav.seguirGps) {
      mapa.marcador('previa', [ponto[0], ponto[1], .3], nav.miltonDaRota());
      nav.seguirPosicao(ponto);
      conferirRota(ponto);
      if (nav.rota?.resultado) nav.acompanharAndar(nav.trechoMaisPerto(ponto, nav.rota.resultado));
    }
  });
  /* Saiu do caminho (mais de 15 m em duas leituras seguidas): refaz a rota a partir daqui,
     como no mapa MapLibre. Chegou a menos de 10 m do fim: encerra. */
  let foraDaRota = 0, ultimoRecalculo = 0;
  function distanciaAteRota(p: LngLat, r: Rota): number {
    const [px, pz] = paraLocal(p);
    let min = Infinity;
    for (const l of r.linhas as Linha[]) {
      const c = l.geometry.coordinates.map((x) => paraLocal(x));
      for (let i = 1; i < c.length; i++) {
        const [ax, az] = c[i - 1], [bx, bz] = c[i];
        const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / ((dx * dx + dz * dz) || 1)));
        min = Math.min(min, Math.hypot(px - (ax + dx * t), pz - (az + dz * t)));
      }
    }
    return min;
  }
  function conferirRota(p: LngLat) {
    const r = nav.rota?.resultado;
    if (!r || !nav.rota) return;
    if (metros(p, r.destino) < 10) { nav.chegou(); return; }
    foraDaRota = distanciaAteRota(p, r) > 15 ? foraDaRota + 1 : 0;
    if (foraDaRota < 2 || Date.now() - ultimoRecalculo < 8000) return;
    foraDaRota = 0;
    ultimoRecalculo = Date.now();
    nav.rota.origem = {tipo: 'ponto', lngLat: p, nome: 'Sua localização'};
    nav.atualizarCampos();
    nav.aviso('Você saiu do caminho. Refazendo a rota…', 2500);
    const vez0 = nav.vez;
    void nav.pedirRota(nav.rota.origem, nav.rota.destino!, nav.rota.acessivel).then((res) => {
      if (!nav.rota || vez0 !== nav.vez || !res || 'erro' in res || !res.linhas?.length) return;
      nav.rota.resultado = res;
      if (nav.navegando) nav.prepararCaminho(res);
      const {trechos, internos} = nav.trechosDa(res);
      mapa.rota(trechos, internos);
      $('r-tempo').textContent = `${res.minutos} min`;
      $('r-distancia').textContent = `${distTexto(res.metros)} a pé${nav.rota.acessivel ? ', sem escadas' : ''}`;
    });
  }
  function vigiar() {
    if (vigia !== null || !navigator.geolocation) return;
    vigia = navigator.geolocation.watchPosition((p) => gps.registrar(p), () => {}, {enableHighAccuracy: true, maximumAge: 4000});
  }
  async function localizar() {
    emitir('mapa-gps', true);
    const l = await gps.obter();
    if (!l) { nav.aviso('Não consegui sua localização. Confira a permissão do navegador.'); emitir('mapa-gps', false); return null; }
    vigiar();
    mapa.irPara({centro: l.ponto, zoom: Math.max(mapa.zoom(), 18), duracao: 800});
    return l.ponto;
  }
  async function usarGps() {
    const p = await localizar();
    if (p) nav.definirPonta({tipo: 'ponto', lngLat: p, nome: 'Sua localização'}, 'origem');
  }

  Object.assign(nav, {gps, vigiar, localizar, usarGps});
}
