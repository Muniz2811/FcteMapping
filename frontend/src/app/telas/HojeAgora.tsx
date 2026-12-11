/* (11/12) "Seu dia agora", no alto da folha do mapa. Três linhas que mudam com a hora:
   1. Aula: em aula até quando, ou a que horas sair para a próxima (tempo a pé pela rota do mapa,
      saindo de onde você está, se deixou usar a localização, ou da sua última sala).
   2. Estudar: no tempo livre, o lugar mais perto (sala vazia agora pela oferta do SIGAA, ou a
      biblioteca), medido a partir de você ou da sala da próxima aula.
   3. RU: aberto ou abrindo, e se é uma boa hora (fila contada por quem está lá, /api/ru/fila).
   Tudo sai de dados que o app já tem: grade no aparelho, plantas, cardápio e oferta. */
import {useEffect, useState} from 'react';
import {Icone} from '../../ui/Icone.tsx';
import {CHAVES, ler, useGuardado} from '../armazem.ts';
import {CHAVE_GRADE, proximaAula, type AulaGrade} from '../grade.ts';
import {abrirNoMapa, irPara} from '../navegacao.ts';
import {LUGARES, type Lugar} from '../dia.ts';
import {salasVazias} from '../ilha/lugares.ts';
import {cardapioAgora} from '../../shared/cardapio.ts';
import {minutosAPe} from '../../campus/navegacao_chat.ts';
import type {Alvo} from '../../campus/rotas.ts';

/** `curto`: como aparece no chip quando não é a linha principal. `prio`: menor = mais urgente agora. */
interface Linha {id: string; icone: string; titulo: string; texto: string; curto: string; prio: number; acao?: {rotulo: string; fazer: () => void}; tom?: 'alerta' | 'ok'}

const minDoDia = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const sala = (predio: string, id: string): Alvo => ({tipo: 'sala', predio, id});
const dataLocal = (d: Date) => d.toLocaleDateString('sv-SE', {timeZone: 'America/Sao_Paulo'});

/** Onde a pessoa está: GPS (só se ela deixou e a posição vem rápido). */
function posicao(): Promise<Alvo | null> {
  if (!ler<boolean | null>(CHAVES.localizacao, null) || !navigator.geolocation) return Promise.resolve(null);
  return new Promise((ok) => {
    navigator.geolocation.getCurrentPosition(
      (p) => ok({tipo: 'ponto', lngLat: [p.coords.longitude, p.coords.latitude], nome: 'Você'}),
      () => ok(null), {timeout: 4000, maximumAge: 120000, enableHighAccuracy: false});
  });
}

interface Ru {data: string; refeicao: {nome: string; inicio: string; fim: string}; situacao?: {estado: string}}
interface Fila {nivel: 'curta' | 'longa' | 'dividida' | 'sem_dados'; texto: string}

