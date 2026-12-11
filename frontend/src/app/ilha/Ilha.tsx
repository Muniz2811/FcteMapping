/* Ilha do Dia: a pílula acima da barra de abas que acompanha o dia (próxima aula, hora de sair,
   buraco, fim). Tocar abre o painel com a régua do dia (arrastar toca o dia na maquete do mapa),
   os buracos com lugares para "plantar", as salas vazias agora e o "foi na aula?".

   Quando aparece (decisão de 07/12): só quando há um dia para acompanhar. Depois do "como vai
   ser meu dia?" no chat, até o fim daquele dia; e sozinha nos dias de aula, de 2h30 antes da
   primeira aula até 1h30 depois da última. Some com o chat aberto, na navegação, na busca e nas
   telas de fluxo; "Tirar da tela" esconde até o dia seguinte. */
import {useEffect, useMemo, useRef, useState, type PointerEvent as PE} from 'react';
import {duracao, hm, min, type Bloco, type Lugar, type PlanoDia, type Sugestao} from '../dia.ts';
import {estadoAgora, type Agora} from '../ilha_agora.ts';
import {CHAVE_FALTAS, marcado, marcar, projecao, situacao, textoSituacao, type RegistroFaltas} from '../faltas.ts';
import {carregarOferta} from '../salas_livres.ts';
import {lerGrade} from '../grade.ts';
import {ler, gravar} from '../armazem.ts';
import {irPara, telaAtual} from '../navegacao.ts';
import {dispensadaHoje, dispensar, escolher, fixarDia, hojeIso, horaDaRegua, lerIlha, ligarMaquete, minutoAgora, type DiaFixado} from './estado.ts';
import {salasVazias, type SalaVazia} from './lugares.ts';
import {Icone} from '../../ui/Icone.tsx';
import './ilha.css';

export const ICONE_SUGESTAO: Record<Sugestao['tipo'], string> = {ru: 'badges/ru', estudo: 'predios/ensino', sala: 'badges/aula', lanche: 'predios/restaurante', descanso: 'clima/sol', evento: 'badges/evento'};

function usarAgora(): Date {
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 30000);
    const v = () => { if (!document.hidden) setAgora(new Date()); };
    document.addEventListener('visibilitychange', v);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', v); };
  }, []);
  return agora;
}

function usarFixado(): DiaFixado | null {
  const [f, setF] = useState(() => lerIlha());
  useEffect(() => {
    const ler = () => setF(lerIlha());
    addEventListener('ilha-dia', ler);
    return () => removeEventListener('ilha-dia', ler);
  }, []);
  return f;
}

/** Monta o dia de hoje sozinho quando há aula e nenhum dia fixado (a grade fica no aparelho). */
function usarDiaAutomatico(fixado: DiaFixado | null, agora: Date) {
  const tentou = useRef('');
  useEffect(() => {
    const hoje = hojeIso(agora);
    if (fixado || dispensadaHoje() || tentou.current === hoje) return;
    const aulas = lerGrade().filter((a) => a.dias.includes(agora.getDay()) && a.inicio);
    if (!aulas.length) return;
    const m = minutoAgora(agora);
    const ini = Math.min(...aulas.map((a) => min(a.inicio))), fim = Math.max(...aulas.map((a) => min(a.fim || a.inicio) + 110 * Number(!a.fim)));
    if (m < ini - 150 || m > fim + 90) return;
    tentou.current = hoje;
    void import('../../campus/dia_chat.ts')
      .then((d) => d.prepararDia({data: hoje, rotulo: 'hoje', dia: agora.getDay()}))
      .then((p) => fixarDia(p, true))
      .catch(() => { /* sem dia automático */ });
  }, [fixado, agora]);
}

function Anel({fase, progresso}: {fase: string; progresso: number}) {
  const r = 13, c = 2 * Math.PI * r;
  return (
    <svg className="ilha-anel" viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r={r} className="ilha-anel-fundo" />
      <circle cx="16" cy="16" r={r} className="ilha-anel-cheio" strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0, Math.min(1, progresso)))} />
      <circle cx="16" cy="16" r="4.5" className={`ilha-anel-miolo ilha-anel-miolo--${fase}`} />
    </svg>
  );
}

/* ---------------------------------------------------------------- régua do dia */

