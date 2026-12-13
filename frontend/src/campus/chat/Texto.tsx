/* O texto do guia: **negrito**, citações [n] e os blocos que o blocos.ts reconhece, cada um com uma peça do kit:
   preços e horários viram Metricas, "rótulo: valor" vira uma Lista de Linhas, passos numerados viram uma trilha.
   Tudo que vem do servidor é desenhado como texto pelo React, nunca como HTML. */
import type {ReactNode} from 'react';
import {Avatar, Citacao, Linha, Lista, Metrica, Metricas, Texto, Titulo} from '../../ui/index.ts';
import type {Fonte} from '../origem.ts';
import {grupoDoRotulo, lerBlocos, type Bloco} from './blocos.ts';
import {PorGrupo} from './PorGrupo.tsx';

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

function Bloco({b, fontes, aoCitar}: {b: Bloco; fontes?: Fonte[]; aoCitar?: AoCitar}) {
  const em = (t: string) => inline(t, fontes, aoCitar);
  // preço por grupo do RU (I a IV): pergunta o grupo da pessoa em vez de mostrar os quatro
  if ((b.tipo === 'pares' || b.tipo === 'destaques') && b.itens.filter((p) => grupoDoRotulo(p.rotulo)).length >= 2) {
    return <PorGrupo itens={b.itens} em={em} />;
  }
  switch (b.tipo) {
    case 'titulo': return <Titulo nivel={3} como="p">{em(b.texto)}</Titulo>;
    case 'lista': return <ul>{b.itens.map((t, k) => <li key={k}>{em(t)}</li>)}</ul>;
    case 'passos':
      return <Lista variante="trilha">{b.itens.map((t, k) => <Linha key={k} inicio={<Avatar iniciais={String(k + 1)} tom="acao" />} titulo={em(t)} />)}</Lista>;
    case 'pares':
      return <Lista variante="agrupada">{b.itens.map((p, k) => <Linha key={k} titulo={em(p.rotulo)} texto={p.nota && em(p.nota)} valor={em(p.valor)} />)}</Lista>;
    case 'destaques':
      return (
        <Metricas colunas={Math.min(b.itens.length, 4) as 2 | 3 | 4}>
          {b.itens.map((p, k) => <Metrica key={k} valor={em(p.valor)} legenda={em([p.rotulo, p.nota].filter(Boolean).join(' · '))} />)}
        </Metricas>
      );
    default: return <Texto como="p">{em(b.texto)}</Texto>;
  }
}

export function TextoDoGuia({texto = '', fontes, aoCitar}: {texto?: string; fontes?: Fonte[]; aoCitar?: AoCitar}) {
  return (
    <div className="chat-texto">
      {lerBlocos(texto).map((b, i) => <Bloco key={i} b={b} fontes={fontes} aoCitar={aoCitar} />)}
    </div>
  );
}
