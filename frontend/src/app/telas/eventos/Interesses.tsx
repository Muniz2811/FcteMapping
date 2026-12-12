/* Do que você curte? (Figma 40:1258): perguntado na primeira vez em Eventos; muda no Perfil.
   No exemplo, já vem marcado o que quem é de Software costuma curtir. */
import {INTERESSES} from '../../dados.ts';
import {irPara} from '../../navegacao.ts';
import {CHAVES} from '../../../shared/armazem.ts';
import {useGuardado} from '../../useGuardado.ts';
import {fonte} from '../../FonteDeDados.ts';
import {Acoes, Aviso, Botao, Chip, Chips, Tela, Topo} from '../../../ui/index.ts';

export function Interesses() {
  const sugestao = fonte.eventos.sugestao;
  const [escolhidos, setEscolhidos] = useGuardado<string[]>(CHAVES.interesses, sugestao?.interesses || []);
  const alternar = (i: string) => setEscolhidos(escolhidos.includes(i) ? escolhidos.filter((x) => x !== i) : [...escolhidos, i]);
  const ver = () => irPara('eventos', {substituir: true});
  return (
    <Tela topo={<Topo milton titulo="Do que você curte?" subtitulo="Assim eu te mostro primeiro o que importa. Marque quantos quiser." />}
      rodape={<Acoes bloco><Botao bloco onClick={ver}>Ver eventos</Botao><Botao tipo="discreto" bloco onClick={ver}>Pular</Botao></Acoes>}>
      {sugestao && <Aviso milton compacto>{sugestao.frase}</Aviso>}
      <Chips>{INTERESSES.map((i) => <Chip key={i} tamanho="g" contorno ativo={escolhidos.includes(i)} onClick={() => alternar(i)}>{i}</Chip>)}</Chips>
    </Tela>
  );
}
