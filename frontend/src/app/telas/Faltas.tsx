/* Perfil > Contagem de faltas (08/12): configura o contador que a Ilha do Dia alimenta depois da
   aula ("fui" / "faltei"). Por disciplina da grade: quantas faltas já tem (dá para acertar à mão
   com − e +, para quem começou a usar o app no meio do semestre), quantas ainda cabem nos 25% da
   UnB e quantos encontros o semestre tem (estimado pelos dias da aula; dá para corrigir quando
   houver feriado ou reposição). Liga/desliga a pergunta depois da aula. Tudo fica no aparelho. */
import {useEffect, useState} from 'react';
import {BotaoRedondo, Milton} from '../../ui/componentes.tsx';
import {irPara, voltar} from '../navegacao.ts';
import {useGuardado} from '../armazem.ts';
import {lerGrade, type AulaGrade} from '../grade.ts';
import {CHAVE_FALTAS, chaveDaAula, encontros, projecao, type RegistroFaltas} from '../faltas.ts';
import {carregarOferta} from '../salas_livres.ts';

export const CHAVE_FALTAS_AJUSTE = 'fcte-faltas-ajuste';     // {[aula]: total de encontros corrigido}
export const CHAVE_FALTAS_PERGUNTAR = 'fcte-faltas-perguntar'; // pergunta "fui/faltei" na Ilha

/** Período 2026.2 da UnB, se a oferta não responder (estimativa). */
const PERIODO_PADRAO: [string, string] = ['2026-08-17', '2026-12-19'];

const NIVEL_TEXTO = {ok: 'Tranquilo', atencao: 'Atenção', risco: 'No limite', estourou: 'Passou do limite'} as const;

export function Faltas() {
  const [registro, setRegistro] = useGuardado<RegistroFaltas>(CHAVE_FALTAS, {});
  const [ajuste, setAjuste] = useGuardado<Record<string, number>>(CHAVE_FALTAS_AJUSTE, {});
  const [perguntar, setPerguntar] = useGuardado(CHAVE_FALTAS_PERGUNTAR, true);
  const [periodo, setPeriodo] = useState<[string, string]>(PERIODO_PADRAO);
  useEffect(() => { void carregarOferta().then((o) => { if (o?.periodo) setPeriodo(o.periodo); }).catch(() => undefined); }, []);
  // uma linha por disciplina (a grade guarda uma aula por horário)
  const aulas: (AulaGrade & {diasTodos: number[]})[] = [];
  for (const a of lerGrade()) {
    const k = chaveDaAula(a), ja = aulas.find((x) => chaveDaAula(x) === k);
    if (ja) ja.diasTodos = [...new Set([...ja.diasTodos, ...a.dias])];
    else aulas.push({...a, diasTodos: [...a.dias]});
  }
  const mudar = (a: AulaGrade, delta: number) => {
    const k = chaveDaAula(a);
    const r = registro[k] || {faltas: [], presencas: []};
    const faltas = delta > 0 ? [...r.faltas, `manual-${Date.now()}`] : (() => {
      // tira primeiro as marcadas à mão, depois a mais recente
      const i = r.faltas.findLastIndex((x) => x.startsWith('manual-'));
      return r.faltas.filter((_, j) => j !== (i >= 0 ? i : r.faltas.length - 1));
    })();
    setRegistro({...registro, [k]: {...r, faltas}});
  };
  const mudarTotal = (a: AulaGrade, total: number) => setAjuste({...ajuste, [chaveDaAula(a)]: Math.max(1, Math.min(200, total))});
  return (
    <div className="pagina pagina--perfil">
      <header className="topo">
        <BotaoRedondo icone="acoes/voltar" rotulo="Voltar" tamanho={40} onClick={() => voltar('perfil')} />
        <div className="topo-texto"><h1 className="titulo-perfil">Contagem de faltas</h1><p>Limite da UnB: 25% dos encontros</p></div>
      </header>

      <div className="grupo-lista">
        <label className="item-perfil">
          <span className="linha-texto"><strong>Perguntar depois da aula</strong><small>Um toque: "fui" ou "faltei". É assim que a conta anda sozinha.</small></span>
          <input type="checkbox" role="switch" className="chave" checked={perguntar} onChange={(e) => setPerguntar(e.target.checked)} />
        </label>
      </div>

      {!aulas.length && (
        <div className="dica"><Milton tamanho={32} seguir={false} />
          <p>Sem aulas na grade ainda. <button type="button" className="link-acao" onClick={() => irPara('grade/semana')}>Montar a grade</button> e eu conto as faltas de cada disciplina.</p>
        </div>
      )}

      <ul className="faltas-lista" aria-label="Faltas por disciplina">
        {aulas.map((a) => {
          const k = chaveDaAula(a);
          const r = registro[k] || {faltas: [], presencas: []};
          const total = ajuste[k] || encontros(a.diasTodos, periodo);
          const limite = Math.floor(total * .25);
          const restam = limite - r.faltas.length;
          const nivel = restam < 0 ? 'estourou' : restam <= 1 ? 'risco' : r.faltas.length * 2 >= limite ? 'atencao' : 'ok';
          const pct = limite ? Math.min(100, Math.round(r.faltas.length / limite * 100)) : 0;
          const hojeIso = new Date().toLocaleDateString('sv-SE');
          const prev = projecao(registro, {...a, dias: a.diasTodos}, periodo, hojeIso);
          return (
            <li key={k} className={`cartao faltas-item faltas-item--${nivel}`}>
              <div className="faltas-cab">
                <strong>{a.nome}</strong>
                <span className={`faltas-selo faltas-selo--${nivel}`}>{NIVEL_TEXTO[nivel]}</span>
              </div>
              <div className="faltas-barra" role="meter" aria-valuemin={0} aria-valuemax={limite} aria-valuenow={r.faltas.length} aria-label={`${r.faltas.length} de ${limite} faltas`}>
                <i style={{width: `${pct}%`}} />
              </div>
              <div className="faltas-linha">
                <span className="faltas-conta">
                  <button type="button" className="faltas-btn" onClick={() => mudar(a, -1)} disabled={!r.faltas.length} aria-label={`Tirar uma falta de ${a.nome}`}>−</button>
                  <span aria-live="polite"><b>{r.faltas.length}</b> de {limite} faltas</span>
                  <button type="button" className="faltas-btn" onClick={() => mudar(a, 1)} aria-label={`Somar uma falta em ${a.nome}`}>+</button>
                </span>
                <small>{restam >= 0 ? `ainda cabem ${restam}` : `${-restam} a mais`}</small>
              </div>
              {prev && <p className={`faltas-previsao${prev.estoura ? ' faltas-previsao--alerta' : ''}`}>{prev.texto}</p>}
              <label className="faltas-total">
                <small>Encontros no semestre</small>
                <input type="number" inputMode="numeric" min={1} max={200} value={total} onChange={(e) => mudarTotal(a, Number(e.target.value) || 1)} aria-label={`Encontros no semestre de ${a.nome}`} />
              </label>
            </li>
          );
        })}
      </ul>
      {aulas.length > 0 && <p className="fonte">Os encontros são estimados pelos dias da aula entre {periodo[0].split('-').reverse().join('/')} e {periodo[1].split('-').reverse().join('/')}, sem descontar feriados: corrija se o professor disser outro número. Fica só neste aparelho.</p>}
    </div>
  );
}