type Faixa = {tipo: 'aula' | 'livre' | 'andar'; ini: number; fim: number; rotulo: string};
function faixasDe(plano: PlanoDia): Faixa[] {
  const f: Faixa[] = [];
  for (const b of plano.blocos) {
    if (b.tipo === 'aula') f.push({tipo: 'aula', ini: min(b.inicio), fim: min(b.fim), rotulo: b.nome});
    if (b.tipo === 'buraco') f.push({tipo: 'livre', ini: min(b.inicio), fim: min(b.fim), rotulo: `Livre, ${duracao(b.minutos)}`});
  }
  return f;
}

function Regua({plano, minuto, aoMudar, tocando, aoTocar}: {plano: PlanoDia; minuto: number; aoMudar: (m: number) => void; tocando: boolean; aoTocar: () => void}) {
  const faixas = useMemo(() => faixasDe(plano), [plano]);
  const ini = Math.floor(((faixas[0]?.ini ?? 480) - 40) / 60) * 60, fim = Math.ceil(((faixas.at(-1)?.fim ?? 1080) + 40) / 60) * 60;
  const x = (m: number) => `${((Math.max(ini, Math.min(fim, m)) - ini) / (fim - ini)) * 100}%`;
  const trilho = useRef<HTMLDivElement>(null);
  const ultimaFaixa = useRef(-1);
  const mover = (e: PE<HTMLDivElement>) => {
    const r = trilho.current!.getBoundingClientRect();
    const m = Math.round((ini + ((e.clientX - r.left) / r.width) * (fim - ini)) / 5) * 5;
    const k = faixas.findIndex((f) => m >= f.ini && m < f.fim);
    if (k !== ultimaFaixa.current) { ultimaFaixa.current = k; navigator.vibrate?.(6); }
    aoMudar(Math.max(ini, Math.min(fim, m)));
  };
  const horas: number[] = [];
  for (let h = ini; h <= fim; h += 60) horas.push(h);
  const atual = faixas.find((f) => minuto >= f.ini && minuto < f.fim);
  return (
    <div className="ilha-regua">
      <div className="ilha-regua-topo">
        <button type="button" className="ilha-play" onClick={aoTocar} aria-label={tocando ? 'Pausar' : 'Tocar o dia'}>
          <svg viewBox="0 0 20 20" aria-hidden="true">{tocando ? <path d="M6 4h3v12H6zM11 4h3v12h-3z" /> : <path d="M6 3.5v13l10-6.5z" />}</svg>
        </button>
        <span className="ilha-regua-hora">{hm(minuto)}</span>
        <span className="ilha-regua-onde">{atual ? atual.rotulo : 'Em trânsito'}</span>
      </div>
      <div className="ilha-trilho" ref={trilho} role="slider" tabIndex={0} aria-label="Hora do dia" aria-valuemin={ini} aria-valuemax={fim} aria-valuenow={minuto} aria-valuetext={hm(minuto)}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); mover(e); }}
        onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) mover(e); }}
        onKeyDown={(e) => { if (e.key === 'ArrowRight') aoMudar(Math.min(fim, minuto + 10)); if (e.key === 'ArrowLeft') aoMudar(Math.max(ini, minuto - 10)); }}>
        {faixas.map((f, i) => (
          <span key={i} className={`ilha-faixa ilha-faixa--${f.tipo}`} style={{left: x(f.ini), width: `calc(${x(f.fim)} - ${x(f.ini)})`}} />
        ))}
        {horas.map((h) => <i key={h} className="ilha-tique" style={{left: x(h)}} data-h={h % 120 === 0 ? `${h / 60}h` : undefined} />)}
        <span className="ilha-cursor" style={{left: x(minuto)}} />
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- painel */

