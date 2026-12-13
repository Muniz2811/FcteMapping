/* Arrastar uma folha na vertical, acompanhando o dedo. Um gesto só para as duas folhas do app: a Folha do
   kit (ui/Folha, ex.: o painel do tempo) e a folha do mapa (mapa3d/navegar/folha.ts).
   Toque: escuta touch* sem ser passivo, para tomar o gesto da rolagem quando a folha deve andar (conteúdo
   no topo e o dedo descendo, por exemplo). Mouse: arrasta pela área marcada em `soMouseEm`.
   Quem usa decide, no primeiro movimento, se o gesto é da folha (`pode`) e o que fazer com o deslocamento. */

export interface ArrasteVertical {
  /** O gesto é da folha? `dy` > 0 desce. Chamado uma vez, no primeiro movimento vertical. */
  pode(dy: number, alvo: Element): boolean;
  /** Antes do primeiro `aoMover`. */
  aoComecar?(): void;
  /** Deslocamento desde o toque (px, + para baixo). Já vem num quadro de animação. */
  aoMover(dy: number): void;
  /** Soltou: deslocamento total e velocidade no fim (px/ms, + para baixo). */
  aoSoltar(dy: number, velocidade: number): void;
  /** Com mouse, só começa por aqui (ex.: a alça). Sem isso, o mouse não arrasta. */
  soMouseEm?: string;
}

/** Quanto o dedo anda antes de decidir quem é o dono do gesto. */
const FOLGA = 6;
/** Peças que têm gesto próprio: o arraste nunca começa nelas. */
const PROPRIO = 'input, textarea, select, [role=slider], [data-sem-arraste]';

/** Liga o arraste em `el`; devolve a função que desliga. */
export function arrastarNaVertical(el: HTMLElement, a: ArrasteVertical): () => void {
  let y0 = 0, x0 = 0, alvo: Element | null = null;
  let dono: 'folha' | 'outro' | null = null;
  let ultimo = 0, quadro = 0;
  let amostras: {y: number; t: number}[] = [];

  const comecar = (x: number, y: number, t: EventTarget | null) => {
    x0 = x; y0 = y; dono = null; amostras = [{y, t: performance.now()}];
    alvo = t instanceof Element ? t : null;
    if (alvo?.closest(PROPRIO)) dono = 'outro';
  };
  // devolve true quando o gesto é da folha (quem chamou impede a rolagem)
  const mover = (x: number, y: number): boolean => {
    if (dono === 'outro') return false;
    const dy = y - y0, dx = x - x0;
    if (dono === null) {
      if (Math.abs(dx) < FOLGA && Math.abs(dy) < FOLGA) return false;
      dono = Math.abs(dy) > Math.abs(dx) && alvo && a.pode(dy, alvo) ? 'folha' : 'outro';
      if (dono === 'outro') return false;
      y0 = y; // começa do ponto em que decidiu: a folha não pula a folga
      a.aoComecar?.();
    }
    const agora = performance.now();
    amostras.push({y, t: agora});
    if (amostras.length > 5) amostras.shift();
    ultimo = y - y0;
    if (!quadro) quadro = requestAnimationFrame(() => { quadro = 0; a.aoMover(ultimo); });
    return true;
  };
  const soltar = () => {
    if (dono !== 'folha') { dono = null; return; }
    dono = null;
    if (quadro) { cancelAnimationFrame(quadro); quadro = 0; }
    const p = amostras[0], u = amostras[amostras.length - 1];
    const dt = Math.max(1, u.t - p.t);
    // velocidade dos últimos instantes; parado há tempo, conta zero
    const velocidade = performance.now() - u.t > 80 ? 0 : (u.y - p.y) / dt;
    a.aoSoltar(ultimo, velocidade);
  };

  const toqueComeca = (e: TouchEvent) => { if (e.touches.length === 1) comecar(e.touches[0].clientX, e.touches[0].clientY, e.target); else dono = 'outro'; };
  const toqueMove = (e: TouchEvent) => { if (mover(e.touches[0].clientX, e.touches[0].clientY) && e.cancelable) e.preventDefault(); };
  const toqueFim = () => soltar();

  // mouse: só pela área marcada; segue na janela até soltar
  const ratoMove = (e: PointerEvent) => { mover(e.clientX, e.clientY); };
  // o clique que vem logo depois de arrastar com o mouse não vale (não abre o que estava sob a alça)
  const engolir = (e: MouseEvent) => { e.stopPropagation(); e.preventDefault(); };
  const ratoFim = () => {
    removeEventListener('pointermove', ratoMove); removeEventListener('pointerup', ratoFim); removeEventListener('pointercancel', ratoFim);
    if (dono === 'folha') {
      addEventListener('click', engolir, {capture: true, once: true});
      setTimeout(() => removeEventListener('click', engolir, true), 0);
    }
    soltar();
  };
  const ratoComeca = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || !a.soMouseEm || !(e.target instanceof Element) || !e.target.closest(a.soMouseEm)) return;
    comecar(e.clientX, e.clientY, e.target);
    addEventListener('pointermove', ratoMove); addEventListener('pointerup', ratoFim); addEventListener('pointercancel', ratoFim);
  };

  el.addEventListener('touchstart', toqueComeca, {passive: true});
  el.addEventListener('touchmove', toqueMove, {passive: false});
  el.addEventListener('touchend', toqueFim);
  el.addEventListener('touchcancel', toqueFim);
  el.addEventListener('pointerdown', ratoComeca);
  return () => {
    el.removeEventListener('touchstart', toqueComeca);
    el.removeEventListener('touchmove', toqueMove);
    el.removeEventListener('touchend', toqueFim);
    el.removeEventListener('touchcancel', toqueFim);
    el.removeEventListener('pointerdown', ratoComeca);
    removeEventListener('pointermove', ratoMove); removeEventListener('pointerup', ratoFim); removeEventListener('pointercancel', ratoFim);
    if (quadro) cancelAnimationFrame(quadro);
  };
}

/** A rolagem de `alvo` até `limite` está no topo? (o dedo descendo deve puxar a folha, não rolar) */
export function rolagemNoTopo(alvo: Element, limite: Element): boolean {
  for (let n: Element | null = alvo; n; n = n.parentElement) {
    if (n.scrollTop > 0) return false;
    if (n === limite) break;
  }
  return true;
}
