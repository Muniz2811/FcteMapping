/* Segundo passo: curso e semestre, já preenchidos com o que o documento disse. Semestre vai até o 20º. */
import {irPara, voltar} from '../../navegacao.ts';
import {CHAVES} from '../../../shared/armazem.ts';
import {CURSOS} from '../../dados.ts';
import {useGuardado} from '../../useGuardado.ts';
import {Aviso, Botao, Contador, Linha, Lista, TelaDePassos} from '../../../ui/index.ts';
import {leitura} from './leitura.ts';

export function Curso() {
  const [curso, setCurso] = useGuardado<{nome: string; semestre: number} | null>(CHAVES.curso, null);
  const atual = curso || {nome: '', semestre: 1};
  const lido = leitura.curso && curso?.nome === leitura.curso.nome ? leitura.curso : null;
  const seguir = () => irPara('grade/confere');
  return (
    <TelaDePassos passo={1} total={3} aoVoltar={() => voltar('perfil')} titulo={lido ? 'Confere seu curso?' : 'Qual seu curso?'}
      subtitulo={lido ? `Li ${lido.disciplinas} disciplinas do seu documento. Se algo estiver errado, é só trocar.` : 'Pra eu achar suas salas e os eventos do seu curso.'}
      acoes={<><Botao bloco disabled={!atual.nome} onClick={seguir}>Continuar</Botao><Botao tipo="discreto" bloco onClick={seguir}>Pular</Botao></>}>
      {lido && <Aviso compacto anunciar>{`Pelo documento: ${lido.nome}, ${lido.semestre}º semestre.`}</Aviso>}
      <Lista escolha rotulo="Curso">
        {CURSOS.map((c) => <Linha key={c} titulo={c} marcado={atual.nome === c} onClick={() => setCurso({...atual, nome: c})} />)}
      </Lista>
      <Contador rotulo="Semestre" valor={atual.semestre} min={1} max={20} sufixo="º" aoMudar={(v) => setCurso({...atual, semestre: v})} />
    </TelaDePassos>
  );
}
