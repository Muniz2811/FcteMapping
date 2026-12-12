/* Seletor de dia: a tira com os dias da semana (nome curto e um número), com o dia de hoje contornado e os
   dias sem nada apagados. Com título, ganha em cima o nome do dia e as setas de dia anterior e próximo. */
import type {ReactNode} from 'react';
import {BotaoIcone} from '../BotaoIcone/BotaoIcone.tsx';
import './SeletorDeDia.css';

export interface DiaDaTira<T extends string | number> {
  id: T;
  /** "Seg" */
  curto: string;
  /** O dia do mês, ou quantas coisas tem no dia. */
  numero: ReactNode;
  hoje?: boolean;
  /** Sem nada nesse dia. */
  livre?: boolean;
  /** Nome inteiro para o leitor de tela ("segunda: 3 aulas"). */
  nome?: string;
}

export interface SeletorDeDiaProps<T extends string | number> {
  dias: DiaDaTira<T>[];
  valor: T;
  aoMudar: (id: T) => void;
  rotulo: string;
  titulo?: ReactNode;
  texto?: ReactNode;
  aoAnterior?: () => void;
  aoProximo?: () => void;
}

export function SeletorDeDia<T extends string | number>({dias, valor, aoMudar, rotulo, titulo, texto, aoAnterior, aoProximo}: SeletorDeDiaProps<T>) {
  return (
    <div className="k-dias">
      {titulo && (
        <div className="k-dias-nav">
          {aoAnterior && <BotaoIcone icone="acoes/voltar" rotulo="Dia anterior" onClick={aoAnterior} />}
          <div aria-live="polite"><strong>{titulo}</strong>{texto && <small>{texto}</small>}</div>
          {aoProximo && <BotaoIcone icone="acoes/avancar" rotulo="Próximo dia" onClick={aoProximo} />}
        </div>
      )}
      <div className="k-dias-tira" role="tablist" aria-label={rotulo}>
        {dias.map((d) => (
          <button key={d.id} type="button" role="tab" aria-selected={d.id === valor} aria-label={d.nome}
            className={['k-dia', d.hoje && 'k-dia--hoje', d.livre && 'k-dia--livre'].filter(Boolean).join(' ')} onClick={() => aoMudar(d.id)}>
            <span>{d.curto}</span><b>{d.numero}</b>
          </button>
        ))}
      </div>
    </div>
  );
}
