/* Fluxograma do curso: o progresso, as disciplinas por semestre com o que já dá para cursar, e o detalhe de
   cada uma numa folha. Dados em useFluxo.ts. */
import {useMemo, useState} from 'react';
import {voltar} from '../../navegacao.ts';
import type {NoGrafo} from '../../../shared/rumo.ts';
import {BarraDeProgresso, CabecalhoDeCartao, CampoRotulado, Cartao, Chip, Chips, Esqueleto, Estado, Etiqueta, Linha, Lista, Secao, Seletor, Tela, Texto, Topo} from '../../../ui/index.ts';
import {DetalheDaDisciplina} from './DetalheDaDisciplina.tsx';
import {SITUACAO, useFluxo, type Situacao} from './useFluxo.ts';

type Filtro = 'todas' | 'liberadas' | 'cursando' | 'cursadas' | 'gargalos';
const FILTROS: {id: Filtro; rotulo: string; situacoes?: Situacao[]}[] = [
  {id: 'todas', rotulo: 'Todas'}, {id: 'liberadas', rotulo: 'Liberadas', situacoes: ['liberada', 'incerta']}, {id: 'cursando', rotulo: 'Cursando', situacoes: ['cursando']},
  {id: 'cursadas', rotulo: 'Cursadas', situacoes: ['cursada']}, {id: 'gargalos', rotulo: 'Gargalos'},
];

function Progresso({f}: {f: ReturnType<typeof useFluxo>}) {
  const r = f.progresso?.resumo;
  const destrava = f.progresso?.destrava_com_cursando || [];
  return (
    <Cartao como="section">
      <CabecalhoDeCartao destaque titulo={r ? `${Math.round(r.percentual_disciplinas)}% do curso` : 'Seu progresso'}
        legenda={r ? `${r.concluidas} de ${r.total_disciplinas_matriz} disciplinas, ${r.creditos_concluidos} de ${r.creditos_matriz} créditos, ${r.cursando} cursando agora` : `${f.grafo?.nos.length || 0} disciplinas`} />
      <BarraDeProgresso espessura="grossa" valor={r?.percentual_disciplinas || 0} max={100} rotulo="Disciplinas cursadas" />
      {!f.aprovadas.length && <Texto tipo="apoio">Toque numa disciplina e marque “Já cursei”. Sem marcação eu não presumo nenhuma aprovação.</Texto>}
      {destrava.length > 0 && <Texto tipo="apoio">{`Passando no que você cursa agora, destrava: ${destrava.slice(0, 4).map((n) => n.nome).join(', ')}${destrava.length > 4 ? '…' : ''}`}</Texto>}
    </Cartao>
  );
}

export function Fluxo() {
  const f = useFluxo();
  const {grafo} = f;
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [aberta, setAberta] = useState<NoGrafo | null>(null);
  const nomes = useMemo(() => new Map((grafo?.nos || []).map((n) => [n.codigo, n.nome])), [grafo]);
  const gargalos = useMemo(() => new Set((grafo?.gargalos || []).map((g) => g.codigo)), [grafo]);

  const aceitas = FILTROS.find((x) => x.id === filtro)?.situacoes;
  const visiveis = (grafo?.nos || []).filter((n) => (filtro === 'gargalos' ? gargalos.has(n.codigo) : !aceitas || aceitas.includes(f.situacaoDe(n.codigo))));
  const semestres = [...new Set(visiveis.map((n) => n.semestre ?? 0))].sort((a, b) => (a || 99) - (b || 99));

  return (
    <Tela topo={<Topo titulo="Fluxograma" subtitulo={grafo?.curso || 'Pré-requisitos e turmas do semestre'} aoVoltar={() => voltar('perfil')} />}>
      {f.curriculos.length > 0 && (
        <CampoRotulado rotulo="Currículo">
          <Seletor valor={f.curriculoId} aoMudar={f.trocarCurriculo} opcoes={f.curriculos.map((c) => ({valor: c.curriculo_id, rotulo: `${c.curso}, ${c.vigencia.descricao}`}))} />
        </CampoRotulado>
      )}
      {f.erro ? <Estado tipo="erro" titulo="Não consegui abrir o fluxograma" texto={f.erro} acao={{rotulo: 'Tentar de novo', onClick: f.tentarDeNovo}} />
        : !grafo ? <Esqueleto bloco linhas={6} rotulo="Carregando o fluxograma…" />
          : (
            <>
              <Progresso f={f} />
              <Chips rolar rotulo="Filtrar disciplinas">{FILTROS.map((x) => <Chip key={x.id} contorno ativo={filtro === x.id} onClick={() => setFiltro(x.id)}>{x.rotulo}</Chip>)}</Chips>
              {!visiveis.length && <Texto tipo="apoio" alinhar="centro">Nenhuma disciplina neste filtro.</Texto>}
              {semestres.map((s) => (
                <Secao key={s} titulo={s ? `${s}º semestre` : 'Sem semestre fixo'}>
                  <Lista variante="agrupada">
                    {visiveis.filter((n) => (n.semestre ?? 0) === s).map((n) => {
                      const st = SITUACAO[f.situacaoDe(n.codigo)];
                      return <Linha key={n.codigo} titulo={n.nome} texto={`${n.codigo}, ${n.creditos} créditos${gargalos.has(n.codigo) ? ', gargalo' : ''}`}
                        direita={<Etiqueta tamanho="p" tom={st.tom}>{st.rotulo}</Etiqueta>} onClick={() => setAberta(n)} />;
                    })}
                  </Lista>
                </Secao>
              ))}
              <Texto tipo="legenda">
                {grafo.fonte && <>Fonte: <a href={grafo.fonte.url} target="_blank" rel="noopener noreferrer">{grafo.fonte.titulo}</a>, {grafo.fonte.orgao}. Confira sempre no SIGAA antes da matrícula. </>}
                O que você marca fica só neste celular. Dá pra apagar no Perfil.
              </Texto>
            </>
          )}
      {aberta && <DetalheDaDisciplina key={aberta.codigo} no={aberta} situacao={f.situacaoDe(aberta.codigo)} arestas={f.arestas} nomes={nomes}
        cursei={f.aprovadas.includes(aberta.codigo)} aoAlternar={() => f.alternar(aberta.codigo)} aoFechar={() => setAberta(null)} />}
    </Tela>
  );
}
