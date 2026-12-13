/* O bilhete da sugestão: o cartão da Sua semana flutuando em cima da régua, com a ponta no horário dele. Aceito, cai e
   se encaixa na régua; recusado, sai voando para o lado. A resposta vale também na Sua semana. */
import {useRef, type CSSProperties} from 'react';
import {Botao, CartaoDeAgenda} from '../../ui/index.ts';
import {hm} from '../dia.ts';
import type {Visita} from '../ilha_agora.ts';

export interface BilheteProps {
  visita: Visita;
  /** Onde fica o horário dele na régua, de 0 a 1. */
  posicao: number;
  responder: (r: 'sim' | 'nao' | null) => void;
  /** Há outra sugestão esperando resposta. */
  aoVerProxima?: () => void;
}

export function Bilhete({visita, posicao, responder, aoVerProxima}: BilheteProps) {
  const ref = useRef<HTMLDivElement>(null);
  const saindo = useRef(false);
  const sair = async (r: 'sim' | 'nao') => {
    const el = ref.current;
    if (!el || saindo.current) return;
    saindo.current = true;
    navigator.vibrate?.(12);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const trilho = el.parentElement?.querySelector('.ilha-trilho')?.getBoundingClientRect(), eu = el.getBoundingClientRect();
      const queda = trilho ? trilho.bottom - 16 - eu.bottom : 0;
      const passos = r === 'sim'
        ? [{transform: 'none'}, {transform: 'translateY(-14px) scale(1.02)', offset: .3}, {transform: `translateY(${queda}px) scale(.06, .1)`, opacity: .9}]
        : [{transform: 'none', opacity: 1}, {transform: 'translate(-110%, -24px) rotate(-14deg)', opacity: 0}];
      await el.animate(passos, {duration: r === 'sim' ? 480 : 300, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards'}).finished.catch(() => undefined);
    }
    responder(r);
  };
  return (
    <div ref={ref} className="ilha-bilhete" style={{'--x': posicao} as CSSProperties}>
      <CartaoDeAgenda tom={visita.tom} icone={visita.icone} quando={`${hm(visita.ini)} – ${hm(visita.fim)}`} titulo={visita.titulo}
        estado={visita.aceita ? 'marcado' : 'sugerido'} selo={visita.aceita ? 'Combinado' : 'Sugestão'}
        acoes={visita.aceita ? <>
          {aoVerProxima && <Botao tamanho="sm" onClick={aoVerProxima}>Próxima sugestão</Botao>}
          <Botao tipo="texto" onClick={() => responder(null)}>Desfazer</Botao>
        </> : <>
          <Botao tamanho="sm" onClick={() => void sair('sim')}>Aceitar</Botao>
          <Botao tipo="secundario" tamanho="sm" onClick={() => void sair('nao')}>Agora não</Botao>
        </>} />
    </div>
  );
}
