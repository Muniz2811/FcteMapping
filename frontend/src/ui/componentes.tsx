/* Componentes do design system (Figma, página Componentes) em React.
   Estilos em src/ui/ui.css; cores pelos tokens (src/styles/tokens/). */
import {useEffect, useRef, useState, type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {Icone} from './Icone/Icone.tsx';
import {Milton} from './Milton/Milton.tsx';
import {BotaoIcone} from './BotaoIcone/BotaoIcone.tsx';
import {useGuia} from '../pets/usarGuia.ts';

/* ---------- Chip (filtro, sugestão, etiqueta) ---------- */

export function Chip({ativo, onClick, children, className = ''}: {ativo?: boolean; onClick?: () => void; children: ReactNode; className?: string}) {
  if (!onClick) return <span className={`chip ${ativo ? 'chip--ativo' : ''} ${className}`}>{children}</span>;
  return <button type="button" className={`chip ${ativo ? 'chip--ativo' : ''} ${className}`} aria-pressed={ativo} onClick={onClick}>{children}</button>;
}


/* ---------- Dica do Milton (caixa sutil com o rostinho) ---------- */

export function DicaMilton({children, humor = 'neutro', tamanho = 32, className = ''}: {children: ReactNode; humor?: string; tamanho?: number; className?: string}) {
  return (
    <div className={`dica ${className}`}>
      <Milton tamanho={tamanho} humor={humor} />
      <p>{children}</p>
    </div>
  );
}

/* ---------- Card de resposta (Milton + título + texto + fonte + botão) ---------- */

/* ---------- Topo das telas cheias ---------- */

export function Topo({titulo, subtitulo, aoVoltar, direita, milton}: {titulo: string; subtitulo?: string; aoVoltar?: () => void; direita?: ReactNode; milton?: boolean}) {
  return (
    <header className="topo">
      {aoVoltar && <BotaoIcone icone="acoes/voltar" rotulo="Voltar" onClick={aoVoltar} />}
      {milton && <Milton tamanho={40} />}
      <div className="topo-texto">
        <h1>{titulo}</h1>
        {subtitulo && <p>{subtitulo}</p>}
      </div>
      {direita}
    </header>
  );
}


/* ---------- Opção grande (entrevistas) ---------- */

export function Opcao({icone, figura, titulo, texto, ativo, onClick}: {icone?: string; figura?: string; titulo: string; texto?: string; ativo?: boolean; onClick?: () => void}) {
  return (
    <button type="button" className={`opcao ${ativo ? 'opcao--ativa' : ''}`} aria-pressed={ativo} onClick={onClick}>
      {icone && <span className="opcao-icone"><Icone nome={icone} tamanho={36} /></span>}
      {figura && <span className="opcao-icone"><Icone nome={figura} tamanho={48} /></span>}
      <span className="opcao-texto"><strong>{titulo}</strong>{texto && <small>{texto}</small>}</span>
    </button>
  );
}

/* ---------- Interruptor ---------- */

export function Interruptor({titulo, texto, ligado, aoMudar}: {titulo: string; texto?: string; ligado: boolean; aoMudar: (v: boolean) => void}) {
  return (
    <label className="interruptor">
      <span className="interruptor-texto"><strong>{titulo}</strong>{texto && <small>{texto}</small>}</span>
      <input type="checkbox" role="switch" checked={ligado} onChange={(e) => aoMudar(e.target.checked)} />
    </label>
  );
}

/* ---------- Folha (bottom sheet sobre a tela) ---------- */

export function Folha({aberta, aoFechar, children, rotulo}: {aberta: boolean; aoFechar: () => void; children: ReactNode; rotulo: string}) {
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
  // Fechar anima (movimento.css: .fechando): a folha fica montada mais um instante, descendo.
  const [montada, setMontada] = useState(aberta);
  const [fechando, setFechando] = useState(false);
  useEffect(() => {
    if (aberta) { setMontada(true); setFechando(false); return; }
    if (!montada) return;
    setFechando(true);
    const t = setTimeout(() => { setMontada(false); setFechando(false); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 220);
    return () => clearTimeout(t);
  }, [aberta]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (!montada) return null;
  return createPortal(
    <div className={`folha-fundo ${fechando ? 'fechando' : ''}`} onClick={(e) => { if (e.target === e.currentTarget) aoFechar(); }}>
      <div ref={painel} className="folha" role="dialog" aria-modal="true" aria-label={rotulo} tabIndex={-1}>
        <span className="folha-alca" aria-hidden="true" />
        {children}
      </div>
    </div>,
    document.body,
  );
}

/* ---------- Linha de lista com ícone ---------- */

export function Linha({icone, milton, titulo, texto, direita, onClick, href}: {icone?: string; milton?: boolean; titulo: ReactNode; texto?: ReactNode; direita?: ReactNode; onClick?: () => void; href?: string}) {
  const miolo = (
    <>
      {icone && <Icone nome={icone} tamanho={32} />}
      {milton && <Milton tamanho={32} seguir={false} />}
      <span className="linha-texto"><strong>{titulo}</strong>{texto && <small>{texto}</small>}</span>
      {direita}
    </>
  );
  if (href) return <a className="linha" href={href}>{miolo}</a>;
  if (onClick) return <button type="button" className="linha" onClick={onClick}>{miolo}</button>;
  return <div className="linha">{miolo}</div>;
}

/* ---------- Caixa "Peça qualquer coisa ao Milton…" ---------- */

export function CaixaMilton({placeholder, aoEnviar, aoFalar, topo = false}: {placeholder?: string; aoEnviar: (t: string) => void; aoFalar?: () => void; milton?: boolean; topo?: boolean}) {
  const g = useGuia();
  const dica = (placeholder ?? 'Peça qualquer coisa {ao}…').replace('{ao}', g.ao);
  const campo = useRef<HTMLInputElement>(null);
  return (
    <form className={`caixa-milton caixa-milton--rosto ${topo ? 'caixa-milton--topo' : ''}`} onSubmit={(e) => {
      e.preventDefault();
      const t = campo.current?.value.trim();
      if (t) { aoEnviar(t); campo.current!.value = ''; }
    }}>
      {/* (11/12) toda barra do Milton tem o rosto do pet, no mesmo tamanho da busca do mapa */}
      <Milton tamanho={32} seguir={false} ia />
      <input ref={campo} type="text" placeholder={dica} aria-label={dica.replace('…', '')} enterKeyHint="send" autoComplete="off" maxLength={1000} />
      {aoFalar && <BotaoIcone icone="acoes/microfone" rotulo={`Falar ${g.com}`} onClick={aoFalar} tamanho={40} />}
    </form>
  );
}
