/* 02 · Grade (Figma 38:998): Como trago sua grade? · Qual seu curso? · Sua semana.
   grade, grade/como  o documento vem primeiro · grade/sigaa · grade/curso · grade/confere (fim do passo a passo)
   grade/semana[/AAAA-MM-DD]  a Sua semana de sempre, naquele dia
   A grade fica no aparelho e, com conta, na tabela `grades`; o arquivo lido não fica guardado. */
import {ComoTrazer} from './ComoTrazer.tsx';
import {Curso} from './Curso.tsx';
import {EntrarSigaa} from './EntrarSigaa.tsx';
import {Semana} from './Semana.tsx';
import './grade.css';

export function Grade({tela}: {tela: string}) {
  if (tela === 'grade/curso') return <Curso />;
  if (tela === 'grade/sigaa') return <EntrarSigaa />;
  if (tela === 'grade/confere') return <Semana passo />;
  if (tela.startsWith('grade/semana')) return <Semana key={tela} dia={tela.split('/')[2]} />;
  return <ComoTrazer />;
}
