/* 03 · Mapa dia a dia (Figma 39:1012) e 12 · Sala / sugestão do Milton (73:7741).
   O mapa é o de sempre (campus.ts, DOM com ids); aqui o React só encaixa as partes novas em
   lugares marcados no index.html:
   - #inicio-extra: o cartão do Milton (próxima aula ou convite da grade);
   - #hoje-extra: evento do dia (protótipo);
   - #detalhe-extra: nota real da sala (resumo público) e Avaliações · Avaliar · Tirar foto, com a
     sala clicada (shared/sala-aberta.ts);
   - #nav-extra: faixa da instrução no topo e "Chega 9:56, Encerrar" na rota em andamento (real);
   - cartão de sugestão do Milton sob a busca (protótipo). */
import {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {Botao, Folha, Milton} from '../../ui/componentes.tsx';
import {Icone} from '../../ui/Icone.tsx';
import {EVENTOS} from '../dados.ts';
import {CHAVES, ler, useGuardado} from '../armazem.ts';
import {comoInstalar, instalado, instalarPeloNavegador, usePodeInstalar, LOJA_APPLE, LOJA_PLAY, ehIos} from '../instalar.ts';
import {CHAVE_GRADE, DIAS_LONGOS, proximaAula, textoFalta, type AulaGrade} from '../grade.ts';
import {abrirNoMapa, irPara} from '../navegacao.ts';
import {PROTOTIPO} from '../prototipo.ts';
import {comConta, contaDisponivel, entrarComGoogle, listarEventos, resumoDe, useConta, type Resumo} from '../conta.ts';
import {MODO_DEMO} from '../demo.ts';
import {cardapioAgora} from '../../shared/cardapio.ts';
import {idDaSala, lembrarSala, salaDoDetalhe, type SalaAberta} from '../../shared/sala-aberta.ts';
import {tipoDoLugar} from './AvaliarLugar.tsx';
import {MANOBRA} from '../../shared/manobra.ts';
import {useGuia} from '../../pets/usarGuia.ts';
import {guia} from '../../pets/guia.ts';
import {cartaoProativo, dispensarCartao, semCitacoes, telaDaAcao} from '../proativo.ts';
import {HojeAgora} from './HojeAgora.tsx';

const el = (id: string) => document.getElementById(id);

function Portal({id, children}: {id: string; children: React.ReactNode}) {
  const alvo = el(id);
  return alvo ? createPortal(children, alvo) : null;
}

/* ---------- próxima aula (início da folha), da grade digitada (app/grade.ts) ---------- */

function useAgora(ms = 30000): Date {
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setAgora(new Date()), ms); return () => clearInterval(t); }, [ms]);
  return agora;
}

/* ---------- recados do Milton (28/11) ----------
   O Milton aparece uma vez, grande, e fala um recado de cada vez: a próxima aula (fica enquanto
   for hoje), o convite para contar a grade, o convite para instalar o app. Cada recado entra
   animado, fica alguns segundos (com a barrinha do tempo; o dedo em cima segura) e sai animado;
   o próximo entra no lugar. O último é a recomendação do Milton, que fica; fechando, a folha
   desce até a alça. Visto uma vez, não volta na
   mesma sessão; "Agora não" na instalação guarda por 7 dias. */

/* (08/12) O convite para instalar volta toda sessão até o app estar instalado (antes, "Agora
   não" calava por 7 dias). Junto vêm: entrar com o Google (sem conta), o perfil do RU e os
   eventos que a pessoa curte (se ainda não fez), e a grade só para aluno e professor. */
function useInstalavel(): boolean {
  usePodeInstalar();   // re-renderiza quando o navegador libera a instalação
  return !instalado();
}

const visto = (id: string) => { try { return sessionStorage.getItem(`fcte-recado-${id}`) === '1'; } catch { return false; } };
const marcarVisto = (id: string) => { try { sessionStorage.setItem(`fcte-recado-${id}`, '1'); } catch { /* ok */ } };
const folhaMudou = () => requestAnimationFrame(() => dispatchEvent(new Event('folha-inicio-mudou')));

interface Recado {id: string; rotulo: string; titulo: string; texto: string; acoes?: React.ReactNode; fixo?: boolean; fechavel?: boolean; humor?: string}

/* A recomendação do Milton (o último recado, que fica): só com dados reais. Um evento de hoje
   ou de amanhã (Supabase), senão o RU aberto ou abrindo na próxima hora (/api/ru/cardapio),
   senão o convite para perguntar. */
interface Recomendacao {rotulo: string; titulo: string; texto: string; ir?: {rotulo: string; tela: string; mapa?: string}; chave?: string}
const ZONA = 'America/Sao_Paulo';
const diaLocal = (d: Date) => d.toLocaleDateString('sv-SE', {timeZone: ZONA});
const horaLocal = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', {timeZone: ZONA, hour: '2-digit', minute: '2-digit'});
const minDoDia = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return (h || 0) * 60 + (m || 0); };

/** Primeira frase, até ~110 caracteres (corta na palavra). */
function resumoDoCartao(t: string): string {
  const frase = (t.match(/^.+?[.!?](?=\s|$)/)?.[0] || t).trim();
  return frase.length <= 110 ? frase : `${frase.slice(0, 107).replace(/\s+\S*$/, '')}…`;
}

/* (08/12) A recomendação varia: junta o que há de real agora (cartão proativo, eventos dos
   próximos dias, RU aberto ou abrindo) e mostra um por visita, em rodízio. Antes vinha sempre o
   primeiro que existisse, e quase sempre era o RU. */
