/* Passo a passo da rota (#r-passos): Lista trilha com uma Linha por passo; o passo atual em destaque
   enquanto a pessoa anda. Os passos vêm do motor (shared/passos-rota.ts). */
import {useSyncExternalStore} from 'react';
import {Lista, Linha} from '../../../ui/index.ts';
import {MANOBRA} from '../../../shared/manobra.ts';
import {passosDaRota} from '../../../shared/passos-rota.ts';
import {distTexto} from '../../../shared/geo.ts';

export function PassosDaRota() {
  const {passos, atual} = useSyncExternalStore(passosDaRota.ouvir, passosDaRota.ler);
  if (!passos.length) return null;
  return (
    <Lista variante="trilha" rotulo="Passo a passo">
      {passos.map((p, i) => (
        <Linha key={i} icone={`acoes/${MANOBRA[p.manobra] || 'seguir-reto'}`} titulo={p.texto} texto={p.metros ? distTexto(p.metros) : undefined} atual={i === atual} />
      ))}
    </Lista>
  );
}
