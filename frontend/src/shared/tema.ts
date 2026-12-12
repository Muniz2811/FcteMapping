/* Tema do app. Quem aplica é o public/assets/js/tema.js (roda antes do app, para a página não piscar);
   aqui fica a porta para o resto do código. */
import {CHAVES, gravarTexto} from './armazem.ts';

export const preferenciaDeTema = (): string => window.temaFcte?.preferencia() || 'auto';

/** 'auto', 'claro' ou 'escuro': guarda e aplica na hora. */
export function definirTema(pref: string): void {
  gravarTexto(CHAVES.tema, pref);
  window.temaFcte?.aplicar(pref);
}
export const alternarTema = (): void => { window.temaFcte?.trocar(); };

export function ouvirTema(f: (preferencia: string) => void): () => void {
  const g = (e: Event) => f((e as CustomEvent<{preferencia: string}>).detail.preferencia);
  addEventListener('tema', g);
  return () => removeEventListener('tema', g);
}
