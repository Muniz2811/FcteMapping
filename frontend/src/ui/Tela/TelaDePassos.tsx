/* Molde de fluxo em passos (entrevista do RU, começo, grade): voltar + pontos do progresso, título,
   o conteúdo do passo e os botões no pé. */
import type {ReactNode} from 'react';
import {BotaoIcone} from '../BotaoIcone/BotaoIcone.tsx';
import {Passos} from '../Passos/Passos.tsx';
import {Acoes} from '../Acoes/Acoes.tsx';
import {Tela} from './Tela.tsx';

export interface TelaDePassosProps {
  passo: number;
  total: number;
  titulo: ReactNode;
  subtitulo?: ReactNode;
  aoVoltar?: () => void;
  /** Os botões do pé (Continuar, Pular). */
  acoes: ReactNode;
  children: ReactNode;
}

export function TelaDePassos({passo, total, titulo, subtitulo, aoVoltar, acoes, children}: TelaDePassosProps) {
  return (
    <Tela className="k-tela--passos" rodape={<Acoes bloco>{acoes}</Acoes>}
      topo={<div className="k-tela-passos-topo">{aoVoltar && <BotaoIcone icone="acoes/voltar" rotulo="Voltar" onClick={aoVoltar} />}<Passos atual={passo} total={total} /></div>}>
      <div className="k-tela-cabeca">
        <h1 className="k-tela-titulo">{titulo}</h1>
        {subtitulo && <p className="k-tela-subtitulo">{subtitulo}</p>}
      </div>
      {children}
    </Tela>
  );
}
