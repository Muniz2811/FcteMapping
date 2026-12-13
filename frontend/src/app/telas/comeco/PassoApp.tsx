/* "Leva o Kampi no bolso": instalar pela loja, pelo navegador ou pelo menu dele. Em cima, o Kampi cai, o celular
   sobe e recebe o ícone, os adesivos pulam de trás e chega um aviso de aula (comeco.css). */
import {useState} from 'react';
import {AvisoFlutuante, Botao, BotaoDeLoja, Icone, Linha, Lista, Texto, urlIcone} from '../../../ui/index.ts';
import {LOJA_APPLE, LOJA_PLAY, comoInstalar, ehIos, instalarPeloNavegador, usePodeInstalar} from '../../instalar.ts';
import icone from './icone-do-app.svg?raw';   // o favicon com o capelo e a faísca marcados: vem no código, aparece na hora
import type {PassoProps} from './Molde.ts';

const VANTAGENS = [['badges/aula', 'Avisa antes de cada aula'], ['badges/ru', 'Cardápio do RU todo dia'], ['sistema/leve', 'Funciona sem internet']];
const ADESIVOS = ['combo-estrela', 'coracao-rosa', 'faisca-amarela'].map((a) => `/assets/marca/adesivos/${a}.png`);
const VIZINHOS = 9;   // os outros apps da tela do celular

let figuras: HTMLImageElement[] = [];
/** Baixa as figuras deste passo enquanto a logo ainda está na tela (Comeco.tsx). */
export function preCarregarFiguras(): void {
  if (!figuras.length) figuras = [...ADESIVOS, ...VANTAGENS.map(([i]) => urlIcone(i))].map((src) => Object.assign(new Image(), {fetchPriority: 'high', src}));
}

function Heroi() {
  return (
    <div className="app-heroi" aria-hidden="true">
      <i className="app-onda" /><i className="app-onda" />
      {/* o adesivo só pula quando chegou: conexão lenta atrasa o pulo, não mostra um buraco */}
      {ADESIVOS.map((src) => <img key={src} className="app-adesivo" src={src} alt="" onLoad={(e) => e.currentTarget.classList.add('app-chegou')} />)}
      <div className="app-celular">
        <div className="app-recado"><Icone nome="badges/aula" /><Texto como="span" tipo="legenda" linhas={1}>Aula em 15 min</Texto></div>
        <div className="app-vizinhos">{Array.from({length: VIZINHOS}, (_, i) => <i key={i} />)}</div>
      </div>
      <i className="app-icone" dangerouslySetInnerHTML={{__html: icone}} />
    </div>
  );
}

export function PassoApp({Molde, seguir}: PassoProps) {
  const podeInstalar = usePodeInstalar();
  const [dica, setDica] = useState(false);
  const ios = ehIos();
  const abrir = async (loja: string) => {
    if (loja) { location.href = loja; return; }
    if (podeInstalar) { if (await instalarPeloNavegador()) seguir(); return; }
    setDica(true);
  };
  return (
    <Molde titulo="Leva o Kampi no bolso" subtitulo="Grátis, leve e sem anúncio."
      acoes={<>
        {(!ios || !LOJA_APPLE) && <BotaoDeLoja loja="google" onClick={() => void abrir(LOJA_PLAY)} />}
        {(ios || !LOJA_PLAY) && <BotaoDeLoja loja="apple" onClick={() => void abrir(LOJA_APPLE)} />}
        <Botao tipo="discreto" bloco onClick={seguir}>Agora não</Botao>
      </>}>
      <Heroi />
      <Lista variante="agrupada">{VANTAGENS.map(([icone, texto]) => <Linha key={icone} icone={icone} titulo={texto} />)}</Lista>
      <AvisoFlutuante aberto={dica} duracao={9000} aoFechar={() => setDica(false)}>{comoInstalar()}</AvisoFlutuante>
    </Molde>
  );
}
