/* Única porta para fora: uma função por endpoint do backend (e os arquivos de dados do site). Tela nenhuma
   faz fetch; chama daqui. Todo erro chega como ErroDeApi, com a mensagem pronta para a tela.
   Quem prefere seguir sem o dado usa `talvez(...)`, que devolve null no erro. */

export class ErroDeApi extends Error {
  /** 0: o pedido nem chegou ao servidor. */
  readonly status: number;
  /** Mensagem que o servidor mandou ('' quando não mandou). */
  readonly detalhe: string;
  readonly offline: boolean;
  constructor(mensagem: string, status = 0, detalhe = '', offline = status === 0) {
    super(mensagem);
    this.status = status; this.detalhe = detalhe; this.offline = offline;
  }
}

/* Com a demonstração ligada (app/demo.ts), o pedido leva X-Kampi-Demo: o backend tenta o serviço de verdade e,
   se ele não responder, devolve o exemplo. Sem o cabeçalho, o servidor nunca inventa nada. */
let demonstracao = false;
export function marcarDemonstracao(): void { demonstracao = true; }

/* Quem sabe o token é app/conta.ts (Supabase); sem sessão, o pedido segue sem ele. */
let pegarToken: () => Promise<string | undefined> = async () => undefined;
export function usarToken(f: () => Promise<string | undefined>): void { pegarToken = f; }

interface Opcoes {
  metodo?: 'GET' | 'POST';
  /** Objeto vira JSON; FormData vai como está. */
  corpo?: unknown;
  /** Rota que exige a conta (gasta IA, grava ou é da equipe). */
  conta?: boolean;
  sinal?: AbortSignal;
  semCache?: boolean;
  /** Mensagem quando o servidor responde erro sem explicar. */
  falha?: string;
}

async function pedir(caminho: string, {metodo, corpo, conta, sinal, semCache, falha = 'Não deu certo agora. Tente de novo.'}: Opcoes = {}): Promise<Response> {
  const cabecalhos = new Headers();
  if (demonstracao) cabecalhos.set('X-Kampi-Demo', '1');
  if (corpo !== undefined && !(corpo instanceof FormData)) cabecalhos.set('Content-Type', 'application/json');
  const token = conta ? await pegarToken().catch(() => undefined) : undefined;
  if (token) cabecalhos.set('Authorization', `Bearer ${token}`);
  let r: Response;
  try {
    r = await fetch(caminho, {
      method: metodo ?? (corpo === undefined ? 'GET' : 'POST'), headers: cabecalhos, credentials: 'same-origin', signal: sinal,
      ...(semCache ? {cache: 'no-store' as const} : {}),
      ...(corpo === undefined ? {} : {body: corpo instanceof FormData ? corpo : JSON.stringify(corpo)}),
    });
  } catch (e) {
    if (sinal?.aborted) throw e;   // quem cancelou sabe o que fazer
    throw new ErroDeApi('Sem conexão com o servidor. Tente de novo.');
  }
  if (!r.ok) {
    const d = await r.json().catch(() => null) as {detail?: unknown; offline?: boolean} | null;
    const detalhe = typeof d?.detail === 'string' ? d.detail : '';
    throw new ErroDeApi(detalhe || falha, r.status, detalhe, Boolean(d?.offline));
  }
  return r;
}
async function json<T>(caminho: string, opcoes?: Opcoes): Promise<T> {
  const r = await pedir(caminho, opcoes);
  try { return await r.json() as T; } catch { throw new ErroDeApi(opcoes?.falha || 'Não entendi a resposta do servidor.', r.status); }
}

/** null em vez de erro. */
export const talvez = <T>(p: Promise<T>): Promise<T | null> => p.catch(() => null);
export const textoDoErro = (e: unknown, padrao: string): string => (e instanceof ErroDeApi && e.detalhe) || padrao;

const comBusca = (caminho: string, q: Record<string, string | number | undefined | null>): string => {
  const s = new URLSearchParams(Object.entries(q).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => [k, String(v)]));
  return s.size ? `${caminho}?${s}` : caminho;
};
/** Formulário com a foto e o consentimento que as rotas de leitura por IA pedem. */
function comFoto(foto: Blob, nome: string): FormData {
  const f = new FormData();
  f.append('imagem', foto, nome);
  f.append('consentimento', 'true');
  return f;
}

