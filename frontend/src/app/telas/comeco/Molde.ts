/* O que todo passo do começo recebe: o molde da tela, já com o progresso e o voltar, e como seguir. */
import type {ComponentType, ReactNode} from 'react';

export interface MoldeProps {titulo: string; subtitulo: string; acoes: ReactNode; children?: ReactNode}
export interface PassoProps {
  Molde: ComponentType<MoldeProps>;
  seguir: () => void;
}
