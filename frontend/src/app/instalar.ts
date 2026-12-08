/* Instalar o app (08/12): usado na introdução (Abertura.tsx, passo "Leve no celular") e nos
   recados do Milton (MapaExtras.tsx). No Android/Chrome, o pedido de instalação do navegador
   (beforeinstallprompt); no iPhone, o caminho pelo Compartilhar do Safari. Os links das lojas
   vêm do build (VITE_LOJA_PLAY e VITE_LOJA_APPLE); sem eles, o botão da loja instala pelo
   navegador mesmo. */
import {useEffect, useState} from 'react';

export interface PedidoInstalar extends Event { prompt(): Promise<void>; userChoice: Promise<{outcome: string}> }
let pedido: PedidoInstalar | null = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); pedido = e as PedidoInstalar; dispatchEvent(new Event('fcte-instalavel')); });
addEventListener('appinstalled', () => { pedido = null; dispatchEvent(new Event('fcte-instalavel')); });

export const instalado = () => matchMedia('(display-mode: standalone)').matches || (navigator as {standalone?: boolean}).standalone === true;
export const ehIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
export const ehAndroid = () => /android/i.test(navigator.userAgent);

const env = import.meta.env as Record<string, string | undefined>;
export const LOJA_PLAY = env.VITE_LOJA_PLAY || '';
export const LOJA_APPLE = env.VITE_LOJA_APPLE || '';

/** O navegador deixa instalar agora (Android/Chrome/Edge)? Atualiza quando o pedido chega. */
export function usePodeInstalar(): boolean {
  const [pode, setPode] = useState(() => Boolean(pedido));
  useEffect(() => { const f = () => setPode(Boolean(pedido)); addEventListener('fcte-instalavel', f); return () => removeEventListener('fcte-instalavel', f); }, []);
  return pode && !instalado();
}

/** Abre o pedido de instalação do navegador. Devolve true se a pessoa aceitou. */
export async function instalarPeloNavegador(): Promise<boolean> {
  const p = pedido;
  if (!p) return false;
  await p.prompt();
  const r = await p.userChoice;
  pedido = null;
  dispatchEvent(new Event('fcte-instalavel'));
  return r.outcome === 'accepted';
}

/** Como instalar neste aparelho, em uma frase (quando não há loja nem pedido do navegador). */
export function comoInstalar(): string {
  if (ehIos()) return 'No Safari, toque em Compartilhar e depois em "Adicionar à Tela de Início".';
  return 'No menu do navegador (⋮), toque em "Instalar app" ou "Adicionar à tela inicial".';
}
