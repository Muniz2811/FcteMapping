/* Foto da sala (Figma 59:6473): a câmera do kit com a sala desenhada no quadro.
   O envio ainda não existe: publicar a foto pede conta, termo de consentimento e revisão (POST /api/records).
   Até lá a tela diz a verdade (a foto não sai do aparelho) e leva a avaliar. */
import {useState} from 'react';
import {irPara, voltar} from '../../navegacao.ts';
import {Botao, Camera, Milton, TelaDeConclusao} from '../../../ui/index.ts';

function SalaDesenhada() {
  return (
    <div className="sala-desenho" aria-hidden="true">
      <i className="s-projetor" /><i className="s-quadro" /><i className="s-tela" />
      <div className="s-carteiras"><i /><i /><i /><i /></div>
    </div>
  );
}

export function FotoDaSala({id}: {id: string}) {
  const [tirada, setTirada] = useState(false);
  if (!tirada) {
    return (
      <Camera dica="Enquadra a frente da sala" aoFechar={() => voltar('')} rotuloObturador="Tirar foto da sala" aoEscolher={() => setTirada(true)}>
        <SalaDesenhada />
      </Camera>
    );
  }
  return (
    <TelaDeConclusao figura={<Milton tamanho={120} humor="neutro" />} titulo="A foto ficou só com você"
      texto="O envio de fotos da sala ainda não está ligado, então ela não saiu do seu aparelho. Conta como a sala está: leva 5 segundos e já ajuda."
      acoes={<>
        {id && <Botao bloco onClick={() => irPara(`avaliar/lugar/${id}`, {substituir: true})}>Avaliar a sala</Botao>}
        <Botao bloco tipo={id ? 'secundario' : 'principal'} onClick={() => irPara('', {substituir: true})}>Voltar ao mapa</Botao>
      </>} />
  );
}
