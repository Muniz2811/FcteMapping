/* Dados do fluxograma, todos do RUmo e sem LLM: GET /grafo (currículos e grafo de pré-requisitos) e
   POST /grafo/progresso (o que já libera). O que a pessoa marca como cursado fica só neste aparelho;
   "Cursando" vem da grade. Nada é presumido: sem marcação, nenhuma disciplina conta como aprovada. */
import {useEffect, useMemo, useState} from 'react';
import {CHAVES, ler} from '../../../shared/armazem.ts';
import {rumoGet, rumoPost, type CurriculoResumo, type ErroRumo, type GrafoCompleto, type NoGrafo, type Progresso} from '../../../shared/rumo.ts';
import type {TomEtiqueta} from '../../../ui/index.ts';
import {lerGrade} from '../../grade.ts';
import {useGuardado} from '../../useGuardado.ts';

interface Guardado {curriculo_id: string; aprovadas: string[]}
export type Situacao = 'cursada' | 'cursando' | 'liberada' | 'incerta' | 'bloqueada';
export const SITUACAO: Record<Situacao, {rotulo: string; tom: TomEtiqueta}> = {
  cursada: {rotulo: 'Cursada', tom: 'sucesso'}, cursando: {rotulo: 'Cursando', tom: 'acao'}, liberada: {rotulo: 'Liberada', tom: 'acao'},
  incerta: {rotulo: 'Confirme no SIGAA', tom: 'alerta'}, bloqueada: {rotulo: 'Falta pré-requisito', tom: 'sutil'},
};
export interface Aresta {origem: string; destino: string; relacao?: string; incerta?: boolean; alternativas?: string[]}

/** Escolhe o currículo: o guardado, senão o vigente do curso do Perfil, senão o primeiro. */
function curriculoInicial(lista: CurriculoResumo[], guardado: string): string {
  if (guardado && lista.some((c) => c.curriculo_id === guardado)) return guardado;
  const curso = ler<{nome: string} | null>(CHAVES.curso, null)?.nome;
  const doCurso = lista.filter((c) => c.curso === curso);
  return (doCurso.find((c) => c.vigencia.ativa) || doCurso[0] || lista.find((c) => c.vigencia.ativa) || lista[0])?.curriculo_id || '';
}

function situacoes(grafo: GrafoCompleto | null, progresso: Progresso | null, arestas: Aresta[]): Map<string, Situacao> {
  const conj = (l?: NoGrafo[]) => new Set((l || []).map((n) => n.codigo));
  const aprovadas = conj(progresso?.aprovadas), cursando = conj(progresso?.cursando);
  const liberadas = conj(progresso?.liberadas_confirmadas), incertas = conj(progresso?.liberadas_incertas);
  const temPre = new Set(arestas.filter((a) => a.relacao !== 'co_requisito').map((a) => a.destino));
  return new Map((grafo?.nos || []).map(({codigo: c}) => [c,
    aprovadas.has(c) ? 'cursada' : cursando.has(c) ? 'cursando' : liberadas.has(c) || !temPre.has(c) ? 'liberada' : incertas.has(c) ? 'incerta' : 'bloqueada']));
}

export function useFluxo() {
  const [curriculos, setCurriculos] = useState<CurriculoResumo[]>([]);
  const [grafo, setGrafo] = useState<GrafoCompleto | null>(null);
  const [progresso, setProgresso] = useState<Progresso | null>(null);
  const [erro, setErro] = useState('');
  const [tentativa, setTentativa] = useState(0);
  const [guardado, guardar] = useGuardado<Guardado | null>(CHAVES.fluxo, null);
  // Depois de "Apagar tudo" a chave volta como null.
  const marcadas = guardado && Array.isArray(guardado.aprovadas) ? guardado.aprovadas : null;
  const aprovadas = useMemo(() => marcadas || [], [marcadas]);
  const curriculoId = curriculos.length ? curriculoInicial(curriculos, guardado?.curriculo_id || '') : '';
  const cursando = useMemo(() => [...new Set(lerGrade().map((a) => a.codigo).filter(Boolean) as string[])], []);

  useEffect(() => {
    let vivo = true;
    setErro('');
    rumoGet<{curriculos: CurriculoResumo[]}>('grafo').then((d) => { if (vivo) setCurriculos(d.curriculos || []); }, (e: ErroRumo) => { if (vivo) setErro(e.message); });
    return () => { vivo = false; };
  }, [tentativa]);

  useEffect(() => {
    if (!curriculoId) return;
    let vivo = true;
    setGrafo(null); setErro('');
    rumoGet<GrafoCompleto>('grafo', {curriculo_id: curriculoId}).then((g) => { if (vivo) setGrafo(g); }, (e: ErroRumo) => { if (vivo) setErro(e.message); });
    return () => { vivo = false; };
  }, [curriculoId, tentativa]);

  useEffect(() => {
    if (!curriculoId) return;
    const controle = new AbortController();
    const t = setTimeout(() => {
      rumoPost<Progresso>('grafo/progresso', {curriculo_id: curriculoId, aprovadas, cursando}, controle.signal)
        .then(setProgresso).catch(() => { /* o grafo continua visível sem o progresso */ });
    }, 250);
    return () => { clearTimeout(t); controle.abort(); };
  }, [curriculoId, aprovadas, cursando]);

  const arestas = useMemo(() => (grafo?.arestas || []) as unknown as Aresta[], [grafo]);
  const situacao = useMemo(() => situacoes(grafo, progresso, arestas), [grafo, progresso, arestas]);
  return {
    curriculos, curriculoId, grafo, progresso, erro, arestas, aprovadas,
    situacaoDe: (codigo: string): Situacao => situacao.get(codigo) || 'bloqueada',
    trocarCurriculo: (id: string) => guardar({curriculo_id: id, aprovadas: id === curriculoId ? aprovadas : []}),
    alternar: (codigo: string) => guardar({curriculo_id: curriculoId, aprovadas: aprovadas.includes(codigo) ? aprovadas.filter((c) => c !== codigo) : [...aprovadas, codigo]}),
    tentarDeNovo: () => setTentativa((n) => n + 1),
  };
}
