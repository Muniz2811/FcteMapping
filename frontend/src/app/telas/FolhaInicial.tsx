/* (11/12) Folha inicial do mapa no padrão do protótipo (prototipos/folha-mapa.html), que segue a
   seção 03 do Figma. Duas partes:
   - meia folha (#inicio-extra, dentro do trilho que mede a altura recolhida): a aula que vem
     (selo amarelo hoje, lilás quando é amanhã ou outro dia), a dica da faísca com a fonte, o
     botão principal (os ladrilhos de RU e evento saíram em 11/12; os do semestre ficam na folha puxada);
   - folha puxada (#inicio-mais, abaixo do trilho): sua semana, no seu caminho, pergunte ao guia
     e seu semestre (faltas e o pet).
   Tudo vem de dado que o app já tem: grade no aparelho, RUmo (proativo), cardápio da DRU, eventos
   (Supabase e SIGAA), oferta de salas do SIGAA, obstáculos da coleta, faltas e missões.
   Bloco sem dado não aparece. Sem grade, quem fala é o recado do guia de antes (MapaExtras). */
import {useEffect, useState} from 'react';
import {CHAVES, ler, useGuardado} from '../armazem.ts';
import {CHAVE_GRADE, DIAS, DIAS_LONGOS, proximaAula, type AulaGrade} from '../grade.ts';
import {abrirNoMapa, irPara} from '../navegacao.ts';
import {chegadaNoCampus, comoVem, horaDeSair, lerCasa, minutosIda, modoDe} from '../casa.ts';
import {salasVazias} from '../ilha/lugares.ts';
import {minutosAPe} from '../../campus/navegacao_chat.ts';
import type {Alvo} from '../../campus/rotas.ts';
import {cartaoProativo, fonteCurta, semCitacoes} from '../proativo.ts';
import {carregarObstaculos, type Obstaculo} from '../../campus/obstaculos.ts';
import {carregarOferta} from '../salas_livres.ts';
import {CHAVE_FALTAS, situacao, type RegistroFaltas} from '../faltas.ts';
import {progresso, VAZIO, type EstadoMissoes} from '../missoes.ts';
import {CHAVE_MISSOES} from '../missoes_uso.ts';
import {useGuia} from '../../pets/usarGuia.ts';
import {perguntarAoMilton} from './MiltonTela.tsx';
import {urlFigma} from '../../ui/figma-urls.ts';

const ZONA = 'America/Sao_Paulo';
const diaLocal = (d: Date) => d.toLocaleDateString('sv-SE', {timeZone: ZONA});
const minDoDia = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const hora = (min: number) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;
const duracao = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60}` : ''}` : `${min} min`);
const localCurto = (l: string) => l.replace(/,\s*/g, ' · ');
const sala = (predio: string, id: string): Alvo => ({tipo: 'sala', predio, id});
// fora do mapa, o desenho solto, sem o círculo do badge (o mesmo critério do Icone.tsx)
const ico = (caminho: string) => urlFigma(`glifos/${caminho}`) || urlFigma(caminho);

/* ---------------------------------------------------------------- dados */

interface Heroi {
  rotulo: string; titulo: string; sub: string; selo: string; seloSub: string; noite: boolean;
  botao: {rotulo: string; fazer: () => void};
  /** Hora de sair de casa (Perfil > Como você chega), na primeira aula do dia. */
  sair?: {texto: string; icone: string};
}
interface Dica {texto: string; fonte: string}
interface Ladrilho {id: string; icone: string; titulo: string; sub: string; fazer: () => void}

function posicao(): Promise<Alvo | null> {
  if (!ler<boolean | null>(CHAVES.localizacao, null) || !navigator.geolocation) return Promise.resolve(null);
  return new Promise((ok) => {
    navigator.geolocation.getCurrentPosition(
      (p) => ok({tipo: 'ponto', lngLat: [p.coords.longitude, p.coords.latitude], nome: 'Você'}),
      () => ok(null), {timeout: 4000, maximumAge: 120000, enableHighAccuracy: false});
  });
}

