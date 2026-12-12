/* 11 · Suas contribuições: com conta, as suas avaliações no servidor; sem conta, as guardadas neste celular;
   sem nenhuma e com dado de exemplo, os números e o que mudou por sua causa. */
import {useEffect, useState, type ReactNode} from 'react';
import {voltar} from '../../navegacao.ts';
import {plural} from '../../../shared/texto.ts';
import {fonte} from '../../FonteDeDados.ts';
import {avaliacoesLocais} from '../../useEnviarAvaliacao.tsx';
import {minhasAvaliacoes, useConta, type MinhaAvaliacao} from '../../conta.ts';
import {Aviso, Esqueleto, Linha, Lista, Metrica, Metricas, Secao, Tela, Topo} from '../../../ui/index.ts';

const NOME_ALVO: Record<string, string> = {local: 'Lugar', sala: 'Sala', ru: 'RU', evento: 'Evento', disciplina: 'Disciplina'};
const dia = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', {day: 'numeric', month: 'short'});
const alvo = (m: MinhaAvaliacao) => `${NOME_ALVO[m.alvo_tipo] || m.alvo_tipo} · ${m.alvo_id.replace(/^almoco-/, 'almoço ').replace(/[-/]/g, ' ')}`;
const nota = (n: number) => (n >= 4 ? 'Bom' : n >= 2.5 ? 'Ok' : 'Ruim');

function Molde({subtitulo, children}: {subtitulo: string; children: ReactNode}) {
  return <Tela topo={<Topo titulo="Suas contribuições" subtitulo={subtitulo} milton aoVoltar={() => voltar('perfil')} />}>{children}</Tela>;
}

const NADA = 'Você ainda não avaliou nada. Depois do almoço ou de uma aula eu te pergunto, e aparece aqui.';

export function Contribuicoes() {
  const {usuario} = useConta();
  const [minhas, setMinhas] = useState<MinhaAvaliacao[] | null>(null);
  useEffect(() => { if (usuario) void minhasAvaliacoes().then(setMinhas); }, [usuario]);
  const C = fonte.perfil.contribuicoes;
  const locais = avaliacoesLocais();

  if (usuario || locais.length || !C) {
    const lista = usuario
      ? (minhas || []).map((m) => ({m, texto: `Nota ${m.nota} de 5 · ${dia(m.criado_em)}`}))
      : locais.map((m) => ({m, texto: `${nota(m.nota)}${m.marcas?.length ? `, ${m.marcas.join(', ').toLowerCase()}` : ''}, ${dia(m.criado_em)}`}));
    const subtitulo = usuario ? (minhas === null ? '' : plural(lista.length, 'avaliação', 'avaliações'))
      : `${plural(lista.length, 'avaliação', 'avaliações')} neste celular`;
    return (
      <Molde subtitulo={subtitulo}>
        {usuario && minhas === null && <Esqueleto forma="lista" rotulo="Carregando suas avaliações" />}
        {(!usuario || minhas !== null) && !lista.length && <Aviso milton>{NADA}</Aviso>}
        <Lista>
          {lista.map(({m, texto}) => <Linha key={m.alvo_tipo + m.alvo_id + m.criado_em} titulo={alvo(m)} texto={texto} />)}
        </Lista>
      </Molde>
    );
  }
  return (
    <Molde subtitulo={`Você ajudou ${C.ajudou} pessoas este mês`}>
      <Metricas>
        <Metrica valor={C.avaliacoes} legenda="avaliações" />
        <Metrica valor={C.fotos} legenda="fotos de salas" />
        <Metrica valor={C.eventos} legenda="eventos" />
      </Metricas>
      <Secao titulo="O que mudou por sua causa">
        <Lista>{C.mudancas.map((m) => <Linha key={m.titulo} titulo={m.titulo} texto={m.texto} />)}</Lista>
      </Secao>
    </Molde>
  );
}
