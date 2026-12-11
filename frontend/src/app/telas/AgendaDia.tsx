/* (11/12) "Sua semana" no jeito do Google Agenda: um dia por vez, setas (ou deslizar) para o
   próximo, e o dia em cartões na ordem da hora: sair de casa, aulas, o que o guia sugere nos vãos
   (café, almoço, estudo, evento, jantar) com "Aceitar" ou "Agora não", e a volta pra casa.
   A lógica fica em app/agenda.ts; aqui só os dados do dia e a tela. */
import {useEffect, useMemo, useRef, useState} from 'react';
import {CHAVES, ler, useGuardado} from '../armazem.ts';
import {DIAS_LONGOS, type AulaGrade} from '../grade.ts';
import {abrirNoMapa} from '../navegacao.ts';
import {comoVem, lerCasa} from '../casa.ts';
import {pratoQueCurte} from '../gostos.ts';
import {listarEventos} from '../conta.ts';
import {salasVazias} from '../ilha/lugares.ts';
import {urlFigma} from '../../ui/figma-urls.ts';
import {CHAVE_AGENDA, hora, montarAgenda, type ItemAgenda, type RefeicaoDoDia, type Respostas, type SalaLivre} from '../agenda.ts';
import type {PerfilRu} from './Ru.tsx';

const ZONA = 'America/Sao_Paulo';
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const CURTO = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const iso = (d: Date) => d.toLocaleDateString('sv-SE', {timeZone: ZONA});
const somar = (data: string, n: number) => { const d = new Date(`${data}T12:00:00`); d.setDate(d.getDate() + n); return iso(d); };
const diaDe = (data: string) => new Date(`${data}T12:00:00`).getDay();
const ico = (n: string) => urlFigma(`glifos/${n}`) || urlFigma(n);

/** Hoje, ou a segunda seguinte no domingo. */
function primeiroDia(): string {
  const hoje = iso(new Date());
  return diaDe(hoje) === 0 ? somar(hoje, 1) : hoje;
}
/** Próximo dia com aula ou sábado/segunda, pulando domingo. */
const passo = (data: string, n: number) => { let d = somar(data, n); if (diaDe(d) === 0) d = somar(d, n); return d; };

interface Cardapio {refeicoes?: {id: string; nome: string; inicio: string; fim: string; servida: boolean}[]; cardapio?: {itens?: {nome: string; categoria?: string; tags?: string[]}[]}}

/** Refeições do dia com o prato que a pessoa curte (ou o principal da dieta dela). */
async function refeicoesDoDia(data: string): Promise<RefeicaoDoDia[]> {
  const perfil = ler<PerfilRu | null>(CHAVES.ru, null);
  const ids = ['desjejum', 'almoco', 'jantar'] as const;
  const r = await Promise.all(ids.map((id) => fetch(`/api/ru/cardapio?data=${data}&refeicao=${id}`).then((x) => (x.ok ? x.json() as Promise<Cardapio> : null)).catch(() => null)));
  const base = r.find((x) => x?.refeicoes)?.refeicoes || [];
  return ids.flatMap((id, i) => {
    const info = base.find((b) => b.id === id);
    if (!info) return [];
    const itens = r[i]?.cardapio?.itens || [];
    const curte = pratoQueCurte(itens, perfil);
    const semCarne = perfil && perfil.dieta !== 'tudo';
    const principal = itens.find((x) => x.categoria === (semCarne ? 'vegetariano' : 'principal'))?.nome;
    return [{id, nome: info.nome, inicio: info.inicio, fim: info.fim, servida: info.servida, prato: curte?.nome || principal || null}];
  });
}