async function montarHeroi(grade: AulaGrade[], agora: Date): Promise<{heroi: Heroi; dicaRota: Dica | null} | null> {
  const prox = proximaAula(grade, agora);
  if (!prox) return null;
  const a = prox.aula;
  const m = agora.getHours() * 60 + agora.getMinutes();
  // primeira aula do dia e a pessoa contou de onde vem: a hora de sair de casa
  const casa = lerCasa();
  const primeiraDoDia = !grade.some((x) => x.dias.includes(prox.dia) && minDoDia(x.inicio) < prox.inicioMin);
  let sair: Heroi['sair'];
  if (casa && primeiraDoDia && prox.faltaMin > 0) {
    const peCampus = a.predio && a.sala ? await minutosAPe(chegadaNoCampus(casa), sala(a.predio, a.sala), 20000).catch(() => null) : null;
    // (11/12) o tempo daquele dia, com o trânsito do horário quando veio do Google Maps
    const h = horaDeSair(casa, prox.inicioMin, peCampus, prox.dia);
    const ida = minutosIda(casa, prox.dia);
    const icone = modoDe(casa).icone;
    sair = !prox.hoje || h > m
      ? {texto: `Saia de casa às ${hora(((h % 1440) + 1440) % 1440)}, ${comoVem(casa)}`, icone}
      : prox.faltaMin <= ida + (peCampus ?? 0) + 30 ? {texto: `Saindo agora, chega às ${hora((m + ida + (peCampus ?? 0)) % 1440)}`, icone} : undefined;
  }
  if (prox.hoje) {
    const anterior = grade.filter((x) => x.dias.includes(agora.getDay()) && minDoDia(x.fim) <= m).sort((x, y) => x.fim.localeCompare(y.fim)).pop();
    const gps = await posicao();
    const deOnde: Alvo | null = gps || (anterior?.predio && anterior.sala ? sala(anterior.predio, anterior.sala) : null);
    const pe = deOnde && a.predio && a.sala ? await minutosAPe(deOnde, sala(a.predio, a.sala)) : null;
    const emAula = prox.faltaMin === 0;
    const de = !gps && anterior?.predio && anterior.sala ? `${anterior.predio}/${anterior.sala}` : '';
    const sairRota = prox.inicioMin - (pe ?? 0) - 3;
    return {
      heroi: {
        rotulo: emAula ? `Em aula até ${a.fim}` : 'Sua próxima aula', titulo: a.nome,
        sub: `${localCurto(a.local)}${pe ? ` · ${pe} min a pé` : ''}`,
        selo: a.inicio.replace(/^0/, ''), seloSub: emAula ? 'agora' : `em ${duracao(prox.faltaMin)}`, noite: false,
        sair: anterior ? undefined : sair,
        botao: a.predio && a.sala
          ? {rotulo: 'Me leva pra aula', fazer: () => abrirNoMapa(`#rota=${de}|${a.predio}/${a.sala}`)}
          : {rotulo: 'Ver minha semana', fazer: () => irPara('grade/semana')},
      },
      // sem cartão do RUmo, a dica é a hora de sair (rota a pé do próprio mapa)
      dicaRota: pe && !emAula && sairRota > m ? {texto: `Saindo às ${hora(sairRota)} você chega com folga.`, fonte: 'Rota a pé do mapa'} : null,
    };
  }
  const amanha = (agora.getDay() + 1) % 7 === prox.dia;
  return {
    heroi: {
      rotulo: `${amanha ? 'Amanhã' : DIAS_LONGOS[prox.dia].replace(/^./, (c) => c.toUpperCase())} começa com`, titulo: a.nome,
      sub: localCurto(a.local), selo: a.inicio.replace(/^0/, ''), seloSub: amanha ? 'amanhã' : DIAS[prox.dia].toLowerCase(), noite: true,
      botao: {rotulo: 'Ver minha semana', fazer: () => irPara('grade/semana')}, sair,
    },
    dicaRota: null,
  };
}

