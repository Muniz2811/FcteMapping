/* Molde de fim de fluxo (publicado, obrigado): figura, título, texto e as ações, no centro. */
import type {ReactNode} from 'react';
import {Acoes} from '../Acoes/Acoes.tsx';
import {Milton} from '../Milton/Milton.tsx';
import {Tela} from './Tela.tsx';

export interface TelaDeConclusaoProps {
  titulo: ReactNode;
  texto?: ReactNode;
  /** Ilustração; sem ela, o guia feliz. */
  figura?: ReactNode;
  /** Uma Etiqueta embaixo do texto ("+1 no resumo"). */
  selo?: ReactNode;
  acoes: ReactNode;
}

export function TelaDeConclusao({titulo, texto, figura, selo, acoes}: TelaDeConclusaoProps) {
  return (
    <Tela className="k-tela--conclusao" rodape={<Acoes bloco>{acoes}</Acoes>}>
      <div className="k-tela-centro" role="status">
        {figura ?? <Milton tamanho={120} humor="feliz" />}
        <h1 className="k-tela-titulo">{titulo}</h1>
        {texto && <p className="k-tela-subtitulo">{texto}</p>}
        {selo}
      </div>
    </Tela>
  );
}
