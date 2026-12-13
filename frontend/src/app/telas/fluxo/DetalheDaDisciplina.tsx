/* Folha de uma disciplina do fluxograma: marcar "já cursei", pré-requisitos, o que ela destrava e as turmas
   ofertadas neste semestre (GET /turmas do RUmo, oferta pública do SIGAA). */
import {useEffect, useState} from 'react';
import {useGuia} from '../../../pets/usarGuia.ts';
import {perguntarNaConversa} from '../../../shared/milton.ts';
import {rumoGet, type ErroRumo, type NoGrafo, type TurmaOferta} from '../../../shared/rumo.ts';
import {Acoes, Botao, Esqueleto, Etiqueta, Folha, Linha, Lista, Secao, Texto} from '../../../ui/index.ts';
import {irPara} from '../../navegacao.ts';
import {SITUACAO, type Aresta, type Situacao} from './useFluxo.ts';

function Turmas({codigo}: {codigo: string}) {
  const [oferta, setOferta] = useState<{lista: TurmaOferta[]; periodo: string} | null>(null);
  const [erro, setErro] = useState('');
  useEffect(() => {
    let vivo = true;
    rumoGet<{turmas: TurmaOferta[]; ano_periodo: string}>('turmas', {codigo})
      .then((d) => { if (vivo) setOferta({lista: d.turmas || [], periodo: d.ano_periodo}); }, (e: ErroRumo) => { if (vivo) setErro(e.message); });
    return () => { vivo = false; };
  }, [codigo]);
  return (
    <Secao titulo={`Turmas ${oferta?.periodo || ''}`.trim()}>
      {erro ? <Texto tipo="apoio">{erro}</Texto>
        : !oferta ? <Esqueleto linhas={2} rotulo="Procurando turmas…" />
          : !oferta.lista.length ? <Texto tipo="apoio">Sem turma ofertada neste semestre na consulta pública do SIGAA.</Texto>
            : (
              <Lista variante="agrupada">
                {oferta.lista.map((t) => <Linha key={t.turma} icone="sistema/grade" titulo={`Turma ${t.turma}`}
                  texto={[t.aulas.map((a) => `${a.dia.slice(0, 3)} ${a.inicio || ''}–${a.fim || ''}`).join(', '), t.local || t.salas.join(', ')].filter(Boolean).join(', ')} />)}
              </Lista>
            )}
    </Secao>
  );
}

export function DetalheDaDisciplina({no, situacao, arestas, nomes, cursei, aoAlternar, aoFechar}: {
  no: NoGrafo; situacao: Situacao; arestas: Aresta[]; nomes: Map<string, string>; cursei: boolean; aoAlternar: () => void; aoFechar: () => void;
}) {
  const guia = useGuia();
  const nome = (c: string) => nomes.get(c) || c;
  const pre = arestas.filter((a) => a.destino === no.codigo);
  const abre = arestas.filter((a) => a.origem === no.codigo);
  return (
    <Folha aberta aoFechar={aoFechar} rotulo={no.nome} titulo={no.nome} texto={`${no.codigo}, ${no.creditos} créditos${no.semestre ? `, ${no.semestre}º semestre` : ''}`}>
      <Acoes><Etiqueta tom={SITUACAO[situacao].tom}>{SITUACAO[situacao].rotulo}</Etiqueta></Acoes>
      <Botao bloco tipo={cursei ? 'secundario' : 'principal'} onClick={aoAlternar}>{cursei ? 'Desmarcar “já cursei”' : 'Já cursei'}</Botao>
      <Secao titulo="Pré-requisitos">
        {pre.length ? (
          <Lista variante="agrupada">
            {pre.map((a, i) => <Linha key={i} titulo={[a.origem, ...(a.alternativas || [])].map(nome).join(' ou ')}
              texto={[a.relacao === 'co_requisito' ? 'Co-requisito' : '', a.incerta ? 'Ligação incerta: confirme no SIGAA' : ''].filter(Boolean).join(', ') || a.origem} />)}
          </Lista>
        ) : <Texto tipo="apoio">Nenhum pré-requisito no fluxograma oficial.</Texto>}
      </Secao>
      <Secao titulo="Destrava"><Texto tipo="apoio">{abre.length ? abre.map((a) => nome(a.destino)).join(', ') : 'Nenhuma disciplina depende desta.'}</Texto></Secao>
      <Turmas codigo={no.codigo} />
      <Botao tipo="discreto" bloco onClick={() => { irPara(''); perguntarNaConversa(`Quais os pré-requisitos de ${no.nome} (${no.codigo})?`); }}>{`Perguntar ${guia.ao}`}</Botao>
    </Folha>
  );
}
