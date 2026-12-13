/* Conta opcional (Figma, Fluxos 36:2): "Login Google só para avaliar e publicar. Autoria e
   moderação, sem expor e-mail". Tudo continua funcionando sem conta; com conta, as
   preferências deste aparelho vão para a tabela `preferencias` e as avaliações para
   `avaliacoes` (RLS: cada pessoa só lê e escreve as próprias linhas).

   O cliente do Supabase só é baixado quando precisa: ao entrar, ao voltar do Google
   (?code=) ou quando já existe uma sessão salva neste aparelho. */
import {useSyncExternalStore} from 'react';
import type {Session, SupabaseClient} from '@supabase/supabase-js';
import {CHAVES, gravar, ler, lerTexto, sessao} from '../shared/armazem.ts';
import {lerGrade, type AulaGrade} from './grade.ts';
import {eventosDoSigaa, type EventoComSigaa} from './eventos-sigaa.ts';
import {MODO_DEMO, contaTemDados, detalhesDemo, eventosDemo, gradeDeExemplo, resumoDemo, sairDaDemo} from './demo.ts';
import {emitir, ouvir} from '../shared/eventos.ts';
import {moderarAgora, resumoDasAvaliacoes, talvez, usarToken} from '../shared/api.ts';
import {definirTema} from '../shared/tema.ts';

const URL_BRUTA = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const CHAVE_PUBLICA = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() || '';

// Só a origem do projeto (a URL pode ter vindo com /rest/v1/ copiado do painel).
function origemDoProjeto(): string {
  try {
    const u = new URL(URL_BRUTA);
    return u.protocol === 'https:' && u.hostname.endsWith('.supabase.co') ? u.origin : '';
  } catch { return ''; }
}
const ORIGEM = origemDoProjeto();

/** Login disponível neste build (as duas variáveis VITE_ configuradas). */
export const contaDisponivel = Boolean(ORIGEM && CHAVE_PUBLICA);

/* ---------- estado da sessão (para o React) ---------- */

export interface Usuario {id: string; nome: string; inicial: string}
let usuario: Usuario | null = null;
let carregando = false;
const ouvintes = new Set<() => void>();
const avisar = () => { for (const f of ouvintes) f(); };
let foto: {usuario: Usuario | null; carregando: boolean} = {usuario, carregando};
const atualizarFoto = () => { foto = {usuario, carregando}; avisar(); };

export function useConta(): {usuario: Usuario | null; carregando: boolean} {
  return useSyncExternalStore((f) => { ouvintes.add(f); return () => ouvintes.delete(f); }, () => foto);
}

function deSessao(s: Session | null): Usuario | null {
  if (!s?.user) return null;
  const meta = s.user.user_metadata || {};
  const nome = String(meta.full_name || meta.name || '').trim();
  const primeiro = nome.split(/\s+/)[0] || 'Você';
  return {id: s.user.id, nome: primeiro, inicial: (primeiro[0] || 'V').toUpperCase()};
}

/* ---------- cliente ---------- */

let cliente: Promise<SupabaseClient> | null = null;

function obterCliente(): Promise<SupabaseClient> {
  if (!contaDisponivel) return Promise.reject(new Error('Conta indisponível neste site.'));
  cliente ??= import('@supabase/supabase-js').then(({createClient}) => {
    const c = createClient(ORIGEM, CHAVE_PUBLICA, {
      auth: {flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: CHAVES.sessaoDaConta},
    });
    c.auth.onAuthStateChange((evento, sessao) => {
      const antes = usuario?.id;
      usuario = deSessao(sessao);
      carregando = false;
      atualizarFoto();
      // Fora do callback: chamar o Supabase dentro dele pode travar a troca de sessão.
      if (usuario && usuario.id !== antes && evento !== 'TOKEN_REFRESHED') setTimeout(() => { void aoEntrar(); }, 0);
    });
    return c;
  });
  return cliente;
}

const temSessaoSalva = () => Boolean(lerTexto(CHAVES.sessaoDaConta));
const voltandoDoGoogle = () => new URLSearchParams(location.search).has('code');
/** Esta página abriu na volta do Google (o ?code= sai da barra logo depois). */
const ACABOU_DE_ENTRAR = typeof location !== 'undefined' && voltandoDoGoogle();

