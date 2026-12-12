/* Selo das lojas de aplicativo, no desenho oficial de cada uma (fundo preto, marca à esquerda). */
import type {ReactNode} from 'react';
import './BotaoDeLoja.css';

type Loja = 'google' | 'apple';

const LOJAS: Record<Loja, {acima: string; nome: string; rotulo: string; logo: ReactNode}> = {
  google: {
    acima: 'DISPONÍVEL NO', nome: 'Google Play', rotulo: 'Disponível no Google Play',
    logo: (
      <svg aria-hidden="true" viewBox="0 0 24 26">
        <path d="M1.2.6 13.4 12.9 1.2 25.2c-.4-.2-.7-.7-.7-1.3V1.9c0-.6.3-1.1.7-1.3z" fill="#2196f3" />
        <path d="M17.6 8.7 13.4 12.9 1.2.6c.3-.2.8-.2 1.2 0l15.2 8.1z" fill="#4caf50" />
        <path d="M17.6 17.1 2.4 25.3c-.4.2-.9.2-1.2-.1l12.2-12.3 4.2 4.2z" fill="#f44336" />
        <path d="M22.4 11.5c.9.5.9 1.8 0 2.3l-4.8 2.6-4.2-4.2 4.2-4.2 4.8 2.6v.9z" fill="#ffc107" />
      </svg>
    ),
  },
  apple: {
    acima: 'Baixar na', nome: 'App Store', rotulo: 'Baixar na App Store',
    logo: (
      <svg aria-hidden="true" viewBox="0 0 24 28">
        <path fill="#fff" d="M19.7 14.9c0-3.4 2.8-5 2.9-5.1-1.6-2.3-4-2.6-4.9-2.6-2.1-.2-4 1.2-5.1 1.2-1 0-2.7-1.2-4.4-1.2-2.3 0-4.4 1.3-5.5 3.3-2.4 4.1-.6 10.2 1.7 13.5 1.1 1.6 2.5 3.4 4.2 3.4 1.7-.1 2.3-1.1 4.4-1.1 2 0 2.6 1.1 4.4 1.1 1.8 0 3-1.6 4.1-3.3 1.3-1.9 1.8-3.7 1.8-3.8 0 0-3.5-1.4-3.6-5.4zM16.4 4.9c.9-1.1 1.6-2.7 1.4-4.2-1.3.1-3 .9-3.9 2-.9 1-1.6 2.6-1.4 4.1 1.5.1 3-.8 3.9-1.9z" />
      </svg>
    ),
  },
};

export function BotaoDeLoja({loja, onClick}: {loja: Loja; onClick: () => void}) {
  const l = LOJAS[loja];
  return (
    <button type="button" className="k-loja" aria-label={l.rotulo} onClick={onClick}>
      {l.logo}<span><i>{l.acima}</i><b>{l.nome}</b></span>
    </button>
  );
}
