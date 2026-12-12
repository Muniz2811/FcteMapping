/* "Leva o Kampi no bolso": instalar pela loja, pelo navegador ou pelo menu dele. */
import {useState} from 'react';
import {AvisoFlutuante, Botao, BotaoDeLoja, Linha, Lista} from '../../../ui/index.ts';
import {LOJA_APPLE, LOJA_PLAY, comoInstalar, ehIos, instalarPeloNavegador, usePodeInstalar} from '../../instalar.ts';
import type {PassoProps} from './Molde.ts';

const VANTAGENS = [['badges/aula', 'Avisa antes de cada aula'], ['badges/ru', 'Cardápio do RU todo dia'], ['sistema/leve', 'Funciona sem internet']];
const ADESIVOS = ['combo-estrela', 'coracao-rosa', 'faisca-amarela'];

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
      <div className="app-heroi" aria-hidden="true">
        {ADESIVOS.map((a) => <img key={a} className="app-adesivo" src={`/assets/marca/adesivos/${a}.png`} alt="" />)}
        <img className="app-icone" src="/assets/icons/favicon.svg" alt="" />
      </div>
      <Lista variante="agrupada">{VANTAGENS.map(([icone, texto]) => <Linha key={icone} icone={icone} titulo={texto} />)}</Lista>
      <AvisoFlutuante aberto={dica} duracao={9000} aoFechar={() => setDica(false)}>{comoInstalar()}</AvisoFlutuante>
    </Molde>
  );
}
