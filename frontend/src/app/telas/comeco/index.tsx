/* 01 · Primeira abertura (Figma 38:878). boas-vindas/campus vem antes do mapa (Comeco.tsx); com o mapa na
   tela, boas-vindas e boas-vindas/quem (BoasVindas.tsx). */
import {useEffect, useState} from 'react';
import {ouvir} from '../../../shared/eventos.ts';
import {Esqueleto} from '../../../ui/index.ts';
import {BoasVindas, QuemEVoce} from './BoasVindas.tsx';
import {Comeco} from './Comeco.tsx';
import './comeco.css';

/** A folha só entra quando o mapa 3D já desenhou (mapa3d/main.ts); se ele não vier em 10 s, entra assim mesmo. */
function useMapaPronto(): boolean {
  const [pronto, setPronto] = useState(() => ['mapa-pronto', 'mapa-desenhou'].some((c) => document.documentElement.classList.contains(c)));
  useEffect(() => {
    if (pronto) return;
    const ok = () => setPronto(true);
    const parar = [ouvir('mapa-pronto', ok), ouvir('mapa-desenhou', ok)];
    const t = setTimeout(ok, 10000);
    return () => { for (const p of parar) p(); clearTimeout(t); };
  }, [pronto]);
  return pronto;
}

export function Abertura({tela}: {tela: string}) {
  const pronto = useMapaPronto();
  if (tela === 'boas-vindas/campus') return <Comeco />;
  if (!pronto) return <Esqueleto forma="tela" rotulo="Arrumando o campus" />;
  return tela === 'boas-vindas/quem' ? <QuemEVoce /> : <BoasVindas />;
}
