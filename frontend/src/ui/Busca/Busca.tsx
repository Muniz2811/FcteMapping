/* Busca: campo de busca + lista de sugestões navegável pelo teclado (setas, Enter, Esc).
   As sugestões vêm de quem usa; a Busca só mostra e devolve a escolhida. */
import {useId, useState, type ReactNode} from 'react';
import {Campo} from '../Campo/Campo.tsx';
import {BotaoIcone} from '../BotaoIcone/BotaoIcone.tsx';
import {Icone} from '../Icone/Icone.tsx';
import './Busca.css';

export interface Sugestao {id: string; titulo: ReactNode; texto?: ReactNode; icone?: string}

export interface BuscaProps {
  valor: string;
  aoMudar: (v: string) => void;
  sugestoes?: Sugestao[];
  aoEscolher?: (s: Sugestao) => void;
  /** Enter sem sugestão marcada. */
  aoEnviar?: (v: string) => void;
  rotulo: string;
  placeholder?: string;
  aoVoltar?: () => void;
  /** Texto quando há busca e nenhuma sugestão. */
  vazio?: ReactNode;
  className?: string;
}

export function Busca({valor, aoMudar, sugestoes = [], aoEscolher, aoEnviar, rotulo, placeholder, aoVoltar, vazio, className = ''}: BuscaProps) {
  const id = useId();
  const [marcada, setMarcada] = useState(-1);
  const aberta = sugestoes.length > 0;
  const tecla = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' && aberta) { e.preventDefault(); setMarcada((m) => (m + 1) % sugestoes.length); }
    else if (e.key === 'ArrowUp' && aberta) { e.preventDefault(); setMarcada((m) => (m <= 0 ? sugestoes.length - 1 : m - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (marcada >= 0 && sugestoes[marcada]) aoEscolher?.(sugestoes[marcada]); else aoEnviar?.(valor); }
    else if (e.key === 'Escape') { if (valor) aoMudar(''); else aoVoltar?.(); }
  };
  return (
    <div className={`k-busca ${className}`.trim()}>
      <div className="k-busca-barra">
        {aoVoltar && <BotaoIcone icone="acoes/voltar" rotulo="Voltar" tipo="limpo" onClick={aoVoltar} />}
        <Campo tipo="busca" valor={valor} aoMudar={(v) => { setMarcada(-1); aoMudar(v); }} limpar placeholder={placeholder} aria-label={rotulo}
          role="combobox" aria-expanded={aberta} aria-controls={`${id}-lista`} aria-autocomplete="list"
          aria-activedescendant={marcada >= 0 ? `${id}-${marcada}` : undefined} onKeyDown={tecla} autoComplete="off" enterKeyHint="search" />
      </div>
      {aberta ? (
        <ul id={`${id}-lista`} className="k-busca-lista" role="listbox" aria-label={rotulo}>
          {sugestoes.map((s, i) => (
            <li key={s.id} id={`${id}-${i}`} role="option" aria-selected={i === marcada} className={i === marcada ? 'marcada' : ''}
              onPointerDown={(e) => e.preventDefault()} onClick={() => aoEscolher?.(s)}>
              {s.icone && <Icone nome={s.icone} tamanho="g" />}
              <span><strong>{s.titulo}</strong>{s.texto && <small>{s.texto}</small>}</span>
            </li>
          ))}
        </ul>
      ) : valor && vazio ? <p className="k-busca-vazio">{vazio}</p> : null}
    </div>
  );
}
