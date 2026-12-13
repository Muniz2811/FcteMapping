/* A "Sua semana" (e o terceiro passo de trazer a grade): o dia em cartões com o que o guia sugere (telas/agenda), as aulas
   para corrigir e as formas de atualizar. */
import {CHAVES} from '../../../shared/armazem.ts';
import {useEffect, useState} from 'react';
import {irDepoisDaIntro, irPara, voltar} from '../../navegacao.ts';
import {emitir} from '../../../shared/eventos.ts';
import {desmarcar, marcado, marcar, projecao, situacao, textoSituacao, type RegistroFaltas} from '../../faltas.ts';
import {atualizarDoSigaa, estadoImportacaoSigaa, type AulaGrade} from '../../grade.ts';
import {carregarOferta} from '../../salas_livres.ts';
import {useGuardado} from '../../useGuardado.ts';
import {Acoes, Aviso, Botao, Tela, TelaDePassos, Texto, Topo} from '../../../ui/index.ts';
import {AgendaDia} from '../agenda/AgendaDia.tsx';
import type {Faltas} from '../agenda/ItemDaAgenda.tsx';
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

/** As faltas de cada aula e a falta registrada num dia. */
function useFaltas() {
  const [faltas, setFaltas] = useGuardado<RegistroFaltas>(CHAVES.faltas, {});
  const [periodo, setPeriodo] = useState<[string, string] | null>(null);
  useEffect(() => { void carregarOferta().then((o) => setPeriodo(o?.periodo || null)); }, []);
  return (a: AulaGrade, data: string): Faltas => {
    const s = periodo && situacao(faltas, a, periodo);
    const previsao = periodo && projecao(faltas, a, periodo, data);
    return {
      texto: s && (s.faltas || s.presencas) ? [textoSituacao(s), previsao?.estoura && previsao.texto].filter(Boolean).join('. ') : '',
      nivel: s && s.nivel === 'ok' && previsao?.estoura ? 'atencao' : s?.nivel || 'ok',
      marcado: marcado(faltas, a, data),
      marcar: (foi) => { setFaltas(marcar(faltas, a, data, foi)); navigator.vibrate?.(12); emitir('fcte-acao', 'presenca'); },
      desfazer: () => setFaltas(desmarcar(faltas, a, data)),
    };
  };
}

/** `passo`: o fim do passo a passo de trazer a grade. `dia`: o dia em que abre (AAAA-MM-DD). */
export function Semana({passo, dia}: {passo?: boolean; dia?: string}) {
  const [guardada, setGrade] = useGuardado<AulaGrade[]>(CHAVES.grade, []);
  const grade = guardada || [];
  const [editando, setEditando] = useState<AulaGrade | null>(null);
  const faltasDe = useFaltas();
  const nova = editando && !grade.some((x) => x.id === editando.id);
  const salvar = (a: AulaGrade) => { setGrade(nova ? [...grade, a] : grade.map((x) => (x.id === a.id ? a : x))); setEditando(null); };
  const apagar = () => { setGrade(grade.filter((x) => x.id !== editando?.id)); setEditando(null); };
  const subtitulo = grade.length ? 'Seu dia, com o que o guia sugere.' : 'Adicione as disciplinas do semestre. Leva um minuto.';
  const conteudo = (
    <>
      {leitura.avisos.map((t) => <Aviso key={t} compacto>{t}</Aviso>)}
      {grade.length > 0 && <AgendaDia grade={grade} faltasDe={faltasDe} inicial={dia} />}
      <Acoes bloco>
        <Botao tipo="secundario" bloco icone="acoes/aproximar" onClick={() => setEditando(novaAula())}>Adicionar aula</Botao>
        <AtualizarSigaa />
        {/* Semestre novo, troca de turma ou leitura errada: dá para mandar o comprovante de novo a qualquer hora. */}
        <Botao tipo="secundario" bloco icone="sistema/grade" onClick={() => irPara('grade/como')}>{grade.some((a) => a.codigo) ? 'Atualizar pelo SIGAA ou comprovante' : 'Trazer do SIGAA ou do comprovante'}</Botao>
      </Acoes>
      {grade.length > 0 && <Texto tipo="legenda">Dados do SIGAA, do RUmo e do cardápio do RU. Faltas: limite de 25% dos encontros. Tudo fica neste aparelho.</Texto>}
      {editando && <EditarAula aula={editando} aoFechar={() => setEditando(null)} aoSalvar={salvar} aoApagar={nova ? undefined : apagar} />}
    </>
  );
  if (!passo) return <Tela topo={<Topo titulo="Sua semana" subtitulo={subtitulo} aoVoltar={() => voltar('')} />}>{conteudo}</Tela>;
  return (
    <TelaDePassos passo={2} total={3} aoVoltar={() => voltar('perfil')} titulo="Sua semana" subtitulo={subtitulo}
      acoes={<Botao bloco onClick={irDepoisDaIntro}>{grade.length ? 'Pronto' : 'Fazer depois'}</Botao>}>
      {conteudo}
    </TelaDePassos>
  );
}
