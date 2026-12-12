/* Terceiro passo, e a "Sua semana" de sempre: o dia em cartões com o que o guia sugere (telas/agenda), as aulas
   para corrigir e as formas de atualizar. */
import {CHAVES} from '../../../shared/armazem.ts';
import {useEffect, useState} from 'react';
import {irDepoisDaIntro, irPara, voltar} from '../../navegacao.ts';
import {situacao, textoSituacao, type RegistroFaltas} from '../../faltas.ts';
import {CHAVE_GRADE, atualizarDoSigaa, estadoImportacaoSigaa, type AulaGrade} from '../../grade.ts';
import {carregarOferta} from '../../salas_livres.ts';
import {useGuardado} from '../../useGuardado.ts';
import {Acoes, Aviso, Botao, TelaDePassos, Texto} from '../../../ui/index.ts';
import {AgendaDia} from '../agenda/AgendaDia.tsx';
import {EditarAula, novaAula} from './EditarAula.tsx';
import {aplicarImportacao, leitura} from './leitura.ts';

/** "Atualizar faltas do SIGAA", para quem deixou "Manter conectado". */
function AtualizarSigaa() {
  const [conectado, setConectado] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [recado, setRecado] = useState('');
  const conferir = () => void estadoImportacaoSigaa().then((e) => setConectado(Boolean(e.ativo && e.conectado)));
  useEffect(conferir, []);
  const atualizar = async () => {
    setCarregando(true); setRecado('');
    try { await aplicarImportacao(await atualizarDoSigaa()); setRecado('Turmas e faltas atualizadas pelo SIGAA.'); }
    catch (e) { setRecado((e as Error).message); conferir(); }
    finally { setCarregando(false); }
  };
  return (
    <>
      {conectado && <Botao tipo="secundario" bloco icone="sistema/grade" carregando={carregando} onClick={() => void atualizar()}>{carregando ? 'Atualizando pelo SIGAA…' : 'Atualizar faltas do SIGAA'}</Botao>}
      {recado && <Aviso compacto anunciar>{recado}</Aviso>}
    </>
  );
}

/** As faltas de cada aula (marcadas na Ilha do Dia ou vindas do SIGAA): só aparece com alguma resposta. */
function useFaltas() {
  const [faltas] = useGuardado<RegistroFaltas>(CHAVES.faltas, {});
  const [periodo, setPeriodo] = useState<[string, string] | null>(null);
  useEffect(() => { void carregarOferta().then((o) => setPeriodo(o?.periodo || null)); }, []);
  return (a: AulaGrade) => {
    const s = periodo && situacao(faltas, a, periodo);
    return s && (s.faltas || s.presencas) ? {texto: textoSituacao(s), nivel: s.nivel} : null;
  };
}

export function Semana() {
  const [guardada, setGrade] = useGuardado<AulaGrade[]>(CHAVE_GRADE, []);
  const grade = guardada || [];
  const [editando, setEditando] = useState<AulaGrade | null>(null);
  const faltasDe = useFaltas();
  const nova = editando && !grade.some((x) => x.id === editando.id);
  const salvar = (a: AulaGrade) => { setGrade(nova ? [...grade, a] : grade.map((x) => (x.id === a.id ? a : x))); setEditando(null); };
  const apagar = () => { setGrade(grade.filter((x) => x.id !== editando?.id)); setEditando(null); };
  return (
    <TelaDePassos passo={2} total={3} aoVoltar={() => voltar('perfil')} titulo="Sua semana"
      subtitulo={grade.length ? 'Seu dia, com o que o guia sugere.' : 'Adicione as disciplinas do semestre. Leva um minuto.'}
      acoes={<Botao bloco onClick={irDepoisDaIntro}>{grade.length ? 'Pronto' : 'Fazer depois'}</Botao>}>
      {leitura.avisos.map((t) => <Aviso key={t} compacto>{t}</Aviso>)}
      {grade.length > 0 && <AgendaDia grade={grade} corrigir={setEditando} faltasDe={faltasDe} />}
      <Acoes bloco>
        <Botao tipo="secundario" bloco icone="acoes/aproximar" onClick={() => setEditando(novaAula())}>Adicionar aula</Botao>
        <AtualizarSigaa />
        {/* Semestre novo, troca de turma ou leitura errada: dá para mandar o comprovante de novo a qualquer hora. */}
        <Botao tipo="secundario" bloco icone="sistema/grade" onClick={() => irPara('grade/como')}>{grade.some((a) => a.codigo) ? 'Atualizar pelo SIGAA ou comprovante' : 'Trazer do SIGAA ou do comprovante'}</Botao>
      </Acoes>
      {grade.length > 0 && <Texto tipo="legenda">Dados do SIGAA, do RUmo e do cardápio do RU. Faltas: limite de 25% dos encontros. Tudo fica neste aparelho.</Texto>}
      {editando && <EditarAula aula={editando} aoFechar={() => setEditando(null)} aoSalvar={salvar} aoApagar={nova ? undefined : apagar} />}
    </TelaDePassos>
  );
}