const CHAVE_RODIZIO = 'fcte-recomenda-vez';
function useRecomendacao(): Recomendacao {
  const [opcoesProntas, setOpcoes] = useState<Recomendacao[]>([]);
  const [vezAgora, setVez] = useState(0);
  useEffect(() => {
    let vivo = true;
    (async () => {
      const agora = new Date();
      const rotulo = `Recomendação ${guia().do}`;
      const opcoes: Recomendacao[] = [];
      const [cartao, evs, d] = await Promise.all([
        cartaoProativo().catch(() => null),
        listarEventos().catch(() => []),
        cardapioAgora<{data: string; refeicao: {nome: string; inicio: string; fim: string}; situacao?: {estado: string}; cardapio?: {itens?: {nome: string; categoria?: string}[]}}>().catch(() => null),
      ]);
      if (cartao) {
        const tela = telaDaAcao(cartao.acao_sugerida?.rota);
        // No cartão vai só a primeira frase (a fonte e o resto ficam na conversa): o cartão não pode cobrir o mapa.
        opcoes.push({rotulo, titulo: cartao.titulo, texto: resumoDoCartao(semCitacoes(cartao.mensagem)),
          ir: tela && cartao.acao_sugerida ? {rotulo: cartao.acao_sugerida.rotulo, tela} : undefined, chave: cartao.chave_dispensa});
      }
      // eventos dos próximos 7 dias (os que batem com os interesses primeiro), até dois
      const interesses = ler<string[]>(CHAVES.interesses, []);
      const hoje = diaLocal(agora), amanha = diaLocal(new Date(Date.now() + 864e5));
      const proximos = evs.filter((x) => new Date(x.fim || x.inicio) > agora && new Date(x.inicio).getTime() - agora.getTime() < 7 * 864e5)
        .sort((x, y) => Number(!x.temas?.some((t) => interesses.includes(t))) - Number(!y.temas?.some((t) => interesses.includes(t))) || x.inicio.localeCompare(y.inicio))
        .slice(0, 2);
      for (const e of proximos) {
        const dia = diaLocal(new Date(e.inicio));
        const qual = dia === hoje ? 'Hoje' : dia === amanha ? 'Amanhã' : new Date(e.inicio).toLocaleDateString('pt-BR', {timeZone: ZONA, weekday: 'long'}).replace(/^./, (c) => c.toUpperCase());
        opcoes.push({rotulo, titulo: e.titulo, texto: `${qual}${'sigaa' in e && e.sigaa?.semHora ? '' : `, ${horaLocal(e.inicio)}`}${e.local ? `, ${e.local}` : ''}`, ir: {rotulo: 'Ver evento', tela: `eventos/${e.id}`}});
      }
      if (d) {
        const m = agora.getHours() * 60 + agora.getMinutes();
        const prato = d.cardapio?.itens?.find((i) => /prote|principal/i.test(i.categoria || ''))?.nome;
        const aberto = d.situacao?.estado === 'aberto';
        const logo = d.data === diaLocal(agora) && minDoDia(d.refeicao.inicio) - m > 0 && minDoDia(d.refeicao.inicio) - m <= 75;
        if (aberto || logo) opcoes.push({rotulo, titulo: aberto ? `${d.refeicao.nome} no RU até ${d.refeicao.fim}` : `${d.refeicao.nome} no RU às ${d.refeicao.inicio}`,
          texto: prato ? `Hoje tem ${prato}.` : 'Quer ver o cardápio?', ir: {rotulo: 'Ver cardápio', tela: 'ru'}});
      }
      /* (08/12) Tempo livre: pela grade de hoje, a rota até a próxima aula (saindo da sala da
         última), o que dá pra fazer no intervalo e lugares para conhecer quando o dia está livre. */
      const livres: Recomendacao[] = [];
      {
        const m = agora.getHours() * 60 + agora.getMinutes();
        const hojeAulas = ler<AulaGrade[]>(CHAVE_GRADE, []).filter((a) => a.dias.includes(agora.getDay())).sort((a, b) => a.inicio.localeCompare(b.inicio));
        const emAula = hojeAulas.find((a) => minDoDia(a.inicio) <= m && minDoDia(a.fim) > m);
        const proxima = hojeAulas.find((a) => minDoDia(a.inicio) > m);
        const anterior = hojeAulas.filter((a) => minDoDia(a.fim) <= m).pop();
        const fmt = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}` : `${min} min`);
        if (!emAula && proxima) {
          const livre = minDoDia(proxima.inicio) - m;
          if (proxima.predio && proxima.sala && livre <= 240) {
            const de = anterior?.predio && anterior.sala ? `${anterior.predio}/${anterior.sala}` : '';
            livres.push({rotulo, titulo: `${proxima.nome} às ${proxima.inicio}`, texto: `${proxima.local}${de ? ', rota saindo da sua última sala' : ''}`,
              ir: {rotulo: 'Como chegar', tela: '', mapa: `#rota=${de}|${proxima.predio}/${proxima.sala}`}});
          }
          if (livre >= 40) {
            const fazer = livre >= 90
              ? {t: `${fmt(livre)} livres até a próxima aula`, x: 'Dá pra estudar na Biblioteca da UAC, que é silenciosa.', mapa: '#uac/T-005', r: 'Ver no mapa'}
              : m >= 11 * 60 && m < 14 * 60
                ? {t: `${fmt(livre)} livres: hora do almoço`, x: 'Dá tempo de comer no RU e voltar com calma.', mapa: '', r: 'Ver cardápio'}
                : {t: `${fmt(livre)} livres até a próxima aula`, x: 'Um café na cantina da UED ou uma pausa no jardim da UAC.', mapa: '#ued/T-028', r: 'Ver no mapa'};
            livres.push({rotulo, titulo: fazer.t, texto: fazer.x, ir: fazer.mapa ? {rotulo: fazer.r, tela: '', mapa: fazer.mapa} : {rotulo: fazer.r, tela: 'ru'}});
          }
        }
        if (!hojeAulas.length || (!proxima && !emAula)) {
          const passeios: Recomendacao[] = [
            {rotulo, titulo: 'Conheça os laboratórios', texto: 'O LDTEA tem os labs de foguete, energia e nanotecnologia.', ir: {rotulo: 'Ver no mapa', tela: '', mapa: '#ldtea'}},
            {rotulo, titulo: 'Tarde livre?', texto: 'A Biblioteca da UAC fica aberta até as 22h.', ir: {rotulo: 'Ver no mapa', tela: '', mapa: '#uac/T-005'}},
            {rotulo, titulo: 'Passeio pelos containers', texto: 'Na praça dos containers ficam os projetos de extensão.', ir: {rotulo: 'Ver no mapa', tela: '', mapa: '#praca-containers-sul'}},
          ];
          livres.push(passeios[agora.getDate() % passeios.length]);
        }
      }
      opcoes.unshift(...livres);
      // Na demonstração o recado proativo vem primeiro: é ele que mostra o guia puxando assunto sozinho.
      const iCartao = MODO_DEMO && cartao ? opcoes.findIndex((o) => o.chave === cartao.chave_dispensa) : -1;
      if (iCartao > 0) opcoes.unshift(...opcoes.splice(iCartao, 1));
      // dicas do que o app faz e o que falta personalizar entram no rodízio junto
      {
        if (!ler<{feito?: boolean} | null>(CHAVES.ru, null)?.feito) opcoes.push({rotulo, titulo: 'Monte seu prato do RU', texto: 'Aviso quando o cardápio for a sua cara.', ir: {rotulo: 'Montar meu prato', tela: 'ru/entrevista'}});
        if (!ler<string[]>(CHAVES.interesses, []).length) opcoes.push({rotulo, titulo: 'Eventos do seu jeito', texto: 'Escolha os temas que você curte.', ir: {rotulo: 'Escolher temas', tela: 'eventos/interesses'}});
        opcoes.push(
          {rotulo, titulo: 'Sala livre perto de você', texto: 'É só me perguntar.', ir: {rotulo: 'Perguntar', tela: 'milton'}},
          {rotulo, titulo: 'Eventos da semana', texto: 'Palestras, editais e festas.', ir: {rotulo: 'Ver eventos', tela: 'eventos'}},
          {rotulo, titulo: 'Avalie um lugar', texto: 'Sua nota ajuda a turma.', ir: {rotulo: 'Avaliar', tela: 'avaliar'}},
        );
      }
      let vez = 0;
      try { vez = Number(sessionStorage.getItem(CHAVE_RODIZIO) ?? localStorage.getItem(CHAVE_RODIZIO)) || 0; } catch { /* ok */ }
      try {
        if (sessionStorage.getItem(CHAVE_RODIZIO) === null) { vez = (Number(localStorage.getItem(CHAVE_RODIZIO)) || 0) + 1; localStorage.setItem(CHAVE_RODIZIO, String(vez)); sessionStorage.setItem(CHAVE_RODIZIO, String(vez)); }
      } catch { /* ok */ }
      // com tempo livre agora, o rodízio começa por ele
      if (vivo) { setOpcoes(opcoes); setVez(livres.length ? 0 : vez); }
    })();
    return () => { vivo = false; };
  }, []);
  // (08/12) troca sozinha a cada 12 s (a mesma recomendação parada parecia que só havia o RU)
  useEffect(() => {
    if (opcoesProntas.length < 2) return;
    const t = setInterval(() => setVez((v) => v + 1), 12000);
    return () => clearInterval(t);
  }, [opcoesProntas.length]);
  const rec = opcoesProntas.length ? opcoesProntas[vezAgora % opcoesProntas.length] : null;
  const h = new Date().getHours();
  return rec || {rotulo: h < 5 ? 'Boa noite!' : h < 12 ? 'Bom dia!' : h < 18 ? 'Boa tarde!' : 'Boa noite!', titulo: 'Pode me perguntar qualquer coisa', texto: 'Lugares, cardápio do RU, eventos, disciplinas e ônibus.'};
}

