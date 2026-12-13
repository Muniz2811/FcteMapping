/* "O que eu pego semestre que vem?" na conversa: a grade proposta (campus/grade_sugerida.ts) num cartão com a
   semana em réguas, uma linha por disciplina com o porquê, e o detalhe dela ao tocar (todos os motivos, a turma e
   as turmas que dá para trocar sem choque). Ações: salvar como a grade do próximo semestre e ver no fluxo. */
import {useState} from 'react';
import {irPara} from '../../app/navegacao.ts';
import {useGuardado} from '../../app/useGuardado.ts';
import {CHAVES} from '../../shared/armazem.ts';
import {DIAS} from '../../shared/tempo.ts';
import {plural} from '../../shared/texto.ts';
import {Acoes, Botao, CabecalhoDeCartao, Cartao, Chip, Chips, Expansivel, Linha, Lista, Texto, type TomEtiqueta} from '../../ui/index.ts';
import {horarioDaTurma, outrasTurmas, trocarTurma, type EscolhaDaGrade, type GradeSugerida as Grade} from '../grade_sugerida.ts';
import {salvarProximaGrade, type PropostaDoSemestre} from '../proximo_semestre.ts';
import {fechar} from './conversa.ts';
import {Regua, type FaixaDaRegua} from './Regua.tsx';

/** As aulas de cada dia como faixas, com o vão entre elas (mais de 20 min) marcado. */
function Semana({g}: {g: Grade}) {
  const encontros = g.escolhas.flatMap((x) => x.turma.encontros);
  if (!encontros.length) return null;
  const ini = Math.min(...encontros.map((e) => e[1])) - 30, fim = Math.max(...encontros.map((e) => e[2])) + 30;
  return (
    <div className="chat-semana" role="img" aria-label={`Semana com aula em ${g.dias.map((d) => DIAS[d]).join(', ')}`}>
      {g.dias.map((d) => {
        const aulas = encontros.filter((e) => e[0] === d).sort((a, b) => a[1] - b[1]);
        const faixas: FaixaDaRegua[] = aulas.flatMap((e, i) => {
          const vao = i ? e[1] - aulas[i - 1][2] : 0;
          return [...(vao > 20 ? [{tipo: 'buraco' as const, ini: aulas[i - 1][2], fim: e[1]}] : []), {tipo: 'aula' as const, ini: e[1], fim: e[2]}];
        });
        return [<Texto key={`d${d}`} tipo="legenda" como="span">{DIAS[d]}</Texto>, <Regua key={`r${d}`} faixas={faixas} ini={ini} fim={fim} />];
      })}
    </div>
  );
}

/** O selo curto da linha: o critério que mais pesou. */
function selo(x: EscolhaDaGrade): {texto: string; tom: TomEtiqueta} {
  if (x.incerta) return {texto: 'Confira no SIGAA', tom: 'alerta'};
  const m = x.motivos[0] || '';
  if (/gargalo/i.test(x.motivos.join(' '))) return {texto: 'Gargalo', tom: 'acao'};
  if (/caminho crítico/i.test(x.motivos.join(' '))) return {texto: 'Caminho crítico', tom: 'acao'};
  if (/^Destrava/.test(m)) return {texto: 'Destrava outras', tom: 'acao'};
  if (/Co-requisito/.test(m)) return {texto: 'Vai junto', tom: 'sutil'};
  return {texto: x.semestre ? `${x.semestre}º semestre` : 'Cabe na semana', tom: 'sutil'};
}

function Detalhe({x, proposta, aoTrocar}: {x: EscolhaDaGrade; proposta: PropostaDoSemestre; aoTrocar: (turma: string) => void}) {
  const turmas = outrasTurmas(proposta.entrada, proposta.grade, x.codigo);
  return (
    <div className="chat-grupo">
      <Texto tipo="corpo-forte">{x.nome}</Texto>
      <div className="chat-texto"><ul>{[...x.motivos, x.porQueTurma].map((m) => <li key={m}>{m}.</li>)}</ul></div>
      {x.turma.docentes?.length ? <Texto tipo="legenda">{`Docente na oferta atual: ${x.turma.docentes.join(', ')}`}</Texto> : null}
      {turmas.length > 1 && (
        <Chips rotulo={`Trocar a turma de ${x.nome}`}>
          {turmas.map((t) => <Chip key={t.turma} ativo={t.turma === x.turma.turma} onClick={() => aoTrocar(t.turma)}>{`Turma ${t.turma}, ${horarioDaTurma(t)}`}</Chip>)}
        </Chips>
      )}
    </div>
  );
}

export function GradeSugerida({proposta, aoMudar}: {proposta: PropostaDoSemestre; aoMudar: (p: PropostaDoSemestre) => void}) {
  const g = proposta.grade;
  const [aberta, setAberta] = useState<string | null>(null);
  const [salva] = useGuardado<{semestre: string; salva_em: string} | null>(CHAVES.gradeProxima, null);
  const [salvouAgora, setSalvouAgora] = useState(false);
  const deFora = [...g.deFora, ...g.semTurma];
  if (!g.escolhas.length) return null;
  const trocar = (codigo: string, turma: string) => { setSalvouAgora(false); aoMudar({...proposta, grade: trocarTurma(proposta.entrada, g, codigo, turma)}); };
  const aberto = g.escolhas.find((x) => x.codigo === aberta);
  return (
    <Cartao variante="sutil" acoes={<Acoes>
      <Botao tamanho="sm" icone="sistema/grade" disabled={salvouAgora}
        onClick={() => { salvarProximaGrade(proposta.semestre, g); setSalvouAgora(true); }}>{salvouAgora ? `Salva para ${proposta.semestre}` : `Salvar para ${proposta.semestre}`}</Botao>
      <Botao tipo="secundario" tamanho="sm" onClick={() => { fechar(); irPara('fluxo'); }}>Ver no fluxo</Botao>
    </Acoes>}>
      <CabecalhoDeCartao titulo={`${plural(g.escolhas.length, 'disciplina', 'disciplinas')}, ${g.creditos} créditos`}
        legenda={`${proposta.semestre}, se você passar em tudo que cursa agora`} />
      <Semana g={g} />
      <Lista variante="embutida" rotulo="Disciplinas da grade proposta">
        {g.escolhas.map((x) => {
          const s = selo(x);
          return <Linha key={x.codigo} titulo={x.nome} texto={x.motivos[0]} selo={s.texto} tomSelo={s.tom} atual={x.codigo === aberta}
            valor={x.turma.salas.join('/') || undefined} seta onClick={() => setAberta(x.codigo === aberta ? null : x.codigo)} />;
        })}
      </Lista>
      {aberto && <Detalhe x={aberto} proposta={proposta} aoTrocar={(t) => trocar(aberto.codigo, t)} />}
      {deFora.length > 0 && (
        <Expansivel variante="link" chave={`Liberadas que ficaram de fora (${deFora.length})`}>
          <Lista variante="embutida">{deFora.map((d) => <Linha key={d.codigo} titulo={d.nome} texto={d.motivo} />)}</Lista>
        </Expansivel>
      )}
      <Texto tipo="legenda">
        {`Turmas e horários da oferta de ${proposta.oferta.periodo || 'agora'}: a de ${proposta.semestre} pode mudar, confira no SIGAA na matrícula.`}
        {salva && !salvouAgora ? ` Você já salvou uma grade para ${salva.semestre}; salvar de novo troca ela.` : ''}
      </Texto>
    </Cartao>
  );
}