function Linhas({plano, escolhas, faltas, periodo, hoje, aoFalta}: {plano: PlanoDia; escolhas: Record<number, Lugar>; faltas: RegistroFaltas; periodo: [string, string] | null; hoje: boolean;
  aoFalta: (aula: {nome: string; codigo?: string}, foi: boolean) => void}) {
  const grade = lerGrade();
  let nBuraco = -1;
  return (
    <ol className="ilha-linhas">
      {plano.blocos.map((b: Bloco, i) => {
        if (b.tipo === 'aula') {
          const g = grade.find((a) => a.nome === b.nome);
          const s = g && periodo ? situacao(faltas, g, periodo) : null;
          const prev = g && periodo ? projecao(faltas, g, periodo, plano.data) : null;
          return (
            <li key={i} className="ilha-linha ilha-linha--aula" style={{'--k': i} as React.CSSProperties}>
              <span className="ilha-hora">{b.inicio}</span>
              <a className="ilha-cartao" href={b.predio ? `/#${b.sala ? `${b.predio}/${b.sala}` : b.predio}` : undefined}>
                <strong>{b.nome}</strong><small>{b.local}{s && s.faltas ? `, ${textoSituacao(s)}` : ''}</small>
                {prev?.estoura && <small className="ilha-alerta-faltas">{prev.texto}</small>}
              </a>
              {hoje && g && ler('fcte-faltas-perguntar', true) && min(b.fim) <= minutoAgora() && min(b.fim) + 600 > minutoAgora() ? (
                <span className="ilha-presenca">
                  {(['foi', 'faltei'] as const).map((r) => (
                    <button key={r} type="button" aria-pressed={marcado(faltas, g, plano.data) === r} onClick={() => aoFalta(g, r === 'foi')}>{r === 'foi' ? 'Fui' : 'Faltei'}</button>
                  ))}
                </span>
              ) : null}
            </li>
          );
        }
        if (b.tipo === 'buraco') {
          const n = ++nBuraco;
          const plantado = escolhas[n];
          return (
            <li key={i} className="ilha-linha ilha-linha--livre" style={{'--k': i} as React.CSSProperties}>
              <span className="ilha-hora">{b.inicio}</span>
              <div className="ilha-livre">
                <strong>{`Livre, ${duracao(b.minutos)}`}{(b.chuva ?? 0) >= 50 ? <em>{`, ${b.chuva}% de chuva`}</em> : null}</strong>
                <div className="ilha-sementes">
                  {b.sugestoes.map((s, k) => {
                    const ativo = Boolean(plantado && s.lugar && plantado.predio === s.lugar.predio && plantado.sala === s.lugar.sala);
                    return s.lugar ? (
                      <button key={k} type="button" className={`ilha-semente ilha-semente--${s.tipo}`} aria-pressed={ativo}
                        onClick={() => { escolher(n, ativo ? null : {...s.lugar!, nome: s.titulo}); navigator.vibrate?.(10); }}>
                        <Icone nome={ICONE_SUGESTAO[s.tipo]} tamanho={18} />{s.titulo}
                      </button>
                    ) : s.url ? <a key={k} className={`ilha-semente ilha-semente--${s.tipo}`} href={s.url} target="_blank" rel="noreferrer">{s.titulo}</a> : null;
                  })}
                </div>
              </div>
            </li>
          );
        }
        return null;
      })}
    </ol>
  );
}

function SalasAgora({data, minuto}: {data: string; minuto: number}) {
  const [lista, setLista] = useState<SalaVazia[] | null>(null);
  const bloco = Math.floor(minuto / 15);
  useEffect(() => { let vivo = true; void salasVazias(data, bloco * 15).then((l) => { if (vivo) setLista(l); }); return () => { vivo = false; }; }, [data, bloco]);
  if (!lista) return null;
  const top = lista.filter((s) => s.lugar).slice(0, 6);
  return (
    <section className="ilha-salas">
      <h3>{`Salas vazias às ${hm(bloco * 15)}`}</h3>
      {top.length ? (
        <ul>{top.map((s) => <li key={s.nome}><a href={`/#${s.lugar!.predio}/${s.lugar!.sala}`}><strong>{s.nome}</strong><small>{s.ate === null ? 'resto do dia' : `até ${hm(s.ate)}`}</small></a></li>)}</ul>
      ) : <p>Todas as salas de aula da UAC têm turma nesse horário.</p>}
      <p className="ilha-nota">Sem turma no SIGAA (oferta 2026.2). A sala pode estar trancada.</p>
    </section>
  );
}

/** (11/12) Celular: a ilha fechada fica no topo, ao lado do cartão do tempo (#hoje-cartao).
    Devolve a posição (vira --ilha-topo / --ilha-esq) ou null quando não há chip à vista. */
/** O cartão do tempo visível: #hoje-cartao (tempo de hoje no canto do mapa); o chip antigo é reserva. */
function alvoDoTempo(): HTMLElement | null {
  for (const id of ['hoje-cartao', 'clima-chip']) {
    const e = document.getElementById(id);
    if (e && e.getBoundingClientRect().width > 0) return e;
  }
  return null;
}