function MiltonRecados() {
  const g = useGuia();
  const agora = useAgora();
  const [grade] = useGuardado<AulaGrade[]>(CHAVE_GRADE, []);
  const instalavel = useInstalavel();
  const podeInstalar = usePodeInstalar();
  const {usuario, carregando} = useConta();
  const publico = ler<string>(CHAVES.publico, '');
  const ruFeito = Boolean(ler<{feito?: boolean} | null>(CHAVES.ru, null)?.feito);
  const [interesses] = useGuardado<string[]>(CHAVES.interesses, []);
  const rec = useRecomendacao();
  const [saiu, setSaiu] = useState<Set<string>>(() => new Set());
  const [saindo, setSaindo] = useState(false);
  const [segurando, setSegurando] = useState(false);
  const h = agora.getHours();
  const oi = h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';

  const recados: Recado[] = [];
  // (11/12) Com grade, a aula já está em "Seu dia agora" (HojeAgora, logo acima): não repete aqui.
  const prox = grade.length ? null : proximaAula(grade, agora);
  if (prox?.hoje && prox.faltaMin <= 180) {
    const {aula} = prox;
    recados.push({
      id: 'aula', fixo: true, rotulo: prox.faltaMin === 0 ? 'Aula agora' : `Próxima aula, ${aula.inicio}, ${textoFalta(prox.faltaMin)}`,
      titulo: aula.nome, texto: aula.local || 'Sala não informada',
      acoes: aula.predio && aula.sala ? <Botao onClick={() => abrirNoMapa(`#rota=|${aula.predio}/${aula.sala}`)}>Me leva pra aula</Botao> : undefined,
    });
  } else if (prox) {
    recados.push({id: 'aula-depois', rotulo: `${oi}!`, titulo: `${prox.aula.nome} ${prox.hoje ? 'mais tarde' : `na ${DIAS_LONGOS[prox.dia]}`}`, texto: `Às ${prox.aula.inicio}${prox.aula.local ? `, ${prox.aula.local}` : ''}. Eu te lembro aqui.`});
  }
  if (!grade.length && publico !== 'externo') {
    recados.push({id: 'grade', rotulo: `${oi}! Sou ${g.o}`, titulo: 'Me conta sua grade?', texto: 'Eu mostro a próxima aula aqui, com a rota pronta.',
      acoes: <Botao onClick={() => irPara('grade')}>Contar a grade</Botao>});
  }
  if (contaDisponivel && !usuario && !carregando) {
    recados.push({id: 'conta', rotulo: '', titulo: 'Entra com o Google?', texto: 'Salva sua grade e avaliações em qualquer aparelho.',
      acoes: <Botao onClick={() => { void entrarComGoogle().catch(() => {}); }}>Entrar com o Google</Botao>, humor: 'feliz'});
  }
  if (instalavel) {
    const loja = ehIos() ? LOJA_APPLE : LOJA_PLAY;
    recados.push({id: 'instalar', rotulo: '', titulo: 'Baixa o app?',
      texto: loja || podeInstalar ? 'Abre direto no mapa e funciona sem internet.' : comoInstalar(),
      acoes: loja ? <Botao onClick={() => { location.href = loja; }}>{ehIos() ? 'Abrir na App Store' : 'Abrir na Play Store'}</Botao>
        : podeInstalar ? <Botao onClick={() => { void instalarPeloNavegador(); }}>Instalar o app</Botao> : undefined,
      humor: 'feliz'});
  }
  if (!ruFeito) {
    recados.push({id: 'ru-perfil', rotulo: '', titulo: 'Monte seu prato do RU', texto: 'Aviso quando o cardápio for a sua cara.',
      acoes: <Botao onClick={() => irPara('ru/entrevista')}>Montar meu prato</Botao>});
  }
  if (!interesses.length) {
    recados.push({id: 'eventos-interesses', rotulo: '', titulo: 'Que eventos você curte?', texto: 'Escolha os temas e eu separo pra você.',
      acoes: <Botao onClick={() => irPara('eventos/interesses')}>Escolher temas</Botao>});
  }
  // Por último, a recomendação, que fica (o X tira até a próxima visita).
  recados.push({id: 'recomenda', fixo: true, fechavel: true, rotulo: '', titulo: rec.titulo, texto: rec.texto,
    acoes: rec.ir ? <Botao onClick={() => (rec.ir!.mapa ? abrirNoMapa(rec.ir!.mapa) : irPara(rec.ir!.tela))}>{rec.ir.rotulo}</Botao> : undefined});
  const fila = recados.filter((r) => !saiu.has(r.id) && ((r.fixo && !r.fechavel) || !visto(r.id)));
  const atual = fila[0];

  // A folha acompanha: entra um recado, sai um recado.
  useEffect(() => { folhaMudou(); }, [atual?.id]);

  const tirar = (id: string) => {
    setSaindo(true);
    if (id === 'recomenda' && rec.chave) dispensarCartao(rec.chave);
    setTimeout(() => { marcarVisto(id); setSaiu((s) => new Set(s).add(id)); setSaindo(false); }, 420);
  };

  // Tempo na tela: o recado fixo (aula de hoje) fica; os outros saem sozinhos.
  const DURA = 9000;
  useEffect(() => {
    if (!atual || atual.fixo || segurando || saindo) return;
    const t = setTimeout(() => tirar(atual.id), DURA);
    return () => clearTimeout(t);
  }, [atual?.id, segurando, saindo]);   // eslint-disable-line react-hooks/exhaustive-deps

  if (!atual) return null;
  return (
    <section key={atual.id === 'recomenda' ? `recomenda-${atual.titulo}` : atual.id} className={`milton-cartao milton-cartao--${atual.id} ${saindo ? 'saindo' : ''} ${segurando ? 'segurando' : ''}`} aria-label={`Recado ${g.do}`} aria-live="polite"
      onPointerEnter={() => setSegurando(true)} onPointerLeave={() => setSegurando(false)} onFocus={() => setSegurando(true)} onBlur={() => setSegurando(false)}>
      <button type="button" className="milton-cartao-corpo" aria-label={`Conversar ${g.com}`} onClick={() => irPara('milton')}>
        <Milton tamanho={72} humor={atual.humor || 'neutro'} gesto="acenar" global />
      </button>
      <div className="milton-cartao-balao">
        {atual.rotulo && <small className="milton-cartao-rotulo">{atual.rotulo}</small>}
        <strong>{atual.titulo}</strong>
        <small className="milton-cartao-texto">{atual.texto}</small>
        {atual.id === 'recomenda' ? (
          atual.acoes && <div className="milton-cartao-acoes">{atual.acoes}</div>
        ) : (
          <div className="milton-cartao-acoes">
            {atual.acoes}
            <button type="button" className="link-acao" onClick={() => irPara('milton')}>Perguntar</button>
          </div>
        )}
      </div>
      {(!atual.fixo || atual.fechavel) && <button type="button" className="milton-cartao-fechar" aria-label="Fechar recado" onClick={() => tirar(atual.id)}>
        <Icone nome="acoes/fechar" tamanho={18} />
      </button>}
      {!atual.fixo && <span className="milton-cartao-tempo" style={{animationDuration: `${DURA}ms`}} aria-hidden="true" />}
      {fila.length > 1 && <span className="milton-cartao-pontos" aria-hidden="true">{fila.map((r, i) => <i key={r.id} className={i === 0 ? 'agora' : ''} />)}</span>}
    </section>
  );
}

