/* 08 · Milton (Figma 42:1794): o início da aba e a escuta por voz. A conversa é o painel do chat (src/campus). */
import {InicioDoMilton} from './InicioDoMilton.tsx';
import {Ouvindo} from './Ouvindo.tsx';
import './milton.css';

export function Milton({tela}: {tela: string}) {
  return tela === 'milton/ouvindo' ? <Ouvindo /> : <InicioDoMilton />;
}
