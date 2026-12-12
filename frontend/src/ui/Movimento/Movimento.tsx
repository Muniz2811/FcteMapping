/* Movimento: como um lugar está agora (bolinha de cor, frase) e, quando há o dia inteiro, um mini gráfico
   que abre as horas; tocar numa hora conta o que se espera nela. Só desenha. */
import {useId, useState, type ReactNode} from 'react';
import {Colunas} from '../BarraDeProgresso/BarraDeProgresso.tsx';
import {Icone} from '../Icone/Icone.tsx';
import './Movimento.css';

export interface TurmaDoMovimento {titulo: string; texto: string; valor: ReactNode; dica?: string}
export interface HoraDoMovimento {frase: ReactNode; fonte?: string; turmas?: TurmaDoMovimento[]; mais?: string}

export interface MovimentoProps {
  nivel: 'calmo' | 'moderado' | 'cheio';
  titulo: string;
  texto: string;
  dia?: {
    /** Uma barra por hora, de 0 a 1. */
    valores: number[];
    /** Índice da hora de agora. */
    agora?: number;
    /** Hora mostrada ao abrir. */
    inicial: number;
    rotulo: string;
    rotuloDe: (i: number) => string;
    /** Marcas embaixo do gráfico ("7h", "12h"…). */
    marcas: string[];
    detalhe: (i: number) => HoraDoMovimento;
  };
}

export function Movimento({nivel, titulo, texto, dia}: MovimentoProps) {
  const id = useId();
  const [aberto, setAberto] = useState(false);
  const [escolhida, setEscolhida] = useState<number | null>(null);   // null: segue a hora inicial
  const miolo = <><i className="k-mov-ponto" aria-hidden="true" /><span className="k-mov-texto"><strong>{titulo}</strong><small>{texto}</small></span></>;
  if (!dia) return <div className={`k-mov k-mov--${nivel}`}><div className="k-mov-linha">{miolo}</div></div>;
  const hora = escolhida ?? dia.inicial;
  const d = dia.detalhe(hora);
  return (
    <div className={`k-mov k-mov--${nivel}`}>
      <button type="button" className="k-mov-linha" aria-expanded={aberto} aria-controls={id} onClick={() => setAberto(!aberto)}>
        {miolo}
        <span className="k-mov-mini" aria-hidden="true"><Colunas junta valores={dia.valores} destaque={dia.agora} rotulo="" /></span>
        <Icone nome="acoes/avancar" tamanho={18} className="k-mov-seta" />
      </button>
      <div id={id} className="k-mov-painel" hidden={!aberto}>
        <Colunas valores={dia.valores} destaque={dia.agora} rotulo={dia.rotulo} escolhida={hora} aoEscolher={setEscolhida} rotuloDe={dia.rotuloDe} />
        <div className="k-mov-marcas" aria-hidden="true">{dia.marcas.map((m) => <span key={m}>{m}</span>)}</div>
        <p aria-live="polite">{d.frase}{d.fonte && <small>{d.fonte}</small>}</p>
        {d.turmas && d.turmas.length > 0 && (
          <ul>
            {d.turmas.map((t, i) => <li key={i}><strong>{t.titulo}</strong><small>{t.texto}</small><b title={t.dica}>{t.valor}</b></li>)}
            {d.mais && <li className="k-mov-mais">{d.mais}</li>}
          </ul>
        )}
      </div>
    </div>
  );
}