function EventoDoDia() {
  const e = EVENTOS[0];
  return (
    <button type="button" className="ru-cartao" onClick={() => irPara(`eventos/${e.id}`)}>
      <span className="ru-cartao-prato"><Icone nome="badges/evento" tamanho={28} /></span>
      <span className="ru-cartao-txt"><strong className="ru-cartao-cab">{e.titulo.split(' ')[0]}</strong><span className="ru-cartao-itens">{e.quando}</span></span>
    </button>
  );
}

/* ---------- detalhe de sala ---------- */

// A sala aberta na folha (marcada pelos motores em shared/sala-aberta.ts).
function useSalaAberta(): SalaAberta | null {
  const [sala, setSala] = useState<SalaAberta | null>(null);
  useEffect(() => {
    const v = el('v-detalhe');
    const ler = () => setSala(v && !v.hidden ? salaDoDetalhe() : null);
    const obs = new MutationObserver(ler);
    if (v) obs.observe(v, {attributes: true, attributeFilter: ['hidden', 'data-sala']});
    ler();
    return () => obs.disconnect();
  }, []);
  return sala;
}

/* Sala (29/11): as avaliações gerais e as fotos aparecem logo abaixo do nome, sem precisar
   tocar em nada. Nota, quantas avaliações, as marcas mais citadas e o comentário mais recente
   (views públicas do Supabase, sem autor) e as fotos da coleta (/api/records/gallery). Sem
   nada ainda, um convite curto para avaliar ou fotografar. Tocar no bloco abre todas. */
