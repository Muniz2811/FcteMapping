/* Maquete do dia: o dia que a Sua semana mandou para o mapa (app/ilha) desenhado no mapa 3D.
   - a câmera inclina e enquadra os lugares do dia; a busca e os botões do mapa saem;
   - cada aula vira uma plaquinha de papel que se levanta do chão como num livro pop-up;
   - o fio do dia (a rota a pé de parada em parada) é desenhado com o mesmo motor da navegação;
   - as sugestões aceitas na Sua semana (café, almoço, evento, jantar) entram no fio, com plaquinha própria;
   - nos buracos sem nada aceito, os lugares sugeridos aparecem como sementes: tocar planta (a ilha guarda);
   - a régua da ilha (evento "ilha-hora") move o pet pelo fio na hora certa, o sol e as sombras
     (clima.ts, simulação de hora) e a chuva prevista para aquela hora.
   Sem dia no mapa ou sem o motor de rotas, não faz nada. */
import type {Mapa3D, TrechoRota} from './cena.ts';
import {lerNoMapa, escolher, hojeIso, minutoAgora} from '../app/ilha/estado.ts';
import {ondeEsta, roteiro, type Ponto, type Trecho, type Visita} from '../app/ilha_agora.ts';
import {PARADAS, hm, min, type Lugar, type PlanoDia, type Sugestao} from '../app/dia.ts';
import {imgFigma} from '../ui/figma-urls.ts';
import './maquete.css';
import {emitir, ouvir} from '../shared/eventos.ts';
import {climaDoMapa} from '../shared/clima-controle.ts';
import {metros} from '../shared/geo.ts';
import {esc} from '../shared/texto.ts';

type Pos = [number, number, number];
interface RotaDia {trechos: TrechoRota[]; internos?: boolean[]; pontos: Pos[]; minutos: number}
/** `achar`: o ponto de um local escrito por extenso ("q:UED, auditório"), ou null se o mapa não conhece. */
export interface NavDia {ponto(p: Ponto): Pos | null; achar(p: Ponto): Ponto | null; rota(de: Ponto, para: Ponto): Promise<RotaDia | null>}

let nav: NavDia | null = null;
export function registrarNavDia(n: NavDia): void { nav = n; emitir('maquete-nav'); }

const ICONE: Record<Sugestao['tipo'], string> = {ru: 'badges/ru', estudo: 'predios/ensino', sala: 'badges/aula', lanche: 'predios/restaurante', descanso: 'clima/sol', evento: 'badges/evento'};
const COR = ['ceu', 'ipe', 'salvia', 'rosa', 'lilas', 'terracota'];
const REDUZIDO = matchMedia('(prefers-reduced-motion: reduce)').matches;

function el(html: string, classe: string): HTMLDivElement {
  const d = document.createElement('div');
  d.className = classe;
  d.innerHTML = html;
  return d;
}

