/* 06 · Eventos (Figma 40:1257): Interesses · Para você · Detalhe · Foto do cartaz · Confere · Publicado.
   Uma tela só para os dados reais (alunos pelo Supabase + SIGAA) e os de exemplo (modo protótipo): a
   FonteDeDados escolhe. Publicar só aparece quando dá para publicar (conta, demonstração ou exemplo). */
import {fonte} from '../../FonteDeDados.ts';
import {Interesses} from './Interesses.tsx';
import {ListaDeEventos} from './ListaDeEventos.tsx';
import {Detalhe} from './Detalhe.tsx';
import {FotoDoCartaz} from './FotoDoCartaz.tsx';
import {Confere} from './Confere.tsx';
import {Publicado} from './Publicado.tsx';
import './eventos.css';

const PUBLICAR = ['cartaz', 'confere', 'publicado'];

export function Eventos({tela}: {tela: string}) {
  const sub = tela.split('/')[1] || '';
  if (sub === 'interesses') return <Interesses />;
  if (PUBLICAR.includes(sub) && !fonte.eventos.podePublicar) return <ListaDeEventos />;
  if (sub === 'cartaz') return <FotoDoCartaz />;
  if (sub === 'confere') return <Confere />;
  if (sub === 'publicado') return <Publicado />;
  if (sub) return <Detalhe id={sub} />;
  return <ListaDeEventos />;
}