/** Chamado uma vez no início do app: retoma a sessão salva ou termina a volta do Google. */
export function iniciarConta(): void {
  if (!contaDisponivel || !(temSessaoSalva() || voltandoDoGoogle())) return;
  carregando = true;
  atualizarFoto();
  void obterCliente().then(async (c) => {
    const {data} = await c.auth.getSession();
    usuario = deSessao(data.session);
    carregando = false;
    atualizarFoto();
    // O ?code= do retorno já foi trocado pela sessão; tira da barra de endereço.
    if (voltandoDoGoogle()) {
      const q = new URLSearchParams(location.search);
      q.delete('code');
      history.replaceState(history.state, '', `${location.pathname}${q.size ? `?${q}` : ''}${location.hash}`);
    }
  }).catch(() => { carregando = false; atualizarFoto(); });
}

/** Vai para o Google e volta para a mesma tela. `pendente` é refeito ao voltar (ex.: enviar a avaliação). */
export async function entrarComGoogle(pendente?: Pendente): Promise<void> {
  if (pendente) sessao.gravar(CHAVES.avaliacaoPendente, pendente);
  const c = await obterCliente();
  const volta = new URL(location.href);
  volta.searchParams.delete('code');
  const {error} = await c.auth.signInWithOAuth({provider: 'google', options: {redirectTo: volta.toString(), queryParams: {prompt: 'select_account'}}});
  if (error) throw error;
}

export async function sair(): Promise<void> {
  if (!cliente) return;
  const c = await cliente;
  await c.auth.signOut();
  usuario = null;
  atualizarFoto();
}

/* ---------- preferências: aparelho <-> conta ---------- */

// O pet do pacotinho (Pacotinho.tsx) vai junto: entrar em outro aparelho traz o mesmo pet.
// Faltas (datas de falta/presença por disciplina) e o fluxo (códigos aprovados) também, no mesmo
// jsonb: vêm da Ilha, da tela Fluxo ou da importação do SIGAA. Sem nota, nome nem matrícula.
const CHAVES_SINCRONIZADAS = [CHAVES.curso, CHAVES.ru, CHAVES.interesses, CHAVES.avisos, CHAVES.voz, CHAVES.pet, CHAVES.tema, CHAVES.faltas, CHAVES.fluxo] as const;

function preferenciasLocais(): Record<string, unknown> {
  const dados: Record<string, unknown> = {};
  for (const k of CHAVES_SINCRONIZADAS) {
    const v = k === CHAVES.tema ? lerTexto(k) : ler<unknown>(k, null);
    if (v !== null && v !== undefined) dados[k] = v;
  }
  return dados;
}

/* Demonstração ligada: o que está no aparelho é do estudante fictício, então nada sobe (subirPreferencias,
   subirPerfil e subirGrade param aqui). Se a conta já tem dados da pessoa, entrar desliga a demonstração e
   recarrega com eles. Quem já estava dentro e ligou a demonstração no Perfil continua nela. */
function entrarNaDemo(remotas: Record<string, unknown>, grade: GradeDaConta): boolean {
  if (!ACABOU_DE_ENTRAR || !contaTemDados(remotas, grade.aulas)) return false;
  const pet = ler<string | null>(CHAVES.pet, null), jaViu = ler(CHAVES.boasVindas, false);
  sairDaDemo();
  if (pet) gravar(CHAVES.pet, pet);   // o bicho foi escolhido pela pessoa; o da conta, se houver, vence
  if (jaViu) gravar(CHAVES.boasVindas, true);
  for (const [k, v] of Object.entries(remotas)) trazer(k, v);
  if (grade.aulas.length) guardarGrade(grade);
  const u = new URL(location.href);
  for (const q of ['code', 'demo']) u.searchParams.delete(q);
  location.replace(u);
  return true;
}

/** Uma preferência da conta para o aparelho. */
function trazer(k: string, v: unknown): void {
  if (k === CHAVES.tema) definirTema(String(v));
  else if ((CHAVES_SINCRONIZADAS as readonly string[]).includes(k)) gravar(k, v);
}