interface FotoSala {url: string}
async function fotosDaSala(sala: SalaAberta): Promise<FotoSala[]> {
  try {
    const r = await fetch(`/api/records/gallery?building=${encodeURIComponent(sala.predioNome)}`, {credentials: 'same-origin', signal: AbortSignal.timeout(6000)});
    if (!r.ok) return [];
    const lista = await r.json() as {id: string; code: string | null; photo_count: number | null; updated_at?: string; created_at?: string}[];
    const daSala = lista.filter((x) => (x.code || '').toLowerCase() === sala.codigo.toLowerCase() && (x.photo_count || 0) > 0);
    return daSala.flatMap((x) => Array.from({length: Math.min(6, x.photo_count || 0)}, (_, i) => ({url: `/api/records/${x.id}/photo?index=${i}&v=${encodeURIComponent(x.updated_at || x.created_at || '')}`}))).slice(0, 8);
  } catch { return []; }
}

function DetalheExtra({sala}: {sala: SalaAberta}) {
  const id = idDaSala(sala);
  const tipo = tipoDoLugar(sala);
  const [resumo, setResumo] = useState<Resumo | null>(null);
  const [fotos, setFotos] = useState<FotoSala[]>([]);
  const [pronto, setPronto] = useState(false);
  useEffect(() => {
    let vivo = true;
    setResumo(null); setFotos([]); setPronto(false);
    void Promise.all([resumoDe(tipo.alvo, id), fotosDaSala(sala)]).then(([r, f]) => {
      if (!vivo) return;
      setResumo(r); setFotos(f); setPronto(true);
    });
    return () => { vivo = false; };
  }, [tipo.alvo, id]);   // eslint-disable-line react-hooks/exhaustive-deps
  const ir = (tela: string) => { lembrarSala(sala); irPara(tela); };
  const todas = () => ir(tipo.alvo === 'sala' ? `sala/${id}` : `local/${id}`);
  const tem = Boolean(resumo && resumo.total > 0 && resumo.nota !== null);
  // (08/12) Uma linha, como a nota da ficha do prédio: estrelas, total, "Avaliar" e "Foto";
  // as fotos (se houver) numa fileira logo abaixo.
  const nota = tem ? resumo!.nota! : 0;
  const n = nota.toLocaleString('pt-BR', {minimumFractionDigits: 1, maximumFractionDigits: 1});
  return (
    <section className="sala-nota" aria-label="Avaliações e fotos" aria-busy={!pronto}>
      {tem && <strong className="lugar-nota-num">{n}</strong>}
      <span className="lugar-estrelas" role="img" aria-label={tem ? `${n} de 5 estrelas` : 'Sem avaliações'}>
        {Array.from({length: 5}, (_, i) => <i key={i} className="lugar-estrela" style={{'--cheio': `${Math.round(Math.max(0, Math.min(1, nota - i)) * 100)}%`} as React.CSSProperties} />)}
      </span>
      {tem ? <button type="button" className="sala-nota-acao sala-nota-acao--total" onClick={todas}>({resumo!.total})</button> : <span>{pronto ? 'Sem avaliações ainda' : 'Carregando…'}</span>}
      <button type="button" className="sala-nota-acao" onClick={() => ir(`avaliar/lugar/${id}`)}>Avaliar</button>
      <button type="button" className="sala-nota-acao" onClick={() => ir(`avaliar/foto-sala/${id}`)}>Foto</button>
      {fotos.length > 0 && (
        <div className="sala-nota-fotos">
          {fotos.map((f, i) => <button key={f.url} type="button" onClick={todas} aria-label={`Foto ${i + 1}`}><img src={f.url} alt="" loading="lazy" /></button>)}
        </div>
      )}
    </section>
  );
}

