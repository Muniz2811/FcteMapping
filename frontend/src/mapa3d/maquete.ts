/* Maquete do dia: o dia fixado na ilha (app/ilha) desenhado no mapa 3D.
   - a câmera inclina e enquadra os lugares do dia; a busca e os botões do mapa saem;
   - cada aula vira uma plaquinha de papel que se levanta do chão como num livro pop-up;
   - o fio do dia (a rota a pé de parada em parada) é desenhado com o mesmo motor da navegação;
   - os lugares sugeridos nos buracos aparecem como sementes: tocar planta (a ilha guarda);
   - a régua da ilha (evento "ilha-hora") move o pet pelo fio na hora certa, o sol e as sombras
     (clima.ts, simulação de hora) e a chuva prevista para aquela hora.
   Sem dia fixado ou sem o motor de rotas, não faz nada. */
import type {Mapa3D, TrechoRota} from './cena.ts';
import {lerIlha, escolher, hojeIso, minutoAgora} from '../app/ilha/estado.ts';
import {ondeEsta, roteiro, type Ponto, type Trecho} from '../app/ilha_agora.ts';
import {PARADAS, hm, type Lugar, type PlanoDia, type Sugestao} from '../app/dia.ts';
import {imgFigma} from '../ui/figma-urls.ts';
import './maquete.css';

type Pos = [number, number, number];
interface RotaDia {trechos: TrechoRota[]; pontos: Pos[]; minutos: number}
export interface NavDia {ponto(p: Ponto): Pos | null; rota(de: Ponto, para: Ponto): Promise<RotaDia | null>}

let nav: NavDia | null = null;
export function registrarNavDia(n: NavDia): void { nav = n; dispatchEvent(new Event('maquete-nav')); }

const ICONE: Record<Sugestao['tipo'], string> = {ru: 'badges/ru', estudo: 'predios/ensino', sala: 'badges/aula', lanche: 'predios/restaurante', descanso: 'clima/sol', evento: 'badges/evento'};
const COR = ['ceu', 'ipe', 'salvia', 'rosa', 'lilas', 'terracota'];
const REDUZIDO = matchMedia('(prefers-reduced-motion: reduce)').matches;
const metros = (a: Pos, b: Pos) => Math.hypot((b[0] - a[0]) * 111320 * Math.cos((a[1] * Math.PI) / 180), (b[1] - a[1]) * 110574);

function el(html: string, classe: string): HTMLDivElement {
  const d = document.createElement('div');
  d.className = classe;
  d.innerHTML = html;
  return d;
}
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]!));

