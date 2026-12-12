/* Um Botao que abre a câmera do celular (ou o seletor de arquivo no computador) e devolve a foto. Para a
   câmera de tela cheia, com quadro e dica, use Camera. */
import {useRef} from 'react';
import {Botao, type TamanhoBotao, type TipoBotao} from '../Botao/Botao.tsx';

export interface BotaoDeFotoProps {
  children: string;
  aoEscolher: (foto: File) => void;
  tipo?: TipoBotao;
  tamanho?: TamanhoBotao;
  bloco?: boolean;
  carregando?: boolean;
}

export function BotaoDeFoto({children, aoEscolher, tipo = 'secundario', ...resto}: BotaoDeFotoProps) {
  const entrada = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={entrada} type="file" accept="image/*" capture="environment" hidden aria-label={children}
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) aoEscolher(f); }} />
      <Botao tipo={tipo} icone="acoes/camera" {...resto} onClick={() => entrada.current?.click()}>{children}</Botao>
    </>
  );
}
