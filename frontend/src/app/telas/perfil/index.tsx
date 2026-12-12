/* 09 · Perfil (Figma 44:2266): Perfil 1 · Perfil e configurações (60:7429) e
   Perfil 2 · O que o Milton sabe (44:2458); 11 · Suas contribuições (59:6413).
   Fluxos (36:2): tudo o que o Milton aprende fica no aparelho e aparece aqui, onde dá para
   editar e apagar. Os dados de exemplo (modo protótipo) vêm da FonteDeDados. */
import {Faltas} from '../Faltas.tsx';
import {ComoChega} from '../ComoChega.tsx';
import {PerfilInicio} from './PerfilInicio.tsx';
import {OQueSei} from './OQueSei.tsx';
import {Contribuicoes} from './Contribuicoes.tsx';
import {Privacidade} from './Privacidade.tsx';

export function Perfil({tela}: {tela: string}) {
  if (tela === 'perfil/sabe') return <OQueSei />;
  if (tela === 'perfil/contribuicoes') return <Contribuicoes />;
  if (tela === 'perfil/faltas') return <Faltas />;
  if (tela === 'perfil/casa') return <ComoChega />;
  if (tela === 'perfil/privacidade') return <Privacidade />;
  return <PerfilInicio />;
}