function usarLugarNoTopo(): {topo: number; esq: number} | null {
  const [lugar, setLugar] = useState<{topo: number; esq: number} | null>(null);
  useEffect(() => {
    let quadro = 0;
    const medir = () => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => {
        const chip = alvoDoTempo();
        const r = chip?.getBoundingClientRect();
        const ok = Boolean(r && r.width > 0 && r.top < innerHeight / 3 && innerWidth < 900);
        const novo = ok ? {topo: Math.round(r!.top), esq: Math.round(r!.right + 8)} : null;
        setLugar((v) => (v?.topo === novo?.topo && v?.esq === novo?.esq ? v : novo));
      });
    };
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(document.body);
    const chip = alvoDoTempo();
    if (chip) obs.observe(chip);
    addEventListener('resize', medir);
    // o cartão do tempo entra com animação (transform não dispara o ResizeObserver) e a fonte
    // muda a largura dele ao carregar: mede de novo no fim de cada animação e com as fontes prontas
    addEventListener('animationend', medir, true);
    void document.fonts?.ready.then(medir);
    // trocar de tela muda as classes do body (app-tela-aberta): ao voltar ao mapa, mede de novo
    const mut = new MutationObserver(medir);
    mut.observe(document.body, {attributes: true, attributeFilter: ['class', 'data-mapa-encoberto']});
    // o chip nasce junto com o mapa: confere de novo enquanto a página termina de montar
    const t = [400, 1500, 4000].map((ms) => setTimeout(() => { const c = alvoDoTempo(); if (c) obs.observe(c); medir(); }, ms));
    return () => { obs.disconnect(); mut.disconnect(); removeEventListener('resize', medir); removeEventListener('animationend', medir, true); t.forEach(clearTimeout); cancelAnimationFrame(quadro); };
  }, []);
  return lugar;
}

