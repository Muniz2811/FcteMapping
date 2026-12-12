/* O que o React encaixa no mapa (mapa3d/navegar.ts e index.html), cada parte no seu lugar marcado:
   #inicio-extra e #inicio-mais: a folha inicial, ou o recado do guia quando não há aula para mostrar ·
   #detalhe-extra e #d-lugar: a ficha da sala · #d-lugar-nota, #d-mov e #d-lugar-predio: a do prédio ·
   #nav-extra: a rota em andamento · #controles: zoom, vista e onde estou · #inicio-dia e a busca: tempo, foto e voz. */
import {useEffect, useState, type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {emitir} from '../../../shared/eventos.ts';
import {idDaSala, salaDoDetalhe, type SalaAberta} from '../../../shared/sala-aberta.ts';
import {AulaNaSala} from '../sala/AulaNaSala.tsx';
import {DetalheSala} from '../sala/DetalheSala.tsx';
import {Controles} from './Controles.tsx';
import {DetalhePredio} from './DetalhePredio.tsx';
import {FolhaInicial, FolhaMais} from './FolhaInicial.tsx';
import {FotoDaBusca} from './FotoDaBusca.tsx';
import {RecadosDoGuia} from './RecadosDoGuia.tsx';
import {RotaAndando} from './RotaAndando.tsx';
import {AtalhosDoMapa, ResultadosDoMapa} from './ListaDoMapa.tsx';
import {PassosDaRota} from './PassosDaRota.tsx';
import {MenuDaBusca, TempoDeAgora} from './Topo.tsx';
import './mapa.css';

const el = (id: string) => document.getElementById(id);
const folhaMudou = () => requestAnimationFrame(() => emitir('folha-inicio-mudou'));

function Em({id, children}: {id: string; children: ReactNode}) {
  const alvo = el(id);
  return alvo ? createPortal(children, alvo) : null;
}

/** Relê quando atributos de um elemento do mapa mudam (o motor escreve no DOM, fora do React). */
function useAtributos<T>(alvo: () => HTMLElement | null, atributos: string[], ler: () => T): T {
  const [valor, setValor] = useState(ler);
  useEffect(() => {
    const no = alvo();
    const obs = new MutationObserver(() => setValor(ler()));
    if (no) obs.observe(no, {attributes: true, attributeFilter: atributos});
    setValor(ler());
    return () => obs.disconnect();
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  return valor;
}

export function MapaExtras() {
  const sala = useAtributos<SalaAberta | null>(() => el('v-detalhe'), ['hidden', 'data-sala'], () => (el('v-detalhe')?.hidden === false ? salaDoDetalhe() : null));
  const navegando = useAtributos(() => document.body, ['class'], () => document.body.classList.contains('navegando'));
  const [temAula, setTemAula] = useState<boolean | null>(null);
  return (
    <>
      <Em id="inicio-extra">
        <FolhaInicial aoMudar={folhaMudou} aoTer={setTemAula} />
        {temAula === false && <RecadosDoGuia aoMudar={folhaMudou} />}
      </Em>
      <Em id="inicio-mais"><FolhaMais /></Em>
      {sala && <Em id="detalhe-extra"><DetalheSala key={idDaSala(sala)} sala={sala} /></Em>}
      {sala && <Em id="d-lugar"><AulaNaSala key={idDaSala(sala)} sala={sala} /></Em>}
      <DetalhePredio />
      {navegando && <Em id="nav-extra"><RotaAndando /></Em>}
      <Em id="controles"><Controles /></Em>
      <Em id="resultados"><ResultadosDoMapa /></Em>
      <Em id="atalhos"><AtalhosDoMapa /></Em>
      <Em id="r-passos"><PassosDaRota /></Em>
      <Em id="inicio-dia"><TempoDeAgora /></Em>
      <FotoDaBusca />
      <MenuDaBusca />
    </>
  );
}