/* ---------- servidor ---------- */

/** Rede de verdade: /ping o service worker não responde do cache (navigator.onLine mente no iOS). */
export const temRede = (): Promise<boolean> => pedir('/ping', {semCache: true, sinal: AbortSignal.timeout(5000)}).then(() => true, () => false);

/* ---------- RU ---------- */

/** O cardápio de uma refeição; sem parâmetros, o de agora. */
export const cardapio = <T>(q: {data?: string; refeicao?: string | null; simular?: 'true'} = {}): Promise<T> => json(comBusca('/api/ru/cardapio', q), {falha: 'Não consegui carregar o cardápio.'});
export const filaDoRu = <T extends {nivel: string}>(): Promise<T> => json('/api/ru/fila');
export const esperaDoRu = <T>(q: {chego_em?: number; refeicao?: string}): Promise<T> => json(comBusca('/api/ru/espera', q));
export const avisarPresencaNoRu = (corpo: {codigo: string; estado: string; em_min: number}): Promise<void> => pedir('/api/ru/presenca', {corpo}).then(() => undefined);
export const lerBandeja = (foto: Blob): Promise<{marcas_sugeridas: string[]; itens: string[]; faltou: string[]}> =>
  json('/api/ru/bandeja', {corpo: comFoto(foto, 'bandeja.jpg'), conta: true});

/* ---------- mapa ---------- */

export interface ResumoDaPlanta {id: string; nome: string; titulo?: string; ambientes: number}
export const plantas = <T extends {id: string} = ResumoDaPlanta>(): Promise<T[]> => json('/api/plantas');
export const planta = <T>(id: string): Promise<T> => json(`/api/plantas/${encodeURIComponent(id)}`);
export const obstaculos = <T>(): Promise<{obstaculos: T[]}> => json('/api/obstaculos');
export const lerPlaca = <T>(foto: Blob): Promise<{confianca: string; candidatos: T[]; lido: string[]}> =>
  json('/api/onde-estou', {corpo: comFoto(foto, 'placa.jpg'), conta: true});

interface RegistroComFotos {id: string; code: string | null; photo_count: number | null; updated_at?: string; created_at?: string}
/** Endereços das fotos da coleta de uma sala (até 8). Sem rede ou sem foto: lista vazia. */
export async function fotosDaSala(predioNome: string, codigo: string): Promise<string[]> {
  const registros = await talvez(json<RegistroComFotos[]>(comBusca('/api/records/gallery', {building: predioNome}), {sinal: AbortSignal.timeout(6000)})) ?? [];
  return registros.filter((x) => (x.code || '').toLowerCase() === codigo.toLowerCase())
    .flatMap((x) => Array.from({length: Math.min(6, x.photo_count || 0)}, (_, i) => comBusca(`/api/records/${x.id}/photo`, {index: i, v: x.updated_at || x.created_at})))
    .slice(0, 8);
}

/* ---------- trajeto de casa ---------- */

export const enderecos = <T>(q: string, sessao: string): Promise<{sugestoes: T[]}> => json(comBusca('/api/trajeto/enderecos', {q, sessao}));
export const temposDeTrajeto = (corpo: {lugar: string; modo: string; viagens: unknown[]}): Promise<{tempos: {id: string; minutos: number | null}[]; fonte: 'google' | 'exemplo'}> =>
  json('/api/trajeto/tempos', {corpo});

/* ---------- eventos ---------- */

export const eventosDoPortal = <T>(): Promise<{eventos?: T[]}> => json('/api/eventos/sigaa');
export const lerCartaz = <T>(foto: Blob): Promise<T> => json('/api/eventos/ler-cartaz', {corpo: comFoto(foto, 'cartaz.jpg'), conta: true});

/* ---------- avaliações e moderação ---------- */

