/* 12 · Disciplina (Figma 73:8067): o que a turma diz (avaliações de alvo "disciplina" com o resumo da IA),
   "Avaliar a disciplina" e a pergunta ao Milton. Plano, materiais e andamento só existem como dado de exemplo. */
import {irPara, voltar} from '../../navegacao.ts';
import {perguntarNaConversa} from '../../../shared/milton.ts';
import {fonte} from '../../FonteDeDados.ts';
import {lerGrade} from '../../grade.ts';
import {CaixaMilton, Tela, Topo} from '../../../ui/index.ts';
import {NotaGalera} from '../NotaGalera.tsx';
import {ConteudoDaDisciplina} from './ConteudoDaDisciplina.tsx';

export function Disciplina({tela}: {tela: string}) {
  const pedido = tela.split('/')[1]?.toUpperCase();
  const aula = pedido ? lerGrade().find((a) => a.codigo?.toUpperCase() === pedido) : undefined;
  const exemplo = aula ? null : fonte.disciplina;
  const codigo = pedido || exemplo?.codigo || '';
  const nome = aula?.nome || exemplo?.nome || codigo || 'Disciplina';
  const onde = aula ? [aula.local, aula.turma].filter(Boolean).join(', ') : exemplo?.linha || '';
  return (
    <Tela topo={<Topo titulo={nome} subtitulo={[nome !== codigo && codigo, onde].filter(Boolean).join(', ')} aoVoltar={() => voltar(aula ? 'grade/semana' : 'perfil')} />}
      rodape={<CaixaMilton milton placeholder="Pergunte sobre a disciplina…" aoEnviar={(t) => perguntarNaConversa(`Na disciplina ${nome}: ${t}`)} aoFalar={() => irPara('milton/ouvindo')} />}>
      {codigo && <NotaGalera alvo="disciplina" id={codigo} titulo="O que a turma diz" de="anônimas" vazio="Ninguém avaliou ainda. Anônimo e moderado."
        acao={{rotulo: 'Avaliar a disciplina', onClick: () => irPara(`avaliar/disciplina/${codigo}`)}} />}
      {exemplo && <ConteudoDaDisciplina d={exemplo} />}
    </Tela>
  );
}
