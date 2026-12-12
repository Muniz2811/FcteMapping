/* Loja pequena: um valor, quem quer saber quando ele muda e quem publica. O motor do mapa (fora do
   React) publica; o React lê com useSyncExternalStore(loja.ouvir, loja.ler). Um lado não conhece o outro. */
export interface Loja<T> {
  ler: () => T;
  ouvir: (f: () => void) => () => void;
  publicar: (valor: T) => void;
}

export function criarLoja<T>(inicial: T): Loja<T> {
  let valor = inicial;
  const ouvintes = new Set<() => void>();
  return {
    ler: () => valor,
    ouvir: (f) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; },
    publicar: (novo) => { valor = novo; for (const f of ouvintes) f(); },
  };
}
