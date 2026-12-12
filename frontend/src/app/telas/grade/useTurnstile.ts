/* Verificação de robô da Cloudflare (Turnstile), pedida no login do SIGAA. O script só baixa quando precisa. */
import {useEffect, useRef, useState, type RefObject} from 'react';

declare global {
  interface Window {turnstile?: {render: (el: HTMLElement, o: Record<string, unknown>) => string; reset: (id?: string) => void; remove: (id?: string) => void}}
}

let turnstilePronto: Promise<void> | null = null;
function carregarTurnstile(): Promise<void> {
  turnstilePronto ||= new Promise((ok, erro) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true; s.onload = () => ok(); s.onerror = () => { turnstilePronto = null; erro(new Error('turnstile')); };
    document.head.appendChild(s);
  });
  return turnstilePronto;
}

export function useTurnstile(chave: string | null): {ref: RefObject<HTMLDivElement | null>; token: string; refazer: () => void} {
  const ref = useRef<HTMLDivElement>(null);
  const id = useRef<string | undefined>(undefined);
  const [token, setToken] = useState('');
  useEffect(() => {
    if (!chave) return;
    let vivo = true;
    void carregarTurnstile().then(() => {
      if (!vivo || !ref.current || !window.turnstile) return;
      id.current = window.turnstile.render(ref.current, {
        sitekey: chave, language: 'pt-br', theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
        callback: (t: string) => setToken(t), 'expired-callback': () => setToken(''), 'error-callback': () => setToken(''),
      });
    }).catch(() => { /* sem Turnstile o servidor recusa e a tela mostra o erro */ });
    return () => { vivo = false; if (id.current) window.turnstile?.remove(id.current); };
  }, [chave]);
  return {ref, token, refazer: () => { setToken(''); if (id.current) window.turnstile?.reset(id.current); }};
}