async function aoEntrar(): Promise<void> {
  const c = await obterCliente();
  const id = usuario?.id;
  if (!id) return;
  // Ao entrar: o que já estava na conta preenche o que falta no aparelho; o resto sobe.
  const [{data}, grade] = await Promise.all([c.from('preferencias').select('dados').eq('user_id', id).maybeSingle(), gradeDaConta(c, id)]);
  // conta que recebeu o estudante fictício: da parte dele, nada volta para o aparelho
  const remotas = (gradeDeExemplo(grade.aulas) ? {[CHAVES.pet]: data?.dados?.[CHAVES.pet]} : data?.dados || {}) as Record<string, unknown>;
  if (MODO_DEMO) { if (!entrarNaDemo(remotas, grade)) await refazerPendente(); return; }
  const locais = preferenciasLocais();
  for (const [k, v] of Object.entries(remotas)) {
    // O pet é um só por pessoa: o que já está na conta vence o escolhido neste aparelho.
    if (k === CHAVES.pet && v && v !== locais[k]) { gravar(k, v); continue; }
    if (!(k in locais) && v !== undefined) trazer(k, v);
  }
  await subirPreferencias();
  await subirPerfil();
  if (!lerGrade()?.length && grade.aulas.length && !gradeDeExemplo(grade.aulas)) guardarGrade(grade);
  else await subirGrade();
  await refazerPendente();
}

/** Curso e semestre vão para colunas de `perfis` (dá pra consultar, ex.: eventos por curso). */
async function subirPerfil(): Promise<void> {
  if (!usuario || !cliente || MODO_DEMO) return;
  const curso = ler<{nome?: string; semestre?: number; formado?: boolean} | null>(CHAVES.curso, null);
  if (!curso?.nome) return;
  const semestre = curso.formado ? 0 : Number(curso.semestre);   // formado: perfis.semestre fica nulo
  const c = await cliente;
  await c.from('perfis').upsert({id: usuario.id, curso: curso.nome.slice(0, 80), semestre: semestre >= 1 && semestre <= 20 ? Math.round(semestre) : null});
}

let espera: ReturnType<typeof setTimeout> | undefined;
async function subirPreferencias(): Promise<void> {
  if (!usuario || !cliente || MODO_DEMO) return;
  const c = await cliente;
  await c.from('preferencias').upsert({user_id: usuario.id, dados: preferenciasLocais(), atualizado_em: new Date().toISOString()});
}
// Cada mudança de preferência no aparelho (armazem.ts avisa) sobe em seguida, se houver conta.
let esperaPerfil: ReturnType<typeof setTimeout> | undefined;
ouvir('fcte-preferencia', (chave) => {
  if (!usuario) return;
  clearTimeout(espera);
  espera = setTimeout(() => { void subirPreferencias(); }, 1200);
  if (chave === CHAVES.curso) {
    clearTimeout(esperaPerfil);
    esperaPerfil = setTimeout(() => { void subirPerfil(); }, 1200);
  }
});

/* ---------- grade: aparelho <-> tabela `grades` ---------- */

// Só o que a grade do app usa: nada de nome, matrícula ou o arquivo do comprovante.
const aulaLimpa = (a: AulaGrade): AulaGrade => ({
  id: String(a.id).slice(0, 40), nome: String(a.nome).slice(0, 80), dias: (a.dias || []).filter((d) => d >= 1 && d <= 6).slice(0, 6),
  inicio: String(a.inicio).slice(0, 5), fim: String(a.fim || '').slice(0, 5), predio: String(a.predio || '').slice(0, 60),
  sala: String(a.sala || '').slice(0, 40), local: String(a.local || '').slice(0, 80),
  ...(a.codigo ? {codigo: String(a.codigo).slice(0, 12)} : {}), ...(a.turma ? {turma: String(a.turma).slice(0, 20)} : {}),
});