export function Ilha() {
  const lugar = usarLugarNoTopo();
  const noTopo = lugar !== null;
  const agora = usarAgora();
  const fixado = usarFixado();
  usarDiaAutomatico(fixado, agora);
  const [aberta, setAberta] = useState(false);
  const [maquete, setMaquete] = useState(false);
  const [regua, setRegua] = useState<number | null>(null);
  const [tocando, setTocando] = useState(false);
  const [faltas, setFaltas] = useState<RegistroFaltas>(() => ler(CHAVE_FALTAS, {}));
  const [periodo, setPeriodo] = useState<[string, string] | null>(null);
  const [chat, setChat] = useState(false);
  const [chegando, setChegando] = useState(false);
  useEffect(() => { void carregarOferta().then((o) => setPeriodo(o?.periodo || null)); }, []);
  useEffect(() => {
    const g = (e: Event) => setChat(Boolean((e as CustomEvent<boolean>).detail));
    const c = () => { setChegando(true); setTimeout(() => setChegando(false), 900); };
    const abrir = () => setAberta(true);
    addEventListener('milton-chat', g);
    addEventListener('ilha-chegou', c);
    addEventListener('ilha-abrir', abrir);
    return () => { removeEventListener('milton-chat', g); removeEventListener('ilha-chegou', c); removeEventListener('ilha-abrir', abrir); };
  }, []);

  const plano = fixado?.plano || null;
  const hoje = hojeIso(agora);
  const codigos = useMemo(() => Object.fromEntries(lerGrade().filter((a) => a.codigo).map((a) => [a.nome, a.codigo!])), [fixado]);
  const estado: Agora | null = plano ? estadoAgora(plano, hoje, minutoAgora(agora), codigos) : null;
  const minutoRegua = regua ?? (plano?.data === hoje ? minutoAgora(agora) : min(plano?.blocos.find((b) => b.tipo === 'aula')?.inicio || '08:00') - 30);

  // Régua -> maquete (o mapa toca o dia); fechar o painel volta para a hora real.
  useEffect(() => { if (maquete) horaDaRegua(minutoRegua); }, [maquete, minutoRegua]);
  useEffect(() => { ligarMaquete(maquete); }, [maquete]);
  useEffect(() => { if (!fixado) { setMaquete(false); setAberta(false); } }, [fixado]);
  useEffect(() => () => ligarMaquete(false), []);
  // Tocar o dia: a régua anda sozinha do começo ao fim em ~14 s.
  useEffect(() => {
    if (!tocando || !plano) return;
    const f = faixasDe(plano);
    const ini = (f[0]?.ini ?? 480) - 30, fim = (f.at(-1)?.fim ?? 1080) + 30;
    let quadro = 0, t0 = 0;
    const base = regua !== null && regua < fim - 10 ? regua : ini;
    const passo = (t: number) => {
      t0 ||= t;
      const m = base + ((t - t0) / 14000) * (fim - ini);
      if (m >= fim) { setRegua(fim); setTocando(false); return; }
      setRegua(Math.round(m));
      quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tocando]);

  if (!plano || !estado) return null;
  const oculta = chat || Boolean(telaAtual() && /^(pacotinho|boas-vindas|grade|local|avaliar|avisos|disciplina)/.test(telaAtual()));

  const verNoMapa = () => {
    if (telaAtual()) irPara('');
    setMaquete((v) => !v);
  };
  const marcarFalta = (aula: {nome: string; codigo?: string}, foi: boolean) => {
    const novo = marcar(faltas, aula, plano.data, foi);
    gravar(CHAVE_FALTAS, novo);
    setFaltas(novo);
    navigator.vibrate?.(12);
    dispatchEvent(new CustomEvent('fcte-acao', {detail: 'presenca'}));
  };
  const perguntar = estado.perguntar && !marcado(faltas, estado.perguntar, plano.data) ? estado.perguntar : null;
  const [, mes, dia] = plano.data.split('-');

  return (
    <div style={lugar ? {'--ilha-topo': `${lugar.topo}px`, '--ilha-esq': `${lugar.esq}px`} as React.CSSProperties : undefined} className={`ilha ilha--${estado.fase}${noTopo ? ' ilha--no-topo' : ''}${aberta ? ' ilha--aberta' : ''}${maquete ? ' ilha--maquete' : ''}${chegando ? ' ilha--chegando' : ''}`} data-oculta={oculta || undefined}>
      <div className="ilha-corpo">
        {aberta ? (
          <div className="ilha-painel" role="dialog" aria-label="Seu dia">
            <header className="ilha-cabeca">
              <div>
                <strong>{`${plano.diaSemana.charAt(0).toUpperCase()}${plano.diaSemana.slice(1)}, ${dia}/${mes}`}</strong>
                <small>{[plano.aulas ? `${plano.aulas} aula${plano.aulas > 1 ? 's' : ''}` : 'Sem aulas', plano.clima ? `${plano.clima.min}°–${plano.clima.max}°, ${plano.clima.chuva}% chuva` : ''].filter(Boolean).join(', ')}</small>
              </div>
              <button type="button" className="ilha-fechar" onClick={() => { setAberta(false); setTocando(false); setRegua(null); setMaquete(false); }} aria-label="Fechar">
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" /></svg>
              </button>
            </header>
            {plano.fala ? <p className="ilha-fala">{plano.fala}</p> : null}
            {plano.aulas ? <Regua plano={plano} minuto={minutoRegua} aoMudar={(m) => { setRegua(m); setTocando(false); if (!maquete) verNoMapa(); }} tocando={tocando}
              aoTocar={() => { if (!maquete) verNoMapa(); setTocando((v) => !v); }} /> : null}
            <div className="ilha-rolagem">
              <Linhas plano={plano} escolhas={fixado!.escolhas} faltas={faltas} periodo={periodo} hoje={plano.data === hoje} aoFalta={marcarFalta} />
              {plano.data === hoje || regua !== null ? <SalasAgora data={plano.data} minuto={minutoRegua} /> : null}
            </div>
            <footer className="ilha-acoes">
              {plano.aulas ? <button type="button" className="ilha-btn ilha-btn--principal" aria-pressed={maquete} onClick={verNoMapa}>{maquete ? 'Sair da maquete' : 'Ver o dia no mapa'}</button> : null}
              <button type="button" className="ilha-btn" onClick={() => { setMaquete(false); dispensar(); }}>Tirar da tela</button>
            </footer>
          </div>
        ) : (
          <>
            <div className="ilha-topo">
              <button type="button" className="ilha-pilula" onClick={() => setAberta(true)} aria-expanded={false} aria-label={`Seu dia: ${estado.titulo}. ${estado.detalhe}`}>
                <Anel fase={estado.fase} progresso={estado.progresso} />
                <span className="ilha-txt"><strong>{estado.titulo}</strong><small>{estado.detalhe}</small></span>
              </button>
              {estado.link ? <a className="ilha-chip" href={estado.link.url} target="_blank" rel="noreferrer"><Icone nome="badges/onibus" tamanho={18} />{estado.link.rotulo}</a> : null}
            </div>
            {perguntar ? (
              <div className="ilha-pergunta" role="group" aria-label={`Foi na aula de ${perguntar.nome}?`}>
                <span>{`Foi em ${perguntar.nome}?`}</span>
                <button type="button" onClick={() => marcarFalta(perguntar, true)}>Fui</button>
                <button type="button" onClick={() => marcarFalta(perguntar, false)}>Faltei</button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