function Cartao({it, resposta, responder, abrirAula, faltas}: {it: ItemAgenda; resposta?: 'sim' | 'nao'; responder: (r: 'sim' | 'nao' | null) => void;
  abrirAula: (id: string) => void; faltas?: {texto: string; nivel: string} | null}) {
  if (it.tipo === 'casa' || it.tipo === 'volta') {
    return (
      <div className="ag-cartao ag-cartao--trajeto">
        <img src={ico('badges/onibus')} alt="" width={24} height={24} />
        <span><strong>{it.titulo}</strong><small>{it.sub}</small></span>
      </div>
    );
  }
  if (it.tipo === 'aula') {
    return (
      <button type="button" className="ag-cartao ag-cartao--aula" onClick={() => it.ref && abrirAula(it.ref)}>
        <strong>{it.titulo}</strong>
        <small>{hora(it.ini)} às {hora(it.fim!)} · {it.sub}</small>
        {faltas && <small className={`faltas-linha faltas-linha--${faltas.nivel}`}>{faltas.texto}</small>}
      </button>
    );
  }
  if (resposta === 'nao') {
    return (
      <div className="ag-cartao ag-cartao--recusada">
        <span>{it.titulo}</span>
        <button type="button" className="link-acao" onClick={() => responder(null)}>Desfazer</button>
      </div>
    );
  }
  const icone = it.sugestao === 'evento' ? 'badges/evento' : it.sugestao === 'estudo' ? 'sistema/grade' : 'badges/ru';
  return (
    <div className={`ag-cartao ag-cartao--sugestao${resposta === 'sim' ? ' ag-cartao--aceita' : ''}`}>
      <div className="ag-sug-cab">
        <img src={ico(resposta === 'sim' ? icone : 'abas/milton-ativo')} alt="" width={20} height={20} />
        <span>{resposta === 'sim' ? 'Combinado' : 'Sugestão'}</span>
      </div>
      <strong>{it.titulo}</strong>
      <small>{it.fim ? `${hora(it.ini)} às ${hora(it.fim)} · ` : ''}{it.sub}</small>
      {resposta === 'sim' ? (
        <div className="ag-acoes">
          {it.lugar && <button type="button" className="ag-botao ag-botao--leve" onClick={() => abrirNoMapa(`#rota=|${it.lugar}`)}>Como chegar</button>}
          <button type="button" className="link-acao" onClick={() => responder(null)}>Desfazer</button>
        </div>
      ) : (
        <div className="ag-acoes">
          <button type="button" className="ag-botao" onClick={() => responder('sim')}>Aceitar</button>
          <button type="button" className="ag-botao ag-botao--leve" onClick={() => responder('nao')}>Agora não</button>
        </div>
      )}
    </div>
  );
}

