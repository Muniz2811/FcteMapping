/* Tela cheia de escuta: o guia, as ondas da voz e o que ele já entendeu. No fim da fala, abre a conversa. */
import type {CSSProperties} from 'react';
import {perguntarNaConversa} from '../../../shared/milton.ts';
import {BotaoIcone, Milton, Texto, Titulo} from '../../../ui/index.ts';
import {irPara, voltar} from '../../navegacao.ts';
import {useVoz} from './useVoz.ts';

const ONDAS = Array.from({length: 13}, (_, i) => i);

export function Ouvindo() {
  const {texto, erro} = useVoz((t) => { irPara('milton', {substituir: true}); perguntarNaConversa(t); });
  return (
    <div className="ouvindo" role="dialog" aria-label="Ouvindo">
      <Milton tamanho={140} humor={erro ? 'erro' : 'ouvindo'} />
      <div className={`ondas ${erro ? 'ondas--paradas' : ''}`} aria-hidden="true">{ONDAS.map((i) => <i key={i} style={{'--i': i % 5} as CSSProperties} />)}</div>
      <div aria-live="polite"><Titulo nivel={2} como="p" tom="herdado" alinhar="centro">{erro || (texto ? `“${texto}…”` : 'Pode falar…')}</Titulo></div>
      {!erro && <Texto tipo="apoio" tom="herdado">Fala que eu respondo curto</Texto>}
      <BotaoIcone icone="acoes/fechar" rotulo="Parar de ouvir" tamanho={48} onClick={() => voltar('milton')} />
    </div>
  );
}
