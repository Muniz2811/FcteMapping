/* Folha (bottom sheet) sobre a tela: véu, alça, título opcional. Esc, toque no véu e arrastar para baixo
   (shared/arraste.ts: a folha acompanha o dedo; passou de um terço ou foi um puxão, fecha) fecham; o foco
   entra na folha e volta para quem a abriu. Fechar anima (movimento.css: .fechando). */
import {useEffect, useRef, useState, type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {arrastarNaVertical, rolagemNoTopo} from '../../shared/arraste.ts';
import {BotaoIcone} from '../BotaoIcone/BotaoIcone.tsx';
import './Folha.css';

/** Velocidade (px/ms) que conta como puxão para baixo: fecha mesmo andando pouco. */
const PUXAO = .5;

export interface FolhaProps {
  aberta: boolean;
  aoFechar: () => void;
  /** Nome da folha para o leitor de tela. */
  rotulo: string;
  /** Título visível (h2). Sem ele, o conteúdo traz o próprio. */
  titulo?: ReactNode;
  /** Uma linha de apoio colada ao título (o cabeçalho é um bloco só). */
  texto?: ReactNode;
  /** Sem o véu: o que está atrás (o mapa) continua à vista e tocável. Ganha um X, porque não há véu para tocar. */
  semVeu?: boolean;
  children: ReactNode;
}

export function Folha({aberta, aoFechar, rotulo, titulo, texto, semVeu, children}: FolhaProps) {
  const painel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!aberta) return;
    const anterior = document.activeElement as HTMLElement | null;
    // O foco vai para a folha (leitor de tela anuncia o título), sem acender o anel no 1º botão.
    painel.current?.focus({preventScroll: true});
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') aoFechar(); };
    addEventListener('keydown', tecla);
    return () => { removeEventListener('keydown', tecla); anterior?.focus?.({preventScroll: true}); };
  }, [aberta, aoFechar]);
  // A folha fica montada mais um instante ao fechar, descendo.
  const [montada, setMontada] = useState(aberta);
  const [fechando, setFechando] = useState(false);
  useEffect(() => {
    if (aberta) { setMontada(true); setFechando(false); return; }
    if (!montada) return;
    setFechando(true);
    const t = setTimeout(() => { setMontada(false); setFechando(false); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 220);
    return () => clearTimeout(t);
  }, [aberta]);   // eslint-disable-line react-hooks/exhaustive-deps
  // Arrastar para baixo: a folha desce junto com o dedo (só com a rolagem dela no topo).
  const fechar = useRef(aoFechar);
  fechar.current = aoFechar;
  useEffect(() => {
    const el = painel.current;
    if (!montada || !el) return;
    el.style.removeProperty('translate');
    return arrastarNaVertical(el, {
      soMouseEm: '.k-folha-alca, .k-folha-cab',
      pode: (dy, alvo) => dy > 0 && rolagemNoTopo(alvo, el),
      aoComecar: () => el.classList.add('k-folha--arrastando'),
      aoMover: (dy) => { el.style.translate = `0 ${Math.max(0, dy)}px`; },
      aoSoltar: (dy, v) => {
        el.classList.remove('k-folha--arrastando');
        if (dy > el.offsetHeight / 3 || (v > PUXAO && dy > 0)) fechar.current();
        else el.style.removeProperty('translate');
      },
    });
  }, [montada]);
  if (!montada) return null;
  return createPortal(
    <div className={['k-folha-fundo', semVeu && 'k-folha-fundo--livre', fechando && 'fechando'].filter(Boolean).join(' ')} onClick={(e) => { if (e.target === e.currentTarget) aoFechar(); }}>
      <div ref={painel} className="k-folha" role="dialog" aria-modal={!semVeu} aria-label={rotulo} tabIndex={-1}>
        <span className="k-folha-alca" aria-hidden="true" />
        {titulo && (
          <div className={`k-folha-cab ${semVeu ? 'k-folha-cab--x' : ''}`.trim()}>
            <h2 className="k-folha-titulo">{titulo}</h2>{texto && <p className="k-folha-texto">{texto}</p>}
            {semVeu && <BotaoIcone icone="acoes/fechar" rotulo="Fechar" tipo="limpo" className="k-folha-x" onClick={aoFechar} />}
          </div>
        )}
        {children}
      </div>
    </div>,
    document.body,
  );
}
