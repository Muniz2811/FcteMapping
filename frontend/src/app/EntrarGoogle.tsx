/* "Só falta entrar": a folha que pede o login na hora de enviar (avaliar, publicar evento, denunciar). */
import {useState} from 'react';
import {Acoes, Botao, BotaoGoogle, Estado, Folha, Marcador, Milton} from '../ui/index.ts';

export function EntrarGoogle({aberta, aoFechar, aoEntrar}: {aberta: boolean; aoFechar: () => void; aoEntrar: () => void}) {
  // LGPD (art. 8º): o aceite começa desmarcado e aponta para os termos de verdade.
  const [aceito, setAceito] = useState(false);
  return (
    <Folha aberta={aberta} aoFechar={aoFechar} rotulo="Só falta entrar">
      <Estado figura={<Milton tamanho={72} humor="feliz" />} titulo="Só falta entrar" texto="Pra avaliar e publicar, entre com sua conta Google. Seu e-mail não aparece pra ninguém." />
      <Marcador marcado={aceito} aoMudar={setAceito} rotulo={<>Li e aceito os <a href="/assets/termos.html" target="_blank" rel="noopener">termos de uso e privacidade</a></>} />
      <Acoes bloco>
        <BotaoGoogle disabled={!aceito} onClick={aoEntrar} />
        <Botao tipo="discreto" bloco onClick={aoFechar}>Agora não</Botao>
      </Acoes>
    </Folha>
  );
}