export const resumoDasAvaliacoes = <T>(alvo_tipo: string, alvo_id: string): Promise<T> => json(comBusca('/api/avaliacoes/resumo', {alvo_tipo, alvo_id}));
export const moderarAgora = (): Promise<void> => pedir('/api/moderacao/agora', {metodo: 'POST', conta: true}).then(() => undefined);
export const moderarNaDemo = <T>(corpo: {texto: string; tipo: string}): Promise<T> => json('/api/demo/moderar', {corpo});
export const filaDaModeracao = <T>(): Promise<T> => json('/api/moderacao', {conta: true});
export const decidirModeracao = (tipo: string, id: string, decisao: 'publicar' | 'remover'): Promise<void> =>
  pedir(`/api/moderacao/${tipo}/${id}`, {corpo: {decisao}, conta: true}).then(() => undefined);
export const estadoDaIA = <T>(): Promise<T> => json('/api/ia/estado', {conta: true});

/* ---------- conversa ---------- */

export const conversar = <T>(corpo: unknown, sinal: AbortSignal): Promise<T> => json('/api/chat', {corpo, sinal, falha: 'Não consegui responder agora. Tente de novo.'});
export const estadoDaConversa = (): Promise<{llm?: boolean; rumo?: boolean}> => json('/api/chat/estado');
/** Sugestões do dia revisadas pela IA do app (backend/sugestoes_dia.py). Sem IA o servidor dá 204: null. */
export const sugestoesDoDia = <T>(corpo: unknown): Promise<T | null> => talvez(json<T>('/api/agenda/sugestoes', {corpo}));
export const falaDoDia = (corpo: {guia: string; dia: unknown}): Promise<{fala?: string}> => json('/api/dia/fala', {corpo});

/* ---------- grade e SIGAA ---------- */

export function importarComprovante<T>(arquivo: File, sinal?: AbortSignal): Promise<T> {
  const corpo = new FormData();
  corpo.append('arquivo', arquivo);
  return json('/api/grade/importar', {corpo, sinal, falha: 'Não consegui ler o comprovante agora.'});
}
export const estadoDoSigaa = (): Promise<{ativo: boolean; turnstile: string | null; conectado?: boolean}> => json('/api/sigaa/importacao', {semCache: true});
/** A senha vai só no corpo deste POST (HTTPS) e não é guardada em lugar nenhum, nem aqui. */
export const pedirAoSigaa = <T>(rota: 'importar' | 'atualizar', corpo: unknown, sinal?: AbortSignal): Promise<T> =>
  json(`/api/sigaa/${rota}`, {corpo, sinal, semCache: true, falha: 'Não consegui importar agora. Tente mais tarde.'});
/** Apaga o cookie com a senha cifrada. */
export const sairDoSigaa = (): Promise<void> => pedir('/api/sigaa/sair', {metodo: 'POST'}).then(() => undefined, () => undefined);

/** Ponte do RUmo (shared/rumo.ts tem os contratos e as mensagens). */
export const rumo = <T>(rota: string, q: Record<string, string | undefined>, corpo: unknown, sinal: AbortSignal): Promise<T> =>
  json(comBusca(`/api/rumo/${rota}`, q), {corpo, sinal, falha: 'O RUmo não respondeu agora.'});

/* ---------- arquivos e fora do site ---------- */

/** JSON de public/assets/data. */
export const dados = <T>(arquivo: string): Promise<T> => json(`/assets/data/${arquivo}`);
export const blocoDeRelevo = (z: number, x: number, y: number): Promise<Blob> => pedir(`/assets/data/relevo/${z}/${x}/${y}.png`).then((r) => r.blob());
/** Foto que a pessoa acabou de escolher (blob: do próprio navegador). */
export const fotoLocal = (url: string): Promise<Blob> => fetch(url).then((r) => r.blob());
/** Previsão do Open-Meteo: outro site, sem cookie nem endereço de onde veio. */
export async function previsaoDoTempo<T>(url: string): Promise<T> {
  const r = await fetch(url, {cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer'});
  if (!r.ok) throw new ErroDeApi(`HTTP ${r.status}`, r.status);
  return await r.json() as T;
}
