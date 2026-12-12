/* Espera do RU (GET /api/ru/espera, backend/ru_espera.py) e o aviso de "tô chegando / tô no RU".
   A distância até o RU é calculada aqui no celular; para o servidor só vai o estado
   ("chegando em N min", "no RU" ou "saiu") com um código sorteado que troca todo dia.
   Só manda quando a pessoa liga "Contar que eu tô chegando" na tela do RU e deixou usar a
   localização. */
import {CHAVES, gravar, ler} from './armazem.ts';

export const RU: [number, number] = [-48.04421, -15.98958];   // [lng, lat] do centro do RU (campus.geojson)
export const CHAVE_PRESENCA = 'fcte-ru-presenca';
const CHAVE_CODIGO = 'fcte-ru-codigo';
const PASSO_M_MIN = 75;            // caminhada (m/min)
const DESVIO = 1.3;                // caminho de verdade é mais longo que a linha reta
const NO_RU_M = 60, LONGE_M = 2000;

export interface Espera {
  refeicao: string; aberto: boolean; espera: number | null; pessoas?: number;
  previsao: {daqui: number; hora: string; espera: number | null}[];
  serie?: {hora: string; inicio: number; espera: number}[];
  pico: {hora: string; espera: number | null} | null;
  chegando: number; no_ru: number; votos: number;
  se_sair_agora?: {chega: string; espera: number | null};
}

export function distancia(a: [number, number], b: [number, number]): number {
  const dx = (a[0] - b[0]) * 111320 * Math.cos((a[1] * Math.PI) / 180), dy = (a[1] - b[1]) * 110574;
  return Math.hypot(dx, dy);
}
export const minutosAPe = (m: number) => Math.max(1, Math.round((m * DESVIO) / PASSO_M_MIN));

export async function posicao(): Promise<[number, number] | null> {
  if (!ler<boolean | null>(CHAVES.localizacao, null) || !navigator.geolocation) return null;
  try {
    const perm = await navigator.permissions?.query({name: 'geolocation' as PermissionName});
    if (perm && perm.state !== 'granted') return null;
  } catch { /* sem a API de permissões: tenta mesmo assim */ }
  return new Promise((ok) => navigator.geolocation.getCurrentPosition((p) => ok([p.coords.longitude, p.coords.latitude]), () => ok(null), {maximumAge: 60000, timeout: 6000}));
}

function codigo(): string {
  const hoje = new Date().toDateString();
  const salvo = ler<{dia: string; c: string} | null>(CHAVE_CODIGO, null);
  if (salvo?.dia === hoje) return salvo.c;
  const c = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
  gravar(CHAVE_CODIGO, {dia: hoje, c});
  return c;
}

let ultimo: string | null = null;
/* Rota do mapa em andamento terminando no RU (navegar.ts guarda o fim e os minutos no body). */
export function rotaParaORu(): number | null {
  const fim = document.body.dataset.rotaDestino?.split(',').map(Number);
  if (!document.body.classList.contains('navegando') || !fim || fim.length !== 2 || distancia(fim as [number, number], RU) > 80) return null;
  return Number(document.body.dataset.rotaMinutos) || null;
}

/* Avisa o estado de agora. Devolve os minutos a pé até o RU (ou null sem localização).
   Com a tela do RU aberta, perto do RU (até 2 km) conta como "chegando". Em segundo plano
   (gatilhos.ts), só conta "chegando" com uma rota para o RU em andamento; "no RU" e "saiu"
   valem nos dois casos. */
export async function avisarPresenca(fundo = false): Promise<number | null> {
  const p = await posicao();
  if (!p) return null;
  const d = distancia(p, RU);
  const min = minutosAPe(d);
  if (!ler<boolean>(CHAVE_PRESENCA, false)) return min;
  const indo = !fundo || rotaParaORu() != null;
  const estado = d <= NO_RU_M ? 'no_ru' : d <= LONGE_M && indo ? 'chegando' : ultimo && ultimo !== 'saiu' ? 'saiu' : null;
  if (estado) {
    ultimo = estado;
    void fetch('/api/ru/presenca', {method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({codigo: codigo(), estado, em_min: estado === 'chegando' ? Math.min(30, (fundo && rotaParaORu()) || min) : 0})}).catch(() => {});
  }
  return min;
}

export async function pararDeAvisar(): Promise<void> {
  gravar(CHAVE_PRESENCA, false);
  if (ultimo && ultimo !== 'saiu') {
    ultimo = 'saiu';
    await fetch('/api/ru/presenca', {method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({codigo: codigo(), estado: 'saiu', em_min: 0})}).catch(() => {});
  }
}

export async function lerEspera(chegoEm: number | null, refeicao?: string): Promise<Espera | null> {
  const q = new URLSearchParams();
  if (chegoEm != null) q.set('chego_em', String(Math.min(120, chegoEm)));
  if (refeicao) q.set('refeicao', refeicao);
  try {
    const r = await fetch(`/api/ru/espera?${q}`);
    return r.ok ? await r.json() as Espera : null;
  } catch { return null; }
}
