/* Busca, detalhe, rotas a pé, GPS e botões do mapa no motor Three.js.
   Usa os mesmos painéis do index.html que o campus.ts (MapLibre) usa (#busca, #v-lista,
   #v-detalhe, #v-rota, #v-mira, botões da lateral) e o mesmo motor de rotas (rotas.ts, num
   Web Worker): a lógica do A* não muda de um motor para o outro, só o desenho.
   Links: #rota=origem|destino[|a], #predio, #predio/sala e #aqui=lat,lng. */
import type {Mapa3D, TrechoRota} from './cena.ts';
import {alturaEm} from './relevo.ts';
import {paraLocal} from './geo.ts';
import {dentroDe, type Alvo, type Linha, type ResultadoRota, type Rota} from '../campus/rotas.ts';
import {entenderFrase, lerHashRota, montarHashRota} from '../campus/rotavista.ts';
import {criarGpsCampus} from '../campus/gps.ts';
import {registrarNavegacaoChat} from '../campus/navegacao_chat.ts';
import {infoDe} from '../shared/ambientes.ts';
import {iconeHtml} from '../shared/icone-ambiente.ts';
import {tipoDoPredio} from '../campus/predios_icones.ts';
import {imgFigma, urlFigma} from '../ui/figma-urls.ts';
import {miltonSvg} from '../ui/milton.ts';
import type {Colecao, Feicao, LngLat, Planta} from '../shared/tipos.ts';
import {alturaDoConteudo, alturaFolhaInicio} from '../shared/folha-inicio.ts';
import {PROTOTIPO} from '../app/prototipo.ts';
import {trocarTemaDe} from '../app/tema-transicao.ts';
import {HORA_INI, NOME_NIVEL, carregarTurmas, type MovimentoAulas, hhmm, movimentoDaFila, movimentoDoPredio, nomeCurto, nomeDaDisciplina, temMovimento, type Movimento} from '../campus/movimento.ts';
import {lerGrade} from '../app/grade.ts';
import {marcarSalaAberta} from '../shared/sala-aberta.ts';
import {preencherDestino} from '../shared/destino.ts';
import {MANOBRA} from '../shared/manobra.ts';
import {guia} from '../pets/guia.ts';
import {PARADAS} from '../app/dia.ts';
import {registrarNavDia} from './maquete.ts';

type Ponta = Alvo & {nome: string};
interface Item {
  rotulo: string; extra: string; icone: string; chave: string; limpa: string;
  alvo: Ponta; centro: LngLat; predio: string; sala?: string; andar?: number;
}
type Vista = 'v-inicio' | 'v-lista' | 'v-detalhe' | 'v-rota' | 'v-mira';
interface SpeechRecognitionLike {
  lang: string; start(): void;
  onresult: ((ev: {results: ArrayLike<ArrayLike<{transcript: string}>>}) => void) | null;
  onend: (() => void) | null; onerror: (() => void) | null;
}

