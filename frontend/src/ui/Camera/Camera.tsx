/* Câmera de tela cheia (cartaz de evento, foto da sala): fechar, uma dica do guia no alto, o quadro com
   os quatro cantos (o desenho do que enquadrar vai dentro) e o obturador, que abre a câmera do celular
   (ou o seletor de arquivo no computador). Abaixo do obturador, links extras ("Preencher sem foto"). */
import {useRef, type ReactNode} from 'react';
import {BotaoIcone} from '../BotaoIcone/BotaoIcone.tsx';
import {Milton} from '../Milton/Milton.tsx';
import './Camera.css';

export interface CameraProps {
  /** A frase do guia no alto ("Enquadra o cartaz"). */
  dica: ReactNode;
  aoFechar: () => void;
  /** A foto tirada ou escolhida. */
  aoEscolher: (arquivo: File) => void;
  /** Nome acessível do obturador ("Tirar foto do cartaz"). */
  rotuloObturador: string;
  /** O desenho dentro do quadro. */
  children?: ReactNode;
  /** Ações sob o obturador (Botao tipo="texto"). */
  rodape?: ReactNode;
}

export function Camera({dica, aoFechar, aoEscolher, rotuloObturador, children, rodape}: CameraProps) {
  const arquivo = useRef<HTMLInputElement>(null);
  return (
    <div className="k-camera">
      <BotaoIcone icone="acoes/fechar" rotulo="Fechar" tamanho={36} className="k-camera-fechar" onClick={aoFechar} />
      <p className="k-camera-dica"><Milton tamanho={22} seguir={false} />{dica}</p>
      <div className="k-camera-quadro">
        {children}
        <i className="k-camera-canto k-camera-canto--a" /><i className="k-camera-canto k-camera-canto--b" />
        <i className="k-camera-canto k-camera-canto--c" /><i className="k-camera-canto k-camera-canto--d" />
      </div>
      <input ref={arquivo} type="file" accept="image/*" capture="environment" hidden
        onChange={(e) => { const f = e.target.files?.[0]; if (f) aoEscolher(f); e.target.value = ''; }} />
      <div className="k-camera-pe">
        <button type="button" className="k-camera-obturador" aria-label={rotuloObturador} onClick={() => arquivo.current?.click()} />
        {rodape}
      </div>
    </div>
  );
}
