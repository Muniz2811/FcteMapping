/* 07 · Avaliações e 11 · Avaliação em tudo (Figma 41:1608 e 59:6473).
   avaliar/<o quê>        folha rápida por cima do mapa (AvaliarAgora; a lista está em pedidos.ts)
   avaliar/foto-sala[/…]  câmera da sala
   local/<prédio>/<sala>  as avaliações de um lugar · local/obrigado  volta do login
   O envio é real quando o Supabase está configurado (useEnviarAvaliacao.tsx). */
import {useEffect} from 'react';
import {irPara} from '../../navegacao.ts';
import {salaDaRota} from '../../../shared/sala-aberta.ts';
import {Estado, Tela, Topo} from '../../../ui/index.ts';
import {AvaliarAgora} from './AvaliarAgora.tsx';
import {FotoDaSala} from './FotoDaSala.tsx';
import {Obrigado} from './Obrigado.tsx';
import {pedidoDe} from './pedidos.ts';
import {ResumoDoLugar} from './ResumoDoLugar.tsx';
import './avaliacoes.css';

/** Links antigos (local/<prédio>/<sala>/avaliar) caem na folha rápida. */
function Redirecionar({para}: {para: string}) {
  useEffect(() => { irPara(para, {substituir: true}); }, [para]);
  return null;
}

export function Avaliacoes({tela}: {tela: string}) {
  const [raiz, a, b, c] = tela.split('/');
  if (raiz === 'avaliar' && pedidoDe(tela)) return <AvaliarAgora key={tela} tela={tela} />;
  if (raiz === 'avaliar' && a === 'foto-sala') return <FotoDaSala id={b && c ? `${b}/${c}` : ''} />;
  if (tela === 'local/obrigado') return <Obrigado />;
  if (raiz === 'local' && a && b) return c === 'avaliar' ? <Redirecionar para={`avaliar/lugar/${a}/${b}`} /> : <ResumoDoLugar key={tela} lugar={salaDaRota(a, b)!} />;
  return (
    <Tela topo={<Topo titulo="Avaliar" aoVoltar={() => irPara('', {substituir: true})} />}>
      <Estado titulo="Escolha um lugar no mapa" texto="Toque numa sala, num banheiro ou na cantina e conte como está. Eu resumo pra todo mundo."
        acao={{rotulo: 'Abrir o mapa', onClick: () => irPara('', {substituir: true})}} />
    </Tela>
  );
}
