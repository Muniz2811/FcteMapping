/* Busca, detalhe, rotas a pé, GPS e botões do mapa no motor Three.js.
   Usa os painéis do index.html (#busca, #v-lista, #v-detalhe, #v-rota, #v-mira) e o motor de rotas
   (campus/rotas.ts, num Web Worker). Links: #rota=origem|destino[|a], #predio, #predio/sala e #aqui=lat,lng.
   Cada parte mora num arquivo e recebe o mesmo contexto (estado.ts). */
import type {Mapa3D} from '../cena.ts';
import type {Nav} from './estado.ts';
import {instalarFolha} from './folha.ts';
import {instalarTrajeto} from './trajeto.ts';
import {instalarDados} from './dados.ts';
import {instalarBusca} from './busca.ts';
import {instalarDetalhe} from './detalhe.ts';
import {instalarGps} from './gps.ts';
import {instalarRota} from './rota.ts';
import {instalarSeguir} from './seguir.ts';
import {instalarControles} from './controles.ts';

export function instalarNavegacao(mapa: Mapa3D, focarSala: (predio: string, codigo: string) => void): {abrirPredio: (id: string) => boolean} {
  const nav = {
    mapa, focarSala, campus: null, plantas: new Map(), indice: [], escolhendo: null, rota: null,
    navegando: false, vez: 0, meuPonto: null, predioNaFicha: null, seguirGps: false, andarAtual: '',
  } as unknown as Nav;
  for (const instalar of [instalarFolha, instalarTrajeto, instalarDados, instalarBusca, instalarDetalhe, instalarGps, instalarRota, instalarSeguir, instalarControles]) instalar(nav);
  void nav.carregar().catch((e) => { console.error('mapa3d navegação', e); nav.aviso('Não consegui carregar a busca e as rotas. Recarregue a página.'); });
  return {abrirPredio: nav.abrirPredio};
}
