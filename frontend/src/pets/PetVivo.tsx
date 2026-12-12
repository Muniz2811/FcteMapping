/* Um pet animado (OpenMascot) num <div>. `gesto` toca uma animação da biblioteca cada vez que
   `vez` muda; `salto` (outro contador) faz o capelo pular, e com `formatura` ele voa alto e gira; `seguir` faz o pet olhar para o ponteiro. Com movimento reduzido, fica parado. */
import {useEffect, useRef} from 'react';
import {carregarPet, carregarPlayer, type PetId} from './index.ts';
import type {MascotPlayer} from './openmascot.js';

const reduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Pulinho na carta; `formatura`: sobe alto e dá uma volta inteira. */
function jogarCapelo(el: HTMLElement, formatura: boolean) {
  const alto = formatura ? 92 : 24, volta = formatura ? 360 : 0, duration = formatura ? 1500 : 720;
  const sobe = 'cubic-bezier(.2,.7,.4,1)', cai = 'cubic-bezier(.55,0,.85,.5)';
  for (const p of el.querySelectorAll<SVGGElement>('.cap-voa')) {
    p.style.transformOrigin = '0px -235px';
    p.animate([
      {transform: 'translateY(0px) rotate(0deg)', easing: 'ease-out'},
      {transform: 'translateY(4px) rotate(0deg)', offset: 0.1, easing: sobe},
      {transform: `translateY(${-alto}px) rotate(${volta * 0.55 || -9}deg)`, offset: 0.5, easing: cai},
      {transform: `translateY(4px) rotate(${volta}deg)`, offset: 0.86, easing: 'ease-out'},
      {transform: `translateY(0px) rotate(${volta}deg)`},
    ], {duration});
  }
  el.querySelector('.cap-sombra')?.animate([{opacity: 1}, {opacity: 0, offset: 0.3}, {opacity: 0, offset: 0.66}, {opacity: 1, offset: 0.9}, {opacity: 1}], {duration});
}

export function PetVivo({id, gesto, vez = 0, salto = 0, formatura = false, seguir = true, className = ''}:
  {id: PetId; gesto?: string; vez?: number; salto?: number; formatura?: boolean; seguir?: boolean; className?: string}) {
  const alvo = useRef<HTMLDivElement>(null);
  const player = useRef<MascotPlayer | null>(null);
  // O gesto pedido antes do bicho terminar de carregar toca assim que ele aparece.
  const pedido = useRef({gesto, vez});
  useEffect(() => { pedido.current = {gesto, vez}; });

  useEffect(() => {
    let vivo = true;
    void Promise.all([carregarPlayer(), carregarPet(id)]).then(([Player, personagem]) => {
      if (!vivo || !alvo.current) return;
      const p = new Player(alvo.current, personagem, {lookAtPointer: seguir && !reduzido(), padding: 6, autoplay: !reduzido()});
      player.current = p;
      // Parado (movimento reduzido), o SVG ainda precisa de um quadro desenhado.
      if (reduzido()) { p.start(); requestAnimationFrame(() => p.stop()); }
      else if (pedido.current.gesto && pedido.current.vez) p.play(pedido.current.gesto);
    });
    return () => { vivo = false; player.current?.destroy(); player.current = null; };
  }, [id, seguir]);

  useEffect(() => {
    if (gesto && vez && player.current && !reduzido()) player.current.play(gesto);
  }, [gesto, vez]);

  // O capelo pula pela Web Animations API: o motor reordena as camadas enquanto o bicho se mexe, e
  // isso reiniciaria uma animação de CSS no meio do ar.
  useEffect(() => {
    if (!salto || reduzido()) return;
    const jogar = () => { if (alvo.current) jogarCapelo(alvo.current, formatura); };
    // espera o agachamento do gesto; no fim, espera também o desenho entrar
    const t = setTimeout(jogar, formatura ? 900 : 120);
    return () => clearTimeout(t);
  }, [salto, formatura]);

  return <div ref={alvo} className={`pet-vivo ${className}`} aria-hidden="true" />;
}