/* ---------- rota em andamento ---------- */

function useNavegando(): boolean {
  const [nav, setNav] = useState(document.body.classList.contains('navegando'));
  useEffect(() => {
    const obs = new MutationObserver(() => setNav(document.body.classList.contains('navegando')));
    obs.observe(document.body, {attributes: true, attributeFilter: ['class']});
    return () => obs.disconnect();
  }, []);
  return nav;
}

function NavegacaoAtiva() {
  const [, setTique] = useState(0);
  useEffect(() => {
    const passos = el('r-passos');
    const obs = new MutationObserver(() => setTique((t) => t + 1));
    if (passos) obs.observe(passos, {subtree: true, attributes: true, childList: true});
    // "Centralizar" (navegar.ts mostra #r-seguir quando a pessoa arrasta o mapa): o painel some
    // navegando, então o botão aparece aqui, flutuando sobre o mapa.
    const seguir = el('r-seguir');
    if (seguir) obs.observe(seguir, {attributes: true, attributeFilter: ['hidden']});
    const t = setInterval(() => setTique((x) => x + 1), 15000);
    return () => { obs.disconnect(); clearInterval(t); };
  }, []);
  const centralizar = el('r-seguir') ? !el('r-seguir')!.hidden : false;
  const passo = (el('r-passos')?.querySelector('.cp-step.atual') || el('r-passos')?.querySelector('.cp-step'));
  const texto = passo?.querySelector('.txt')?.firstChild?.textContent || 'Siga a linha no mapa';
  const metros = passo?.querySelector('.txt small')?.textContent || '';
  // A seta acompanha a manobra do passo (esquerda, direita, entrar, subir...), não fica fixa.
  const tipo = [...(passo?.classList || [])].find((c) => c in MANOBRA) || 'reto';
  const minutos = parseInt(el('r-tempo')?.textContent || '0', 10) || 0;
  const chega = new Date(Date.now() + minutos * 60000).toLocaleTimeString('pt-BR', {hour: 'numeric', minute: '2-digit'});
  const destino = el('r-para')?.querySelector('.rotulo')?.textContent || '';
  return (
    <>
      <div className="nav-faixa" role="status" aria-live="polite">
        <Icone nome={`acoes/${MANOBRA[tipo] || 'seguir-reto'}`} tamanho={30} />
        <span><strong>{metros || 'Agora'}</strong><small>{texto}</small></span>
      </div>
      <button type="button" className="nav-falar" onClick={() => irPara('milton/ouvindo')}>
        <Milton tamanho={40} humor="ouvindo" seguir={false} ia />
        <span><strong>Pode falar</strong><small>“Tem banheiro no caminho?”</small></span>
      </button>
      {centralizar && (
        <button type="button" className="nav-centralizar" onClick={() => el('r-seguir')?.click()}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 4L4 11l7 2 2 7z" /></svg>
          Centralizar
        </button>
      )}
      <div className="nav-rodape">
        <span><strong className="t-h1">Chega {chega}</strong><small>{el('r-tempo')?.textContent}<span className="sep"> </span>{el('r-distancia')?.textContent?.replace(' a pé', '')}{destino ? `, ${destino}` : ''}</small></span>
        <Botao tipo="secundario" onClick={() => el('r-parar')?.click()}>Encerrar</Botao>
      </div>
    </>
  );
}

/* ---------- sugestão do Milton sob a busca ---------- */

function SugestaoMilton() {
  const g = useGuia();
  const [ver, setVer] = useState(false);
  const [porque, setPorque] = useState(false);
  useEffect(() => {
    let visto = false;
    try { visto = sessionStorage.getItem('fcte-sugestao') === '1'; } catch { /* ok */ }
    if (visto) return;
    const t = setTimeout(() => setVer(true), 3500);
    return () => clearTimeout(t);
  }, []);
  const fechar = () => { setVer(false); try { sessionStorage.setItem('fcte-sugestao', '1'); } catch { /* ok */ } };
  if (!ver) return null;
  const h = new Date().getHours();
  return (
    <aside className="sugestao-mapa" aria-label={`Sugestão ${g.do}`}>
      <div className="sugestao-mapa-cab">
        <Milton tamanho={40} humor="feliz" />
        <span><small className="t-rotulo">{h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}<span className="sep"> </span>pra você</small><strong>Hackathon hoje às 18h no UED</strong>
          <small>Você curtiu 3 eventos de programação e sai da aula às 17h50, ali do lado.</small></span>
      </div>
      <div className="botoes-linha"><Botao onClick={fechar}>Me lembra às 17h50</Botao><Botao tipo="secundario" onClick={fechar}>Agora não</Botao></div>
      <button type="button" className="link-acao" onClick={() => setPorque(!porque)} aria-expanded={porque}>Por que estou vendo isso?</button>
      {porque && <p className="t-legenda">Uso seus interesses e sua grade, que ficam só neste aparelho. Dá pra mudar no Perfil.</p>}
    </aside>
  );
}

