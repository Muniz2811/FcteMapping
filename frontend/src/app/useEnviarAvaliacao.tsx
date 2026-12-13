/* Enviar avaliação com a conta opcional (Fluxos 36:2): sem conta, pede o login Google só
   na hora de enviar; volta do Google e envia sozinho. Sem Supabase configurado (build sem
   VITE_SUPABASE_*), o protótipo segue sem enviar nada. */
import {useState} from 'react';
import {contaDisponivel, enviarAvaliacao, entrarComGoogle, useConta, type NovaAvaliacao} from './conta.ts';
import {CHAVES, gravar, ler} from '../shared/armazem.ts';
import {MODO_DEMO, moderarDemo} from './demo.ts';
import {EntrarGoogle} from './EntrarGoogle.tsx';
import {emitir} from '../shared/eventos.ts';

export const NOTA_DO_ROSTO = {ruim: 1, ok: 3, bom: 5} as const;

type Resultado = 'ok' | 'repetida' | 'local' | 'aprovada_ia' | 'em_analise' | 'erro';
/** Como terminou o último envio (a tela de obrigado lê depois da volta do Google). */
export interface UltimaAvaliacao {resultado: Resultado; alvo_tipo: NovaAvaliacao['alvo_tipo']; alvo_id: string; motivo?: string | null}

/** Avaliações guardadas no aparelho quando o site não tem as contas ligadas (Supabase). */
interface AvaliacaoLocal extends NovaAvaliacao {criado_em: string}
export const avaliacoesLocais = () => ler<AvaliacaoLocal[]>(CHAVES.avaliacoesLocais, []);

export function useEnviarAvaliacao({aoConcluir}: {aoConcluir: (u: UltimaAvaliacao) => void}) {
  const {usuario} = useConta();
  const [pedirLogin, setPedirLogin] = useState<NovaAvaliacao | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  const concluir = (resultado: Resultado, a: NovaAvaliacao, motivo: string | null = null) => {
    const ultima: UltimaAvaliacao = {resultado, alvo_tipo: a.alvo_tipo, alvo_id: a.alvo_id, motivo};
    gravar(CHAVES.ultimaAvaliacao, ultima);
    gravar(CHAVES.ultimoPedido, new Date().toDateString());
    emitir('milton-humor', 'feliz');
    if (resultado !== 'repetida') emitir('fcte-acao', a.alvo_tipo === 'ru' ? 'ru' : 'avaliar');
    aoConcluir(ultima);
  };
  const enviar = async (a: NovaAvaliacao) => {
    setErro('');
    if (MODO_DEMO) {
      // Demonstração, mesmo com a conta aberta: o comentário passa pela triagem (regras + verificador) e fica só neste aparelho.
      setEnviando(true);
      try {
        const comentario = a.comentario?.trim();
        const triagem = comentario || a.alvo_tipo === 'disciplina' ? await moderarDemo(comentario || '', 'avaliacao') : null;
        gravar(CHAVES.avaliacoesLocais, [{...a, criado_em: new Date().toISOString()}, ...avaliacoesLocais()].slice(0, 200));
        concluir(!triagem ? 'ok' : triagem.moderacao === 'publicada' ? 'aprovada_ia' : 'em_analise', a, triagem?.motivo || null);
      } finally { setEnviando(false); }
      return;
    }
    if (!contaDisponivel) {
      // Sem contas neste site: guarda no aparelho (aparece em Suas contribuições).
      const locais = avaliacoesLocais();
      const hoje = new Date().toDateString();
      if (locais.some((x) => x.alvo_tipo === a.alvo_tipo && x.alvo_id === a.alvo_id && new Date(x.criado_em).toDateString() === hoje)) { concluir('repetida', a); return; }
      gravar(CHAVES.avaliacoesLocais, [{...a, criado_em: new Date().toISOString()}, ...locais].slice(0, 200));
      concluir('local', a);
      return;
    }
    if (!usuario) { setPedirLogin(a); return; }
    setEnviando(true);
    try { concluir(await enviarAvaliacao(a), a); }
    catch { setErro('Não consegui enviar agora. Tenta de novo em instantes.'); }
    finally { setEnviando(false); }
  };
  const folhaLogin = (
    <EntrarGoogle aberta={pedirLogin !== null} aoFechar={() => setPedirLogin(null)}
      aoEntrar={() => { if (pedirLogin) void entrarComGoogle({tipo: 'avaliacao', avaliacao: pedirLogin, depois: 'local/obrigado'}).catch(() => setErro('Não consegui abrir o login do Google.')); }} />
  );
  return {enviar, enviando, erro, folhaLogin};
}