async function montar(grade: AulaGrade[], agora: Date): Promise<Linha[]> {
  const m = agora.getHours() * 60 + agora.getMinutes();
  const hoje = grade.filter((a) => a.dias.includes(agora.getDay())).sort((a, b) => a.inicio.localeCompare(b.inicio));
  const emAula = hoje.find((a) => minDoDia(a.inicio) <= m && minDoDia(a.fim) > m);
  const anterior = hoje.filter((a) => minDoDia(a.fim) <= m).pop();
  const prox = proximaAula(grade, agora);
  const gps = await posicao();
  const deOnde: Alvo | null = gps || (anterior?.predio && anterior.sala ? sala(anterior.predio, anterior.sala) : null);
  const linhas: Linha[] = [];

  // 1. Aula
  if (emAula) {
    linhas.push({id: 'aula', icone: 'badges/aula', titulo: `Em aula até ${emAula.fim}`, texto: `${emAula.nome}, ${emAula.local}`, curto: `Aula até ${emAula.fim}`, prio: 1});
  } else if (prox?.hoje && prox.aula.predio && prox.aula.sala) {
    const a = prox.aula;
    const pe = deOnde ? await minutosAPe(deOnde, sala(a.predio!, a.sala!)) : null;
    const sair = minDoDia(a.inicio) - (pe ?? 8) - 3;   // 3 min de folga para achar a sala
    const ja = sair <= m;
    linhas.push({id: 'aula', icone: 'badges/aula', tom: ja ? 'alerta' : undefined, curto: `Sair ${ja ? 'agora' : `às ${hhmm(sair)}`}`, prio: sair - m <= 90 ? 0 : 3,
      titulo: ja ? `Saia agora para ${a.nome}` : `Saia às ${hhmm(sair)} para ${a.nome}`,
      texto: `${a.inicio}, ${a.local}${pe ? `, ${pe} min a pé ${gps ? 'daqui' : 'da sua última sala'}` : ''}`,
      acao: {rotulo: 'Rota', fazer: () => abrirNoMapa(`#rota=${!gps && anterior?.predio && anterior.sala ? `${anterior.predio}/${anterior.sala}` : ''}|${a.predio}/${a.sala}`)}});
  }

  // 2. Estudar (fora da aula, entre 7h e 22h, com pelo menos 25 min livres)
  const ate = prox?.hoje ? minDoDia(prox.aula.inicio) - 10 : Math.min(m + 120, 22 * 60);
  if (!emAula && m >= 7 * 60 && m < 22 * 60 && ate - m >= 25) {
    const ref = deOnde || (prox?.hoje && prox.aula.predio && prox.aula.sala ? sala(prox.aula.predio, prox.aula.sala) : null);
    const vazias = ((await salasVazias(dataLocal(agora), m, ate).catch(() => null)) || []).filter((s) => s.lugar).slice(0, 3);
    const opcoes: {lugar: Lugar; detalhe: string}[] = [
      ...vazias.map((s) => ({lugar: s.lugar!, detalhe: s.ate ? `vazia até ${hhmm(s.ate)}` : 'vazia o resto do dia'})),
      {lugar: LUGARES.biblioteca, detalhe: 'silenciosa, com cabines'},
    ];
    const tempos = ref ? await Promise.all(opcoes.map((o) => minutosAPe(ref, sala(o.lugar.predio, o.lugar.sala), 4000))) : opcoes.map(() => null);
    let melhor = 0;
    tempos.forEach((t, i) => { if (t !== null && (tempos[melhor] === null || t < tempos[melhor]!)) melhor = i; });
    const o = opcoes[melhor], t = tempos[melhor];
    const livre = ate - m;
    linhas.push({id: 'estudar', icone: 'acoes/interior', prio: 2,
      curto: o.lugar === LUGARES.biblioteca ? 'Biblioteca' : `${o.lugar.nome} livre`,
      titulo: `Estudar: ${o.lugar.nome}`,
      texto: `${o.detalhe}${t ? `, ${t} min ${gps ? 'daqui' : ref === deOnde && deOnde ? 'da sua última sala' : 'da próxima aula'}` : ''}${prox?.hoje ? `, ${livre >= 60 ? `${Math.floor(livre / 60)}h${livre % 60 ? String(livre % 60).padStart(2, '0') : ''}` : `${livre} min`} livres` : ''}`,
      acao: {rotulo: 'Ver', fazer: () => abrirNoMapa(`#${o.lugar.predio}/${o.lugar.sala}`)}});
  }

  // 3. RU
  const ru = await cardapioAgora<Ru>().catch(() => null);
  if (ru && ru.data === dataLocal(agora)) {
    const ini = minDoDia(ru.refeicao.inicio), fim = minDoDia(ru.refeicao.fim);
    const nome = ru.refeicao.nome;
    if (m >= ini && m < fim) {
      const fila = await fetch('/api/ru/fila').then((r) => (r.ok ? r.json() as Promise<Fila> : null)).catch(() => null);
      const bom = fila?.nivel === 'curta', ruim = fila?.nivel === 'longa';
      const conflito = prox?.hoje && minDoDia(prox.aula.inicio) - m < 35;
      linhas.push({id: 'ru', icone: 'badges/ru', tom: bom && !conflito ? 'ok' : ruim ? 'alerta' : undefined, prio: bom && !conflito ? 1 : 2,
        curto: bom ? 'RU: fila curta' : ruim ? 'RU cheio' : `${nome} até ${ru.refeicao.fim}`,
        titulo: conflito ? `${nome} aberto, mas a aula está perto` : bom ? `Boa hora pro ${nome.toLowerCase()} no RU` : ruim ? `RU cheio agora` : `${nome} no RU até ${ru.refeicao.fim}`,
        texto: fila && fila.nivel !== 'sem_dados' ? `${{curta: 'Fila curta agora', longa: 'Fila grande agora', dividida: 'Fila média agora'}[fila.nivel]}, aberto até ${ru.refeicao.fim}` : `Aberto até ${ru.refeicao.fim}. Costuma encher entre 12h e 13h`,
        acao: {rotulo: 'Cardápio', fazer: () => irPara('ru')}});
    } else if (m < ini && ini - m <= 180) {
      linhas.push({id: 'ru', icone: 'badges/ru', titulo: `${nome} no RU às ${ru.refeicao.inicio}`, curto: `${nome} às ${ru.refeicao.inicio}`, prio: 3,
        texto: nome.toLowerCase().startsWith('almo') ? 'Chegando na abertura ou depois das 13h a fila é menor' : 'Na abertura a fila anda rápido',
        acao: {rotulo: 'Cardápio', fazer: () => irPara('ru')}});
    }
  }
  return linhas.sort((a, b) => a.prio - b.prio);
}

