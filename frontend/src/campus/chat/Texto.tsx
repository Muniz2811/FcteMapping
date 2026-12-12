/* O texto do guia: **negrito**, listas "- " e citações [n]. Tudo que vem do servidor é desenhado como texto pelo
   React, nunca como HTML. */
import type {ReactNode} from 'react';
import {Citacao} from '../../ui/index.ts';
import type {Fonte} from '../origem.ts';

type AoCitar = (n: number) => void;

export function inline(texto: string, fontes: Fonte[] = [], aoCitar?: AoCitar): ReactNode[] {
  return texto.split(/(\*\*.+?\*\*|\[\d{1,2}\])/g).map((t, i) => {
    if (t.startsWith('**') && t.length > 4) return <strong key={i}>{t.slice(2, -2)}</strong>;
    const n = Number(t.match(/^\[(\d{1,2})\]$/)?.[1]);
    const fonte = n ? fontes.find((f) => Number(f.n) === n) : undefined;
    if (!fonte) return t;
    return <Citacao key={i} n={String(n)} titulo={[fonte.titulo, fonte.pagina ? `p. ${fonte.pagina}` : ''].filter(Boolean).join(', ')} aoAbrir={() => aoCitar?.(n)} />;
  });
}

export function TextoDoGuia({texto = '', fontes, aoCitar, curto}: {texto?: string; fontes?: Fonte[]; aoCitar?: AoCitar; curto?: boolean}) {
  // linhas "- item" seguidas viram uma lista; o resto, parágrafos
  const grupos: {itens?: string[]; texto?: string}[] = [];
  for (const linha of texto.split('\n')) {
    const item = linha.match(/^\s*[-•*]\s+(.*)$/)?.[1];
    if (item !== undefined) {
      const ultimo = grupos.at(-1);
      if (ultimo?.itens) ultimo.itens.push(item.replace(/^#+\s*/, '')); else grupos.push({itens: [item.replace(/^#+\s*/, '')]});
    } else grupos.push({texto: linha.replace(/^#+\s*/, '').trim()});
  }
  return (
    <div className={`chat-texto ${curto ? 'chat-texto--curto' : ''}`}>
      {grupos.map((g, i) => (g.itens ? <ul key={i}>{g.itens.map((t, k) => <li key={k}>{inline(t, fontes, aoCitar)}</li>)}</ul>
        : g.texto ? <p key={i}>{inline(g.texto, fontes, aoCitar)}</p> : null))}
    </div>
  );
}
