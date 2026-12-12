/* A fileira de cartas: rola de lado no toque, arrasta com o mouse, e tem setas e pontinhos. Enquanto as cartas
   voam para fora do pacote (`origem`), a fileira não corta nada. */
import {useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent} from 'react';
import {PETS, type PetId} from '../../../pets/index.ts';
import {BotaoIcone, Pontos} from '../../../ui/index.ts';
import {Carta, corDaCarta} from './Carta.tsx';

const reduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const cartas = (ul: HTMLElement) => Array.from(ul.children) as HTMLElement[];
const meioDe = (li: HTMLElement) => li.offsetLeft + li.offsetWidth / 2;

/** Qual carta está no meio da fileira. */
function doMeio(ul: HTMLElement): number {
  const meio = ul.scrollLeft + ul.clientWidth / 2, dist = cartas(ul).map((li) => Math.abs(meioDe(li) - meio));
  return dist.indexOf(Math.min(...dist));
}

export function Fileira({origem, escolha, aoEscolher}: {origem: {x: number; y: number}; escolha: PetId | null; aoEscolher: (id: PetId) => void}) {
  const lista = useRef<HTMLUListElement>(null);
  const puxando = useRef<{x: number; inicio: number; moveu: boolean} | null>(null);
  const [atual, setAtual] = useState(0);
  const [toques, setToques] = useState(0);
  const [voando, setVoando] = useState(!reduzido());
  const [rola, setRola] = useState(false);   // no computador as cinco cabem: sem setas

  // As cartas nascem do meio do pacote: cada uma guarda o caminho até a posição final.
  useLayoutEffect(() => {
    for (const li of cartas(lista.current!)) {
      const r = li.getBoundingClientRect();
      li.style.setProperty('--dx', `${origem.x - (r.left + r.width / 2)}px`);
      li.style.setProperty('--dy', `${origem.y - (r.top + r.height / 2)}px`);
    }
    setRola(lista.current!.scrollWidth > lista.current!.clientWidth + 4);
    const t = setTimeout(() => setVoando(false), reduzido() ? 0 : 2500);
    return () => clearTimeout(t);
  }, [origem]);

  // um "empurrãozinho" quando as cartas assentam: a fileira anda um pouco e volta, mostrando que rola
  useEffect(() => {
    const ul = lista.current;
    if (voando || reduzido() || !ul || ul.scrollWidth <= ul.clientWidth + 4) return;
    const ida = setTimeout(() => ul.scrollBy({left: 70, behavior: 'smooth'}), 250);
    const volta = setTimeout(() => ul.scrollBy({left: -70, behavior: 'smooth'}), 750);
    return () => { clearTimeout(ida); clearTimeout(volta); };
  }, [voando]);

  const irPara = (i: number) => {
    const ul = lista.current, li = ul && cartas(ul)[i];
    if (ul && li) ul.scrollTo({left: meioDe(li) - ul.clientWidth / 2, behavior: reduzido() ? 'auto' : 'smooth'});
  };
  const pegar = (e: PointerEvent<HTMLUListElement>) => {
    if (e.pointerType === 'mouse' && e.button === 0) puxando.current = {x: e.clientX, inicio: e.currentTarget.scrollLeft, moveu: false};
  };
  const puxar = (e: PointerEvent<HTMLUListElement>) => {
    const p = puxando.current, ul = e.currentTarget;
    if (!p) return;
    const dx = e.clientX - p.x;
    if (!p.moveu && Math.abs(dx) < 6) return;
    // a classe entra na hora (sem esperar o React): com o encaixe ligado a rolagem voltaria pro lugar
    if (!p.moveu) { p.moveu = true; ul.classList.add('cartas--puxando'); ul.setPointerCapture(e.pointerId); }
    ul.scrollLeft = p.inicio - dx;
  };
  const soltar = (e: PointerEvent<HTMLUListElement>) => {
    const p = puxando.current, ul = e.currentTarget;
    // guarda o "moveu" até o clique que vem logo depois do soltar (ele não deve escolher a carta)
    setTimeout(() => { puxando.current = null; }, 0);
    if (p?.moveu) { const i = doMeio(ul); ul.classList.remove('cartas--puxando'); irPara(i); }
  };
  return (
    <div className="cartas-area">
      <ul ref={lista} className={`cartas ${voando ? 'cartas--voando' : ''}`} aria-label="Pets do pacotinho"
        onScroll={(e) => setAtual(doMeio(e.currentTarget))} onPointerDown={pegar} onPointerMove={puxar} onPointerUp={soltar} onPointerCancel={soltar}
        onClickCapture={(e) => { if (puxando.current?.moveu) { e.preventDefault(); e.stopPropagation(); } }} onDragStart={(e) => e.preventDefault()}>
        {PETS.map((p, i) => (
          <li key={p.id} style={{'--i': i, ...corDaCarta(p.id)} as CSSProperties}>
            <Carta id={p.id} numero={i + 1} total={PETS.length} escolhida={escolha === p.id} vez={toques} aoEscolher={() => { aoEscolher(p.id); setToques((t) => t + 1); }} />
          </li>
        ))}
      </ul>
      {!voando && rola && (
        <div className="cartas-nav">
          <BotaoIcone icone="acoes/voltar" rotulo="Pet anterior" disabled={atual === 0} onClick={() => irPara(atual - 1)} />
          <Pontos total={PETS.length} atual={atual} />
          <BotaoIcone icone="acoes/avancar" rotulo="Próximo pet" disabled={atual === PETS.length - 1} onClick={() => irPara(atual + 1)} />
        </div>
      )}
    </div>
  );
}