async function subirGrade(): Promise<void> {
  if (!usuario || !cliente || MODO_DEMO) return;
  const c = await cliente;
  const aulas = (lerGrade() || []).slice(0, 60).map(aulaLimpa);
  if (!aulas.length) { await c.from('grades').delete().eq('user_id', usuario.id); return; }
  const semestre = ler<string | null>(CHAVES.semestreDaGrade, null);
  const origem = !aulas.some((a) => a.codigo) ? 'digitada' : ler<string | null>(CHAVES.origemDaGrade, null) === 'sigaa' ? 'sigaa' : 'comprovante';
  const linha = {user_id: usuario.id, aulas, origem, semestre: semestre && /^\d{4}\.[1-3]$/.test(semestre) ? semestre : null, atualizado_em: new Date().toISOString()};
  const {error} = await c.from('grades').upsert(linha);
  // Banco sem a migration 20261209 (check de origem sem 'sigaa'): guarda como comprovante.
  if (error?.code === '23514' && origem === 'sigaa') await c.from('grades').upsert({...linha, origem: 'comprovante'});
}

/* Ao entrar: aparelho sem grade recebe a da conta; aparelho com grade manda a sua. */
interface GradeDaConta {aulas: AulaGrade[]; semestre: string | null}
async function gradeDaConta(c: SupabaseClient, id: string): Promise<GradeDaConta> {
  const {data} = await c.from('grades').select('aulas, semestre').eq('user_id', id).maybeSingle();
  return {aulas: Array.isArray(data?.aulas) ? (data.aulas as AulaGrade[]).map(aulaLimpa) : [], semestre: data?.semestre || null};
}
function guardarGrade({aulas, semestre}: GradeDaConta): void {
  if (semestre) gravar(CHAVES.semestreDaGrade, semestre);
  gravar(CHAVES.grade, aulas);
}

let esperaGrade: ReturnType<typeof setTimeout> | undefined;
ouvir('fcte-preferencia', (chave) => {
  if (!usuario || chave !== CHAVES.grade) return;
  clearTimeout(esperaGrade);
  esperaGrade = setTimeout(() => { void subirGrade(); }, 1200);
});

/** "Apagar tudo e recomeçar" também apaga as preferências e a grade guardadas na conta. */
export async function apagarPreferenciasDaConta(): Promise<void> {
  if (!usuario || !cliente) return;
  const c = await cliente;
  // O pet não é apagado (escolha sem troca): a linha fica só com ele.
  const pet = ler<string | null>(CHAVES.pet, null);
  const prefs = pet
    ? c.from('preferencias').upsert({user_id: usuario.id, dados: {[CHAVES.pet]: pet}, atualizado_em: new Date().toISOString()})
    : c.from('preferencias').delete().eq('user_id', usuario.id);
  await Promise.all([prefs, c.from('grades').delete().eq('user_id', usuario.id)]);
}

/* ---------- avaliações ---------- */

export type AlvoTipo = 'local' | 'sala' | 'ru' | 'evento' | 'disciplina';
export interface NovaAvaliacao {alvo_tipo: AlvoTipo; alvo_id: string; nota: number; marcas?: string[]; comentario?: string}
export type Pendente =
  | {tipo: 'avaliacao'; avaliacao: NovaAvaliacao; depois: string}
  | {tipo: 'evento'; evento: NovoEvento; depois: string}
  | {tipo: 'denuncia'; evento_id: string; motivo: string; depois: string};

/* api.ts põe o token nas rotas que gastam IA, gravam ou são da equipe. Sem Supabase configurado não há
   sessão e o pedido segue sem token (o backend da demonstração aceita). */
usarToken(async () => {
  if (!contaDisponivel) return undefined;
  const {data} = await (await obterCliente()).auth.getSession();
  return data.session?.access_token;
});

/** Pede ao backend a triagem (regras + IA, backend/moderacao.py) do que acabou de entrar pendente. Se não
    chegar, o backend decide sozinho em até 1 minuto. */
const pedirTriagem = () => talvez(moderarAgora());

/** 'em_analise': com comentário (ou de disciplina) a avaliação entra pendente e passa pela checagem
    automática antes de aparecer (migration 20261210_moderacao_ia.sql). */
export async function enviarAvaliacao(a: NovaAvaliacao): Promise<'ok' | 'repetida' | 'em_analise'> {
  const c = await obterCliente();
  const comentario = a.comentario?.trim().slice(0, 280) || null;
  const {error} = await c.from('avaliacoes').insert({
    alvo_tipo: a.alvo_tipo, alvo_id: a.alvo_id.slice(0, 120), nota: Math.max(1, Math.min(5, Math.round(a.nota))),
    marcas: (a.marcas || []).slice(0, 8), comentario,
  });
  if (error?.code === '23505') return 'repetida';   // 1 por lugar por dia (índice único)
  if (error) throw error;
  if (!comentario && a.alvo_tipo !== 'disciplina') return 'ok';
  await pedirTriagem();
  return 'em_analise';
}

