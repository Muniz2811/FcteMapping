/* Campos de formulário: Campo (uma linha), Seletor (lista) e AreaDeTexto (várias linhas).
   Mesmo visual, mesma altura e mesmo foco nos três. Rótulo, ajuda e erro ficam no CampoRotulado. */
import {useLayoutEffect, useRef, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes} from 'react';
import {Icone} from '../Icone/Icone.tsx';
import './Campo.css';

export type TipoCampo = 'texto' | 'busca' | 'numero' | 'data' | 'hora' | 'senha' | 'url' | 'email';
const TIPO_HTML: Record<TipoCampo, string> = {texto: 'text', busca: 'search', numero: 'number', data: 'date', hora: 'time', senha: 'password', url: 'url', email: 'email'};

export interface CampoProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> {
  tipo?: TipoCampo;
  valor?: string;
  aoMudar?: (v: string) => void;
  /** Ícone à esquerda (busca já vem com lupa). */
  icone?: string;
  /** Mostra o "x" de limpar quando há texto. */
  limpar?: boolean;
  erro?: boolean;
  ref?: React.Ref<HTMLInputElement>;
}

export function Campo({tipo = 'texto', valor, aoMudar, icone, limpar = false, erro = false, className = '', ref, ...resto}: CampoProps) {
  const ic = icone ?? (tipo === 'busca' ? 'acoes/buscar' : undefined);
  const controlado = valor !== undefined ? {value: valor} : {};
  return (
    <span className={`k-campo ${erro ? 'k-campo--erro' : ''} ${className}`.trim()}>
      {ic && <Icone nome={ic} tamanho="m" className="k-campo-icone" />}
      <input ref={ref} type={TIPO_HTML[tipo]} aria-invalid={erro || undefined} {...controlado}
        onChange={aoMudar ? (e) => aoMudar(e.target.value) : undefined} {...resto} />
      {limpar && valor ? <button type="button" className="k-campo-limpar" aria-label="Limpar" onClick={() => aoMudar?.('')}><Icone nome="acoes/fechar" tamanho="p" /></button> : null}
    </span>
  );
}

export interface SeletorProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'value' | 'onChange'> {
  valor: string;
  aoMudar: (v: string) => void;
  opcoes: {valor: string; rotulo: string}[];
  erro?: boolean;
}

export function Seletor({valor, aoMudar, opcoes, erro = false, className = '', ...resto}: SeletorProps) {
  return (
    <span className={`k-campo k-campo--seletor ${erro ? 'k-campo--erro' : ''} ${className}`.trim()}>
      <select value={valor} aria-invalid={erro || undefined} onChange={(e) => aoMudar(e.target.value)} {...resto}>
        {opcoes.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}
      </select>
      <Icone nome="acoes/avancar" tamanho="m" className="k-campo-seta" />
    </span>
  );
}

export interface AreaDeTextoProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'> {
  valor: string;
  aoMudar: (v: string) => void;
  /** Cresce com o texto até `maxLinhas`. */
  cresce?: boolean;
  maxLinhas?: number;
  erro?: boolean;
}

export function AreaDeTexto({valor, aoMudar, cresce = true, maxLinhas = 6, erro = false, className = '', rows = 3, ...resto}: AreaDeTextoProps) {
  const el = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const t = el.current;
    if (!t || !cresce) return;
    t.style.height = 'auto';
    if (!t.scrollHeight) return;   // ainda escondido (painel fechado): sem medida, fica no tamanho de uma linha
    const linha = parseFloat(getComputedStyle(t).lineHeight) || 22;
    t.style.height = `${Math.min(t.scrollHeight, linha * maxLinhas + 24)}px`;
  }, [valor, cresce, maxLinhas]);
  return (
    <span className={`k-campo k-campo--area ${erro ? 'k-campo--erro' : ''} ${className}`.trim()}>
      <textarea ref={el} value={valor} rows={cresce ? 1 : rows} aria-invalid={erro || undefined} onChange={(e) => aoMudar(e.target.value)} {...resto} />
    </span>
  );
}
