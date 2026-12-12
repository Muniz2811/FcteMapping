/* 12 · Disciplina com RAG (Figma 73:8067) e 11 · Disciplina resumo (59:6170).
   Protótipo: conteúdo, materiais e respostas de exemplo. A caixa de pergunta manda para o
   Milton de verdade (/api/chat), com o nome da disciplina na pergunta. (11/12) A aba Avaliações
   e a nota do topo são de verdade: avaliações de alvo "disciplina" (disciplina/<código>) com o
   resumo da IA, e "Avaliar a disciplina" abre a folha rápida (avaliar/disciplina/<código>). */
import {useEffect, useState} from 'react';
import {resumoDe, type Resumo} from '../conta.ts';
import {NotaGalera} from './NotaGalera.tsx';
import {lerGrade} from '../grade.ts';
import {BotaoRedondo, CaixaMilton, Chip, Milton} from '../../ui/componentes.tsx';
import {Icone} from '../../ui/Icone.tsx';
import {DISCIPLINA as D} from '../dados.ts';
import {irPara, voltar} from '../navegacao.ts';
import {perguntarAoMilton} from './MiltonTela.tsx';

const ABAS = ['Conteúdo', 'Materiais', 'Avaliações'];

export function Disciplina({tela = ''}: {tela?: string}) {
  const codigo = (tela.split('/')[1] || 'FGA0030').toUpperCase();
  const [aba, setAba] = useState('Conteúdo');
  const [nota, setNota] = useState<Resumo | null>(null);
  useEffect(() => { void resumoDe('disciplina', codigo).then((r) => setNota(r && r.total > 0 && r.nota !== null ? r : null)); }, [codigo]);
  const pct = Math.round((D.semana / D.semanas) * 100);
  // (11/12) disciplina da grade de verdade (aberta pela agenda): nome real, avaliações e pergunta;
  // o conteúdo e os materiais de exemplo só aparecem no protótipo (sem código na rota)
  const aula = tela.split('/')[1] ? lerGrade().find((a) => a.codigo?.toUpperCase() === codigo) : undefined;
  const perguntar = (t: string) => perguntarAoMilton(`Na disciplina ${aula?.nome || D.nome}: ${t}`);
  if (aula) {
    return (
      <div className="pagina">
        <header className="disc-cab">
          <BotaoRedondo icone="acoes/voltar" rotulo="Voltar" tamanho={36} onClick={() => voltar('grade/semana')} />
          <small className="t-rotulo">Disciplina<span className="sep"> </span>{codigo}</small>
          {nota && <span className="nota-chip"><Icone nome="acoes/estrela" tamanho={14} />{nota.nota!.toLocaleString('pt-BR', {minimumFractionDigits: 1, maximumFractionDigits: 1})} <small>({nota.total})</small></span>}
        </header>
        <div><h1 className="t-h1 grande">{aula.nome}</h1><p className="t-pequeno">{[aula.local, aula.turma].filter(Boolean).join(', ')}</p></div>
        <NotaGalera alvo="disciplina" id={codigo} titulo="O que a turma diz" de="anônimas" vazio="Ninguém avaliou ainda. Anônimo e moderado."
          acao={{rotulo: 'Avaliar a disciplina', onClick: () => irPara(`avaliar/disciplina/${codigo}`)}} />
        <div className="espaco-flex" />
        <div className="disc-pergunte">
          <CaixaMilton milton placeholder="Pergunte sobre a disciplina…" aoEnviar={perguntar} aoFalar={() => irPara('milton/ouvindo')} />
        </div>
      </div>
    );
  }
  return (
    <div className="pagina">
      <header className="disc-cab">
        <BotaoRedondo icone="acoes/voltar" rotulo="Voltar" tamanho={36} onClick={() => voltar('perfil')} />
        <small className="t-rotulo">Disciplina<span className="sep"> </span>{codigo}</small>
        {nota && <span className="nota-chip"><Icone nome="acoes/estrela" tamanho={14} />{nota.nota!.toLocaleString('pt-BR', {minimumFractionDigits: 1, maximumFractionDigits: 1})} <small>({nota.total})</small></span>}
      </header>
      <div><h1 className="t-h1 grande">{D.nome} 2</h1><p className="t-pequeno">{D.linha}<span className="sep"> </span>Turma A</p></div>

      <section className="cartao cartao--grande progresso-disc">
        <div className="progresso-disc-linha"><small>Semana {D.semana} de {D.semanas}</small><small className="destaque">{pct}%</small></div>
        <span className="barra barra--grossa"><i style={{width: `${pct}%`}} /></span>
        <strong className="t-h2">Agora: Árvores AVL e rotações</strong>
        <div className="chips"><Chip className="chip-contorno">Lista 5<span className="sep"> </span>sex</Chip><Chip className="chip-contorno">Prova 2<span className="sep"> </span>em 12 dias</Chip></div>
      </section>

      <div className="segmentado segmentado--pilula disc-abas" role="tablist" aria-label="Disciplina">
        {ABAS.map((a) => <button key={a} type="button" role="tab" aria-selected={aba === a} className={aba === a ? 'ativo' : ''} onClick={() => setAba(a)}>{a}</button>)}
      </div>

      {aba === 'Conteúdo' && (
        <ul className="cartao topicos">
          {['Listas, pilhas e filas', 'Árvores binárias de busca', 'Árvores AVL e rotações', 'Heaps e filas de prioridade', 'Tabelas hash'].map((t, i) => (
            <li key={t} className={i < 2 ? 'feito' : i === 2 ? 'agora' : ''}><i aria-hidden="true" />{t}</li>
          ))}
        </ul>
      )}
      {aba === 'Materiais' && (
        <ul className="lista-simples">
          {D.materiais.map((m) => <li key={m.nome} className="linha"><Icone nome="sistema/grade" tamanho={28} /><span className="linha-texto"><strong>{m.nome}</strong><small>{m.tipo}</small></span></li>)}
        </ul>
      )}
      {aba === 'Avaliações' && (
        <NotaGalera alvo="disciplina" id={codigo} titulo="O que a turma diz" de="anônimas" vazio="Ninguém avaliou ainda. Anônimo e moderado."
          acao={{rotulo: 'Avaliar a disciplina', onClick: () => irPara(`avaliar/disciplina/${codigo}`)}} />
      )}

      <section className="cartao cartao--grande qa">
        <p className="bolha-aluno">O que cai na prova 2?</p>
        <div className="qa-resposta"><Milton tamanho={32} seguir={false} ia /><p className="t-pequeno forte">AVL, heaps e hash. Vale 35% da nota e costuma seguir as listas 4 e 5.</p></div>
        <div className="chips"><Chip className="chip-contorno">Plano de ensino<span className="sep"> </span>p. 3</Chip><Chip className="chip-contorno">Listas 4 e 5</Chip></div>
      </section>
      <div className="espaco-flex" />
      <div className="disc-pergunte">
        <CaixaMilton milton placeholder="Pergunte sobre a disciplina…" aoEnviar={perguntar} aoFalar={() => irPara('milton/ouvindo')} />
      </div>
    </div>
  );
}