async function montarDica(heroiTipoAula: boolean): Promise<Dica | null> {
  const c = await cartaoProativo().catch(() => null);
  if (!c) return null;
  // o cartão de aula repete o selo: dele vale a mensagem; dos outros, o título
  const texto = c.tipo === 'aula' && heroiTipoAula ? semCitacoes(c.mensagem) : `${c.titulo.replace(/[.!]$/, '')}.`;
  const fonte = fonteCurta(c);
  return {texto, fonte: `${fonte ? `${fonte} · ` : ''}RUmo`};
}

/* ---------------------------------------------------------------- folha puxada */

interface Semana {dias: {dia: number; n: number}[]; hoje: number; dica: Dica | null}

async function montarSemana(grade: AulaGrade[], agora: Date): Promise<Semana | null> {
  if (!grade.length) return null;
  const dias = [1, 2, 3, 4, 5].map((dia) => ({dia, n: grade.filter((a) => a.dias.includes(dia)).length}));
  // o maior intervalo entre duas aulas (90 min ou mais) a partir de hoje, e uma sala vazia nele
  let melhor: {dia: number; ini: number; fim: number} | null = null;
  for (let k = 0; k < 7; k++) {
    const dia = (agora.getDay() + k) % 7;
    const aulas = grade.filter((a) => a.dias.includes(dia)).sort((x, y) => x.inicio.localeCompare(y.inicio));
    for (let i = 1; i < aulas.length; i++) {
      const ini = minDoDia(aulas[i - 1].fim), fim = minDoDia(aulas[i].inicio);
      if (k === 0 && ini < agora.getHours() * 60 + agora.getMinutes()) continue;
      if (fim - ini >= 90 && (!melhor || fim - ini > melhor.fim - melhor.ini)) melhor = {dia: k, ini, fim};
    }
  }
  let dica: Dica | null = null;
  if (melhor) {
    const data = new Date(agora.getTime() + melhor.dia * 864e5);
    const nome = melhor.dia === 0 ? 'Hoje' : melhor.dia === 1 ? 'Amanhã' : DIAS_LONGOS[data.getDay()].replace(/^./, (c) => c.toUpperCase());
    const vazias = await salasVazias(diaLocal(data), melhor.ini, melhor.fim).catch(() => null);
    const s = vazias?.find((v) => v.lugar);
    dica = {texto: `${nome} você tem ${duracao(melhor.fim - melhor.ini)} livres entre aulas.${s ? ` A ${s.nome} fica vazia nesse horário.` : ''}`,
      fonte: s ? 'Sua grade · oferta do SIGAA' : 'Sua grade'};
  }
  return {dias, hoje: agora.getDay(), dica};
}