/** Ao voltar do Google: faz o que ficou esperando o login (avaliar, publicar, denunciar). */
async function refazerPendente(): Promise<void> {
  const p = sessao.ler<Pendente | null>(CHAVES.avaliacaoPendente, null);
  sessao.apagar(CHAVES.avaliacaoPendente);
  if (!p) return;
  if (p.tipo === 'avaliacao') {
    const a = p.avaliacao;
    let resultado = 'erro';
    try { resultado = await enviarAvaliacao(a); } catch { /* fica 'erro' */ }
    gravar(CHAVES.ultimaAvaliacao, {resultado, alvo_tipo: a.alvo_tipo, alvo_id: a.alvo_id});
  } else if (p.tipo === 'evento') {
    try { gravar(CHAVES.ultimoEvento, {ok: true, ...p.evento, id: await publicarEvento(p.evento)}); }
    catch { gravar(CHAVES.ultimoEvento, {ok: false, ...p.evento}); }
  } else if (p.tipo === 'denuncia') {
    try { await denunciarEvento(p.evento_id, p.motivo); } catch { /* ok */ }
  }
  emitir('fcte-ir', p.depois);
}

/* ---------- eventos ---------- */

export interface NovoEvento {titulo: string; inicio: string; fim: string | null; local: string; inscricao_url: string | null; temas: string[]}
export interface EventoPublico extends NovoEvento {id: string; cartaz: string | null}

/** Lista pública (view eventos_publicos, sem autor). Não precisa de conta. Ao abrir o app, o
    pino no mapa e a recomendação pediam a mesma lista juntos: fica guardada por 1 minuto
    (publicar ou denunciar limpa).
   Junto vêm os eventos de extensão com inscrição aberta no SIGAA (app/eventos-sigaa.ts); se uma
   das fontes falhar, a outra aparece sozinha. */
let eventosGuardados: {em: number; lista: Promise<EventoComSigaa[]>} | null = null;
export function listarEventos(): Promise<EventoComSigaa[]> {
  if (eventosGuardados && Date.now() - eventosGuardados.em < 60_000) return eventosGuardados.lista;
  const lista = (async () => {
    const [alunos, sigaa] = await Promise.allSettled([
      (async () => {
        if (!contaDisponivel) return [] as EventoPublico[];
        const c = await obterCliente();
        const {data, error} = await c.from('eventos_publicos').select('id, titulo, inicio, fim, local, inscricao_url, temas, cartaz').order('inicio').limit(60);
        if (error) throw error;
        return (data || []) as EventoPublico[];
      })(),
      eventosDoSigaa(),
    ]);
    if (alunos.status === 'rejected' && sigaa.status === 'rejected' && !MODO_DEMO) throw alunos.reason;
    const todos: EventoComSigaa[] = [...(alunos.status === 'fulfilled' ? alunos.value : []), ...(sigaa.status === 'fulfilled' ? sigaa.value : [])];
    // Demonstração: eventos de exemplo junto dos reais (o SIGAA pode estar fora ou sem eventos).
    if (MODO_DEMO) todos.push(...eventosDemo());
    return todos.sort((a, b) => a.inicio.localeCompare(b.inicio));
  })();
  eventosGuardados = {em: Date.now(), lista};
  lista.catch(() => { eventosGuardados = null; });
  return lista;
}
const esquecerEventos = () => { eventosGuardados = null; };

/** Publica com a conta da pessoa (RLS: user_id = auth.uid()). O evento entra pendente e passa pela
    triagem (golpe, ofensa, repetido) antes de aparecer; quem errar ainda some com 3 denúncias. */
export async function publicarEvento(e: NovoEvento): Promise<string> {
  const c = await obterCliente();
  const {data, error} = await c.from('eventos').insert({
    titulo: e.titulo.trim().slice(0, 120), inicio: e.inicio, fim: e.fim, local: e.local.trim().slice(0, 120),
    inscricao_url: e.inscricao_url, temas: e.temas.slice(0, 6), moderacao: 'pendente',
  }).select('id').single();
  if (error) throw error;
  await pedirTriagem();
  esquecerEventos();
  return data.id as string;
}