const $ = (id: string) => document.getElementById(id) as HTMLElement;
const semAcento = (t: string) => (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const limpar = (t: string) => semAcento(t).replace(/[^a-z0-9]/g, '');
const LARGO = matchMedia('(min-width: 900px)');
const distTexto = (m: number) => (m < 1000 ? `${Math.max(5, Math.round(m / 5) * 5)} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`);
const metros = ([a, b]: LngLat, [c, d]: LngLat) => Math.hypot((c - a) * 111320 * Math.cos((b * Math.PI) / 180), (d - b) * 110574);

function anelDe(f: Feicao): LngLat[] {
  const g = f.geometry as {type: string; coordinates: unknown};
  if (g.type === 'Polygon') return (g.coordinates as LngLat[][])[0];
  if (g.type === 'MultiPolygon') return (g.coordinates as LngLat[][][])[0][0];
  return [];
}
const centroDe = (anel: LngLat[]): LngLat => {
  const xs = anel.map((p) => p[0]), ys = anel.map((p) => p[1]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
};

/* Atalhos (os mesmos do mapa MapLibre). */
const ATALHOS: {nome: string; cats: string[]; filtro?: RegExp; icone: string}[] = [
  {nome: 'Banheiros', cats: ['banheiro'], icone: 'wc'},
  {nome: 'Lanche e copa', cats: ['convivencia'], icone: 'cafe'},
  {nome: 'Salas de aula', cats: ['sala'], filtro: /aula/i, icone: 'sala'},
  {nome: 'Laboratórios', cats: ['laboratorio'], icone: 'laboratorio'},
  {nome: 'Escadas', cats: ['escada'], icone: 'escada'},
  {nome: 'Acessível', cats: ['elevador', 'rampa'], icone: 'elevador'},
];

/* Ícone de cada passo da rota (do Figma; rampa sem ícone no Figma fica com o desenho antigo). */
function iconePasso(icone: string): string {
  return imgFigma(`acoes/${MANOBRA[icone] || 'seguir-reto'}`, 22);
}

export function instalarNavegacao(mapa: Mapa3D, focarSala: (predio: string, codigo: string) => void): {abrirPredio: (id: string) => boolean} {
  let campus: Colecao | null = null;
  const plantas = new Map<string, Planta>();
  let predioNaFicha: Item | null = null;   // prédio da ficha aberta (preencherPredio)
  let indice: Item[] = [];
  let escolhendo: 'origem' | 'destino' | null = null;
  let rota: {origem: Ponta | null; destino: Ponta | null; acessivel: boolean; resultado: Rota | null} | null = null;
  let historico: Vista[] = [];
  let navegando = false, vez = 0;
  // prévia da rota na ficha do prédio (fichaDeLugar)
  let previaFicha: {predio: string; vez: number} | null = null;
  let vezPrevia = 0, ultimaPrevia: {res: Rota; origem: Ponta} | null = null;

  /* ---------------------------------------------------------------- folha (painel) */
  const VISTAS: Vista[] = ['v-inicio', 'v-lista', 'v-detalhe', 'v-rota', 'v-mira'];
  // Recolhida, a folha mostra o início inteiro (Figma 39:1013: próxima aula, dica, botão e os
  // cartões do dia), até 55% da tela; o resto rola.
  const alturaInicio = () => alturaFolhaInicio(120);
  type Altura = 'mini' | 'baixo' | 'meio' | 'alto';
  // mini: só a alça aparece e o mapa fica livre (arrastando para baixo ou tocando na alça).
  const ALTURA_PX: Record<Altura, () => number> = {mini: () => 52, baixo: () => alturaInicio(), meio: () => innerHeight * .5, alto: () => innerHeight - 170};
  function altura(nome: Altura) {
    const painel = $('painel');
    // (08/12) Recolher a folha com a ficha de prédio/sala aberta deixava a folha vazia e o seletor
    // de andares sozinho em cima do mapa: recolher fecha a ficha (volta ao início).
    if (nome === 'mini' && !$('v-detalhe').hidden && ['predio', 'sala'].includes($('v-detalhe').dataset.tipo || '')) { inicio(); return; }
    painel.dataset.altura = nome;
    painel.style.removeProperty('height');
    if (LARGO.matches) { document.documentElement.style.removeProperty('--folha'); return; }
    document.documentElement.style.setProperty('--folha', `${Math.round(ALTURA_PX[nome]())}px`);
    document.body.classList.toggle('folha-aberta', nome === 'meio' || nome === 'alto');
    document.body.classList.toggle('folha-recolhida', nome === 'mini');
    $('alca').setAttribute('aria-label', nome === 'mini' ? 'Abrir o painel' : 'Recolher o painel');
    $('alca').setAttribute('aria-expanded', String(nome !== 'mini'));
  }

  // Os recados do Milton entram e saem do início: a folha recolhida acompanha a altura.
  // Sem recado nenhum, folha meio aberta no início não mostra nada: desce até a alça. Vale ao
  // voltar de outra tela (ex.: a Grade) e quando o cartão muda de tamanho.
  const ajustarInicio = () => {
    if ($('v-inicio').hidden || document.body.classList.contains('app-tela-aberta') || $('painel').classList.contains('arrastando')) return;
    const alt = $('painel').dataset.altura;
    const vazio = !document.querySelector('#v-inicio .fi, #v-inicio .milton-cartao, #v-inicio .ru-cartao, #v-inicio .proxima-aula, #v-inicio .hoje-agora');
    document.body.classList.toggle('folha-vazia', vazio);
    if (alt === 'baixo' || (vazio && alt === 'meio')) altura('baixo');
  };
  addEventListener('folha-inicio-mudou', ajustarInicio);
  addEventListener('popstate', () => setTimeout(ajustarInicio, 60));
  new MutationObserver(() => setTimeout(ajustarInicio, 60)).observe(document.body, {attributes: true, attributeFilter: ['class']});
  {
    const extra = document.getElementById('inicio-extra');
    if (extra && 'ResizeObserver' in window) new ResizeObserver(() => ajustarInicio()).observe(extra);
  }

  // Quem abre a ficha de sala (interiores.ts) muda o data-altura direto: a folha só fica
  // "recolhida" (conteúdo escondido) enquanto estiver mesmo em 'mini'.
  new MutationObserver(() => {
    const mini = $('painel').dataset.altura === 'mini';
    document.body.classList.toggle('folha-recolhida', mini);
    $('alca').setAttribute('aria-expanded', String(!mini));
  }).observe($('painel'), {attributes: true, attributeFilter: ['data-altura']});

  /* Alça da folha: arrasta (acompanha o dedo e encaixa na altura mais perto) ou toca
     (recolhe para ver o mapa / volta). Teclado: Enter e espaço fazem o mesmo que o toque. */
  {
    const alca = $('alca'), painel = $('painel');
    alca.setAttribute('role', 'button');
    alca.tabIndex = 0;
    alca.removeAttribute('aria-hidden');
    alca.setAttribute('aria-controls', 'painel');
    let y0 = 0, h0 = 0, ativo = false, moveu = false;
    const atual = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--folha')) || ALTURA_PX.baixo();
    const alternar = () => altura(painel.dataset.altura === 'mini' ? 'baixo' : 'mini');
    alca.addEventListener('pointerdown', (ev) => {
      if (LARGO.matches) return;
      ativo = true; moveu = false; y0 = ev.clientY; h0 = atual();
      painel.classList.add('arrastando');
      alca.setPointerCapture(ev.pointerId);
    });
    alca.addEventListener('pointermove', (ev) => {
      if (!ativo) return;
      const dy = y0 - ev.clientY;
      if (Math.abs(dy) > 6) moveu = true;
      if (!moveu) return;
      const h = Math.max(ALTURA_PX.mini(), Math.min(ALTURA_PX.alto(), h0 + dy));
      document.documentElement.style.setProperty('--folha', `${Math.round(h)}px`);
    });
    const soltar = (ev: PointerEvent) => {
      if (!ativo) return;
      ativo = false;
      painel.classList.remove('arrastando');
      if (alca.hasPointerCapture(ev.pointerId)) alca.releasePointerCapture(ev.pointerId);
      if (!moveu) { alternar(); return; }
      // Encaixa na altura mais perto; um puxão rápido para baixo recolhe.
      const h = atual();
      const desceu = h < h0 - 40;
      const nomes = (Object.keys(ALTURA_PX) as Altura[]);
      let alvo = nomes.reduce((a, b) => (Math.abs(ALTURA_PX[b]() - h) < Math.abs(ALTURA_PX[a]() - h) ? b : a));
      if (desceu && alvo === 'baixo' && h < ALTURA_PX.baixo() - 40) alvo = 'mini';
      altura(alvo);
    };
    alca.addEventListener('pointerup', soltar);
    alca.addEventListener('pointercancel', soltar);
    alca.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); alternar(); } });
  }
  // O início ganha conteúdo depois (React: próxima aula, cartões do dia): a folha acompanha.
  new ResizeObserver(() => {
    if ($('painel').dataset.altura === 'baixo' && !$('v-inicio').hidden && !$('painel').classList.contains('arrastando')) altura('baixo');
  }).observe($('v-inicio'));
  /* Meia-tela do tamanho do que mostra (28/11: a da rota sobrava espaço vazio): destino, rota e
     lista ficam na altura do conteúdo, até 62% da tela; o mapa fica com o resto. */
  /* (08/12) Ficha de prédio: no máximo ~44% da tela (o resto rola dentro da folha), para o
     prédio caber inteiro no mapa acima dela. */
  const alturaDaFolha = () => alturaDoConteudo(!$('v-detalhe').hidden && $('v-detalhe').dataset.tipo === 'predio' ? .44 : .62);
  const ajustar = () => {
    const painel = $('painel');
    if (LARGO.matches || painel.dataset.altura !== 'meio' || painel.classList.contains('arrastando') || document.body.classList.contains('buscando')) return;
    document.documentElement.style.setProperty('--folha', `${alturaDaFolha()}px`);
  };
  const vigiaAltura = new ResizeObserver(() => requestAnimationFrame(ajustar));
  for (const v of ['v-detalhe', 'v-rota', 'v-mira']) vigiaAltura.observe($(v));
  function mostrar(v: Vista, alt?: 'baixo' | 'meio' | 'alto', empilhar = true) {
    const atual = VISTAS.find((x) => !$(x).hidden);
    if (empilhar && atual && atual !== v && atual !== 'v-lista') historico.push(atual);
    // saiu da ficha do prédio: a prévia da rota sai do mapa (indo para a rota, ela é refeita lá)
    if (v !== 'v-detalhe') apagarPrevia();
    // Direção da entrada (movimento.css): para a frente vem da direita; voltando, da esquerda.
    $('painel').dataset.dir = empilhar && v !== 'v-inicio' ? 'frente' : 'tras';
    for (const x of VISTAS) $(x).hidden = x !== v;
    $('painel').querySelector('.cp-sheet-body')!.scrollTop = 0;
    // Figma 52:2833 (Busca): os resultados viram uma tela própria, com voltar ao lado do campo.
    const buscando = v === 'v-lista' && !LARGO.matches;
    document.body.classList.toggle('buscando', buscando);
    $('busca-voltar').hidden = !buscando;
    if (alt) altura(alt);
    if (alt === 'meio') requestAnimationFrame(ajustar);
    if (buscando) {
      const topo = document.querySelector('.cp-top .cp-search')!.getBoundingClientRect().bottom + 12;
      document.documentElement.style.setProperty('--folha', `${Math.round(innerHeight - topo)}px`);
    }
  }
  function voltarVista() {
    const anterior = historico.pop();
    if (!anterior || anterior === 'v-inicio') { inicio(); return; }
    mostrar(anterior, 'meio', false);
  }
  function inicio() {
    historico = [];
    mapa.destacarPredio(null);
    escolhendo = null;
    mostrar('v-inicio', 'baixo', false);
    for (const b of $('atalhos').querySelectorAll('button')) b.setAttribute('aria-pressed', 'false');
  }

  /* (08/12) Afastou o mapa bem além do prédio (pinça ou roda) com a ficha aberta: a ficha e o
     seletor de andares saem, em vez de ficarem presos em cima da vista do campus inteiro. */
  {
    let t = 0;
    const conferir = () => {
      clearTimeout(t);
      t = window.setTimeout(() => {
        if ($('v-detalhe').hidden || $('v-detalhe').dataset.tipo !== 'predio' || document.body.classList.contains('interior-aberto')) return;
        if (mapa.zoom() < 16.4) inicio();
      }, 450);
    };
    mapa.canvas.addEventListener('wheel', conferir, {passive: true});
    mapa.canvas.addEventListener('pointerup', conferir);
    mapa.canvas.addEventListener('touchend', conferir, {passive: true});
  }

  function aviso(texto: string, ms = 3500) {
    const el = $('aviso');
    el.textContent = texto;
    el.hidden = false;
    clearTimeout(Number(el.dataset.t));
    el.dataset.t = String(setTimeout(() => { el.hidden = true; }, ms));
  }

  /* ---------------------------------------------------------------- dados e índice */
  const json = (u: string) => fetch(u, {credentials: 'same-origin'}).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${u}: ${r.status}`))));
  let rotasProntas: (() => void) | null = null;
  const esperaRotas = new Promise<void>((ok) => { rotasProntas = ok; });
  let worker: Worker | null = null;
  const pedidos = new Map<number, (r: ResultadoRota | null) => void>();
  let seq = 0;

  function nomeAndar(p: Planta, nivel: number) {
    return p.andares.find((a) => a.nivel === nivel)?.nome || (nivel === 0 ? 'Térreo' : `${nivel}º andar`);
  }
  function alturaPiso(predio: string, andar: number) {
    const props = (plantas.get(predio)?.doc as {properties?: {referencia_vertical_m?: number; pe_direito?: number}} | undefined)?.properties;
    if (!predio || !props) return .05;
    return (props.referencia_vertical_m ?? 0) + andar * (props.pe_direito ?? 4.1) + .12;
  }

  function montarIndice() {
    const itens: Item[] = [];
    for (const f of campus?.features || []) {
      const p = f.properties;
      if (!['predio', 'quadra'].includes(String(p.tipo)) || !(p.nome || p.predio)) continue;
      const planta = p.predio ? plantas.get(String(p.predio)) : undefined;
      const tipo = tipoDoPredio({...p, nome: `${p.nome || ''} ${planta?.titulo || ''}`});
      const rotulo = planta ? `${planta.nome}${planta.titulo ? `, ${planta.titulo}` : ''}` : String(p.nome || p.predio);
      const anel = anelDe(f);
      itens.push({rotulo, extra: planta ? `${planta.andares.length} ${planta.andares.length === 1 ? 'andar' : 'andares'}` : tipo.rotulo,
        icone: tipo.icone, chave: semAcento(`${rotulo} ${p.nome || ''} ${p.predio || ''} ${tipo.rotulo}`), limpa: limpar(`${rotulo} ${p.predio || ''}`),
        alvo: {tipo: 'predio', feicao: f, nome: planta?.nome || String(p.nome || p.predio)}, centro: centroDe(anel), predio: String(p.predio || p.id || '')});
    }
    for (const pl of plantas.values()) {
      for (const f of pl.doc.features) {
        const s = f.properties;
        if (s.tipo !== 'ambiente' || !s.nomeado) continue;
        const info = infoDe(s);
        const centro = (s.rotulo as LngLat) || centroDe(anelDe(f));
        itens.push({rotulo: String(s.nome), extra: `${pl.nome}, ${nomeAndar(pl, Number(s.andar))}`, icone: iconeHtml(info.icone),
          chave: semAcento(`${s.nome} ${info.um} ${s.id} ${pl.nome} ${pl.titulo || ''}`), limpa: limpar(`${s.nome} ${s.id}`),
          alvo: {tipo: 'sala', predio: pl.id, id: String(s.id), nome: `${s.nome} (${pl.nome})`}, centro, predio: pl.id, sala: String(s.id), andar: Number(s.andar)});
      }
    }
    indice = itens;
  }

  function procurar(q: string): Item[] {
    const t = semAcento(q).trim();
    if (!t) return [];
    const partes = t.split(/\s+/), qLimpa = limpar(q);
    const achados = indice.filter((it) => partes.every((p) => it.chave.includes(p) || it.limpa.includes(limpar(p))));
    const nota = (it: Item) => {
      const r = limpar(it.rotulo);
      return (r === qLimpa ? 0 : r.startsWith(qLimpa) ? 1 : r.includes(qLimpa) ? 2 : 3) + (it.sala ? .5 : 0);
    };
    return achados.sort((a, b) => nota(a) - nota(b) || a.rotulo.length - b.rotulo.length).slice(0, 40);
  }

  async function carregar() {
    const [c, lista] = await Promise.all([
      json('/assets/data/campus.geojson'), json('/api/plantas').catch(() => []),
    ]) as [Colecao, {id: string; nome: string; titulo?: string; ambientes: number}[]];
    campus = c;
    montarIndice();
    montarListaPredios();
    const docs = await Promise.all(lista.filter((p) => p.ambientes > 0).map(async (meta) => {
      try {
        const doc = await json(`/api/plantas/${encodeURIComponent(meta.id)}`) as Colecao & {properties: {andares: {nivel: number; nome: string}[]}};
        const predio = c.features.find((f) => ['predio', 'quadra'].includes(String(f.properties.tipo)) && f.properties.predio === meta.id);
        if (!predio) return null;
        doc.features = doc.features.filter((f) => ['ambiente', 'piso', 'porta', 'parede', 'degrau', 'rampa_trecho', 'elemento_3d'].includes(String(f.properties.tipo)));
        return {id: meta.id, nome: meta.nome, titulo: meta.titulo, doc, andares: doc.properties.andares, andar: doc.properties.andares[0]?.nivel ?? 0, predio} as Planta;
      } catch { return null; }
    }));
    for (const p of docs) if (p) plantas.set(p.id, p);
    montarIndice();
    montarListaPredios();
    // A ficha de um prédio já estava aberta antes das plantas chegarem: refaz com andares e "Ver por dentro".
    const aberto = predioNaFicha;
    if (aberto && plantas.has(aberto.predio) && !$('v-detalhe').hidden && $('d-nome').textContent === aberto.rotulo) {
      preencherPredio(indice.find((x) => x.alvo.tipo === 'predio' && x.predio === aberto.predio) || aberto);
      if (!LARGO.matches) document.documentElement.style.setProperty('--folha', `${alturaDaFolha()}px`);
    }
    // motor de rotas num Worker (o A* não trava o mapa)
    try {
      worker = new Worker(new URL('../campus/rotas_worker.ts', import.meta.url), {type: 'module'});
      worker.onmessage = ({data}) => {
        if (data.tipo === 'pronto') rotasProntas?.();
        if (data.tipo === 'rota') { pedidos.get(data.id)?.(data.r); pedidos.delete(data.id); }
      };
      worker.onerror = () => { for (const f of pedidos.values()) f(null); pedidos.clear(); };
      worker.postMessage({tipo: 'iniciar', campus: c, chaoUrl: '/assets/data/chao.geojson', plantas: [...plantas.values()].map(({id, nome, titulo, doc, andares, predio}) => ({id, nome, titulo, doc, andares, andar: 0, predio}))});
    } catch (e) { console.warn('rotas sem Worker', e); }
    registrarChat();
    registrarMaquete();
    aplicarHash();
    void marcarEventos();
  }

  /* Eventos da semana com local num prédio do campus: vão para o cartão do topo (revezando com
     o RU); tocar abre o evento. */
  async function marcarEventos() {
    const eventos: {id: string; titulo: string; local: string; inicio?: string; sigaa?: {semHora?: boolean; turno?: string | null}}[] = [];
    try {
      const conta = await import('../app/conta.ts');
      eventos.push(...(await conta.listarEventos()));   // alunos (se houver Supabase) + SIGAA
    } catch { /* sem eventos publicados */ }
    if (PROTOTIPO) {
      const {EVENTOS} = await import('../app/dados.ts');
      eventos.push(...EVENTOS.filter((e) => /UED|UAC|Ginásio|RU/i.test(e.onde)).map((e) => ({id: e.id, titulo: e.titulo.split(', ')[0], local: e.onde})));
    }
    const semana = Date.now() + 7 * 864e5;
    // Um pino por prédio: com vários eventos no mesmo lugar (ex.: auditório da UAC), o primeiro
    // e "+N"; tocar abre a lista de Eventos. Antes os pinos ficavam empilhados no mesmo ponto.
    const porPredio = new Map<Item, typeof eventos>();
    for (const e of eventos) {
      if (e.inicio && (new Date(e.inicio).getTime() > semana || new Date(e.inicio).getTime() < Date.now() - 864e5)) continue;
      const lugar = semAcento(e.local.split(/[·–,]/)[0]).replace(/ginasio/, 'quadra');
      const it = indice.find((x) => x.alvo.tipo === 'predio' && (semAcento(x.rotulo).startsWith(lugar) || x.chave.includes(lugar)));
      if (it) porPredio.set(it, [...(porPredio.get(it) || []), e]);
    }
    // Sem pino flutuando sobre o mapa (cobria prédios e nomes): os eventos da semana revezam
    // com o RU no cartão do topo, com o local escrito por extenso.
    const {mostrarEventosNoTopo} = await import('../shared/hoje-rodizio.ts');
    mostrarEventosNoTopo([...porPredio.entries()].flatMap(([it, lista]) => lista.map((e) => ({...e, local: e.local || it.rotulo}))),
      (destino) => dispatchEvent(new CustomEvent('fcte-ir', {detail: destino})));
  }

  /* O Milton (chat.tsx) pergunta ao mapa e pede para mostrar a rota: mesma ponte do campus.ts. */
  const dentro = ([x, y]: LngLat, anel: LngLat[]) => {
    let d = false;
    for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
      const [a, b] = anel[i], [c, e] = anel[j];
      if ((b > y) !== (e > y) && x < ((c - a) * (y - b)) / (e - b) + a) d = !d;
    }
    return d;
  };
  function registrarChat() {
    const limite = campus?.features.find((f) => f.properties.tipo === 'campus');
    registrarNavegacaoChat({
      existe: (l) => {
        const f = plantas.get(l.predio_id)?.doc.features.find((x) => x.properties.tipo === 'ambiente' && String(x.properties.id) === l.ambiente_id);
        return Boolean(f && f.properties.andar === l.andar && f.properties.nome === l.nome);
      },
      origens: () => [...plantas.values()].flatMap((p) => p.doc.features
        .filter((f) => f.properties.tipo === 'ambiente' && f.properties.nomeado && f.properties.id && !['jardim', 'outro'].includes(String(f.properties.categoria)))
        .map((f) => ({chave: `${p.id}/${f.properties.id}`, predio: p.id, rotulo: `${p.nome}, ${nomeAndar(p, Number(f.properties.andar))}, ${f.properties.nome} (${f.properties.id})`})))
        .sort((a, b) => a.rotulo.localeCompare(b.rotulo)),
      gps: () => gps.obter(),
      andares: (id) => plantas.get(id)?.andares || [],
      dentroDoCampus: (p) => (limite ? dentro(p, anelDe(limite)) : true),
      predioEm: (p) => {
        const f = campus?.features.find((x) => ['predio', 'quadra'].includes(String(x.properties.tipo)) && dentro(p, anelDe(x)));
        return f ? {id: String(f.properties.predio || f.properties.id), nome: String(f.properties.nome || ''), aoArLivre: Boolean(f.properties.ao_ar_livre)} : null;
      },
      rota: (origem, destino, acessivel) => pedirRota({...origem, nome: origem.nome || 'Partida'} as Ponta, {...destino, nome: destino.nome || 'Destino'} as Ponta, acessivel),
      exibir: (origem, destino, r, acessivel) => {
        rota = {origem: {...origem, nome: origem.nome || 'Partida'} as Ponta, destino: {...destino, nome: destino.nome || 'Destino'} as Ponta, acessivel, resultado: r};
        ($('r-acessivel-chk') as HTMLInputElement).checked = acessivel;
        window.milton?.fechar();
        mostrar('v-rota', 'meio');
        atualizarCampos();
        mostrarResultado(r);
      },
    });
  }

  /* Maquete do dia (maquete.ts): pontos do dia ("predio/sala", "predio" ou "parada:i") no mapa
     e rotas a pé entre eles, com o mesmo motor da navegação. */
  function registrarMaquete() {
    const ponto = (p: string): {alvo: Ponta; pos: [number, number, number]} | null => {
      if (p.startsWith('parada:')) {
        const pr = PARADAS[Number(p.slice(7))] || PARADAS[0];
        return {alvo: {tipo: 'ponto', lngLat: pr.lngLat, nome: pr.nome}, pos: [pr.lngLat[0], pr.lngLat[1], .05]};
      }
      const [predio, sala] = p.split('/');
      const it = sala ? indice.find((x) => x.predio === predio && x.sala === sala) : indice.find((x) => x.alvo.tipo === 'predio' && x.predio === predio);
      return it ? {alvo: it.alvo, pos: [it.centro[0], it.centro[1], it.sala ? alturaPiso(predio, it.andar ?? 0) : .05]} : null;
    };
    registrarNavDia({
      ponto: (p) => ponto(p)?.pos || null,
      rota: async (de, para) => {
        const a = ponto(de), b = ponto(para);
        if (!a || !b) return null;
        const r = await pedirRota(a.alvo, b.alvo, false);
        if (!r || 'erro' in r || !r.linhas?.length) return null;
        const {trechos, internos, pontos} = trechosDa(r);
        return {trechos, internos, pontos, minutos: Math.max(1, Math.round(r.minutos))};
      },
    });
  }

  function pedirRota(origem: Ponta, destino: Ponta, acessivel: boolean): Promise<ResultadoRota | null> {
    return esperaRotas.then(() => new Promise((ok) => {
      const id = ++seq;
      pedidos.set(id, ok);
      worker!.postMessage({tipo: 'rota', id, origem, destino, acessivel});
      setTimeout(() => { if (pedidos.has(id)) { pedidos.delete(id); ok({erro: 'A rota demorou demais. Tente de novo.'}); } }, 25000);
    }));
  }

  /* ---------------------------------------------------------------- listas */
  function botaoItem(rotulo: string, extra: string, icone: string, ir: () => void): HTMLLIElement {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cp-item';
    b.setAttribute('role', 'option');
    b.innerHTML = `<span class="ico">${icone || imgFigma('destaques/local', 24)}</span>`;
    const txt = document.createElement('span');
    txt.className = 'txt';
    const forte = document.createElement('strong'), peq = document.createElement('small');
    forte.textContent = rotulo; peq.textContent = extra;
    txt.append(forte, peq);
    b.append(txt);
    b.insertAdjacentHTML('beforeend', imgFigma('acoes/avancar', 18, 'seta'));
    b.addEventListener('click', ir);
    li.append(b);
    return li;
  }

  function montarListaPredios() {
    const ul = $('lista-predios');
    const comPlanta = indice.filter((it) => it.alvo.tipo === 'predio' && plantas.has(it.predio));
    ul.replaceChildren(...comPlanta.map((it) => {
      const pl = plantas.get(it.predio)!;
      const n = pl.doc.features.filter((f) => f.properties.tipo === 'ambiente' && f.properties.nomeado).length;
      return botaoItem(it.rotulo, `${it.extra}, ${n} ambientes`, it.icone, () => escolher(it));
    }));
  }

  function mostrarLista(titulo: string, itens: Item[], pergunta = '') {
    $('lista-titulo').textContent = titulo === 'Resultados'
      ? (!itens.length && pergunta ? `${guia().nome} responde` : `${new Set(itens.map((i) => `${i.rotulo}|${i.extra}`)).size} ${itens.length === 1 ? 'resultado' : 'resultados'}`)
      : titulo;
    const lis: HTMLLIElement[] = [];
    // Busca (Figma 52:2833): mais perto primeiro e "2 min a pé" quando há GPS; o mesmo nome no
    // mesmo prédio e andar vira uma linha só ("Sanitário Feminino · UAC · Térreo · 2 aqui").
    const comDist = itens.map((it) => ({it, m: meuPonto ? Math.round(distanciaM(meuPonto, it.centro) * 1.25) : null}));
    if (meuPonto && titulo !== 'Resultados') comDist.sort((a, b) => (a.m ?? 0) - (b.m ?? 0));
    const grupos = new Map<string, {it: Item; m: number | null; n: number}>();
    for (const x of comDist) {
      const chave = `${x.it.rotulo}|${x.it.extra}`;
      const g = grupos.get(chave);
      if (g) { g.n++; if (x.m !== null && (g.m === null || x.m < g.m)) { g.m = x.m; g.it = x.it; } }
      else grupos.set(chave, {...x, n: 1});
    }
    for (const {it, m, n} of grupos.values()) {
      const extra = [it.extra, m !== null ? `${Math.max(1, Math.round(m / 75))} min a pé` : '', n > 1 ? `${n} aqui` : ''].filter(Boolean).join(', ');
      lis.push(botaoItem(it.rotulo, extra, it.icone, () => escolher(it)));
    }
    // Como no Figma (Busca): "Perguntar ao Milton" no fim; sozinho quando nada bate.
    // (29/11) O Milton responde também sobre RU, eventos, disciplinas e transporte: quando a
    // busca é uma pergunta ou fala disso, perguntar a ele vem primeiro.
    if (pergunta && !escolhendo) {
      const assunto = /\?|^(o que|oq|quando|qual|quais|quanto|como|tem |que horas|cad[eê])|\b(ru|card[aá]pio|almo[cç]o|jantar|caf[eé]|comida|evento|palestra|hackathon|disciplina|mat[eé]ria|aula|prova|professor|[oô]nibus|transporte|circular|metr[oô]|carona|hor[aá]rio)\b/i.test(pergunta.trim());
      const li = botaoItem(`Perguntar ${guia().pro}: “${pergunta.length > 48 ? `${pergunta.slice(0, 46)}…` : pergunta}”`,
        assunto ? 'Lugares, RU, eventos, disciplinas e transporte' : `${guia().ele} responde e te leva até lá`,
        miltonSvg(32, assunto ? 'pensando' : 'neutro'), () => { sairDaBusca(); inicio(); perguntarMilton(pergunta); });
      li.classList.add('cp-perguntar');
      if (assunto) lis.unshift(li); else lis.push(li);
    }
    if (!lis.length) {
      const li = document.createElement('li');
      li.className = 'cp-vazio';
      li.textContent = plantas.size ? 'Nada encontrado com esse nome.' : 'Carregando as plantas dos prédios…';
      lis.push(li);
    }
    $('resultados').replaceChildren(...lis);
    // Filtros do Figma (Acessível · Aberto agora · Mais bem avaliado): sem horário nem notas
    // reais ainda, só no modo protótipo.
    const filtros = $('busca-filtros');
    filtros.hidden = !(PROTOTIPO && titulo === 'Resultados' && itens.length > 0);
    if (!filtros.hidden && !filtros.childElementCount) {
      for (const nome of ['Acessível', 'Aberto agora', 'Mais bem avaliado']) {
        const f = document.createElement('button');
        f.type = 'button'; f.textContent = nome; f.setAttribute('aria-pressed', 'false');
        f.addEventListener('click', () => f.setAttribute('aria-pressed', String(f.getAttribute('aria-pressed') !== 'true')));
        filtros.append(f);
      }
    }
    mostrar('v-lista', 'alto');
  }

  /* ---------------------------------------------------------------- busca */
  const campo = $('busca') as HTMLInputElement;
  function sairDaBusca() {
    campo.value = '';
    $('limpar').hidden = true;
    campo.blur();
  }
  campo.addEventListener('input', () => {
    const q = campo.value;
    $('limpar').hidden = !q;
    if (!q.trim()) {
      if (escolhendo) listaDeEscolha(); else if (!$('v-lista').hidden) inicio();
      return;
    }
    const titulo = escolhendo === 'origem' ? 'De onde você vai sair?' : escolhendo === 'destino' ? 'Para onde você vai?' : 'Resultados';
    const frase = escolhendo ? null : entenderFrase(q);
    mostrarLista(titulo, frase ? [] : procurar(q), q.trim().length > 2 ? q.trim() : '');
    if (frase) {
      const li = botaoItem(frase.de ? `De ${frase.de} para ${frase.para}` : `Ir para ${frase.para}`, 'Traçar a rota a pé', imgFigma('acoes/passo-a-passo', 24), () => rotaPorFrase(frase));
      $('resultados').prepend(li);
    }
  });
  campo.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); $('resultados').querySelector<HTMLButtonElement>('button')?.click(); }
    if (e.key === 'Escape') { sairDaBusca(); voltarVista(); }
  });
  campo.addEventListener('focus', () => { if (campo.value.trim()) altura('alto'); });
  $('limpar').addEventListener('click', () => { campo.value = ''; $('limpar').hidden = true; campo.focus(); campo.dispatchEvent(new Event('input')); });
  $('busca-voltar').addEventListener('click', () => $('lista-voltar').click());
  $('lista-voltar').addEventListener('click', () => { sairDaBusca(); if (escolhendo) { escolhendo = null; mostrar('v-rota', 'meio', false); } else voltarVista(); });

  /* "da LDTEA pra I10", "estou na UED e quero ir pra cantina": abre a rota já com as duas pontas. */
  function rotaPorFrase(frase: {de: string | null; para: string}) {
    const achar = (t: string): Ponta | null => {
      if (/^(aqui|onde estou|minha localiza)/i.test(t)) return meuPonto ? {tipo: 'ponto', lngLat: meuPonto, nome: 'Sua localização'} : null;
      return procurar(t)[0]?.alvo || null;
    };
    const para = achar(frase.para);
    if (!para) { aviso(`Não achei "${frase.para}". Tenta pelo nome ou código da sala?`, 4500); return; }
    const de = frase.de ? achar(frase.de) : null;
    if (frase.de && !de) { aviso(`Não achei "${frase.de}". Tenta pelo nome ou código da sala?`, 4500); return; }
    sairDaBusca();
    abrirRota(para, de);
  }

  /* Voz: "estou na UED e quero ir para a cantina" (reconhecimento de fala do navegador). */
  const Reconhecer = (window as unknown as {SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike}).SpeechRecognition
    || (window as unknown as {webkitSpeechRecognition?: new () => SpeechRecognitionLike}).webkitSpeechRecognition;
  if (Reconhecer) {
    const mic = $('falar');
    mic.hidden = false;
    mic.addEventListener('click', () => {
      const r = new Reconhecer();
      r.lang = 'pt-BR';
      mic.setAttribute('aria-pressed', 'true');
      aviso('Fale, por exemplo: "estou na UED e quero ir para a cantina"');
      r.onresult = (ev) => {
        campo.value = ev.results[0][0].transcript;
        const frase = entenderFrase(campo.value);
        if (frase) rotaPorFrase(frase);
        else if (!procurar(campo.value).length) { const t = campo.value; sairDaBusca(); perguntarMilton(t); }
        else { campo.focus(); campo.dispatchEvent(new Event('input')); }
      };
      r.onend = () => mic.setAttribute('aria-pressed', 'false');
      r.onerror = () => aviso('Não consegui ouvir. Tente digitar.');
      r.start();
    });
  }

  function perguntarMilton(t: string) { void import('../campus/chat.tsx').then(() => window.milton?.perguntar(t)); }

  /* ---------------------------------------------------------------- atalhos */
  const atalhos = $('atalhos');
  atalhos.replaceChildren(...ATALHOS.map((a) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'u-chip';
    b.setAttribute('aria-pressed', 'false');
    b.innerHTML = `<span class="bola">${iconeHtml(a.icone)}</span>`;
    b.append(a.nome);
    b.addEventListener('click', () => {
      for (const x of atalhos.querySelectorAll('button')) x.setAttribute('aria-pressed', String(x === b));
      const itens = indice.filter((it) => {
        if (!it.sala) return false;
        const f = plantas.get(it.predio)?.doc.features.find((x) => String(x.properties.id) === it.sala);
        return f && a.cats.includes(String(f.properties.categoria)) && (!a.filtro || a.filtro.test(it.rotulo));
      });
      mostrarLista(a.nome, itens);
    });
    return b;
  }));

  /* ---------------------------------------------------------------- detalhe */
  const distanciaM = (a: LngLat, b: LngLat) => { const [ax, az] = paraLocal(a), [bx, bz] = paraLocal(b); return Math.hypot(ax - bx, az - bz); };
  function escolher(it: Item) {
    if (escolhendo) { definirPonta(it.alvo); return; }
    sairDaBusca();
    abrirDetalhe(it);
  }
  function abrirDetalhe(it: Item) {
    if (it.sala) {
      // A ficha da sala é aberta pelo interior, sem passar por mostrar(): sai do modo busca aqui.
      document.body.classList.remove('buscando');
      $('busca-voltar').hidden = true;
      // A lista sai da frente na hora (a folha desce): a pessoa vê a câmera indo até a sala, e a
      // ficha abre sozinha quando o prédio carrega (interiores.ts).
      for (const x of VISTAS) $(x).hidden = x !== 'v-inicio';
      altura('mini');
      // Sala: a câmera entra no prédio e o interior (interiores.ts) abre a ficha da sala.
      mapa.irPara({centro: it.centro, zoom: 19.4, duracao: 900});
      focarSala(it.predio, it.sala);
      return;
    }
    const f = it.alvo.tipo === 'predio' ? it.alvo.feicao : null;
    // só o nome deste prédio fica no mapa enquanto a folha dele está aberta (interiores.ts)
    dispatchEvent(new CustomEvent('mapa-foco', {detail: it.predio}));
    marcarSalaAberta(null);   // prédio: o detalhe não é de sala
    mapa.abrirInterior(null);
    preencherPredio(it);
    mostrar('v-detalhe', 'meio');
    if (!LARGO.matches) document.documentElement.style.setProperty('--folha', `${alturaDaFolha()}px`);
    mapa.destacarPredio(it.predio);
    const anel = f ? anelDe(f) : [it.centro];
    // (08/12) Aproxima do prédio, pelo tamanho dele. Enquadrar o contorno inteiro na faixa de
    // mapa que sobra acima da ficha (agora mais alta, com capa) afastava a câmera.
    const raio = Math.max(15, ...anel.map((p) => metros(p as LngLat, it.centro)));
    // Teto 17,9: mais perto que ~230 m o interior abre sozinho (interiores.ts, ABRE_INTERIOR_M).
    mapa.irPara({centro: it.centro, zoom: Math.max(17.1, Math.min(17.6, 18.7 - Math.log2(raio / 25))), duracao: 900});
  }
  /** Ficha do prédio (nome, fatos, dica, botões). Separada do escolher() para poder ser refeita
      quando as plantas chegam: quem abre a ficha nos primeiros segundos ganha o "Ver por dentro"
      assim que a planta do prédio carrega, sem a câmera se mexer de novo. */
  function preencherPredio(it: Item) {
    predioNaFicha = it;
    const f = it.alvo.tipo === 'predio' ? it.alvo.feicao : null;
    const pl = plantas.get(it.predio);
    const tipo = tipoDoPredio({...(f?.properties || {}), nome: it.rotulo});
    // Uma linha só, como no Figma: "3 min a pé · 220 m · 2 andares".
    const partes: string[] = [];
    if (meuPonto) {
      const m = Math.round(distanciaM(meuPonto, it.centro) * 1.25);
      partes.push(`${Math.max(1, Math.round(m / 75))} min a pé`, m >= 1000 ? `${(m / 1000).toLocaleString('pt-BR', {maximumFractionDigits: 1})} km` : `${m} m`);
    }
    const nomeados = pl ? pl.doc.features.filter((x) => x.properties.tipo === 'ambiente' && x.properties.nomeado) : [];
    if (pl) partes.push(`${pl.andares.length} ${pl.andares.length === 1 ? 'andar' : 'andares'}`);
    if (pl && !meuPonto) partes.push(`${nomeados.length} ${nomeados.length === 1 ? 'ambiente' : 'ambientes'}`);
    if (!partes.length) partes.push(tipo.rotulo);
    const nomeCurto = pl?.nome || it.rotulo.split(', ')[0];
    preencherDestino({
      tipo: 'predio', rotuloTipo: tipo.rotulo, nome: it.rotulo, fatos: partes, badge: tipo.icone, cor: tipo.cor,
      // (08/12) sem a fala do Milton: a ficha fica baixa e o prédio aparece inteiro no mapa
      dica: '',
      principal: {rotulo: 'Como chegar', ir: () => abrirRota(it.alvo, ultimaPrevia?.origem ?? null)},
      // "Ver por dentro" virou o seletor Fora/andares no topo do mapa (interiores.ts)
      milton: {ir: () => perguntarMilton(`O que tem na ${nomeCurto}?`)},
      cardapio: it.predio === 'ru',
      enviar: {ir: () => compartilhar(`${it.rotulo} no mapa do campus`, `#${it.predio}`)},
    });
    fichaDeLugar(it, tipo.rotulo, pl ? pl.andares.length : 0, nomeados.length, new Set(nomeados.map((x) => String(x.properties.categoria))));
  }

  /* Ficha de lugar como num app de mapa (08/12, pedido com print do Google Maps): nota com
     estrelas, ações redondas ("Como chegar" em destaque, mapa.css), a prévia da rota já
     desenhada no mapa (de você, se o GPS está no campus; senão da portaria norte) e as
     características do prédio em linhas com ícone. Só para prédio; a sala segue a ficha dela. */
  const PORTARIA_NORTE: Ponta = {tipo: 'ponto', lngLat: [-48.043939, -15.9882964], nome: 'Portaria norte'};
  const svg = (d: string) => `<svg class="ic-linha" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
  const ICONE = {
    local: svg('<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z"/><circle cx="12" cy="10" r="2.4"/>'),
    andares: svg('<path d="M12 3 3 8l9 5 9-5-9-5z"/><path d="M3 13l9 5 9-5"/>'),
    itens: svg('<path d="M5 12.5l4 4L19 6.5"/>'),
    ape: svg('<circle cx="13" cy="4.5" r="1.8"/><path d="M10 21l2.2-6.5L15 17v4M9 11.5l3-3.5 3 3 2.5 1M12.2 14.5 11 9"/>'),
    seta: svg('<path d="M9 5l7 7-7 7"/>'),
  };
  // (11/12) a faísca do Kampi (a mesma da aba do guia) é o símbolo da IA em todo o app
  const ICONE_IA = `<img src="${urlFigma('abas/milton-ativo')}" alt="" width="16" height="16" aria-hidden="true">`;
  function estrelas(nota: number): string {
    return Array.from({length: 5}, (_, i) => {
      const cheio = Math.max(0, Math.min(1, nota - i));
      return `<i class="lugar-estrela" style="--cheio:${Math.round(cheio * 100)}%"></i>`;
    }).join('');
  }
  function fichaDeLugar(it: Item, rotuloTipo: string, andares: number, ambientes: number, categorias: Set<string>) {
    const caixa = $('d-lugar'), nota = $('d-lugar-nota');
    // (08/12) Sem capa: o prédio aparece uma vez só, no próprio mapa acima da ficha.
    const acessivel = categorias.has('elevador') || categorias.has('rampa') || andares <= 1;
    // nota: avaliações de "local" com id do prédio (as mesmas views públicas das salas)
    // (11/12, pedido) nota em destaque, como na ficha da sala (MapaExtras.tsx): nota grande, estrelas,
    // total e, embaixo, o resumo da IA das avaliações com os pontos bons e ruins
    nota.hidden = false;
    nota.className = 'lugar-nota nota-card';
    nota.innerHTML = `<div class="nota-card-topo"><strong class="nota-card-num">–</strong>`
      + `<span class="nota-card-meio"><span class="lugar-estrelas" aria-hidden="true">${estrelas(0)}</span><small>Sem avaliações ainda</small></span></div>`
      + `<p class="nota-card-tags"><span class="lugar-tipo">${rotuloTipo}</span>`
      // (11/12) o glifo de acessibilidade do app (figma/glifos) com a palavra, no lugar do traço fino
      + (acessivel ? `<span class="lugar-acesso">${imgFigma('sistema/acessibilidade', 18)}Acessível</span>` : '') + '</p>';
    const predio = it.predio;
    void import('../app/conta.ts').then(async ({resumoDe}) => {
      const r = await resumoDe('local', `predio-${predio}`);
      if (!r || !r.total || r.nota === null || predioNaFicha?.predio !== predio) return;
      const n = r.nota.toLocaleString('pt-BR', {minimumFractionDigits: 1, maximumFractionDigits: 1});
      nota.querySelector('.nota-card-num')!.textContent = n;
      nota.querySelector('.lugar-estrelas')!.outerHTML = `<span class="lugar-estrelas" role="img" aria-label="${n} de 5 estrelas">${estrelas(r.nota)}</span>`;
      nota.querySelector('.nota-card-meio small')!.textContent = `${r.total} ${r.total === 1 ? 'avaliação' : 'avaliações'}`;
    }).catch(() => {});
    $('d-lugar-ia').hidden = true;
    void import('../app/conta.ts').then(({resumoIA}) => resumoIA('local', `predio-${predio}`)).then((r) => {
      if (!r?.frase || predioNaFicha?.predio !== predio) return;
      nota.querySelector('.nota-card-ia')?.remove();
      const bloco = document.createElement('div');
      bloco.className = 'nota-card-ia';
      // (11/12, pedido) só a frase à mostra; os pontos abrem em "Ver o que falaram"
      bloco.innerHTML = `<span class="lugar-ia-selo">${ICONE_IA}Resumo da IA</span><p></p>`
        + '<details class="nota-card-mais"><summary>Ver o que falaram</summary><ul class="nota-card-pontos"></ul></details>';
      bloco.querySelector('p')!.textContent = r.frase;
      const ul = bloco.querySelector('ul')!;
      for (const p of r.pontos.slice(0, 3)) {
        const li = document.createElement('li');
        li.className = `nota-ponto nota-ponto--${p.sinal === '+' ? 'bom' : p.sinal === '-' ? 'ruim' : 'meio'}`;
        li.textContent = `${p.sinal === '+' ? '+' : p.sinal === '-' ? '−' : '~'} ${p.texto}`;
        ul.append(li);
      }
      if (!ul.children.length) bloco.querySelector('details')!.remove();
      bloco.querySelector('details')?.addEventListener('toggle', () => dispatchEvent(new Event('folha-conteudo-mudou')));
      nota.querySelector('.nota-card-tags')!.before(bloco);
    }).catch(() => {});
    // características do prédio, só o que a planta tem de verdade
    const linhas: [string, string][] = [[ICONE.local, 'Campus Gama, FCTE (UnB)']];
    if (andares) linhas.push([ICONE.andares, `${andares} ${andares === 1 ? 'andar' : 'andares'}${ambientes ? `, ${ambientes} ambientes` : ''}`]);
    const tem = [categorias.has('banheiro') && 'Banheiro', categorias.has('convivencia') && 'Cantina ou copa', categorias.has('elevador') && 'Elevador', !categorias.has('elevador') && categorias.has('rampa') && 'Rampa'].filter(Boolean) as string[];
    if (tem.length) linhas.push([ICONE.itens, tem.join(', ')]);
    caixa.hidden = false;
    caixa.innerHTML = `<button id="d-previa" class="lugar-rota" type="button" aria-busy="true">`
      + `<span class="lugar-rota-ico">${ICONE.ape}</span><span class="lugar-rota-txt"><strong>Calculando a rota…</strong><small></small></span>${ICONE.seta}</button>`
      + `<ul class="lugar-info">${linhas.map(([ic]) => `<li>${ic}<span></span></li>`).join('')}</ul>`;
    caixa.querySelectorAll('.lugar-info li span').forEach((s, i) => { s.textContent = linhas[i][1]; });
    mostrarMovimento(predio);
    // prévia da rota: uma vez por prédio aberto (a ficha é refeita quando a planta chega)
    if (previaFicha?.predio === predio) { pintarPrevia(); return; }
    const gpsNoCampus = meuPonto && metros(meuPonto, mapa.centro()) < 1500;
    const origem: Ponta = gpsNoCampus ? {tipo: 'ponto', lngLat: meuPonto!, nome: 'Sua localização'} : PORTARIA_NORTE;
    const minha = {predio, vez: ++vezPrevia};
    previaFicha = minha;
    ultimaPrevia = null;
    void pedirRota(origem, it.alvo, false).then((res) => {
      if (previaFicha !== minha || predioNaFicha?.predio !== predio || $('v-detalhe').hidden) return;
      ultimaPrevia = res && !('erro' in res) && res.linhas?.length ? {res, origem} : null;
      pintarPrevia();
    });
  }
  /** (11/12) Movimento numa linha logo acima do "Como chegar": salas com aula pelo SIGAA (UAC,
      LDTEA) ou a fila do RU. Tocar abre o gráfico do dia; tocar numa barra diz quantos alunos
      devem estar em aula naquela hora. Sem dado, nada. */
  function mostrarMovimento(predio: string) {
    const box = $('d-mov');
    if (box.dataset.predio !== predio) { box.hidden = true; box.replaceChildren(); delete box.dataset.predio; }
    if (!temMovimento(predio)) return;
    const agora = new Date();
    const data = agora.toLocaleDateString('sv-SE', {timeZone: 'America/Sao_Paulo'});
    const [hh, mm] = agora.toLocaleTimeString('pt-BR', {timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hour12: false}).split(':').map(Number);
    const minuto = hh * 60 + mm;
    const pedido: Promise<Movimento | null> = predio === 'ru'
      ? fetch('/api/ru/fila').then((r) => (r.ok ? r.json() : null)).then(movimentoDaFila).catch(() => null)
      : carregarTurmas().then((d) => (d ? movimentoDoPredio(d, predio, data, minuto) : null));
    void pedido.then((m) => {
      if (!m || predioNaFicha?.predio !== predio) return;
      const aberto = box.dataset.predio === predio && box.querySelector('.mov-linha')?.getAttribute('aria-expanded') === 'true';
      box.dataset.predio = predio;
      desenharMovimento(box, m, aberto);
      box.hidden = false;
    });
  }
  /** 23 -> "23"; 137 -> "140": é a matrícula, não uma contagem, então não finge precisão. */
  const aprox = (n: number) => (n < 20 ? n : Math.round(n / 10) * 10);
  function desenharMovimento(box: HTMLElement, m: Movimento, aberto: boolean) {
    box.className = `mov mov--${m.nivel}`;
    const titulo = `${NOME_NIVEL[m.nivel]} agora`;
    if (m.tipo === 'fila') {
      box.innerHTML = '<div class="mov-linha"><span class="mov-ponto" aria-hidden="true"></span><span class="mov-txt"><strong></strong><small></small></span></div>';
      box.querySelector('strong')!.textContent = titulo;
      box.querySelector('small')!.textContent = m.texto;
      return;
    }
    const max = Math.max(1, ...m.porHora);
    const altura = (n: number) => (n ? Math.max(12, Math.round((n / max) * 100)) : 6);
    const mini = m.porHora.map((n, i) => `<i class="${HORA_INI + i === m.horaAgora ? 'agora' : ''}" style="height:${altura(n)}%"></i>`).join('');
    box.innerHTML = '<button type="button" class="mov-linha" aria-controls="d-mov-painel">'
      + '<span class="mov-ponto" aria-hidden="true"></span><span class="mov-txt"><strong></strong><small></small></span>'
      + `<span class="mov-mini" aria-hidden="true">${mini}</span>`
      + '<svg class="mov-seta" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>'
      + '<div id="d-mov-painel" class="mov-painel">'
      + '<div class="lugar-mov-barras mov-barras" role="group" aria-label="Alunos em aula por hora, hoje"></div>'
      + '<div class="lugar-mov-horas" aria-hidden="true"><span>7h</span><span>12h</span><span>17h</span><span>22h</span></div>'
      + '<p class="mov-estimativa" aria-live="polite"></p></div>';
    box.querySelector('.mov-txt strong')!.textContent = titulo;
    box.querySelector('.mov-txt small')!.textContent = m.pessoas ? `Cerca de ${aprox(m.pessoas)} alunos em aula` : 'Nenhuma aula agora';
    const linha = box.querySelector<HTMLButtonElement>('.mov-linha')!, painel = box.querySelector<HTMLElement>('.mov-painel')!;
    const abrir = (v: boolean) => { linha.setAttribute('aria-expanded', String(v)); painel.hidden = !v; };
    abrir(aberto);
    linha.addEventListener('click', () => abrir(painel.hidden !== false));
    const barras = box.querySelector<HTMLElement>('.mov-barras')!;
    barras.replaceChildren(...m.porHora.map((n, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      if (HORA_INI + i === m.horaAgora) b.classList.add('agora');
      if (!n) b.classList.add('vazio');
      b.style.height = `${altura(n)}%`;
      b.setAttribute('aria-label', `${HORA_INI + i}h: ${n ? `cerca de ${aprox(n)} alunos` : 'sem aula'}`);
      b.addEventListener('click', () => escolherHora(i));
      return b;
    }));
    const escolherHora = (i: number) => {
      barras.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
      estimar(box, m, i);
    };
    // começa na hora de agora; fora do horário de aula, no pico do dia
    escolherHora(m.horaAgora !== null ? m.horaAgora - HORA_INI : m.porHora.indexOf(max));
  }
  function estimar(box: HTMLElement, m: MovimentoAulas, i: number) {
    const hora = HORA_INI + i, n = m.porHora[i], salas = m.salasPorHora[i];
    const quando = hora === m.horaAgora ? `Agora (${hora}h)` : `Às ${hora}h`;
    const p = box.querySelector<HTMLElement>('.mov-estimativa')!;
    const frase = document.createElement('span');
    if (!n) frase.textContent = `${quando}: nenhuma aula prevista nas ${m.total} salas.`;
    else {
      const forte = document.createElement('strong');
      forte.textContent = `cerca de ${aprox(n)} alunos`;
      frase.append(`${quando}: `, forte, ` em aula, em ${salas} de ${m.total} salas (uns ${Math.round(n / Math.max(1, salas))} por sala).`);
    }
    p.replaceChildren(frase);
    const fonte = document.createElement('small');
    fonte.textContent = 'Estimativa pelas matrículas no SIGAA.';
    p.append(fonte);
    box.querySelector('.lugar-mov-aulas')?.remove();
    // as turmas de agora: disciplina, sala(s), professor e alunos
    if (hora !== m.horaAgora || !m.aulas.length) return;
    const ul = document.createElement('ul');
    ul.className = 'lugar-mov-aulas';
    for (const a of m.aulas.slice(0, 4)) {
      const li = document.createElement('li');
      const salasTxt = [...a.salas, ...a.outras].join(' e ');
      li.innerHTML = '<strong></strong><small></small><b></b>';
      li.querySelector('strong')!.textContent = nomeDaDisciplina(a.turma.nome);
      li.querySelector('small')!.textContent = [`${a.salas.length + a.outras.length > 1 ? 'entre ' : ''}${salasTxt}`, a.turma.docentes.map(nomeCurto).join(', '), `até ${hhmm(a.fim)}`].filter(Boolean).join(' · ');
      li.querySelector('b')!.textContent = `${a.turma.ocupadas}`;
      li.querySelector('b')!.title = `${a.turma.ocupadas} alunos matriculados de ${a.turma.vagas} vagas`;
      ul.append(li);
    }
    if (m.aulas.length > 4) { const mais = document.createElement('li'); mais.className = 'mais'; mais.textContent = `e mais ${m.aulas.length - 4} turmas`; ul.append(mais); }
    box.querySelector('.mov-painel')!.append(ul);
  }
  function pintarPrevia() {
    const b = document.getElementById('d-previa');
    if (!b || !predioNaFicha) return;
    b.removeAttribute('aria-busy');
    const it = predioNaFicha;
    if (!ultimaPrevia) {
      b.querySelector('strong')!.textContent = 'Como chegar';
      b.querySelector('small')!.textContent = 'Escolha de onde sair';
      b.onclick = () => abrirRota(it.alvo);
      return;
    }
    const {res, origem} = ultimaPrevia;
    b.querySelector('strong')!.textContent = `${res.minutos} min a pé`;
    b.querySelector('small')!.textContent = `${distTexto(res.metros)}, saindo ${origem.nome === 'Sua localização' ? 'de onde você está' : 'da portaria norte'}`;
    b.onclick = () => abrirRota(it.alvo, origem);
    // desenhada no mapa, como a prévia de um app de mapa; some ao sair da ficha (mostrar)
    // (08/12) só o tempo e a distância: o traçado aparece no mapa depois de tocar em "Como chegar"
  }
  function apagarPrevia() {
    if (!previaFicha) return;
    previaFicha = null; ultimaPrevia = null;
  }
  /** Toque num prédio (no mapa ou no rótulo): abre o destino dele. */
  function abrirPredio(id: string): boolean {
    const it = indice.find((x) => x.alvo.tipo === 'predio' && (x.predio === id || String(x.alvo.tipo === 'predio' && x.alvo.feicao.properties.id) === id));
    if (!it) return false;
    sairDaBusca();
    abrirDetalhe(it);
    return true;
  }
  // Seletor do topo (interiores.ts): tocar num andar entra no prédio com a ficha aberta; "Fora" volta.
  addEventListener('mapa3d-entrar', (e) => {
    const {predio, nivel} = (e as CustomEvent<{predio: string; nivel: number}>).detail;
    const centro = predioNaFicha?.predio === predio ? predioNaFicha.centro : indice.find((x) => x.predio === predio)?.centro;
    mapa.andar(predio, nivel);
    if (centro) mapa.irPara({centro, zoom: 18.7, duracao: 900});
  });
  addEventListener('mapa3d-fora', (e) => {
    const {predio} = (e as CustomEvent<{predio: string}>).detail;
    const centro = predioNaFicha?.predio === predio ? predioNaFicha.centro : indice.find((x) => x.predio === predio)?.centro;
    if (centro) mapa.irPara({centro, zoom: 17.6, duracao: 800});
  });
  $('detalhe-voltar').addEventListener('click', () => voltarVista());
  // (08/12) Fechar a ficha do prédio ou sair dele ("<" do seletor) volta ao campus inteiro.
  const fichaDePredio = () => !$('v-detalhe').hidden && $('v-detalhe').dataset.tipo === 'predio';
  // (08/12) a ficha de sala também: o X sai do interior e volta à vista geral
  // (a ficha de sala já pode ter sido escondida por interiores.ts, que ouve o mesmo X antes)
  const fichaDeLugar3d = () => ['predio', 'sala'].includes($('v-detalhe').dataset.tipo || '');
  $('detalhe-fechar').addEventListener('click', () => { const volta = fichaDeLugar3d(); inicio(); if (volta) mapa.voltarAoCampus(); });
  $('sair').addEventListener('click', () => { if (fichaDePredio()) inicio(); });
  // Ficha de sala do interior (interiores.ts): "Me leva lá" chega aqui por evento.
  addEventListener('mapa3d-rota', (e) => abrirRota((e as CustomEvent<Ponta>).detail));
  // (08/12) "Sair daqui" na ficha da sala: a sala vira a partida e a lista pede o destino
  // (rota entre salas, com as salas das suas aulas primeiro).
  addEventListener('mapa3d-rota-daqui', (e) => { abrirRota(null, (e as CustomEvent<Ponta>).detail); escolherCampo('destino'); });

  function compartilhar(titulo: string, hash: string) {
    const url = `${location.origin}/?motor=three${hash}`;
    if (navigator.share) void navigator.share({title: titulo, url}).catch(() => {});
    else void navigator.clipboard?.writeText(url).then(() => aviso('Link copiado.'));
  }

  /* ---------------------------------------------------------------- GPS */
  let meuPonto: LngLat | null = null, vigia: number | null = null;
  const marcaEu = document.createElement('div');
  marcaEu.className = 'tres-eu';
  marcaEu.setAttribute('aria-label', 'Você está aqui');
  const gps = criarGpsCampus(() => navigator.geolocation, ({ponto}) => {
    meuPonto = ponto;
    mapa.marcador('eu', [ponto[0], ponto[1], .3], marcaEu);
    if (navegando && seguirGps) {
      mapa.marcador('previa', [ponto[0], ponto[1], .3], miltonDaRota());
      seguirPosicao(ponto);
      conferirRota(ponto);
      if (rota?.resultado) acompanharAndar(trechoMaisPerto(ponto, rota.resultado));
    }
  });
  /* Saiu do caminho (mais de 15 m em duas leituras seguidas): refaz a rota a partir daqui,
     como no mapa MapLibre. Chegou a menos de 10 m do fim: encerra. */
  let foraDaRota = 0, ultimoRecalculo = 0;
  function distanciaAteRota(p: LngLat, r: Rota): number {
    const [px, pz] = paraLocal(p);
    let min = Infinity;
    for (const l of r.linhas as Linha[]) {
      const c = l.geometry.coordinates.map((x) => paraLocal(x));
      for (let i = 1; i < c.length; i++) {
        const [ax, az] = c[i - 1], [bx, bz] = c[i];
        const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / ((dx * dx + dz * dz) || 1)));
        min = Math.min(min, Math.hypot(px - (ax + dx * t), pz - (az + dz * t)));
      }
    }
    return min;
  }
  function conferirRota(p: LngLat) {
    const r = rota?.resultado;
    if (!r || !rota) return;
    if (metros(p, r.destino) < 10) { chegou(); return; }
    foraDaRota = distanciaAteRota(p, r) > 15 ? foraDaRota + 1 : 0;
    if (foraDaRota < 2 || Date.now() - ultimoRecalculo < 8000) return;
    foraDaRota = 0;
    ultimoRecalculo = Date.now();
    rota.origem = {tipo: 'ponto', lngLat: p, nome: 'Sua localização'};
    atualizarCampos();
    aviso('Você saiu do caminho. Refazendo a rota…', 2500);
    const vez0 = vez;
    void pedirRota(rota.origem, rota.destino!, rota.acessivel).then((res) => {
      if (!rota || vez0 !== vez || !res || 'erro' in res || !res.linhas?.length) return;
      rota.resultado = res;
      if (navegando) prepararCaminho(res);
      const {trechos, internos} = trechosDa(res);
      mapa.rota(trechos, internos);
      $('r-tempo').textContent = `${res.minutos} min`;
      $('r-distancia').textContent = `${distTexto(res.metros)} a pé${rota.acessivel ? ', sem escadas' : ''}`;
    });
  }
  function vigiar() {
    if (vigia !== null || !navigator.geolocation) return;
    vigia = navigator.geolocation.watchPosition((p) => gps.registrar(p), () => {}, {enableHighAccuracy: true, maximumAge: 4000});
  }
  async function localizar() {
    $('localizar').setAttribute('aria-pressed', 'true');
    const l = await gps.obter();
    if (!l) { aviso('Não consegui sua localização. Confira a permissão do navegador.'); $('localizar').setAttribute('aria-pressed', 'false'); return null; }
    vigiar();
    mapa.irPara({centro: l.ponto, zoom: Math.max(mapa.zoom(), 18), duracao: 800});
    return l.ponto;
  }
  async function usarGps() {
    const p = await localizar();
    if (p) definirPonta({tipo: 'ponto', lngLat: p, nome: 'Sua localização'}, 'origem');
  }

  /* ---------------------------------------------------------------- rota */
  const codificar = (x: Ponta) => (x.tipo === 'sala' ? `${x.predio}/${x.id}` : x.tipo === 'predio' ? `b:${x.feicao.properties.id}` : `p:${x.lngLat.map((v) => v.toFixed(6)).join(',')}`);
  function decodificar(s: string | null): Ponta | null {
    if (!s) return null;
    if (s.startsWith('p:')) {
      const [lng, lat] = s.slice(2).split(',').map(Number);
      return Number.isFinite(lng) && Number.isFinite(lat) ? {tipo: 'ponto', lngLat: [lng, lat], nome: 'Ponto compartilhado'} : null;
    }
    // (11/12) "q:UED, Lab. de Hardware": local escrito por extenso (eventos). Acha o prédio pela
    // primeira parte e, dentro dele, a sala pelo resto; sem sala, vai pro prédio.
    if (s.startsWith('q:')) return lugarPorNome(s.slice(2));
    if (s.startsWith('b:')) {
      const f = campus?.features.find((k) => k.properties.id === s.slice(2));
      return f ? {tipo: 'predio', feicao: f, nome: String(plantas.get(String(f.properties.predio))?.nome || f.properties.nome)} : null;
    }
    const [predio, id] = s.split('/');
    if (id) {
      const it = indice.find((x) => x.predio === predio && x.sala === id);
      return it ? it.alvo : null;
    }
    const it = indice.find((x) => x.alvo.tipo === 'predio' && x.predio === predio);
    return it ? it.alvo : null;
  }

  function lugarPorNome(texto: string): Ponta | null {
    const limpo = (t: string) => semAcento(t).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
    const [cab, ...resto] = texto.split(/[,·–]/).map(limpo).filter(Boolean);
    if (!cab) return null;
    const predios = indice.filter((x) => x.alvo.tipo === 'predio');
    const predio = predios.find((x) => x.predio === cab.replace(/ /g, '-') || limpo(x.rotulo) === cab)
      || predios.find((x) => limpo(x.rotulo).split(' ')[0] === cab || limpo(x.rotulo).startsWith(cab) || limpo(x.rotulo).includes(cab));
    const sala = resto.join(' ');
    if (predio && sala) {
      const salas = indice.filter((x) => x.sala && x.predio === predio.predio);
      const achou = salas.find((x) => limpo(x.rotulo) === sala) || salas.find((x) => limpo(x.rotulo).includes(sala) || sala.includes(limpo(x.rotulo)));
      if (achou) return achou.alvo;
    }
    if (predio) return predio.alvo;
    // sem prédio na frente ("Praça dos Containers"): qualquer lugar com esse nome
    const qualquer = indice.find((x) => limpo(x.rotulo).includes(cab));
    return qualquer ? qualquer.alvo : null;
  }

  function abrirRota(destino: Ponta | null, origem: Ponta | null = null) {
    const gpsNoCampus = meuPonto && metros(meuPonto, mapa.centro()) < 1500;
    rota = {origem: origem || (gpsNoCampus ? {tipo: 'ponto', lngLat: meuPonto!, nome: 'Sua localização'} : null), destino, acessivel: false, resultado: null};
    ($('r-acessivel-chk') as HTMLInputElement).checked = false;
    mostrar('v-rota', 'meio');
    atualizarCampos();
    calcular();
  }
  function atualizarCampos() {
    if (!rota) return;
    $('r-de').querySelector('.rotulo')!.textContent = rota.origem?.nome || 'Escolha o ponto de partida';
    $('r-de').classList.toggle('vazio', !rota.origem);
    $('r-para').querySelector('.rotulo')!.textContent = rota.destino?.nome || 'Escolha o destino';
    $('r-para').classList.toggle('vazio', !rota.destino);
    $('r-rapidos').hidden = true;   // menu do "De": só abre ao tocar no campo
  }
  /* (08/12) A busca do mapa é a caixa do Milton, como no RU e nos Eventos: o campo aceita
     lugar e pergunta (entenderFrase), e o ícone é o rosto dele no lugar da lupa. */
  function dicaDaBusca() { return `Pergunte algo ${guia().ao}…`; }
  campo.placeholder = dicaDaBusca();
  campo.setAttribute('aria-label', `Buscar um lugar ou perguntar ${guia().ao}`);
  $('milton-busca').innerHTML = miltonSvg(26, 'neutro');
  $('milton-busca').classList.add('cp-search-milton--rosto');
  function definirPonta(x: Ponta, qual: 'origem' | 'destino' | null = escolhendo) {
    const lado = qual || 'destino';
    escolhendo = null;
    sairDaBusca();
    campo.placeholder = dicaDaBusca();
    if (!rota) rota = {origem: null, destino: null, acessivel: false, resultado: null};
    rota[lado] = x;
    mostrar('v-rota', 'meio', false);
    atualizarCampos();
    calcular();
  }
  const PRINCIPAIS = ['ued', 'uac', 'ldtea', 'ru'];
  /** Prédios para tocar direto (os quatro grandes primeiro), sem precisar digitar. */
  function sugestoesDePredio(): Item[] {
    return indice.filter((it) => it.alvo.tipo === 'predio' && it.predio)
      .sort((a, b) => ((PRINCIPAIS.indexOf(a.predio) + 1 || 99) - (PRINCIPAIS.indexOf(b.predio) + 1 || 99)) || a.rotulo.localeCompare(b.rotulo));
  }
  /** Salas das suas aulas (grade), para ir de uma aula a outra sem digitar. */
  function salasDasAulas(): Item[] {
    const vistas = new Set<string>(), out: Item[] = [];
    for (const a of lerGrade()) {
      if (!a.predio || !a.sala || vistas.has(`${a.predio}/${a.sala}`)) continue;
      vistas.add(`${a.predio}/${a.sala}`);
      const it = indice.find((x) => x.alvo.tipo === 'sala' && x.predio === a.predio && x.sala === a.sala);
      if (it) out.push({...it, extra: `Aula, ${a.nome}`});
    }
    return out;
  }
  function listaDeEscolha() {
    const titulo = escolhendo === 'origem' ? 'De onde você vai sair?' : 'Para onde você vai?';
    const lado = escolhendo === 'origem' ? 'destino' : 'origem';
    const outra = rota?.[lado];
    const aulas = salasDasAulas().filter((it) => !(outra?.tipo === 'sala' && it.alvo.tipo === 'sala' && outra.id === it.alvo.id && outra.predio === it.alvo.predio));
    mostrarLista(titulo, [...aulas, ...sugestoesDePredio()]);
    const dica = document.createElement('li');
    dica.className = 'cp-vazio dica-escolha';
    dica.textContent = 'Toque num prédio ou digite o nome da sala na busca lá em cima.';
    $('resultados').prepend(dica);
  }
  function escolherCampo(qual: 'origem' | 'destino') {
    escolhendo = qual;
    campo.value = '';
    $('limpar').hidden = true;
    campo.placeholder = qual === 'origem' ? 'Digite de onde vai sair' : 'Digite para onde vai';
    listaDeEscolha();
    if (LARGO.matches) campo.focus();   // no celular não abre o teclado sozinho: a lista já dá para tocar
  }
  campo.addEventListener('blur', () => { setTimeout(() => { if (!escolhendo) campo.placeholder = dicaDaBusca(); }, 200); });

  /* (08/12) A faixa da rota acompanha o terreno: fora dos prédios, um ponto a cada ~2 m na
     altura do chão (antes ia reta de vértice a vértice e flutuava ou afundava no relevo); dentro,
     na altura do piso, que sobe inteiro até o ponto mais alto do terreno sob o prédio (como
     relevo.ts, relevarAndar). */
  const topoDoPredio = new Map<string, number>();
  function topoSob(predio: string): number {
    let topo = topoDoPredio.get(predio);
    if (topo !== undefined) return topo;
    const it = indice.find((x) => x.alvo.tipo === 'predio' && x.predio === predio);
    const anel = it && it.alvo.tipo === 'predio' ? anelDe(it.alvo.feicao).map((p) => paraLocal(p as LngLat)) : [];
    topo = 0;
    if (anel.length) {
      const xs = anel.map((p) => p[0]), zs = anel.map((p) => p[1]);
      const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
      topo = -Infinity;
      for (let x = x0; x <= x1; x += 3) for (let z = z0; z <= z1; z += 3) topo = Math.max(topo, alturaEm(x, z));
      for (const [x, z] of anel) topo = Math.max(topo, alturaEm(x, z));
      topo += .03;
    }
    topoDoPredio.set(predio, topo);
    return topo;
  }
  function noChao(pts: [number, number][], y: number, predio: string): TrechoRota {
    if (predio && plantas.has(predio)) { const t = topoSob(predio); return pts.map(([x, z]) => [x, y + t, z]); }
    const saida: TrechoRota = [];
    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i];
      if (i) {
        const [px, pz] = pts[i - 1], n = Math.floor(Math.hypot(x - px, z - pz) / 2);
        for (let k = 1; k < n; k++) { const qx = px + (x - px) * k / n, qz = pz + (z - pz) * k / n; saida.push([qx, y + alturaEm(qx, qz), qz]); }
      }
      saida.push([x, y + alturaEm(x, z), z]);
    }
    return saida;
  }
  /** Prédio com mapa interno sob o ponto ('' se nenhum). */
  function predioEm(c: LngLat): string {
    for (const [id, p] of plantas) if (dentroDe(c, p.predio.geometry.coordinates[0] as LngLat[])) return id;
    return '';
  }
  /** Corta a linha onde ela entra e sai de prédios com mapa interno (os pontos são amostrados a
      cada ~2 m, para achar a borda); cada pedaço sabe sob qual prédio está. */
  function partesPorPredio(coords: LngLat[]): {predio: string; coords: LngLat[]}[] {
    const finos: LngLat[] = [];
    coords.forEach((c, i) => {
      if (i) {
        const a = coords[i - 1], n = Math.floor(metros(a, c) / 2);
        for (let k = 1; k < n; k++) finos.push([a[0] + (c[0] - a[0]) * k / n, a[1] + (c[1] - a[1]) * k / n]);
      }
      finos.push(c);
    });
    const partes: {predio: string; coords: LngLat[]}[] = [];
    for (const c of finos) {
      const predio = predioEm(c), ultima = partes[partes.length - 1];
      if (ultima && ultima.predio === predio) { ultima.coords.push(c); continue; }
      // o ponto da troca entra nos dois pedaços, para a faixa não ficar com buraco
      if (ultima) ultima.coords.push(c);
      partes.push({predio, coords: ultima ? [ultima.coords[ultima.coords.length - 2], c] : [c]});
    }
    return partes;
  }
  function trechosDa(r: Rota): {trechos: TrechoRota[]; internos: boolean[]; pontos: [number, number, number][]; onde: {predio: string; andar: number}[]} {
    const trechos: TrechoRota[] = [], internos: boolean[] = [], pontos: [number, number, number][] = [], onde: {predio: string; andar: number}[] = [];
    for (const l of r.linhas as Linha[]) {
      const y = alturaPiso(l.properties.predio, l.properties.andar);
      for (const c of l.geometry.coordinates) {
        pontos.push([c[0], c[1], y]);
        onde.push({predio: l.properties.predio, andar: l.properties.andar});
      }
      /* (11/12) Trecho "de fora" que corre dentro do contorno de um prédio com mapa interno (pátio,
         corredor aberto da UED): o piso do mapa interno fica por cima do chão ali e escondia a rota.
         Vai na altura desse piso e desenhado como trecho interno. */
      if (l.properties.predio) {
        trechos.push(noChao(l.geometry.coordinates.map((c) => paraLocal(c)), y, l.properties.predio));
        internos.push(plantas.has(l.properties.predio));
        continue;
      }
      for (const {predio, coords} of partesPorPredio(l.geometry.coordinates as LngLat[])) {
        trechos.push(noChao(coords.map((c) => paraLocal(c)), predio ? .17 : y, predio));
        internos.push(Boolean(predio));
      }
    }
    return {trechos, internos, pontos, onde};
  }
  /* Andar acompanha a rota: entrando num prédio ou trocando de andar (escada, rampa,
     elevador), o interior mostra o piso daquele trecho. */
  let andarAtual = '';
  function acompanharAndar(o: {predio: string; andar: number} | undefined) {
    if (!o || !o.predio) { andarAtual = ''; return; }
    const chave = `${o.predio}:${o.andar}`;
    if (chave === andarAtual) return;
    andarAtual = chave;
    mapa.andar(o.predio, o.andar);
  }
  function trechoMaisPerto(p: LngLat, r: Rota) {
    const {pontos, onde} = trechosDa(r);
    let melhor = 0, min = Infinity;
    for (let i = 0; i < pontos.length; i++) {
      const d = metros(p, [pontos[i][0], pontos[i][1]]);
      if (d < min) { min = d; melhor = i; }
    }
    return onde[melhor];
  }
  function pino(classe: string, icone: string) {
    const el = document.createElement('div');
    el.className = `tres-pino ${classe}`;
    el.innerHTML = icone;
    return el;
  }
  const pinoA = pino('origem', '');

  function limparRota() {
    vez++;
    pararNavegacao();
    mapa.rota(null);
    mapa.marcador('origem', null);
    mapa.marcador('destino', null);
    mapa.destino3d(null);
    for (const id of ['r-resumo', 'r-acoes', 'r-calculando', 'r-erro', 'r-milton', 'r-ver-passos']) $(id).hidden = true;
    $('r-passos').replaceChildren();
  }
  function calcular() {
    const minha = ++vez;
    if (!rota) return;
    const {origem, destino, acessivel} = rota;
    rota.resultado = null;
    // 'r-ver-passos' também: senão o link da rota anterior fica na tela junto com o erro.
    for (const id of ['r-resumo', 'r-acoes', 'r-erro', 'r-milton', 'r-ver-passos']) $(id).hidden = true;
    $('r-passos').replaceChildren();
    if (!origem || !destino) { mapa.rota(null); $('r-calculando').hidden = true; return; }
    $('r-calculando').hidden = false;
    void pedirRota(origem, destino, acessivel).then((res) => {
      if (minha !== vez || !rota) return;
      $('r-calculando').hidden = true;
      if (!res || 'erro' in res || !res.linhas?.length) {
        // Canteiro interditado: trocar a partida não resolve, a mensagem do motor já basta.
        const obra = Boolean(res && 'erro' in res && (res as {detalhe?: string}).detalhe === 'obra');
        $('r-erro').textContent = `${(res && 'erro' in res && res.erro) || 'Não consegui calcular essa rota.'}${obra ? '' : ` Tente outro ponto de partida ou pergunte ${guia().ao}.`}`;
        $('r-erro').hidden = false;
        mapa.rota(null);
        return;
      }
      rota.resultado = res;
      mostrarResultado(res);
      history.replaceState(null, '', `${location.pathname}${location.search}#${montarHashRota(origem.nome === 'Sua localização' ? '' : codificar(origem), codificar(destino), acessivel)}`);
    });
  }
  function mostrarResultado(r: Rota) {
    $('r-tempo').textContent = `${r.minutos} min`;
    $('r-distancia').textContent = `${distTexto(r.metros)} a pé${rota?.acessivel ? ', sem escadas' : ''}`;
    $('r-resumo').hidden = false;
    $('r-acoes').hidden = false;
    $('r-iniciar').hidden = navegando;
    $('r-parar').hidden = !navegando;
    $('r-seguir').hidden = true;
    $('r-milton').hidden = false;
    // Passo a passo recolhido: a meia-tela fica pequena e o mapa mostra a rota (28/11).
    const verPassos = $('r-ver-passos');
    verPassos.hidden = false;
    $('r-passos').hidden = true;
    verPassos.setAttribute('aria-expanded', 'false');
    verPassos.textContent = `Ver os ${r.passos.length} passos`;
    $('r-passos').replaceChildren(...r.passos.map((p, i) => {
      const li = document.createElement('li');
      li.className = `cp-step ${p.icone}${i === r.passos.length - 1 ? ' fim' : ''}`;
      li.innerHTML = `<span class="ico">${iconePasso(p.icone)}</span>`;
      const txt = document.createElement('span');
      txt.className = 'txt';
      txt.append(p.texto);
      if (p.metros) { const m = document.createElement('small'); m.textContent = distTexto(p.metros); txt.append(m); }
      li.append(txt);
      return li;
    }));
    const {trechos, internos, pontos} = trechosDa(r);
    mapa.rota(trechos, internos);
    const a = pontos[0], b = pontos[pontos.length - 1];
    if (a) mapa.marcador('origem', a, pinoA);
    mapa.destino3d(b || null);
    mapa.destacarPredio(null);
    mapa.enquadrar(pontos, {duracao: 900});
  }

  $('r-ver-passos').addEventListener('click', () => {
    const abrir = $('r-passos').hidden;
    $('r-passos').hidden = !abrir;
    $('r-ver-passos').setAttribute('aria-expanded', String(abrir));
    $('r-ver-passos').textContent = abrir ? 'Esconder os passos' : `Ver os ${$('r-passos').childElementCount} passos`;
  });
  $('r-de').addEventListener('click', () => {
    const opcoes = $('r-rapidos');
    opcoes.hidden = !opcoes.hidden;
    $('r-de').setAttribute('aria-expanded', String(!opcoes.hidden));
    if (!opcoes.hidden) opcoes.scrollIntoView({block: 'nearest', behavior: 'smooth'});
  });
  $('r-para').addEventListener('click', () => escolherCampo('destino'));
  $('r-aqui').addEventListener('click', () => { $('r-rapidos').hidden = true; void usarGps(); });
  $('r-trocar').addEventListener('click', () => {
    if (!rota) return;
    [rota.origem, rota.destino] = [rota.destino, rota.origem];
    atualizarCampos(); calcular();
  });
  $('r-acessivel-chk').addEventListener('change', (e) => { if (rota) { rota.acessivel = (e.target as HTMLInputElement).checked; calcular(); } });
  $('rota-fechar').addEventListener('click', () => { rota = null; limparRota(); history.replaceState(null, '', `${location.pathname}${location.search}`); inicio(); });
  $('r-ver').addEventListener('click', () => { if (rota?.resultado) mapa.enquadrar(trechosDa(rota.resultado).pontos); });
  $('r-compartilhar').addEventListener('click', () => {
    if (!rota?.origem || !rota.destino) return;
    compartilhar(`Rota até ${rota.destino.nome}`, `#${montarHashRota(rota.origem.nome === 'Sua localização' ? codificar({...rota.origem}) : codificar(rota.origem), codificar(rota.destino), rota.acessivel)}`);
  });
  $('r-milton').addEventListener('click', () => { if (rota?.destino) perguntarMilton(`Tenho uma dúvida no caminho até ${rota.destino.nome}`); });

  /* ---- marcar no mapa (mira) ---- */
  // Partida: GPS ou escolher na busca (um prédio ou uma sala).
  $('r-no-mapa').addEventListener('click', () => { $('r-rapidos').hidden = true; escolherCampo('origem'); });
  const fecharMira = () => { document.body.classList.remove('mirando'); $('mira').hidden = true; };
  $('mira-cancelar').addEventListener('click', () => { fecharMira(); mostrar('v-rota', 'meio', false); });
  $('mira-gps').addEventListener('click', () => { fecharMira(); void usarGps(); });
  $('mira-confirmar').addEventListener('click', () => {
    fecharMira();
    definirPonta({tipo: 'ponto', lngLat: mapa.centro(), nome: 'Ponto no mapa'}, 'origem');
  });

  /* ---- seguir a rota ---- */
  let seguirGps = false, previa = 0;
  /* Câmera da navegação (cena.ts: seguir): acompanha a posição sem trancos e vira para onde a
     rota vai, olhando ~12 m à frente (as curvas giram a vista antes, sem chicotear). */
  let caminhoNav: {pts: [number, number][]; acum: number[]} | null = null;
  function prepararCaminho(r: Rota) {
    const pts = trechosDa(r).pontos.map((p) => paraLocal([p[0], p[1]]) as [number, number]);
    const acum = [0];
    for (let i = 1; i < pts.length; i++) acum.push(acum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    caminhoNav = {pts, acum};
  }
  function pontoEm(s: number): [number, number] {
    const c = caminhoNav!;
    let i = c.acum.findIndex((v) => v >= s);
    if (i === 0) i = 1; else if (i < 0) i = c.pts.length - 1;
    const k = Math.max(0, Math.min(1, (s - c.acum[i - 1]) / ((c.acum[i] - c.acum[i - 1]) || 1)));
    return [c.pts[i - 1][0] + (c.pts[i][0] - c.pts[i - 1][0]) * k, c.pts[i - 1][1] + (c.pts[i][1] - c.pts[i - 1][1]) * k];
  }
  /** Quanto da rota já foi andado até o ponto da rota mais perto de (x, z) locais. */
  function distanciaNaRota(px: number, pz: number): number {
    const c = caminhoNav!;
    let melhor = 0, min = Infinity;
    for (let i = 1; i < c.pts.length; i++) {
      const [ax, az] = c.pts[i - 1], [bx, bz] = c.pts[i], dx = bx - ax, dz = bz - az;
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / ((dx * dx + dz * dz) || 1)));
      const d = Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
      if (d < min) { min = d; melhor = c.acum[i - 1] + t * (c.acum[i] - c.acum[i - 1]); }
    }
    return melhor;
  }
  /** Rumo (graus, 0 = norte, sentido horário) da rota a partir de s, olhando adiante. */
  function rumoNaRota(s: number): number | null {
    if (!caminhoNav || caminhoNav.pts.length < 2) return null;
    const total = caminhoNav.acum[caminhoNav.acum.length - 1];
    const a = pontoEm(Math.min(s, Math.max(0, total - 1))), b = pontoEm(Math.min(total, s + 12));
    const dx = b[0] - a[0], dz = b[1] - a[1];
    if (Math.hypot(dx, dz) < .8) return null;
    return Math.atan2(dx, -dz) * 180 / Math.PI;   // local: x para leste, z para o sul
  }
  function seguirPosicao(p: LngLat, altura = .3, s?: number) {
    let rumo: number | null = null;
    if (caminhoNav) { const [x, z] = paraLocal(p); rumo = rumoNaRota(s ?? distanciaNaRota(x, z)); }
    mapa.seguir({ponto: [p[0], p[1], altura], rumo, zoom: 19, inclinacao: 56});
  }
  mapa.aoPausarSeguir(() => { if (navegando) $('r-seguir').hidden = false; });
  $('r-seguir').addEventListener('click', () => { $('r-seguir').hidden = true; mapa.retomarSeguir(); });
  function marcarPasso(percorrido: number) {
    const r = rota?.resultado;
    if (!r) return;
    let soma = 0, atual = r.passos.length - 1;
    for (let i = 0; i < r.passos.length; i++) { soma += r.passos[i].metros || 0; if (soma >= percorrido) { atual = i; break; } }
    $('r-passos').querySelectorAll('.cp-step').forEach((x, i) => { x.classList.toggle('atual', i === atual); x.toggleAttribute('aria-current', i === atual); });
  }
  /** O Milton que anda na rota: um Wobnimo pequeno num marcador do mapa (criado uma vez). */
  let elMiltonRota: HTMLElement | null = null;
  function miltonDaRota(): HTMLElement {
    if (elMiltonRota) return elMiltonRota;
    // (29/11) Quem anda na rota é um ponto (como o "você está aqui"), não o Milton: o boneco
    // andando por cima das etiquetas ficava estranho.
    elMiltonRota = document.createElement('div');
    elMiltonRota.className = 'tres-ponto-rota';
    return elMiltonRota;
  }
  /** Chegou: o Milton comemora no mapa, confete e o aviso. */
  function chegou() {
    const fim = rota?.resultado ? trechosDa(rota.resultado).pontos.at(-1) : null;
    pararNavegacao();
    if (fim) {
      const el = miltonDaRota();
      mapa.marcador('previa', fim, el);
      setTimeout(() => mapa.marcador('previa', null), 2600);
    }
    dispatchEvent(new CustomEvent('milton-gesto', {detail: 'comemorar'}));
    dispatchEvent(new CustomEvent('milton-humor', {detail: 'feliz'}));
    void import('../app/confete.ts').then((m) => m.estourarConfete(innerWidth / 2, innerHeight * .4));
    aviso(`Chegamos! ${rota?.destino?.nome || ''}`, 5000);
  }
  function pararNavegacao() {
    navegando = false;
    seguirGps = false;
    cancelAnimationFrame(previa);
    mapa.seguir(null);
    caminhoNav = null;
    $('r-seguir').hidden = true;
    document.body.classList.remove('navegando');
    delete document.body.dataset.rotaDestino; delete document.body.dataset.rotaMinutos;
    mapa.marcador('previa', null);
    $('r-iniciar').hidden = false;
    $('r-parar').hidden = true;
  }
  $('r-iniciar').addEventListener('click', () => {
    const r = rota?.resultado;
    if (!r) return;
    navegando = true;
    document.body.classList.add('navegando');
    // (11/12) para o aviso "tô chegando" do RU (app/ruEspera.ts): onde a rota termina e quanto falta
    if ('destino' in r) { document.body.dataset.rotaDestino = r.destino.join(','); document.body.dataset.rotaMinutos = String(Math.round(r.minutos)); }
    $('r-iniciar').hidden = true;
    $('r-parar').hidden = false;
    marcarPasso(0);
    prepararCaminho(r);
    if (rota!.origem?.nome === 'Sua localização' && navigator.geolocation) {
      seguirGps = true;
      vigiar();
      if (meuPonto) seguirPosicao(meuPonto);
      aviso('Siga a linha azul. O mapa acompanha você.');
      return;
    }
    // Sem GPS: prévia andando pela linha (6x a velocidade de caminhada).
    const {pontos, onde} = trechosDa(r);
    andarAtual = '';
    const acum = [0];
    for (let i = 1; i < pontos.length; i++) acum.push(acum[i - 1] + metros([pontos[i - 1][0], pontos[i - 1][1]], [pontos[i][0], pontos[i][1]]));
    const total = acum[acum.length - 1] || 1;
    const t0 = performance.now();
    const passo = (agora: number) => {
      if (!navegando) return;
      const s = Math.min(total, ((agora - t0) / 1000) * 1.3 * 6);
      let i = acum.findIndex((v) => v >= s);
      if (i <= 0) i = 1;
      const k = (s - acum[i - 1]) / ((acum[i] - acum[i - 1]) || 1);
      const a = pontos[i - 1], b = pontos[i];
      const p: [number, number, number] = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k + .4];
      // O Milton (Wobnimo) vai andando pela rota; a câmera acompanha.
      mapa.marcador('previa', p, miltonDaRota());
      marcarPasso(s);
      acompanharAndar(onde[k < .5 ? i - 1 : i]);
      // a câmera desliza junto a cada quadro (cena.ts amortece): sem o tranco de um voo novo a cada 650 ms
      seguirPosicao([p[0], p[1]], p[2], s);
      if (s >= total) { chegou(); return; }
      previa = requestAnimationFrame(passo);
    };
    previa = requestAnimationFrame(passo);
    aviso('Mostrando o trajeto a pé, passo a passo.');
  });
  $('r-parar').addEventListener('click', pararNavegacao);

  /* ---------------------------------------------------------------- botões do mapa */
  $('bussola').addEventListener('click', () => mapa.vistaInicial());
  const bussolaIco = $('bussola').querySelector<HTMLElement>('img, svg');
  // Só escreve quando o rumo muda e o mapa está à vista (antes: 4 escritas de estilo por segundo sempre).
  let rumoMostrado = NaN;
  setInterval(() => {
    if (!bussolaIco || document.hidden || document.body.hasAttribute('data-mapa-encoberto')) return;
    const rumo = Math.round(mapa.rumo() * 2) / 2;
    if (rumo === rumoMostrado) return;
    rumoMostrado = rumo;
    bussolaIco.style.transform = `rotate(${-rumo}deg)`;
  }, 250);
  const tresD = $('perspectiva');
  tresD.addEventListener('click', () => {
    const plano = mapa.inclinacao() > 12;
    mapa.irPara({inclinacao: plano ? 1 : 50, duracao: 700});
    tresD.setAttribute('aria-pressed', String(!plano));
  });
  const interiorBtn = $('interiores');
  let comInterior = true;
  try { comInterior = localStorage.getItem('mapa-interiores') !== 'nao'; } catch { /* ok */ }
  interiorBtn.setAttribute('aria-pressed', String(comInterior));
  mapa.interior(comInterior);
  interiorBtn.addEventListener('click', () => {
    comInterior = !comInterior;
    interiorBtn.setAttribute('aria-pressed', String(comInterior));
    mapa.interior(comInterior);
    try { localStorage.setItem('mapa-interiores', comInterior ? 'sim' : 'nao'); } catch { /* ok */ }
    aviso(comInterior ? 'Interior dos prédios ligado ao aproximar.' : 'Interior dos prédios desligado.', 2200);
  });
  const temaBtn = $('tema');
  const marcarTema = () => {
    const escuro = document.documentElement.dataset.theme === 'dark';
    temaBtn.setAttribute('aria-pressed', String(escuro));
    temaBtn.setAttribute('aria-label', escuro ? 'Modo claro' : 'Modo escuro');
    temaBtn.title = escuro ? 'Modo claro' : 'Modo escuro';
  };
  marcarTema();
  addEventListener('tema', marcarTema);
  temaBtn.addEventListener('click', () => { trocarTemaDe(temaBtn, () => { window.temaFcte?.trocar(); }); });
  $('localizar').addEventListener('click', () => { void localizar(); });
  $('compartilhar-local').addEventListener('click', async () => {
    const p = meuPonto || (await gps.obter())?.ponto;
    if (!p) { aviso('Não consegui sua localização.'); return; }
    compartilhar('Estou aqui no campus', `#aqui=${p[1].toFixed(6)},${p[0].toFixed(6)}`);
  });

  /* ---------------------------------------------------------------- links (#...) */
  function aplicarHash() {
    let h = location.hash.slice(1);
    try { h = decodeURIComponent(h); } catch { /* ok */ }
    if (!h || !campus) return;
    if (h.startsWith('rota=')) {
      const link = lerHashRota(h);
      const destino = link && decodificar(link.destino);
      if (!destino) { aviso('Esse destino não existe mais no mapa. Me pergunta pelo nome que eu procuro.', 6000); return; }
      abrirRota(destino, decodificar(link!.origem));
      if (link!.acessivel && rota) { rota.acessivel = true; ($('r-acessivel-chk') as HTMLInputElement).checked = true; calcular(); }
      return;
    }
    if (h.startsWith('aqui=')) {
      const [lat, lng] = h.slice(5).split(',').map(Number);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      mapa.marcador('compartilhado', [lng, lat, .3], pino('destino', imgFigma('destaques/local', 36)));
      mapa.irPara({centro: [lng, lat], zoom: 18.3, duracao: 800});
      return;
    }
    const [predio, sala] = h.split('/');
    const it = sala ? indice.find((x) => x.predio === predio && x.sala === sala) : indice.find((x) => x.alvo.tipo === 'predio' && x.predio === predio);
    if (it) abrirDetalhe(it);
  }
  addEventListener('hashchange', aplicarHash);

  void carregar().catch((e) => { console.error('mapa3d navegação', e); aviso('Não consegui carregar a busca e as rotas. Recarregue a página.'); });
  return {abrirPredio};
}