function textoCaminho(o: Obstaculo, hoje: string): {texto: string; fonte: string} {
  const dias = Math.max(0, Math.round((Date.parse(hoje) - Date.parse(o.quando)) / 864e5));
  const quando = dias === 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`;
  const onde = [o.nome, o.predio.toUpperCase()].filter(Boolean).join(' da ');
  return {texto: `${o.tipo.replace(/^./, (c) => c.toUpperCase())}: ${onde}, relatado ${quando}.`, fonte: 'Coleta revisada'};
}

interface Semestre {faltas: Ladrilho | null; pet: Ladrilho | null}

async function montarSemestre(grade: AulaGrade[], nomePet: string, agora: Date): Promise<Semestre> {
  const reg = ler<RegistroFaltas>(CHAVE_FALTAS, {});
  const periodo = (await carregarOferta().catch(() => null))?.periodo || ['2026-08-17', '2026-12-19'] as [string, string];
  // a disciplina com menos faltas sobrando (as que já têm registro)
  const porNome = new Map<string, AulaGrade & {todos: number[]}>();
  for (const a of grade) { const j = porNome.get(a.nome); if (j) j.todos = [...new Set([...j.todos, ...a.dias])]; else porNome.set(a.nome, {...a, todos: [...a.dias]}); }
  const sits = [...porNome.values()].map((a) => ({a, s: situacao(reg, {...a, dias: a.todos}, periodo)})).filter((x) => x.s.faltas > 0);
  sits.sort((x, y) => x.s.restam - y.s.restam);
  const f = sits[0];
  const faltas: Ladrilho | null = f ? {id: 'faltas', icone: 'sistema/faltas', titulo: f.a.nome, fazer: () => irPara('perfil/faltas'),
    sub: f.s.restam > 0 ? `Cabem ${f.s.restam} ${f.s.restam === 1 ? 'falta' : 'faltas'}` : 'Sem faltas sobrando'} : null;
  const NOME: Record<string, [string, string]> = {avaliar: ['avaliação', 'avaliações'], ru: ['relato do RU', 'relatos do RU'], presenca: ['presença', 'presenças'],
    foto: ['foto', 'fotos'], evento: ['evento', 'eventos'], rota: ['rota a pé', 'rotas a pé'], placa: ['placa', 'placas']};
  const lista = progresso(ler<EstadoMissoes>(CHAVE_MISSOES, VAZIO), diaLocal(agora)).filter((p) => !p.cumprida && p.feito > 0 && p.feito < p.meta)
    .sort((x, y) => (x.meta - x.feito) - (y.meta - y.feito));
  const mi = lista[0];
  const pet: Ladrilho | null = mi ? {id: 'pet', icone: 'sistema/interesses', titulo: nomePet, fazer: () => irPara('perfil'),
    sub: `Falta ${mi.meta - mi.feito} ${NOME[mi.acao][mi.meta - mi.feito === 1 ? 0 : 1]}`} : null;
  return {faltas, pet};
}

/* ---------------------------------------------------------------- peças */

function useAgora(ms = 30000): Date {
  const [d, setD] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setD(new Date()), ms); return () => clearInterval(t); }, [ms]);
  return d;
}

function DicaFaisca({dica, alerta, icone = 'abas/milton-ativo'}: {dica: Dica; alerta?: boolean; icone?: string}) {
  return (
    <div className={`fi-dica${alerta ? ' fi-dica--alerta' : ''}`}>
      <img src={ico(icone)} alt="" width={24} height={24} />
      <span>{dica.texto}<span className="fi-fonte">{dica.fonte}</span></span>
    </div>
  );
}

function Ladrilhos({lista}: {lista: Ladrilho[]}) {
  if (!lista.length) return null;
  return (
    <div className="fi-ladrilhos">
      {lista.map((l) => (
        <button key={l.id} type="button" className="fi-ladrilho" onClick={l.fazer}>
          <img src={ico(l.icone)} alt="" width={24} height={24} />
          <span title={`${l.titulo}: ${l.sub}`}><strong>{l.titulo}</strong><small>{l.sub}</small></span>
        </button>
      ))}
    </div>
  );
}

/** Meia folha. `aoMudar`: a folha recolhida mede de novo; `aoTer`: se há aula para mostrar. */
export function FolhaInicial({aoMudar, aoTer}: {aoMudar?: () => void; aoTer?: (tem: boolean) => void}) {
  const [grade] = useGuardado<AulaGrade[]>(CHAVE_GRADE, []);
  const agora = useAgora();
  const minuto = Math.floor(agora.getTime() / 60000);
  const [heroi, setHeroi] = useState<Heroi | null>(null);
  const [dica, setDica] = useState<Dica | null>(null);
  useEffect(() => {
    let vivo = true;
    // espera o mapa montar (as rotas a pé vêm dele) antes da primeira conta
    const t = setTimeout(() => void (async () => {
      const h = await montarHeroi(grade, new Date()).catch(() => null);
      const d = await montarDica(Boolean(h && !h.heroi.noite));
      if (!vivo) return;
      setHeroi(h?.heroi ?? null); setDica(d || h?.dicaRota || null);
    })(), 600);
    return () => { vivo = false; clearTimeout(t); };
  }, [grade, minuto]);
  useEffect(() => { aoTer?.(Boolean(heroi)); aoMudar?.(); }, [heroi, dica]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (!heroi) return null;
  return (
    <section className="fi" aria-label="Seu dia">
      <div className="fi-heroi">
        <div className={`fi-selo${heroi.noite ? ' fi-selo--noite' : ''}`}><b>{heroi.selo}</b><span>{heroi.seloSub}</span></div>
        <div><p className="fi-rotulo">{heroi.rotulo}</p><p className="fi-titulo">{heroi.titulo}</p><p className="fi-sub">{heroi.sub}</p>
          {heroi.sair && <p className="fi-sair"><img src={ico(heroi.sair.icone)} alt="" width={16} height={16} />{heroi.sair.texto}</p>}</div>
      </div>
      {dica && <DicaFaisca dica={dica} />}
      {/* (11/12, pedido) sem os ladrilhos de RU e evento aqui: a meia folha fica só com a aula */}
      <button type="button" className="fi-botao" onClick={heroi.botao.fazer}>{heroi.botao.rotulo}</button>
    </section>
  );
}

/** Folha puxada pra cima: o que aparece rolando a folha. */
export function FolhaMais() {
  const g = useGuia();
  const [grade] = useGuardado<AulaGrade[]>(CHAVE_GRADE, []);
  const agora = useAgora(60000);
  const minuto = Math.floor(agora.getTime() / 600000);   // a cada 10 min basta
  const [semana, setSemana] = useState<Semana | null>(null);
  const [caminho, setCaminho] = useState<{texto: string; fonte: string} | null>(null);
  const [semestre, setSemestre] = useState<Semestre>({faltas: null, pet: null});
  useEffect(() => {
    let vivo = true;
    const d = new Date();
    void Promise.all([
      montarSemana(grade, d).catch(() => null),
      carregarObstaculos().catch(() => [] as Obstaculo[]),
      montarSemestre(grade, g.nome, d).catch(() => ({faltas: null, pet: null})),
    ]).then(([s, obs, sem]) => {
      if (!vivo) return;
      const recente = [...obs].sort((x, y) => y.quando.localeCompare(x.quando))[0];
      setSemana(s); setCaminho(recente ? textoCaminho(recente, diaLocal(d)) : null); setSemestre(sem);
    });
    return () => { vivo = false; };
  }, [grade, minuto, g.nome]);
  if (!grade.length) return null;
  const perguntas = ['Biblioteca abre até quando?', 'Onde imprimir?', 'Apoio ao estudante'];
  const cheio = semana ? Math.max(...semana.dias.map((x) => x.n)) : 0;
  const tiles = [semestre.faltas, semestre.pet].filter(Boolean) as Ladrilho[];
  return (
    <div className="fi-mais">
      {semana && (
        <section className="fi-secao" aria-label="Sua semana">
          <p className="fi-rotulo">Sua semana</p>
          <div className="fi-semana">
            {semana.dias.map(({dia, n}) => (
              <button key={dia} type="button" onClick={() => irPara('grade/semana')}
                className={`fi-dia${dia === semana.hoje ? ' fi-dia--hoje' : n === cheio && n >= 3 ? ' fi-dia--cheio' : ''}`}
                aria-label={`${DIAS_LONGOS[dia]}: ${n} ${n === 1 ? 'aula' : 'aulas'}`}>{DIAS[dia]}<b>{n}</b></button>
            ))}
          </div>
          {semana.dica && <DicaFaisca dica={semana.dica} />}
        </section>
      )}
      {caminho && (
        <section className="fi-secao" aria-label="No seu caminho">
          <p className="fi-rotulo">No seu caminho</p>
          <DicaFaisca dica={caminho} alerta icone="sistema/acessibilidade" />
        </section>
      )}
      <section className="fi-secao" aria-label={`Pergunte ${g.ao}`}>
        <p className="fi-rotulo">Pergunte {g.ao}</p>
        <div className="fi-chips">
          {perguntas.map((p) => (
            <button key={p} type="button" className="fi-chip" onClick={() => perguntarAoMilton(p)}>
              <img src={ico('abas/milton-ativo')} alt="" width={18} height={18} />{p}
            </button>
          ))}
        </div>
      </section>
      {tiles.length > 0 && (
        <section className="fi-secao" aria-label="Seu semestre">
          <p className="fi-rotulo">Seu semestre</p>
          <Ladrilhos lista={tiles} />
        </section>
      )}
    </div>
  );
}
