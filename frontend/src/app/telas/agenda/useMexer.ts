/* (13/12) Os cartões do dia se mexem em vez de piscar: quando a lista muda (uma falta, uma sugestão aceita),
   cada cartão desliza da posição antiga para a nova e o que é novo entra crescendo (técnica FLIP).
   O cartão é reconhecido pelo título, que não muda de um desenho para o outro. Tempo e curva dos tokens. */
import {useLayoutEffect, useRef, type RefObject} from 'react';

const nomeDe = (el: Element) => el.querySelector('strong, s')?.textContent || '';

export function useMexer(raiz: RefObject<HTMLElement | null>, chave: unknown): void {
  const antes = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const cartoes = [...el.querySelectorAll('.k-agenda')];
    const agora = new Map(cartoes.map((c) => [nomeDe(c), c.getBoundingClientRect().top]));
    const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (antes.current.size && !quieto) {
      const css = getComputedStyle(el);
      const tempo = parseFloat(css.getPropertyValue('--lento')) * 1000 || 360;
      const curva = css.getPropertyValue('--curva').trim() || 'ease';
      for (const c of cartoes) {
        const de = antes.current.get(nomeDe(c));
        const para = agora.get(nomeDe(c))!;
        if (de === undefined) c.animate([{opacity: 0, transform: 'scale(.96)'}, {opacity: 1, transform: 'none'}], {duration: tempo, easing: curva});
        else if (Math.abs(de - para) > 1) c.animate([{transform: `translateY(${de - para}px)`}, {transform: 'none'}], {duration: tempo, easing: curva});
      }
    }
    antes.current = agora;
  }, [raiz, chave]);
}
