/* Seu prato (Figma 19:1308): o desenho do prato (2D ou 3D, que gira com o dedo), a nota de hoje no
   canto, as etiquetas, o nome e o "Montar do meu jeito". Tocar no cartão abre o cardápio completo. */
import {useEffect, useRef, useState} from 'react';
import {desenharPrato, type Item} from '../../../ru/prato.ts';
import type {Prato3D} from '../../../ru/prato3d.ts';
import {CHAVES, lerTexto, gravarTexto} from '../../../shared/armazem.ts';
import {AvisoFlutuante, Botao, Cartao, Chips, Esqueleto, Etiqueta, Milton, Segmentado, Texto, Titulo} from '../../../ui/index.ts';
import './ru.css';
import '../../../ru/prato.css';

type Modo = '2d' | '3d';

function usePratoModo(): [Modo, (m: Modo) => void] {
  const [modo, setModo] = useState<Modo>(() => (lerTexto(CHAVES.modoDoPrato) === '2d' ? '2d' : '3d'));
  return [modo, (m) => { setModo(m); gravarTexto(CHAVES.modoDoPrato, m); }];
}

interface Prato {grupos: string[]; escolha: Record<string, Item | null>; extras: Item[]}

/* Prato em 3D (o mesmo do /ru): tocar numa porção abre o "Montar do meu jeito". Sem WebGL, a tela
   volta para o desenho 2D. O toque no prato gira e escolhe; não abre o cardápio. */
function PratoEm3D({prato, aoTocar, semWebGL}: {prato: Prato; aoTocar: () => void; semWebGL: (erro?: unknown) => void}) {
  const caixa = useRef<HTMLDivElement>(null);
  const tres = useRef<Prato3D | null>(null);
  const tocar = useRef(aoTocar);
  tocar.current = aoTocar;
  const atual = useRef(prato);
  atual.current = prato;
  useEffect(() => {
    let vivo = true;
    import('../../../ru/prato3d.ts').then(({montarPrato3D}) => {
      if (!vivo || !caixa.current) return;
      tres.current = montarPrato3D(caixa.current, () => tocar.current());
      if (!tres.current) { semWebGL(); return; }
      tres.current.atualizar(atual.current);
      tres.current.apresentar(120);
    }).catch((erro) => semWebGL(erro));
    return () => { vivo = false; tres.current?.destruir(); tres.current = null; };
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { tres.current?.atualizar(prato); }, [prato]);
  return <div ref={caixa} className="prato-3d" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} />;
}

export interface CartaoDoPratoProps {
  prato: Prato;
  carregando: boolean;
  /** Nome curto ("Carne assada, feijão preto e cenoura"). */
  titulo: string;
  /** O que o guia fez com o prato ("Tirei o purê (leite)…"). */
  nota: string;
  etiquetas: string[];
  combina: boolean;
  /** Nota de hoje e quantas avaliações. */
  notaHoje: {texto: string; total: number} | null;
  /** O que o leitor de tela lê do prato. */
  descricao: string;
  /** Sem cardápio: o aviso do RU. */
  vazio: string | null;
  aoAbrir: () => void;
  aoMontar: () => void;
}

export function CartaoDoPrato({prato, carregando, titulo, nota, etiquetas, combina, notaHoje, descricao, vazio, aoAbrir, aoMontar}: CartaoDoPratoProps) {
  const [modo, setModo] = usePratoModo();
  // (12/12) Sem o 3D, a tela avisa em vez de voltar para o 2D calada (parecia que o botão não funcionava).
  const [sem3D, setSem3D] = useState(false);
  const temPrato = vazio === null;
  return (
    <>
    <Cartao className="prato-do-dia" aoTocar={aoAbrir} ocupado={carregando}
      rotulo={temPrato ? `Seu prato. ${descricao}. Abrir o cardápio completo` : 'Ver o cardápio completo'}>
      {temPrato
        ? <div className={`prato-imagem prato-imagem--${modo}`}>
            {notaHoje && <Etiqueta className="prato-nota" icone="acoes/estrela-cheia">{notaHoje.texto} ({notaHoje.total})</Etiqueta>}
            {modo === '3d'
              ? <PratoEm3D prato={prato} aoTocar={aoMontar} semWebGL={(erro) => { console.error('Prato 3D não abriu:', erro ?? 'sem WebGL'); setSem3D(true); setModo('2d'); }} />
              : <div className="prato-2d" aria-hidden="true" dangerouslySetInnerHTML={{__html: desenharPrato(prato)}} />}
            <Segmentado variante="pilula" className="prato-modo" rotulo="Ver o prato em" valor={modo} aoMudar={setModo}
              opcoes={[{id: '2d', rotulo: '2D'}, {id: '3d', rotulo: '3D'}]} />
          </div>
        : <div className="prato-imagem prato-imagem--sem-prato" aria-hidden="true"><Milton tamanho={72} humor="pensando" seguir={false} /></div>}
      <div className="prato-conteudo">
        {temPrato ? (
          <>
            {(combina || etiquetas.length > 0) && (
              <Chips>
                {combina && <Etiqueta tom="sucesso">Combina com você</Etiqueta>}
                {etiquetas.map((t) => <Etiqueta key={t}>Tem {t}</Etiqueta>)}
              </Chips>
            )}
            <Titulo nivel={2}>{titulo || 'Prato do dia'}</Titulo>
            <Texto tipo="apoio">{nota}</Texto>
            <Botao tipo="texto" tamanho="sm" iconeDepois="acoes/avancar" onClick={aoMontar}>Montar do meu jeito</Botao>
          </>
        ) : (
          <>
            {carregando ? <Esqueleto linhas={2} rotulo="Vendo o cardápio" /> : <>
              <Titulo nivel={2}>Cardápio ainda não publicado</Titulo>
              <Texto tipo="apoio">{vazio}</Texto>
            </>}
          </>
        )}
      </div>
    </Cartao>
    <AvisoFlutuante aberto={sem3D} aoFechar={() => setSem3D(false)}>O 3D não abriu neste aparelho. Mostrei o desenho 2D.</AvisoFlutuante>
    </>
  );
}
