/* Perfil > Contagem de faltas (08/12): configura o contador que a Ilha do Dia alimenta depois da
   aula ("fui" / "faltei"). Por disciplina da grade: quantas faltas já tem (dá para acertar à mão
   com − e +, para quem começou a usar o app no meio do semestre), quantas ainda cabem nos 25% da
   UnB e quantos encontros o semestre tem (estimado pelos dias da aula; dá para corrigir quando
   houver feriado ou reposição). Liga/desliga a pergunta depois da aula. Tudo fica no aparelho. */
import {useEffect, useState} from 'react';
import {irPara, voltar} from '../navegacao.ts';
import {useGuardado} from '../useGuardado.ts';
import {lerGrade, type AulaGrade} from '../grade.ts';
import {CHAVE_FALTAS, chaveDaAula, encontros, projecao, type RegistroFaltas} from '../faltas.ts';
import {carregarOferta} from '../salas_livres.ts';
import {Aviso, BarraDeProgresso, CabecalhoDeCartao, Cartao, Contador, Etiqueta, Interruptor, Linha, Lista, Tela, Texto, Topo,
  type TomBarra, type TomEtiqueta} from '../../ui/index.ts';

export const CHAVE_FALTAS_AJUSTE = 'fcte-faltas-ajuste';     // {[aula]: total de encontros corrigido}
export const CHAVE_FALTAS_PERGUNTAR = 'fcte-faltas-perguntar'; // pergunta "fui/faltei" na Ilha

/** Período 2026.2 da UnB, se a oferta não responder (estimativa). */
const PERIODO_PADRAO: [string, string] = ['2026-08-17', '2026-12-19'];

type Nivel = 'ok' | 'atencao' | 'risco' | 'estourou';
const NIVEL: Record<Nivel, {texto: string; tom: TomEtiqueta & TomBarra}> = {
  ok: {texto: 'Tranquilo', tom: 'sucesso'},
  atencao: {texto: 'Atenção', tom: 'alerta'},
  risco: {texto: 'No limite', tom: 'perigo'},
  estourou: {texto: 'Passou do limite', tom: 'perigo'},
};

const dataBr = (iso: string) => iso.split('-').reverse().join('/');

/** Uma disciplina por cartão (a grade guarda uma aula por horário). */
function disciplinas(): (AulaGrade & {diasTodos: number[]})[] {
  const aulas: (AulaGrade & {diasTodos: number[]})[] = [];
  for (const a of lerGrade()) {
    const k = chaveDaAula(a), ja = aulas.find((x) => chaveDaAula(x) === k);
    if (ja) ja.diasTodos = [...new Set([...ja.diasTodos, ...a.dias])];
    else aulas.push({...a, diasTodos: [...a.dias]});
  }
  return aulas;
}

export function Faltas() {
  const [registro, setRegistro] = useGuardado<RegistroFaltas>(CHAVE_FALTAS, {});
  const [ajuste, setAjuste] = useGuardado<Record<string, number>>(CHAVE_FALTAS_AJUSTE, {});
  const [perguntar, setPerguntar] = useGuardado(CHAVE_FALTAS_PERGUNTAR, true);
  const [periodo, setPeriodo] = useState<[string, string]>(PERIODO_PADRAO);
  useEffect(() => { void carregarOferta().then((o) => { if (o?.periodo) setPeriodo(o.periodo); }).catch(() => undefined); }, []);
  const aulas = disciplinas();
  const hoje = new Date().toLocaleDateString('sv-SE');

  const mudarFaltas = (a: AulaGrade, delta: number) => {
    const k = chaveDaAula(a);
    const r = registro[k] || {faltas: [], presencas: []};
    // tira primeiro as marcadas à mão, depois a mais recente
    const i = r.faltas.findLastIndex((x) => x.startsWith('manual-'));
    const faltas = delta > 0 ? [...r.faltas, `manual-${Date.now()}`] : r.faltas.filter((_, j) => j !== (i >= 0 ? i : r.faltas.length - 1));
    setRegistro({...registro, [k]: {...r, faltas}});
  };
  const mudarTotal = (a: AulaGrade, total: number) => setAjuste({...ajuste, [chaveDaAula(a)]: Math.max(1, Math.min(200, total))});

  return (
    <Tela topo={<Topo titulo="Contagem de faltas" subtitulo="Limite da UnB: 25% dos encontros" aoVoltar={() => voltar('perfil')} />}>
      <Lista variante="agrupada">
        <Linha rotulo titulo="Perguntar depois da aula" texto={'Um toque: "fui" ou "faltei". É assim que a conta anda sozinha.'}
          direita={<Interruptor ligado={perguntar} aoMudar={setPerguntar} />} />
      </Lista>

      {!aulas.length && (
        <Aviso milton acao={{rotulo: 'Montar a grade', onClick: () => irPara('grade/semana')}}>Sem aulas na grade ainda. Monte a grade e eu conto as faltas de cada disciplina.</Aviso>
      )}

      <Lista rotulo="Faltas por disciplina">
        {aulas.map((a) => {
          const k = chaveDaAula(a);
          const r = registro[k] || {faltas: [], presencas: []};
          const total = ajuste[k] || encontros(a.diasTodos, periodo);
          const limite = Math.floor(total * .25);
          const n = r.faltas.length;
          const restam = limite - n;
          const nivel: Nivel = restam < 0 ? 'estourou' : restam <= 1 ? 'risco' : n * 2 >= limite ? 'atencao' : 'ok';
          const prev = projecao(registro, {...a, dias: a.diasTodos}, periodo, hoje);
          return (
            <Cartao key={k}>
              <CabecalhoDeCartao titulo={a.nome} legenda={restam >= 0 ? `Ainda cabem ${restam}` : `${-restam} a mais`}
                direita={<Etiqueta tom={NIVEL[nivel].tom} tamanho="p">{NIVEL[nivel].texto}</Etiqueta>} />
              <BarraDeProgresso tom={NIVEL[nivel].tom} espessura="grossa" valor={n} max={limite} rotulo={`${n} de ${limite} faltas`} />
              <Contador rotulo="Faltas" valor={n} min={0} max={Math.max(limite, n) + 50}
                formatar={(v) => `${v} de ${limite}`} aoMudar={(v) => mudarFaltas(a, v - n)} />
              {prev && <Texto tipo="apoio" tom={prev.estoura ? 'alerta' : 'secundario'}>{prev.texto}</Texto>}
              <Contador rotulo="Encontros no semestre" valor={total} min={1} max={200} aoMudar={(v) => mudarTotal(a, v)} />
            </Cartao>
          );
        })}
      </Lista>
      {aulas.length > 0 && (
        <Texto tipo="legenda">Os encontros são estimados pelos dias da aula entre {dataBr(periodo[0])} e {dataBr(periodo[1])}, sem descontar feriados: corrija se o professor disser outro número. Fica só neste aparelho.</Texto>
      )}
    </Tela>
  );
}
