/* O pacote fechado: puxar a fita de cima rasga; toque, clique ou Enter rasga sozinho. Com o mouse, ele vira um
   pouco na direção do ponteiro (2.5D). */
import {useEffect, useRef, useState, type PointerEvent} from 'react';
import {Toque} from '../../../ui/index.ts';
import {ArtePacote} from './ArtePacote.tsx';

const reduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Pacote({aberto, aoAbrir}: {aberto: boolean; aoAbrir: (lugar: DOMRect) => void}) {
  const pacote = useRef<HTMLButtonElement>(null);
  const arraste = useRef<{x0: number; largura: number; moveu: boolean} | null>(null);
  const [progresso, setProgresso] = useState(0);
  const abrir = () => { if (aberto || !pacote.current) return; setProgresso(1); aoAbrir(pacote.current.getBoundingClientRect()); };

  useEffect(() => {
    const el = pacote.current;
    if (!el || aberto || reduzido()) return;
    const virar = (e: globalThis.PointerEvent) => {
      if (e.pointerType !== 'mouse' || arraste.current) return;
      const r = el.getBoundingClientRect(), eixo = (v: number, meio: number, total: number) => Math.max(-1, Math.min(1, (v - meio) / (total / 2))).toFixed(3);
      el.style.setProperty('--px', eixo(e.clientX, r.left + r.width / 2, innerWidth));
      el.style.setProperty('--py', eixo(e.clientY, r.top + r.height / 2, innerHeight));
    };
    addEventListener('pointermove', virar);
    return () => { removeEventListener('pointermove', virar); el.style.removeProperty('--px'); el.style.removeProperty('--py'); };
  }, [aberto]);

  // a fita se rasga sozinha da esquerda pra direita
  const rasgar = () => {
    if (aberto || arraste.current?.moveu || progresso > 0) return;
    if (reduzido()) { abrir(); return; }
    const t0 = performance.now();
    const passo = (agora: number) => {
      const p = Math.min(1, (agora - t0) / 950);
      setProgresso(p < .5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);
      if (p < 1) requestAnimationFrame(passo); else abrir();
    };
    requestAnimationFrame(passo);
  };
  const pegar = (e: PointerEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (aberto || e.clientY - r.top > r.height * .2) return;   // só a faixa de cima do pacote é a fita
    e.currentTarget.setPointerCapture(e.pointerId);
    arraste.current = {x0: e.clientX, largura: r.width, moveu: false};
  };
  const puxar = (e: PointerEvent<HTMLButtonElement>) => {
    const a = arraste.current;
    if (!a) return;
    if (Math.abs(e.clientX - a.x0) > 6) a.moveu = true;
    const p = Math.max(0, Math.min(1, (e.clientX - a.x0) / (a.largura * .72)));
    setProgresso(p);
    if (p >= 1) { arraste.current = null; abrir(); }
  };
  const soltar = () => {
    if (!arraste.current) return;
    const {moveu} = arraste.current;
    // o clique que vem logo depois ainda precisa saber se arrastou
    setTimeout(() => { arraste.current = null; }, 0);
    if (moveu) { if (progresso >= .75) abrir(); else setProgresso(0); }   // soltou cedo: a fita volta pro lugar
  };
  return (
    <div className="pacote-lugar">
      <Toque ref={pacote} className="pacote" rotulo="Abrir o pacotinho" disabled={aberto}
        onPointerDown={pegar} onPointerMove={puxar} onPointerUp={soltar} onPointerCancel={soltar} onClick={rasgar}>
        <ArtePacote progresso={progresso} />
      </Toque>
      <i className="pacote-chao" aria-hidden="true" />
    </div>
  );
}