export function AgendaDia({grade, alertas, abrirAula, faltasDe}: {grade: AulaGrade[]; alertas: Map<number, {textos: string[]}>;
  abrirAula: (id: string) => void; faltasDe: (a: AulaGrade) => {texto: string; nivel: string} | null}) {
  const [data, setData] = useState(primeiroDia);
  const [respostasTodas, setRespostas] = useGuardado<Respostas>(CHAVE_AGENDA, {});
  const [vou, setVou] = useGuardado<string[]>(CHAVES.eventosVou, []);
  const [extra, setExtra] = useState<{data: string; refeicoes: RefeicaoDoDia[]; eventos: {id: string; titulo: string; ini: number; local: string}[]; livres: Record<string, SalaLivre[]>} | null>(null);
  const dia = diaDe(data);
  const aulas = useMemo(() => grade.filter((a) => a.dias.includes(dia)).map((a) => ({id: a.id, nome: a.nome, inicio: a.inicio, fim: a.fim, local: a.local, predio: a.predio, sala: a.sala})), [grade, dia]);

  useEffect(() => {
    let vivo = true;
    setExtra(null);
    void (async () => {
      const ordenadas = [...aulas].sort((a, b) => a.inicio.localeCompare(b.inicio));
      const vaos = ordenadas.slice(1).map((a, i) => [ordenadas[i].fim, a.inicio] as const)
        .map(([f, i]) => [Number(f.slice(0, 2)) * 60 + Number(f.slice(3)), Number(i.slice(0, 2)) * 60 + Number(i.slice(3))] as const).filter(([a, b]) => b - a >= 60);
      const [refeicoes, evs, ...vazias] = await Promise.all([
        refeicoesDoDia(data).catch(() => []), listarEventos().catch(() => []),
        ...vaos.map(([a, b]) => salasVazias(data, a, b).catch(() => null)),
      ]);
      const livres: Record<string, SalaLivre[]> = {};
      vaos.forEach(([a, b], i) => { livres[`${a}-${b}`] = (vazias[i] || []).map((s) => ({nome: s.nome, ate: s.ate, lugar: s.lugar ? `${s.lugar.predio}/${s.lugar.sala}` : undefined})); });
      const eventos = evs.filter((e) => new Date(e.inicio).toLocaleDateString('sv-SE', {timeZone: ZONA}) === data).map((e) => {
        const [h, m] = new Date(e.inicio).toLocaleTimeString('pt-BR', {timeZone: ZONA, hour: '2-digit', minute: '2-digit', hour12: false}).split(':').map(Number);
        return {id: e.id, titulo: e.titulo, ini: h * 60 + m, local: (e.local || '').split(',')[0]};
      });
      if (vivo) setExtra({data, refeicoes, eventos, livres});
    })();
    return () => { vivo = false; };
  }, [data, aulas]);

  const respostas = respostasTodas[data] || {};
  const casa = lerCasa();
  const perfil = ler<PerfilRu | null>(CHAVES.ru, null);
  const itens = extra && extra.data === data ? montarAgenda({
    aulas, casa: casa ? {minutos: casa.minutos, como: comoVem(casa).replace(/^./, (c) => c.toUpperCase())} : null,
    refeicoes: extra.refeicoes, querRefeicoes: perfil?.feito ? perfil.refeicoes : undefined, eventos: extra.eventos,
    livres: (a, b) => Object.entries(extra.livres).find(([k]) => { const [x, y] = k.split('-').map(Number); return x <= a && y >= b - 10; })?.[1] || [],
    respostas,
  }) : null;

  const responder = (it: ItemAgenda, r: 'sim' | 'nao' | null) => {
    const doDia = {...respostas};
    if (r) doDia[it.id] = r; else delete doDia[it.id];
    setRespostas({...respostasTodas, [data]: doDia});
    // evento aceito entra no "vou" (lembrete e Eventos)
    if (it.sugestao === 'evento' && it.ref) setVou(r === 'sim' ? [...new Set([...vou, it.ref])] : vou.filter((x) => x !== it.ref));
  };

  // deslizar para o lado troca o dia
  const toque = useRef<{x: number; y: number} | null>(null);
  const semana = Array.from({length: 6}, (_, i) => somar(data, i + 1 - (dia || 7)));
  const d = new Date(`${data}T12:00:00`);
  const hoje = iso(new Date());
  return (
    <section className="ag" aria-label="Agenda do dia"
      onPointerDown={(e) => { toque.current = {x: e.clientX, y: e.clientY}; }}
      onPointerUp={(e) => {
        const t = toque.current; toque.current = null;
        if (t && Math.abs(e.clientX - t.x) > 70 && Math.abs(e.clientY - t.y) < 40) setData(passo(data, e.clientX < t.x ? 1 : -1));
      }}>
      <div className="ag-nav">
        <button type="button" className="ag-seta" aria-label="Dia anterior" onClick={() => setData(passo(data, -1))}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <div className="ag-titulo" aria-live="polite">
          <strong>{data === hoje ? 'Hoje' : data === somar(hoje, 1) ? 'Amanhã' : DIAS_LONGOS[dia].replace(/^./, (c) => c.toUpperCase())}</strong>
          <small>{DIAS_LONGOS[dia].replace(/^./, (c) => c.toUpperCase())}, {d.getDate()} de {MESES[d.getMonth()]}</small>
        </div>
        <button type="button" className="ag-seta" aria-label="Próximo dia" onClick={() => setData(passo(data, 1))}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
        </button>
      </div>
      <div className="ag-tira" role="tablist" aria-label="Dias da semana">
        {semana.map((x) => {
          const n = diaDe(x);
          const tem = grade.some((a) => a.dias.includes(n));
          return (
            <button key={x} type="button" role="tab" aria-selected={x === data} className={`ag-pilula${x === data ? ' ag-pilula--ativa' : ''}${x === hoje ? ' ag-pilula--hoje' : ''}`} onClick={() => setData(x)}>
              <span>{CURTO[n]}</span><b>{new Date(`${x}T12:00:00`).getDate()}</b><i aria-hidden="true" className={tem ? 'tem' : ''} />
            </button>
          );
        })}
      </div>

      {alertas.get(dia)?.textos.map((t) => <p key={t} className="ag-alerta">{t}</p>)}

      {!itens ? <p className="ag-vazio">Montando o seu dia…</p>
        : !itens.length ? <p className="ag-vazio">Nada marcado neste dia.</p>
          : (
            <ol className="ag-linha">
              {itens.map((it) => {
                const aula = it.tipo === 'aula' ? grade.find((a) => a.id === it.ref) : undefined;
                return (
                  <li key={it.id} className={`ag-item ag-item--${it.tipo}`}>
                    <time>{hora(it.ini)}</time>
                    <Cartao it={it} resposta={respostas[it.id]} responder={(r) => responder(it, r)} abrirAula={abrirAula} faltas={aula ? faltasDe(aula) : null} />
                  </li>
                );
              })}
            </ol>
          )}
    </section>
  );
}