/** Situação do próprio evento (a pessoa lê os dela, publicados ou não). */
export async function situacaoDoEvento(id: string): Promise<{moderacao: string; motivo: string | null} | null> {
  const c = await obterCliente();
  const {data} = await c.from('eventos').select('moderacao, moderacao_motivo').eq('id', id).maybeSingle();
  return data ? {moderacao: data.moderacao as string, motivo: (data.moderacao_motivo as string | null) ?? null} : null;
}

/** "O que falam daqui": frase da IA e pontos (backend/moderacao.py). Sem IA: pontos das marcas. */
export interface ResumoIA {frase: string | null; pontos: {texto: string; sinal: '+' | '-' | '~'}[]; base: {comentarios: number; marcas: number}; ia: boolean}
export const resumoIA = (alvo_tipo: AlvoTipo, alvo_id: string): Promise<ResumoIA | null> => talvez(resumoDasAvaliacoes<ResumoIA>(alvo_tipo, alvo_id));

export async function denunciarEvento(evento_id: string, motivo: string): Promise<void> {
  const c = await obterCliente();
  const {error} = await c.from('denuncias').insert({alvo_tipo: 'evento', alvo_id: evento_id, motivo: motivo.slice(0, 280)});
  if (error && error.code !== '23505') throw error;   // denunciar duas vezes não é erro
  esquecerEventos();
}

/** Guarda a ação e vai para o Google; volta e conclui sozinho (refazerPendente). */
export async function entrarEFazer(p: Pendente): Promise<void> { await entrarComGoogle(p); }

export interface Resumo {total: number; nota: number | null; ultima: string | null}
/** Resumo público (view avaliacoes_resumo): contagem, nota e data, sem autor. */
export async function resumoDe(alvo_tipo: AlvoTipo, alvo_id: string): Promise<Resumo | null> {
  if (MODO_DEMO) return resumoDemo(alvo_tipo, alvo_id);   // demonstração: notas de exemplo
  if (!contaDisponivel) return null;
  const c = await obterCliente();
  const {data, error} = await c.from('avaliacoes_resumo').select('total, nota, ultima').eq('alvo_tipo', alvo_tipo).eq('alvo_id', alvo_id).maybeSingle();
  if (error) return null;
  return data ? {total: data.total, nota: data.nota === null ? null : Number(data.nota), ultima: data.ultima} : {total: 0, nota: null, ultima: null};
}

export interface Recente {id: string; nota: number; comentario: string; criado_em: string}
/** Marcas mais citadas nos últimos 30 dias e comentários recentes (views públicas, sem autor). */
export async function detalhesDe(alvo_tipo: AlvoTipo, alvo_id: string): Promise<{marcas: {marca: string; vezes: number}[]; recentes: Recente[]}> {
  if (MODO_DEMO) return detalhesDemo(alvo_tipo, alvo_id);
  if (!contaDisponivel) return {marcas: [], recentes: []};
  const c = await obterCliente();
  const [m, r] = await Promise.all([
    c.from('avaliacoes_marcas').select('marca, vezes').eq('alvo_tipo', alvo_tipo).eq('alvo_id', alvo_id).order('vezes', {ascending: false}).limit(6),
    c.from('avaliacoes_recentes').select('id, nota, comentario, criado_em').eq('alvo_tipo', alvo_tipo).eq('alvo_id', alvo_id).order('criado_em', {ascending: false}).limit(5),
  ]);
  return {marcas: (m.data || []) as {marca: string; vezes: number}[], recentes: (r.data || []) as Recente[]};
}

export interface MinhaAvaliacao {alvo_tipo: AlvoTipo; alvo_id: string; nota: number; criado_em: string}
/** "Suas contribuições": só as da própria pessoa (RLS). */
export async function minhasAvaliacoes(): Promise<MinhaAvaliacao[]> {
  if (!usuario) return [];
  const c = await obterCliente();
  const {data} = await c.from('avaliacoes').select('alvo_tipo, alvo_id, nota, criado_em').order('criado_em', {ascending: false}).limit(50);
  return (data || []) as MinhaAvaliacao[];
}
