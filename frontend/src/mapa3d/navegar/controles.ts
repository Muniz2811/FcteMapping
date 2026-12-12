/* Botões do mapa (o React desenha: telas/mapa/Controles) e "compartilhar onde estou". */
import {registrarControleMapa} from '../../shared/controle-mapa.ts';
import {gravarLigado, ligado} from '../../shared/armazem.ts';
import {$} from './comum.ts';
import type {Nav} from './estado.ts';

export function instalarControles(nav: Nav): void {
  const {mapa} = nav;
  /* ---------------------------------------------------------------- botões do mapa (o React desenha: telas/mapa/Controles) */
  let comInterior = ligado('mapa-interiores');
  mapa.interior(comInterior);
  registrarControleMapa({
    zoom: (passo) => mapa.irPara({zoom: mapa.zoom() + passo, duracao: 300}),
    vistaInicial: () => mapa.vistaInicial(),
    rumo: () => mapa.rumo(),
    alternarTresD: () => {
      const plano = mapa.inclinacao() > 12;
      mapa.irPara({inclinacao: plano ? 1 : 50, duracao: 700});
      return !plano;
    },
    interior: () => comInterior,
    definirInterior: (ligar) => {
      comInterior = ligar;
      mapa.interior(ligar);
      gravarLigado('mapa-interiores', ligar);
      nav.aviso(ligar ? 'Interior dos prédios ligado ao aproximar.' : 'Interior dos prédios desligado.', 2200);
    },
    localizar: () => { void nav.localizar(); },
  });
  $('compartilhar-local').addEventListener('click', async () => {
    const p = nav.meuPonto || (await nav.gps.obter())?.ponto;
    if (!p) { nav.aviso('Não consegui sua localização.'); return; }
    nav.compartilhar('Estou aqui no campus', `#aqui=${p[1].toFixed(6)},${p[0].toFixed(6)}`);
  });
}
