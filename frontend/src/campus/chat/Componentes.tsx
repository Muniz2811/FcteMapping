/* A resposta montada em peças (backend/componentes.py): resumo, cards de disciplina, grupos com itens, passos,
   números em destaque e uma dica. Cada peça já foi conferida contra o texto do RAG no servidor; aqui só se desenha
   com o kit. Tocar numa disciplina ou num item pergunta sobre ele ao Milton. */
import {Avatar, Chip, Chips, Linha, Lista, Metrica, Metricas, Texto, Titulo} from '../../ui/index.ts';
import {ponte} from './conversa.ts';
import type {BlocoDeResposta, Componentes, DisciplinaNaResposta} from './tipos.ts';

const PAPEL: Record<string, string> = {
  alvo: 'A que você quer cursar', requisito: 'Pré-requisito', alternativa: 'Serve esta', libera: 'Libera',
  correquisito: 'Correquisito',
};

function Disciplinas({titulo, itens}: {titulo?: string; itens: DisciplinaNaResposta[]}) {
  const alvo = itens.find((d) => d.papel === 'alvo');
  const outras = itens.filter((d) => d !== alvo);
  const perguntar = (d: DisciplinaNaResposta) => ponte.perguntar(`Quais são os pré-requisitos de ${d.nome}?`);
  return (
    <>
      {alvo && <Lista variante="agrupada"><Linha icone="aula" atual titulo={alvo.nome} texto={alvo.codigo || undefined} selo={PAPEL.alvo} /></Lista>}
      {titulo && <Texto tipo="apoio">{titulo}</Texto>}
      {outras.length > 0 && (
        <Lista variante="agrupada">
          {outras.map((d) => (
            <Linha key={d.codigo || d.nome} icone="aula" titulo={d.nome} texto={d.codigo || undefined}
              selo={PAPEL[d.papel] && !(titulo && d.papel === 'alternativa') ? PAPEL[d.papel] : undefined} seta onClick={() => perguntar(d)} />
          ))}
        </Lista>
      )}
    </>
  );
}

function Bloco({b}: {b: BlocoDeResposta}) {
  switch (b.tipo) {
    case 'disciplinas': return <Disciplinas titulo={b.titulo} itens={b.itens} />;
    case 'grupos':
      return (
        <>
          {b.itens.map((g) => (
            <div className="chat-grupo" key={g.titulo}>
              <Titulo nivel={3} como="p">{g.titulo}</Titulo>
              {g.texto && <Texto tipo="apoio">{g.texto}</Texto>}
              {g.itens.length > 0 && (
                <Chips rotulo={g.titulo}>{g.itens.map((i) => <Chip key={i} contorno onClick={() => ponte.perguntar(`O que é ${i}?`)}>{i}</Chip>)}</Chips>
              )}
            </div>
          ))}
        </>
      );
    case 'passos':
      return <Lista variante="trilha">{b.itens.map((t, k) => <Linha key={k} inicio={<Avatar iniciais={String(k + 1)} tom="acao" />} titulo={t} />)}</Lista>;
    case 'destaques':
      return (
        <Metricas colunas={Math.max(2, Math.min(b.itens.length, 4)) as 2 | 3 | 4}>
          {b.itens.map((d) => <Metrica key={d.rotulo} valor={d.valor} legenda={d.rotulo} />)}
        </Metricas>
      );
    case 'dica': return <Texto tipo="apoio">{b.texto}</Texto>;
    case 'lugares':
      return (
        <Lista variante="agrupada">
          {b.itens.map((l) => <Linha key={l.href || l.nome} icone="predios/ensino" titulo={l.nome} texto={l.onde || undefined} seta={Boolean(l.href)} href={l.href || undefined} />)}
        </Lista>
      );
    case 'texto': return <>{b.itens.map((t, k) => <Texto key={k} como="p">{t}</Texto>)}</>;
    default: return null;
  }
}

export function RespostaEmComponentes({c}: {c: Componentes}) {
  return (
    <div className="chat-texto">
      {c.resumo && <Texto como="p">{c.resumo}</Texto>}
      {c.blocos.map((b, i) => <Bloco key={i} b={b} />)}
    </div>
  );
}
