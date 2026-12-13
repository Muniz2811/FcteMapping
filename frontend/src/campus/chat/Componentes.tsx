/* A resposta montada em peças (backend/componentes.py): resumo, cards de disciplina, grupos com itens, passos,
   números em destaque e uma dica. Cada peça já foi conferida contra o texto do RAG no servidor; aqui só se desenha
   com o kit. Tocar numa disciplina ou num item pergunta sobre ele ao Milton. */
import {useState} from 'react';
import {Avatar, Botao, Campo, Chip, Chips, Linha, Lista, Metrica, Metricas, Texto} from '../../ui/index.ts';
import {semAcento} from '../../shared/texto.ts';
import {ponte} from './conversa.ts';
import type {BlocoDeResposta, Componentes, DisciplinaNaResposta, LugarNaResposta} from './tipos.ts';

const PAPEL: Record<string, string> = {
  alvo: 'A que você quer cursar', requisito: 'Pré-requisito', alternativa: 'Serve esta', libera: 'Libera',
  correquisito: 'Correquisito',
};

/** O glifo do lugar pela categoria da planta; sem categoria, prédio de ensino. */
function iconeDoLugar(categoria = '', nome = ''): string {
  const t = semAcento(`${categoria} ${nome}`);   // a categoria pode vir 'outro': o nome ("Lab. de Hardware") ajuda
  if (/laborat|\blab\b/.test(t)) return 'predios/laboratorio';
  if (/refeit|cantina|restaurante|lanchonete/.test(t)) return 'predios/restaurante';
  if (/elevador|rampa|acessib/.test(t)) return 'sistema/acessibilidade';
  if (/^sala\b|\baula\b/.test(t)) return 'aula';
  return 'predios/ensino';
}

const VISIVEIS = 6;

/** Lugares do mapa numa lista só: ícone, nome e onde fica; tocar abre o lugar (o Painel troca o # da URL).
    Com mais de 6, um campo filtra pelo nome ou pelo prédio e o resto aparece em "Mostrar todos". */
export function LugaresNoMapa({itens}: {itens: LugarNaResposta[]}) {
  const [filtro, setFiltro] = useState('');
  const [todos, setTodos] = useState(false);
  const muitos = itens.length > VISIVEIS;
  const termo = semAcento(filtro.trim());
  const achados = termo ? itens.filter((l) => semAcento(`${l.nome} ${l.onde}`).includes(termo)) : itens;
  const vistos = todos || termo ? achados : achados.slice(0, VISIVEIS);
  return (
    <>
      {muitos && <Campo tipo="busca" valor={filtro} aoMudar={setFiltro} limpar placeholder={`Filtrar ${itens.length} lugares`} aria-label="Filtrar os lugares pelo nome ou pelo prédio" />}
      {vistos.length > 0 ? (
        <Lista variante="agrupada">
          {vistos.map((l) => <Linha key={l.href || l.nome} icone={iconeDoLugar(l.categoria, l.nome)} titulo={l.nome} texto={l.onde || undefined} seta={Boolean(l.href)} href={l.href || undefined} />)}
        </Lista>
      ) : <Texto tipo="apoio">{`Nenhum lugar com "${filtro.trim()}".`}</Texto>}
      {muitos && !todos && !termo && <Botao tipo="discreto" tamanho="sm" onClick={() => setTodos(true)}>{`Mostrar todos (${itens.length})`}</Botao>}
    </>
  );
}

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
              <Texto tipo="corpo-forte">{g.titulo}</Texto>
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
    case 'lugares': return <LugaresNoMapa itens={b.itens} />;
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
