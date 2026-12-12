/* Entrar com o Google, opcional. A volta do Google cai neste mesmo passo (a sessão guarda onde parou). */
import {useState} from 'react';
import {entrarComGoogle, useConta} from '../../conta.ts';
import {Botao, BotaoGoogle, Milton, Texto} from '../../../ui/index.ts';
import type {PassoProps} from './Molde.ts';

export function PassoConta({Molde, seguir}: PassoProps) {
  const {usuario, carregando} = useConta();
  const [indo, setIndo] = useState(false);
  const entrar = () => { setIndo(true); void entrarComGoogle().catch(() => setIndo(false)); };
  return (
    <Molde titulo={usuario ? `Pronto, ${usuario.nome}!` : 'Entra com o Google?'} subtitulo="Sua grade, o RU e suas avaliações ficam salvos em qualquer aparelho."
      acoes={usuario ? <Botao bloco onClick={seguir}>Avançar</Botao> : <>
        <BotaoGoogle disabled={indo || carregando} onClick={entrar}>{indo ? 'Abrindo o Google…' : 'Entrar com Google'}</BotaoGoogle>
        <Botao tipo="discreto" bloco onClick={seguir}>Agora não</Botao>
        <Texto tipo="legenda" alinhar="centro">Ao entrar, você concorda com os <a href="/assets/termos.html" target="_blank" rel="noopener">termos de uso e privacidade</a>.</Texto>
      </>}>
      <div className="comeco-figura" aria-hidden="true"><Milton tamanho={140} humor={usuario ? 'comemorando' : 'feliz'} /></div>
    </Molde>
  );
}
