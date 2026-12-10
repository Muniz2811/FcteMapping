/* Login Google (Supabase) para as páginas fora do app principal: /coleta e /planta.
   Usa a mesma sessão do app (storageKey 'fcte-conta' em app/conta.ts): quem entrou no app já
   está logado aqui. As rotas que gravam no backend exigem `Authorization: Bearer <token>`;
   `comLogin()` põe o cabeçalho e `exigirLogin()` mostra a tela de entrar quando falta sessão. */
import type {SupabaseClient} from '@supabase/supabase-js';

const URL_BRUTA = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const CHAVE_PUBLICA = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() || '';

function origem(): string {
  try {
    const u = new URL(URL_BRUTA);
    return u.protocol === 'https:' && u.hostname.endsWith('.supabase.co') ? u.origin : '';
  } catch { return ''; }
}
const ORIGEM = origem();
export const loginDisponivel = Boolean(ORIGEM && CHAVE_PUBLICA);

let cliente: Promise<SupabaseClient> | null = null;
function obter(): Promise<SupabaseClient> {
  if (!loginDisponivel) return Promise.reject(new Error('Login indisponível neste site.'));
  cliente ??= import('@supabase/supabase-js').then(({createClient}) => createClient(ORIGEM, CHAVE_PUBLICA, {
    auth: {flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'fcte-conta'},
  }));
  return cliente;
}

/** Token de acesso atual (renovado se preciso) ou null sem sessão. */
export async function token(): Promise<string | null> {
  if (!loginDisponivel) return null;
  try {
    const {data} = await (await obter()).auth.getSession();
    return data.session?.access_token || null;
  } catch { return null; }
}

/** Mesmas opções do fetch, com o token da conta (quando houver). */
export async function comLogin(init: RequestInit = {}): Promise<RequestInit> {
  const t = await token();
  if (!t) return init;
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${t}`);
  return {...init, headers};
}

export async function entrarComGoogle(): Promise<void> {
  const c = await obter();
  const volta = new URL(location.href);
  volta.searchParams.delete('code');
  const {error} = await c.auth.signInWithOAuth({provider: 'google', options: {redirectTo: volta.toString(), queryParams: {prompt: 'select_account'}}});
  if (error) throw error;
}

/** Com sessão, segue. Sem sessão, cobre a página com "Entre com Google" e só libera ao voltar logado. */
export async function exigirLogin(motivo: string): Promise<boolean> {
  if (await token()) {
    // Voltando do Google: o ?code= já virou sessão; tira da barra de endereço.
    const q = new URLSearchParams(location.search);
    if (q.has('code')) { q.delete('code'); history.replaceState(history.state, '', `${location.pathname}${q.size ? `?${q}` : ''}${location.hash}`); }
    return true;
  }
  const capa = document.createElement('div');
  capa.className = 'capa-login';
  capa.setAttribute('role', 'dialog');
  capa.setAttribute('aria-modal', 'true');
  capa.innerHTML = `<div class="capa-login-caixa"><h1>Entre para continuar</h1><p></p>
    <button type="button" class="capa-login-google">Entrar com Google</button><small></small></div>`;
  capa.querySelector('p')!.textContent = motivo;
  const aviso = capa.querySelector('small')!;
  if (loginDisponivel) {
    aviso.append('Ao entrar, você concorda com os ');
    const termos = Object.assign(document.createElement('a'), {href: '/assets/termos.html', target: '_blank', rel: 'noopener', textContent: 'termos de uso e privacidade'});
    aviso.append(termos, '. Seu e-mail não aparece pra ninguém.');
  } else {
    aviso.textContent = 'O login não está configurado neste site.';
  }
  const botao = capa.querySelector('button')!;
  botao.disabled = !loginDisponivel;
  botao.addEventListener('click', () => {
    botao.disabled = true;
    entrarComGoogle().catch(() => { botao.disabled = false; aviso.textContent = 'Não consegui abrir o Google. Tente de novo.'; });
  });
  document.body.append(capa);
  return false;
}
