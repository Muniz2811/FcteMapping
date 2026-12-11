/* Troca de tema que clareia ou escurece em círculo a partir do toque (View Transitions).
   Usada na abertura, no Perfil e no botão de tema do mapa; o CSS fica em app.css (html[data-vt=tema]).
   Sem suporte, sem elemento ou com movimento reduzido, troca direto. */
export function trocarTemaDe(el: Element | null, aplicar: () => void) {
  const doc = document as Document & {startViewTransition?: (f: () => void) => {ready: Promise<void>; finished: Promise<void>}};
  if (!el || document.hidden || !doc.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) { aplicar(); return; }
  const r = el.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const raiz = document.documentElement;
  raiz.dataset.vt = 'tema';
  raiz.style.setProperty('--vt-x', `${x}px`); raiz.style.setProperty('--vt-y', `${y}px`);
  raiz.style.setProperty('--vt-r', `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px`);
  const limpar = () => { delete raiz.dataset.vt; };
  try {
    const t = doc.startViewTransition(aplicar);
    t.ready.catch(() => {});
    t.finished.then(limpar, limpar);
  } catch { limpar(); aplicar(); }
}