/* ---------- câmera da busca: cartaz, placa, sala ou prato (28/11; placa 10/12) ---------- */

type Foto = 'cartaz' | 'placa' | 'sala' | 'prato';
interface Candidato {predio_id: string; predio: string; id: string; nome: string; andar: string; mapa: string}
function palpiteDaFoto(): Foto {
  // Palpite do Milton sem IA: hora do almoço/jantar = prato; sala aberta no mapa = sala; senão cartaz.
  const m = new Date().getHours() * 60 + new Date().getMinutes();
  if ((m >= 660 && m <= 870) || (m >= 1050 && m <= 1170)) return 'prato';
  if (salaDoDetalhe()) return 'sala';
  return 'cartaz';
}

function CameraBusca() {
  const entrada = useRef<HTMLInputElement>(null);
  const [foto, setFoto] = useState('');
  const [tipo, setTipo] = useState<Foto>('cartaz');
  const {usuario} = useConta();
  // "Onde eu tô?": a placa da sala, lida pela IA (/api/onde-estou), vira o ponto no mapa.
  const [lendo, setLendo] = useState(false);
  const [candidatos, setCandidatos] = useState<Candidato[] | null>(null);
  const [avisoPlaca, setAvisoPlaca] = useState('');
  const fecharFolha = () => { URL.revokeObjectURL(foto); setFoto(''); setCandidatos(null); setAvisoPlaca(''); };
  const lerPlaca = async () => {
    if (!usuario && !MODO_DEMO) { setAvisoPlaca('Entre com Google no Perfil para eu ler a placa: a leitura usa a sua conta.'); return; }
    setLendo(true); setAvisoPlaca('');
    try {
      const corpo = new FormData();
      corpo.append('imagem', await (await fetch(foto)).blob(), 'placa.jpg');
      corpo.append('consentimento', 'true');
      const r = await fetch('/api/onde-estou', await comConta({method: 'POST', body: corpo}));
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setAvisoPlaca(d.detail || 'Não consegui ler agora. Escolha o lugar no mapa.'); return; }
      dispatchEvent(new CustomEvent('fcte-acao', {detail: 'placa'}));
      if (d.confianca === 'alta') { const c = d.candidatos[0] as Candidato; fecharFolha(); abrirNoMapa(c.mapa); return; }
      setCandidatos(d.candidatos);
      setAvisoPlaca(d.candidatos.length ? `Li ${(d.lido as string[]).join(', ') || 'a placa'}. Qual destes?` : 'Não achei placa de sala nessa foto. Tenta de mais perto, de frente para a placa.');
    } catch { setAvisoPlaca('Não consegui ler agora. Escolha o lugar no mapa.'); }
    finally { setLendo(false); }
  };
  useEffect(() => {
    const b = el('camera-busca');
    const abrir = () => entrada.current?.click();
    b?.addEventListener('click', abrir);
    return () => b?.removeEventListener('click', abrir);
  }, []);
  const seguir = () => {
    if (tipo === 'placa') { void lerPlaca(); return; }
    const url = foto;
    setFoto('');
    if (tipo === 'cartaz') { void import('./EventosReais.tsx').then((m) => { m.definirFotoDoCartaz(url); irPara('eventos/confere'); }); return; }
    if (tipo === 'prato') { irPara('avaliar/almoco'); return; }
    dispatchEvent(new CustomEvent('fcte-acao', {detail: 'foto'}));
    const sala = salaDoDetalhe();
    if (sala) { lembrarSala(sala); irPara(`avaliar/lugar/${idDaSala(sala)}`); }
    else irPara('avaliar/foto-sala');
  };
  const OPCOES: {id: Foto; titulo: string; texto: string; icone: string}[] = [
    {id: 'cartaz', titulo: 'Cartaz de evento', texto: 'Leio título, data e local e você publica', icone: 'badges/evento'},
    {id: 'placa', titulo: 'Placa de sala', texto: 'Digo onde você está no mapa, com o andar', icone: 'acoes/minha-localizacao'},
    {id: 'sala', titulo: 'Foto de sala', texto: 'Atualiza o mapa: projetor, tomadas, cadeiras', icone: 'badges/aula'},
    {id: 'prato', titulo: 'Prato do RU', texto: 'Mostra como veio de verdade hoje', icone: 'badges/ru'},
  ];
  return (
    <>
      <input ref={entrada} type="file" accept="image/*" capture="environment" hidden
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; setTipo(palpiteDaFoto()); setFoto(URL.createObjectURL(f)); }} />
      <Folha aberta={Boolean(foto)} aoFechar={fecharFolha} rotulo="O que é essa foto?">
        <header className="topo"><Milton tamanho={40} humor="pensando" seguir={false} ia /><div className="topo-texto"><h2 className="t-h1">O que é essa foto?</h2><p>Acho que é {OPCOES.find((o) => o.id === tipo)!.titulo.toLowerCase()}. Confere?</p></div></header>
        {foto && <img className="foto-previa" src={foto} alt="Foto tirada agora" />}
        <div className="lista-opcoes" role="radiogroup" aria-label="Tipo da foto">
          {OPCOES.map((o) => (
            <button key={o.id} type="button" role="radio" aria-checked={tipo === o.id} className={`opcao ${tipo === o.id ? 'opcao--ativa' : ''}`} onClick={() => setTipo(o.id)}>
              <span className="opcao-icone"><Icone nome={o.icone} tamanho={36} /></span>
              <span className="opcao-texto"><strong>{o.titulo}</strong><small>{o.texto}</small></span>
            </button>
          ))}
        </div>
        {tipo === 'placa' && <p className="t-legenda">A foto vai ao Gemini só para ler a placa, com rostos borrados antes, e não fica guardada. Sua localização não sai do celular.</p>}
        {avisoPlaca && <p className="nota-sutil" role="status">{avisoPlaca}</p>}
        {candidatos && candidatos.length > 0 && (
          <div className="lista-opcoes">{candidatos.map((c) => (
            <button key={`${c.predio_id}/${c.id}`} type="button" className="opcao" onClick={() => { fecharFolha(); abrirNoMapa(c.mapa); }}>
              <span className="opcao-texto"><strong>{c.nome}</strong><small>{c.predio}<span className="sep"> </span>{c.andar}</small></span>
            </button>
          ))}</div>
        )}
        <Botao bloco disabled={lendo} onClick={seguir}>{lendo ? 'Lendo a placa…' : 'Continuar'}</Botao>
      </Folha>
    </>
  );
}

