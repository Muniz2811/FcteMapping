/* Andamento, conteúdo e materiais da disciplina (hoje só com dado de exemplo: FonteDeDados). */
import {useState} from 'react';
import type {DisciplinaCompleta} from '../../FonteDeDados.ts';
import {BarraDeProgresso, CabecalhoDeCartao, Cartao, Etiqueta, Linha, Lista, Segmentado} from '../../../ui/index.ts';

const ESTADO = {feito: 'Visto', agora: 'Agora', depois: 'Depois'} as const;

export function ConteudoDaDisciplina({d}: {d: DisciplinaCompleta}) {
  const [aba, setAba] = useState<'conteudo' | 'materiais' | 'provas'>('conteudo');
  const agora = d.topicos.find((t) => t.estado === 'agora');
  return (
    <>
      <Cartao>
        <CabecalhoDeCartao titulo={agora ? `Agora: ${agora.titulo}` : d.nome} legenda={`Semana ${d.semana} de ${d.semanas}`} />
        <BarraDeProgresso valor={d.semana} max={d.semanas} espessura="grossa" rotulo="Andamento do semestre" />
      </Cartao>
      <Segmentado abas rotulo="Sobre a disciplina" valor={aba} aoMudar={setAba}
        opcoes={[{id: 'conteudo', rotulo: 'Conteúdo'}, {id: 'materiais', rotulo: 'Materiais'}, {id: 'provas', rotulo: 'Provas'}]} />
      <Lista variante="agrupada">
        {aba === 'conteudo' ? [...d.topicos].sort((a, b) => a.semana - b.semana).map((t) => <Linha key={t.titulo} titulo={t.titulo} texto={`Semana ${t.semana}`}
          direita={<Etiqueta tom={t.estado === 'agora' ? 'acao' : 'sutil'}>{ESTADO[t.estado as keyof typeof ESTADO]}</Etiqueta>} />)
          : aba === 'materiais' ? d.materiais.map((m) => <Linha key={m.nome} icone="sistema/grade" titulo={m.nome} texto={m.tipo} />)
            : d.avaliacoes.map((p) => <Linha key={p.nome} titulo={p.nome} valor={p.quando} />)}
      </Lista>
    </>
  );
}