export function instalarMaquete(mapa: Mapa3D): void {
  let ligada = false, vez = 0, hora: number | null = null, climaAplicado = '';
  let trechos: Trecho[] = [];
  const rotas = new Map<string, RotaDia | null>();
  const marcas = new Map<string, HTMLElement>();   // id -> elemento (plaquinhas e sementes)

  const limparMarcas = () => { for (const id of marcas.keys()) mapa.marcador(id, null); marcas.clear(); };

  function sair() {
    ligada = false; vez++;
    limparMarcas();
    mapa.rota(null);
    mapa.miltonNoMapa(null);
    mapa.destacarPredio(null);
    if (climaAplicado) { window.climaFcte?.simular(null, null); climaAplicado = ''; }
    document.body.classList.remove('maquete');
  }

  async function montar(voar: boolean) {
    const v = ++vez;
    const f = lerIlha();
    if (!f || !nav) return;
    const plano = f.plano;
    const parada = (b?: {parada?: string}) => Math.max(0, PARADAS.findIndex((p) => p.nome === b?.parada));
    const chegada = plano.blocos.find((b) => b.tipo === 'chegada') as {parada?: string} | undefined;
    const saida = plano.blocos.find((b) => b.tipo === 'saida') as {parada?: string} | undefined;
    const paradas = {chegada: parada(chegada), saida: parada(saida)};
    // Plaquinhas e câmera na hora (não dependem das rotas)...
    plaquinhas(plano, f.escolhas);
    if (voar) {
      const pts = [...marcas.keys()].map((id) => posDe(id)).filter((p): p is Pos => Boolean(p));
      if (pts.length) {
        // Enquadramento próprio: o "enquadrar" da navegação afasta demais no celular em pé.
        const lng = pts.map((p) => p[0]), lat = pts.map((p) => p[1]);
        const centro: [number, number] = [(Math.min(...lng) + Math.max(...lng)) / 2, (Math.min(...lat) + Math.max(...lat)) / 2];
        const extensao = Math.max(80, metros([Math.min(...lng), Math.min(...lat), 0], [Math.max(...lng), Math.max(...lat), 0]));
        const estreito = innerWidth < 600 ? .55 : 0;
        const zoom = Math.max(16.2, Math.min(18.4, 18.7 - Math.log2(extensao / 110) - estreito));
        mapa.irPara({centro, zoom, inclinacao: 58, rumo: mapa.rumo() + (REDUZIDO ? 0 : 28), duracao: REDUZIDO ? 0 : 1700});
      }
    }
    // ...e o fio do dia e o pet quando as rotas chegam (a primeira vez leva alguns segundos).
    // A ordem dos lugares não depende dos minutos: primeiro os pares, depois as rotas reais.
    trechos = roteiro(plano, f.escolhas, (de, para) => rotas.get(`${de}>${para}`)?.minutos ?? 5, paradas);
    aplicar();
    const pares = trechos.flatMap((t) => (t.tipo === 'andando' ? [`${t.de}>${t.para}`] : []));
    await Promise.all([...new Set(pares)].filter((k) => !rotas.has(k)).map(async (k) => {
      const [de, para] = k.split('>');
      rotas.set(k, await nav!.rota(de, para).catch(() => null));
    }));
    if (v !== vez || !ligada) return;
    trechos = roteiro(plano, f.escolhas, (de, para) => rotas.get(`${de}>${para}`)?.minutos ?? 5, paradas);
    mapa.rota(trechos.flatMap((t) => (t.tipo === 'andando' ? rotas.get(`${t.de}>${t.para}`)?.trechos || [] : [])));
    aplicar();
  }

  const posicoes = new Map<string, Pos>();
  const posDe = (id: string) => posicoes.get(id) || null;

  function plaquinhas(plano: PlanoDia, escolhas: Record<number, Lugar>) {
    limparMarcas(); posicoes.clear();
    let i = 0, nAula = 0, nBuraco = -1;
    const usado = new Set<string>();
    const pilhas = new Map<string, number>();   // várias plaquinhas no mesmo prédio sobem em pilha
    const por = (id: string, ponto: Ponto, e: HTMLElement) => {
      const p = nav!.ponto(ponto);
      if (!p) return;
      const predio = `${ponto.split('/')[0]}|${e.classList.contains('maq-marca--semente') ? 's' : 'p'}`;
      const k = pilhas.get(predio) || 0;
      pilhas.set(predio, k + 1);
      e.style.setProperty('--pilha', String(k));
      e.style.setProperty('--i', String(i++));
      e.dataset.ponto = ponto;
      posicoes.set(id, p);
      marcas.set(id, e);
      mapa.marcador(id, p, e);
    };
    for (const b of plano.blocos) {
      if (b.tipo === 'aula' && b.predio) {
        const ponto = b.sala ? `${b.predio}/${b.sala}` : b.predio;
        const cor = COR[nAula++ % COR.length];
        if (usado.has(ponto)) {   // mesma sala de novo: junta o horário na plaquinha que já existe
          const ja = [...marcas.values()].find((m) => m.dataset.ponto === ponto)?.querySelector('.maq-hora');
          if (ja) ja.textContent += ` · ${b.inicio}`;
          continue;
        }
        usado.add(ponto);
        por(`dia-aula-${ponto}`, ponto, el(`<div class="maq-plaq maq-plaq--${cor}"><span class="maq-hora">${b.inicio}</span><strong>${esc(b.nome)}</strong><small>${esc(b.local)}</small></div><i class="maq-haste"></i><i class="maq-sombra"></i>`, 'maq-marca'));
      }
      if (b.tipo === 'buraco') {
        const n = ++nBuraco;
        const plantado = escolhas[n];
        for (const s of b.sugestoes) {
          if (!s.lugar) continue;
          const ponto = s.lugar.sala ? `${s.lugar.predio}/${s.lugar.sala}` : s.lugar.predio;
          const id = `dia-semente-${n}-${ponto}`;
          const escolhida = Boolean(plantado && plantado.predio === s.lugar.predio && plantado.sala === s.lugar.sala);
          if (usado.has(ponto) && !escolhida) continue;
          usado.add(ponto);
          const e = escolhida
            ? el(`<div class="maq-plaq maq-plaq--plantada"><span class="maq-hora">${b.inicio}–${b.fim}</span><strong>${esc(s.titulo)}</strong><small>escolhido</small></div><i class="maq-haste"></i><i class="maq-sombra"></i>`, 'maq-marca')
            : el(`<button type="button" class="maq-semente" aria-label="${esc(`${s.titulo}, ${b.inicio}–${b.fim}. Tocar para escolher`)}">${imgFigma(ICONE[s.tipo], 22)}<span>${esc(s.titulo)}</span></button>`, 'maq-marca maq-marca--semente');
          e.addEventListener('click', () => { escolher(n, escolhida ? null : {...s.lugar!, nome: s.titulo}); navigator.vibrate?.(10); });
          por(id, ponto, e);
        }
      }
    }
    for (const [k, b] of [['chegada', plano.blocos.find((x) => x.tipo === 'chegada')], ['saida', plano.blocos.find((x) => x.tipo === 'saida')]] as const) {
      if (!b || (b.tipo !== 'chegada' && b.tipo !== 'saida')) continue;
      const idx = Math.max(0, PARADAS.findIndex((p) => p.nome === b.parada));
      const id = `dia-parada-${idx}`;
      if (marcas.has(id)) continue;
      por(id, `parada:${idx}`, el(`<div class="maq-plaq maq-plaq--parada">${imgFigma('badges/onibus', 18)}<strong>${k === 'chegada' ? 'Chegada' : 'Saída'}</strong><small>${esc(b.parada || 'parada')}</small></div><i class="maq-haste"></i><i class="maq-sombra"></i>`, 'maq-marca'));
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
    const f = lerIlha();
    if (!ligada || !f || !trechos.length) return;
    const m = hora ?? (f.plano.data === hojeIso() ? minutoAgora() : trechos[0].ini);
    const onde = ondeEsta(trechos, m);
    if (!onde) return;
    const t = trechos[onde.i];
    const p = posicaoNoTrecho(t, onde.frac);
    if (p) mapa.miltonNoMapa(p.pos, p.rumo, t.tipo === 'andando' ? 'andar' : 'parar');
    const aqui = t.tipo === 'parado' ? t.onde : '';
    for (const e of marcas.values()) e.classList.toggle('maq-agora', e.dataset.ponto === aqui);
    mapa.destacarPredio(aqui && !aqui.startsWith('parada:') ? aqui.split('/')[0] : null);
    // Sol, sombras e chuva daquela hora (a cada 10 min de régua, para não repintar o céu a cada quadro).
    const chuva = f.plano.chuvaHoras?.[Math.floor(m / 60)] ?? 0;
    const nome = chuva >= 60 ? 'chuva' : chuva >= 35 ? 'garoa' : 'poucas';
    const chave = `${nome}|${Math.floor(m / 10)}`;
    if (chave !== climaAplicado && window.climaFcte?.simular) {
      climaAplicado = chave;
      window.climaFcte.simular(nome, hm(Math.max(0, Math.min(1439, m))));
    }
  }

  addEventListener('ilha-maquete', (e) => {
    const ligar = Boolean((e as CustomEvent<boolean>).detail);
    if (ligar && !ligada) {
      if (!lerIlha()) return;
      ligada = true;
      document.body.classList.add('maquete');
      if (nav) void montar(true);
      else addEventListener('maquete-nav', () => { if (ligada) void montar(true); }, {once: true});
    } else if (!ligar && ligada) sair();
  });
  addEventListener('ilha-dia', () => { if (!ligada) return; if (!lerIlha()) sair(); else void montar(false); });
  addEventListener('ilha-hora', (e) => {
    const m = (e as CustomEvent<number | null>).detail;
    hora = typeof m === 'number' ? m : null;
    aplicar();
  });
  // Fora da régua, o pet segue a hora real (a cada minuto).
  setInterval(() => { if (ligada && hora === null) aplicar(); }, 60000);
}