/* ---------- linha do dia: "Sábado, 28 · 21° nublado" (o tempo vem do chip do clima.ts) ---------- */

function InicioDia() {
  const agora = useAgora(60000);
  const [tempo, setTempo] = useState<{ico: string; temp: string; txt: string} | null>(null);
  useEffect(() => {
    const ler = () => {
      const c = document.querySelector('.cl-chip');
      if (!c) return;
      setTempo({ico: c.querySelector('.cl-chip-ico')?.innerHTML || '', temp: c.querySelector('.cl-chip-temp')?.textContent || '', txt: (c.querySelector('.cl-chip-txt')?.textContent || '').toLowerCase()});
    };
    ler();
    const t = setInterval(ler, 20000);
    addEventListener('clima-pronto', ler);
    const b = el('inicio-dia');
    const abrir = () => (document.querySelector('.cl-chip') as HTMLButtonElement | null)?.click();
    b?.addEventListener('click', abrir);
    return () => { clearInterval(t); removeEventListener('clima-pronto', ler); b?.removeEventListener('click', abrir); };
  }, []);
  const dia = agora.toLocaleDateString('pt-BR', {weekday: 'long', day: 'numeric'}).replace(/^./, (c) => c.toUpperCase());
  return (
    <>
      <span className="inicio-dia-ico" aria-hidden="true" dangerouslySetInnerHTML={{__html: tempo?.ico || ''}} />
      <span className="inicio-dia-txt">
        <strong>{tempo?.temp || '—'}</strong>
        <small>{tempo?.txt ? tempo.txt.replace(/^./, (c) => c.toUpperCase()) : 'Tempo no campus'}</small>
        <small className="inicio-dia-dia">{dia}</small>
      </span>
    </>
  );
}

/* ---------- câmera e microfone num botão só (28/11) ---------- */

function BotaoFalarFoto() {
  const [aberto, setAberto] = useState(false);
  const [temVoz, setTemVoz] = useState(false);
  useEffect(() => {
    const b = el('busca-mais');
    const alternar = (e: Event) => { e.stopPropagation(); setTemVoz(!el('falar')?.hidden); setAberto((x) => !x); };
    const fechar = () => setAberto(false);
    b?.addEventListener('click', alternar);
    addEventListener('click', fechar);
    return () => { b?.removeEventListener('click', alternar); removeEventListener('click', fechar); };
  }, []);
  useEffect(() => { el('busca-mais')?.setAttribute('aria-expanded', String(aberto)); }, [aberto]);
  if (!aberto) return null;
  return createPortal(
    <div className="busca-menu" role="menu" onClick={(e) => e.stopPropagation()}>
      {temVoz && <button type="button" role="menuitem" onClick={() => { setAberto(false); el('falar')?.click(); }}><Icone nome="acoes/microfone" tamanho={22} /><span><strong>Falar</strong><small>"Quero ir pra cantina da UED"</small></span></button>}
      <button type="button" role="menuitem" onClick={() => { setAberto(false); el('camera-busca')?.click(); }}><Icone nome="acoes/camera" tamanho={22} /><span><strong>Tirar foto</strong><small>Cartaz, sala ou prato do RU</small></span></button>
    </div>,
    document.querySelector('.cp-top') || document.body,
  );
}

export function MapaExtras({ativo}: {ativo: boolean}) {
  const sala = useSalaAberta();
  const navegando = useNavegando();
  const [linhasDoDia, setLinhasDoDia] = useState<number | null>(null);
  return (
    <>
      {/* (11/12) No mapa, a recomendação é "Seu dia agora". O recado do guia que ficava passando
          só aparece quando não há nada do dia para mostrar (sem grade, à noite): é ele que
          convida a contar a grade, montar o prato do RU, instalar o app. */}
      <Portal id="inicio-extra"><HojeAgora aoMudar={folhaMudou} aoContar={setLinhasDoDia} />{linhasDoDia === 0 && <MiltonRecados />}</Portal>
      {PROTOTIPO && <Portal id="hoje-extra"><EventoDoDia /></Portal>}
      {sala && <Portal id="detalhe-extra"><DetalheExtra key={idDaSala(sala)} sala={sala} /></Portal>}
      {navegando && <Portal id="nav-extra"><NavegacaoAtiva /></Portal>}
      <CameraBusca />
      <Portal id="inicio-dia"><InicioDia /></Portal>
      <BotaoFalarFoto />
      {PROTOTIPO && ativo && !navegando && <SugestaoMilton />}
    </>
  );
}