export function instalarMaquete(mapa: Mapa3D): void {
  let ligada = false, voou = false, marcaAqui = '', lado = 0, vez = 0, hora: number | null = null, climaAplicado = '';
  let trechos: Trecho[] = [];
  const rotas = new Map<string, RotaDia | null>();
  const marcas = new Map<string, HTMLElement>();   // id -> elemento (plaquinhas e sementes)

  const limparMarcas = () => { for (const id of marcas.keys()) mapa.marcador(id, null); marcas.clear(); };

  function sair() {
    ligada = false; voou = false; marcaAqui = ''; vez++;
    limparMarcas();
    mapa.rota(null); trechosDesenhados = ''; focoAtual = '';
    mapa.miltonNoMapa(null);
    mapa.destacarPredio(null);
    if (climaAplicado) { climaDoMapa()?.simular(null, null); climaAplicado = ''; }
    document.body.classList.remove('maquete');
  }

  async function montar(voar: boolean) {
    const v = ++vez;
    const f = lerNoMapa(), plano = f?.plano;
    if (!f || !plano || !nav) return;
    voou = true;
    const parada = (b?: {parada?: string}) => Math.max(0, PARADAS.findIndex((p) => p.nome === b?.parada));
    const chegada = plano.blocos.find((b) => b.tipo === 'chegada') as {parada?: string} | undefined;
    const saida = plano.blocos.find((b) => b.tipo === 'saida') as {parada?: string} | undefined;
    const paradas = {chegada: parada(chegada), saida: parada(saida)};
    // Plaquinhas e câmera na hora (não dependem das rotas)...
    const visitas = f.visitas.flatMap((v) => { const onde = v.aceita && nav!.achar(v.onde); return onde ? [{...v, onde}] : []; });
    const tracar = () => roteiro(plano, f.escolhas, (de, para) => rotas.get(`${de}>${para}`)?.minutos ?? 5, paradas, visitas);
    plaquinhas(plano, f.escolhas, visitas);
    trechos = tracar();
    janelas();
    if (voar) {
      const pts = [...posicoes.values()];
      if (pts.length) {
        // Zoom para caber o dia inteiro; o centro depois acompanha o momento da régua.
        const lng = pts.map((p) => p[0]), lat = pts.map((p) => p[1]);
        const extensao = Math.max(80, metros([Math.min(...lng), Math.min(...lat), 0], [Math.max(...lng), Math.max(...lat), 0]));
        const estreito = innerWidth < 600 ? .35 : 0;
        zoomDoDia = Math.max(16.4, Math.min(18.4, 18.9 - Math.log2(extensao / 110) - estreito));
        focoAtual = '';
        mapa.irPara({zoom: zoomDoDia, inclinacao: 58, rumo: mapa.rumo() + (REDUZIDO ? 0 : 28), duracao: REDUZIDO ? 0 : 1200});
      }
    }
    aplicar();
    // ...e as rotas reais quando chegam (a primeira vez leva alguns segundos).
    const pares = trechos.flatMap((t) => (t.tipo === 'andando' ? [`${t.de}>${t.para}`] : []));
    const faltam = [...new Set(pares)].filter((k) => !rotas.has(k));
    let prontas = 0;
    const contar = () => { if (v === vez) emitir('maquete-rotas', {prontas, total: faltam.length}); };
    contar();
    await Promise.all(faltam.map(async (k) => {
      const [de, para] = k.split('>');
      rotas.set(k, await nav!.rota(de, para).catch(() => null));
      prontas++; contar();
    }));
    if (v !== vez || !ligada) return;
    trechos = tracar();
    janelas();
    trechosDesenhados = '';
    aplicar();
  }

  const posicoes = new Map<string, Pos>();
  let zoomDoDia = 17, focoAtual = '', trechosDesenhados = '';

  /* Cada marca tem janelas de tempo [início, fim) em que aparece: a maquete conta o dia em ordem.
     Chegada -> caminho até a sala -> a aula -> no tempo livre, só as opções daquele intervalo ->
     próxima aula -> saída. As sementes já nascem com a janela do buraco (plaquinhas()). */
  function janelas() {
    const por = new Map<HTMLElement, [number, number][]>();
    const add = (e: HTMLElement | undefined, a: number, b: number) => { if (e) por.set(e, [...(por.get(e) || []), [a, b]]); };
    const achar = (onde: string, papeis: string[]) => [...marcas.values()].find((e) => e.dataset.ponto === onde && papeis.includes(e.dataset.papel || ''));
    trechos.forEach((t, i) => {
      if (t.tipo !== 'parado') return;
      const antes = trechos[i - 1];
      let desde = antes?.tipo === 'andando' && antes.para === t.onde ? antes.ini : t.ini;
      // Intervalo curto entre aulas (não é buraco): a próxima aula já aparece desde o fim da anterior.
      const pausa = trechos[desde === t.ini ? i - 1 : i - 2];
      if (pausa?.tipo === 'parado' && pausa.rotulo === 'Intervalo' && pausa.fim - pausa.ini < 30) desde = pausa.ini;
      if (t.onde.startsWith('parada:')) {
        if (i === 0) add(marcas.get('dia-chegada'), 0, trechos[1]?.fim ?? t.fim);
        else add(marcas.get('dia-saida'), desde, 24 * 60);
      } else if (t.visita) add(marcas.get(`dia-visita-${t.visita}`), desde, t.fim);
      else if (t.rotulo !== 'Intervalo') add(achar(t.onde, ['aula', 'plantada']), desde, t.fim);
    });
    for (const [e, j] of por) e.dataset.janelas = JSON.stringify(j);
  }

  function plaquinhas(plano: PlanoDia, escolhas: Record<number, Lugar>, visitas: Visita[]) {
    limparMarcas(); posicoes.clear();
    let nAula = 0, nBuraco = -1;
    const pilhas = new Map<string, number>();   // sementes do mesmo intervalo no mesmo prédio sobem em pilha
    const por = (id: string, ponto: Ponto, e: HTMLElement, papel: string, grupo = '') => {
      if (marcas.has(id)) return;
      const p = nav!.ponto(ponto);
      if (!p) return;
      const k = grupo ? pilhas.get(`${grupo}|${ponto.split('/')[0]}`) || 0 : 0;
      if (grupo) pilhas.set(`${grupo}|${ponto.split('/')[0]}`, k + 1);
      e.style.setProperty('--pilha', String(k));
      e.style.setProperty('--i', String(grupo ? k : 0));
      e.dataset.ponto = ponto;
      e.dataset.papel = papel;
      e.classList.add('maq-oculta');
      posicoes.set(id, p);
      marcas.set(id, e);
      mapa.marcador(id, p, e);
    };
    for (const b of plano.blocos) {
      if (b.tipo === 'aula' && b.predio) {
        const ponto = b.sala ? `${b.predio}/${b.sala}` : b.predio;
        const cor = COR[nAula++ % COR.length];
        const ja = [...marcas.values()].find((m) => m.dataset.ponto === ponto && m.dataset.papel === 'aula');
        if (ja) { const h = ja.querySelector('.maq-hora'); if (h) h.textContent += `, ${b.inicio}`; continue; }   // mesma sala de novo
        por(`dia-aula-${ponto}`, ponto, el(`<div class="maq-plaq maq-plaq--${cor}"><span class="maq-hora">${b.inicio}–${b.fim}</span><strong>${esc(b.nome)}</strong><small>${esc(b.local)}</small></div><i class="maq-haste"></i><i class="maq-sombra"></i>`, 'maq-marca'), 'aula');
      }
      if (b.tipo === 'buraco') {
        const n = ++nBuraco;
        if (visitas.some((v) => v.ini >= min(b.inicio) && v.ini < min(b.fim))) continue;   // já combinado na Sua semana
        const plantado = escolhas[n];
        for (const s of b.sugestoes) {
          if (!s.lugar) continue;
          const ponto = s.lugar.sala ? `${s.lugar.predio}/${s.lugar.sala}` : s.lugar.predio;
          const escolhida = Boolean(plantado && plantado.predio === s.lugar.predio && plantado.sala === s.lugar.sala);
          const e = escolhida
            ? el(`<div class="maq-plaq maq-plaq--plantada"><span class="maq-hora">${b.inicio}–${b.fim}</span><strong>${esc(s.titulo)}</strong><small>tocar para trocar</small></div><i class="maq-haste"></i><i class="maq-sombra"></i>`, 'maq-marca maq-marca--toque')
            : el(`<button type="button" class="maq-semente" aria-label="${esc(`${s.titulo}, ${b.inicio}–${b.fim}. Tocar para escolher`)}">${imgFigma(ICONE[s.tipo], 22)}<span>${esc(s.titulo)}</span></button>`, 'maq-marca maq-marca--semente');
          e.addEventListener('click', () => { escolher(n, escolhida ? null : {...s.lugar!, nome: s.titulo}); navigator.vibrate?.(10); });
          // A semente aparece no intervalo inteiro; a escolhida ganha a janela do roteiro (janelas()).
          if (!escolhida) e.dataset.janelas = JSON.stringify([[min(b.inicio), min(b.fim)]]);
          por(`dia-semente-${n}-${ponto}`, ponto, e, escolhida ? 'plantada' : 'semente', `b${n}`);
        }
      }
    }
    for (const v of visitas) {
      por(`dia-visita-${v.id}`, v.onde, el(`<div class="maq-plaq maq-plaq--plantada"><span class="maq-hora">${hm(v.ini)}–${hm(v.fim)}</span><strong>${esc(v.titulo)}</strong><small>Combinado</small></div><i class="maq-haste"></i><i class="maq-sombra"></i>`, 'maq-marca'), 'visita');
    }
    const horas = plano.blocos.flatMap((b) => (b.tipo === 'aula' ? [[min(b.inicio), min(b.fim)]] : [])).concat(visitas.map((v) => [v.ini, v.fim]));
    const ponta = {chegada: hm(Math.min(...horas.map((h) => h[0]))), saida: hm(Math.max(...horas.map((h) => h[1])))};
    for (const k of ['chegada', 'saida'] as const) {
      const b = plano.blocos.find((x) => x.tipo === k);
      if (!b || (b.tipo !== 'chegada' && b.tipo !== 'saida')) continue;
      const idx = Math.max(0, PARADAS.findIndex((p) => p.nome === b.parada));
      por(`dia-${k}`, `parada:${idx}`, el(`<div class="maq-plaq maq-plaq--parada">${imgFigma('badges/onibus', 18)}<span><span class="maq-hora">${ponta[k]}</span><strong>${k === 'chegada' ? 'Chegada' : 'Saída'}</strong></span></div><i class="maq-haste"></i><i class="maq-sombra"></i>`, 'maq-marca'), k);
    }
  }

  /** Ponto do pet no fio do dia: parado num lugar ou andando pela rota (fração da distância). */
  function posicaoNoTrecho(t: Trecho, frac: number): {pos: Pos; rumo: number} | null {
    if (t.tipo === 'parado') { const p = nav?.ponto(t.onde); return p ? {pos: p, rumo: 0} : null; }
    const r = rotas.get(`${t.de}>${t.para}`);
    const pts = r?.pontos;
    if (!pts || pts.length < 2) { const p = nav?.ponto(frac < .5 ? t.de : t.para); return p ? {pos: p, rumo: 0} : null; }
    const acum = [0];
    for (let i = 1; i < pts.length; i++) acum.push(acum[i - 1] + metros(pts[i - 1], pts[i]));
    const alvo = acum[acum.length - 1] * frac;
    let i = acum.findIndex((d) => d >= alvo);
    if (i <= 0) i = 1;
    const k = (alvo - acum[i - 1]) / ((acum[i] - acum[i - 1]) || 1);
    const a = pts[i - 1], b = pts[i];
    return {pos: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], rumo: Math.atan2(b[0] - a[0], b[1] - a[1])};
  }

  function aplicar() {
    const f = lerNoMapa();
    if (!ligada || !f?.plano || !trechos.length) return;
    const m = hora ?? (f.plano.data === hojeIso() ? minutoAgora() : trechos[0].ini);
    const onde = ondeEsta(trechos, m);
    if (!onde) return;
    const t = trechos[onde.i];
    const p = posicaoNoTrecho(t, onde.frac);
    // parado num lugar (ou no fim do caminho), o pet fica ao lado do cartão, sem tapar a hora e o nome
    const parado = t.tipo === 'parado' ? t.onde : onde.frac >= 1 ? t.para : '';
    const aqui = t.tipo === 'parado' ? t.onde : '';

    // Só o que vale naquele momento aparece.
    const visiveis: string[] = [];
    for (const [id, e] of marcas) {
      const j = JSON.parse(e.dataset.janelas || '[]') as [number, number][];
      const ve = j.some(([a, b]) => m >= a && m < b);
      e.classList.toggle('maq-oculta', !ve);
      e.classList.toggle('maq-agora', ve && e.dataset.ponto === aqui && e.dataset.papel !== 'semente');
      if (ve) visiveis.push(id);
    }
    if (parado !== marcaAqui || !lado) {
      marcaAqui = parado;
      const cartao = parado && [...marcas.values()].find((e) => e.dataset.ponto === parado && !e.classList.contains('maq-oculta'))?.querySelector<HTMLElement>('.maq-plaq');
      lado = cartao ? Math.round(cartao.offsetWidth / 2 + 34) : 0;
    }
    if (p) mapa.miltonNoMapa(p.pos, p.rumo, parado ? 'parar' : 'andar', lado);
    // O caminho aparece quando a pessoa sai e fica mais 10 min depois de chegar.
    const vivos = trechos.filter((x): x is Extract<Trecho, {tipo: 'andando'}> => x.tipo === 'andando' && m >= x.ini && m < x.fim + 10);
    const chaveRota = vivos.map((x) => `${x.de}>${x.para}`).join('|');
    if (chaveRota !== trechosDesenhados) {
      trechosDesenhados = chaveRota;
      const desenhar = vivos.map((x) => rotas.get(`${x.de}>${x.para}`)).filter((r): r is RotaDia => Boolean(r));
      mapa.rota(desenhar.length ? desenhar.flatMap((r) => r.trechos) : null, desenhar.flatMap((r) => r.trechos.map((_, i) => r.internos?.[i] ?? false)));
    }
    mapa.destacarPredio(aqui && !aqui.startsWith('parada:') ? aqui.split('/')[0] : null);

    // A câmera acompanha a cena: quando muda o que está à vista, centraliza nela (e no pet).
    const foco = visiveis.sort().join('|');
    if (foco !== focoAtual) {
      focoAtual = foco;
      const pts = [...visiveis.map((id) => posicoes.get(id)!), ...(p ? [p.pos] : [])];
      if (pts.length) {
        const centro: [number, number] = [pts.reduce((s, x) => s + x[0], 0) / pts.length, pts.reduce((s, x) => s + x[1], 0) / pts.length];
        mapa.irPara({centro, zoom: zoomDoDia, duracao: REDUZIDO ? 0 : 900});
      }
    }

    // Sol, sombras e chuva daquela hora, de meia em meia hora: cada troca refaz a sombra do campus inteiro, e
    // tocando o dia elas vinham três por segundo.
    const chuva = f.plano.chuvaHoras?.[Math.floor(m / 60)] ?? 0;
    const nome = chuva >= 60 ? 'chuva' : chuva >= 35 ? 'garoa' : 'poucas';
    const meia = Math.round(m / 30) * 30, chave = `${nome}|${meia}`;
    if (chave !== climaAplicado && climaDoMapa()) {
      climaAplicado = chave;
      climaDoMapa()?.simular(nome, hm(Math.max(0, Math.min(1439, meia))));
    }
  }

  ouvir('ilha-maquete', (ligar) => {
    if (ligar && !ligada) {
      if (!lerNoMapa()) return;
      ligada = true;
      document.body.classList.add('maquete');
      if (nav) void montar(true);
      else ouvir('maquete-nav', () => { if (ligada) void montar(true); }, {once: true});   // sem plano ainda: espera o "ilha-dia"
    } else if (!ligar && ligada) sair();
  });
  ouvir('ilha-dia', () => { if (!ligada) return; if (!lerNoMapa()) sair(); else void montar(!voou); });
  ouvir('ilha-hora', (m) => {
    hora = typeof m === 'number' ? m : null;
    aplicar();
  });
  // Fora da régua, o pet segue a hora real (a cada minuto).
  setInterval(() => { if (ligada && hora === null) aplicar(); }, 60000);
}

