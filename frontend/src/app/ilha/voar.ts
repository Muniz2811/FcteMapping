/* O cartão do dia sai do chat e voa até a ilha: uma cópia do cartão sobe um pouco, faz um arco
   e encolhe até a pílula, que "pega" o cartão (ilha--chegando). O chat fecha no meio do voo.
   Com movimento reduzido, só fecha o chat e a ilha aparece. */
import type {PlanoDia} from '../dia.ts';
import {fixarDia} from './estado.ts';
import {emitir} from '../../shared/eventos.ts';

const REDUZIDO = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const quadro = () => new Promise<void>((ok) => requestAnimationFrame(() => ok()));

export async function voarParaIlha(origem: HTMLElement | null, plano: PlanoDia, fecharChat: () => void): Promise<void> {
  fixarDia(plano);
  if (!origem || REDUZIDO()) { fecharChat(); emitir('ilha-chegou'); return; }
  const de = origem.getBoundingClientRect();
  const fantasma = origem.cloneNode(true) as HTMLElement;
  fantasma.classList.add('ilha-fantasma');
  Object.assign(fantasma.style, {left: `${de.left}px`, top: `${de.top}px`, width: `${de.width}px`, height: `${de.height}px`});
  document.body.append(fantasma);
  origem.style.visibility = 'hidden';
  fecharChat();
  await quadro(); await quadro();
  const alvo = document.querySelector('.ilha .ilha-corpo')?.getBoundingClientRect()
    || new DOMRect(innerWidth / 2 - 150, innerHeight - 150, 300, 58);
  const dx = alvo.left - de.left, dy = alvo.top - de.top;
  const sx = alvo.width / de.width, sy = alvo.height / de.height;
  const voo = fantasma.animate([
    {transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1, borderRadius: '20px'},
    {offset: .22, transform: 'translate(0,-18px) scale(1.03) rotate(-1.5deg)', opacity: 1},
    {offset: .62, transform: `translate(${dx * .55}px, ${dy * .45 - 40}px) scale(${(1 + sx) / 2}, ${(1 + sy) / 2}) rotate(2deg)`, opacity: .95},
    {transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy}) rotate(0deg)`, opacity: 0, borderRadius: '24px'},
  ], {duration: 820, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'forwards'});
  await voo.finished.catch(() => undefined);
  fantasma.remove();
  origem.style.visibility = '';
  emitir('ilha-chegou');
  navigator.vibrate?.(14);
}
