/* 09 · Perfil (Figma 44:2266): Perfil 1 · Perfil e configurações (60:7429) e
   Perfil 2 · O que o Milton sabe (44:2458); 11 · Suas contribuições (59:6413).
   Fluxos (36:2): tudo o que o Milton aprende fica no aparelho e aparece aqui, onde dá para
   editar e apagar. O início mostra só as entradas; cada grupo abre a sua subtela. Os dados de
   exemplo (modo protótipo) vêm da FonteDeDados. */
import type {FunctionComponent} from 'react';
import {Faltas} from '../Faltas.tsx';
import {ComoChega} from './casa/ComoChega.tsx';
import {PerfilInicio} from './PerfilInicio.tsx';
import {SobreVoce} from './SobreVoce.tsx';
import {TelaDeAcessibilidade, TelaDeAjustes} from './Ajustes.tsx';
import {TelaDeDados} from './Dados.tsx';
import {OQueSei} from './OQueSei.tsx';
import {Contribuicoes} from './Contribuicoes.tsx';
import {Privacidade} from './Privacidade.tsx';
import {TelaDeMissoes} from './Missoes.tsx';

const SUBTELAS: Record<string, FunctionComponent> = {
  'perfil/sobre': SobreVoce,
  'perfil/ajustes': TelaDeAjustes,
  'perfil/acessibilidade': TelaDeAcessibilidade,
  'perfil/dados': TelaDeDados,
  'perfil/missoes': TelaDeMissoes,
  'perfil/sabe': OQueSei,
  'perfil/contribuicoes': Contribuicoes,
  'perfil/faltas': Faltas,
  'perfil/casa': ComoChega,
  'perfil/privacidade': Privacidade,
};

export function Perfil({tela}: {tela: string}) {
  const Subtela = SUBTELAS[tela] ?? PerfilInicio;
  return <Subtela />;
}
