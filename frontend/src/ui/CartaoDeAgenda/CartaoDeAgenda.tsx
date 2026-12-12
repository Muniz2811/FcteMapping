/* Cartão de agenda: uma coisa do dia (aula, refeição, evento, estudo, trajeto), com a cor do tipo no
   horário, no selo e no fundo. sugerido: ainda não aceito, de borda tracejada · agora: acontecendo, com contorno ·
   recusado: só uma linha riscada com a ação de desfazer. */
import type {ReactNode} from 'react';
import {Icone} from '../Icone/Icone.tsx';
import './CartaoDeAgenda.css';

export type TomDaAgenda = 'aula' | 'ru' | 'evento' | 'estudo' | 'trajeto';

export interface CartaoDeAgendaProps {
  tom: TomDaAgenda;
  icone: string;
  /** "8:00 – 9:50" */
  quando: string;
  /** O selo no alto, à direita ("Aula", "Sugestão", "Agora"). */
  selo?: ReactNode;
  titulo: ReactNode;
  texto?: ReactNode;
  estado?: 'marcado' | 'sugerido' | 'agora' | 'recusado';
  /** Botões do kit, no pé (no recusado, ao lado do título). */
  acoes?: ReactNode;
  /** O que mais couber embaixo do texto (faltas, nota do prato). */
  children?: ReactNode;
}

export function CartaoDeAgenda({tom, icone, quando, selo, titulo, texto, estado = 'marcado', acoes, children}: CartaoDeAgendaProps) {
  const classes = `k-agenda k-agenda--${tom} k-agenda--${estado}`;
  if (estado === 'recusado') {
    return <div className={classes}><s>{quando} {titulo}</s>{acoes}</div>;
  }
  return (
    <div className={classes}>
      <Icone nome={icone} tamanho="g" />
      <div className="k-agenda-corpo">
        <div className="k-agenda-topo"><time>{quando}</time>{selo && <span className="k-agenda-selo">{selo}</span>}</div>
        <strong>{titulo}</strong>
        {texto && <small>{texto}</small>}
        {children}
        {acoes && <div className="k-agenda-acoes">{acoes}</div>}
      </div>
    </div>
  );
}