export function HojeAgora({aoMudar, aoContar}: {aoMudar?: () => void; aoContar?: (n: number) => void}) {
  const [grade] = useGuardado<AulaGrade[]>(CHAVE_GRADE, []);
  const [minuto, setMinuto] = useState(() => Math.floor(Date.now() / 60000));
  const [linhas, setLinhas] = useState<Linha[]>([]);
  useEffect(() => { const t = setInterval(() => setMinuto(Math.floor(Date.now() / 60000)), 30000); return () => clearInterval(t); }, []);
  useEffect(() => {
    let vivo = true;
    // espera o mapa montar (as rotas a pé vêm dele) antes da primeira conta
    const t = setTimeout(() => void montar(grade, new Date()).then((l) => { if (vivo) setLinhas(l); }).catch(() => {}), 600);
    return () => { vivo = false; clearTimeout(t); };
  }, [grade, minuto]);
  useEffect(() => { aoContar?.(linhas.length); aoMudar?.(); }, [linhas.length]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (!linhas.length) return null;
  const [principal, ...resto] = linhas;
  return (
    <section className="hoje-agora" aria-label="Seu dia agora">
      <div className={`hoje-agora-principal${principal.tom ? ` hoje-agora-principal--${principal.tom}` : ''}`}>
        <Icone nome={principal.icone} tamanho={22} />
        <span className="hoje-agora-txt"><strong>{principal.titulo}</strong><small>{principal.texto}</small></span>
        {principal.acao && <button type="button" className="hoje-agora-acao" onClick={principal.acao.fazer}>{principal.acao.rotulo}</button>}
      </div>
      {resto.length > 0 && (
        <div className="hoje-agora-chips">
          {resto.map((l) => (
            <button key={l.id} type="button" className={`hoje-agora-chip${l.tom ? ` hoje-agora-chip--${l.tom}` : ''}`} onClick={l.acao?.fazer} title={`${l.titulo}. ${l.texto}`}>
              <Icone nome={l.icone} tamanho={16} />{l.curto}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
