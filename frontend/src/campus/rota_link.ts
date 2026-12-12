/* Links e frases de rota, em funções puras testáveis no Node (tests/test_rota_link.py):
   - lerHashRota/montarHashRota: o link compartilhado "#rota=<origem>|<destino>[|a]";
   - entenderFrase: "estou na UED e quero ir pra cantina" -> {de, para}. */

/* Link da rota: "rota=<origem>|<destino>[|a]". Origem vazia = localização de quem abre.
   Aceita o link com %7C, espaços e lixo no fim sem quebrar a página. */
export function lerHashRota(hash: string | null | undefined): {origem: string | null; destino: string; acessivel: boolean} | null {
  let h = String(hash || '').replace(/^#/, '');
  try { h = decodeURIComponent(h); } catch { /* % solto: usa como veio */ }
  if (!h.startsWith('rota=')) return null;
  const [origem = '', destino = '', extra = ''] = h.slice(5).split('|').map((x) => x.trim());
  if (!destino) return null;
  return {origem: origem || null, destino, acessivel: extra === 'a'};
}

export const montarHashRota = (origem: string | null | undefined, destino: string, acessivel?: boolean): string => `rota=${origem || ''}|${destino}${acessivel ? '|a' : ''}`;

/* Frase de rota em português: "estou na UED e quero ir pra cantina", "da LDTEA pra I10",
   "como chego na biblioteca". Usada pela busca do mapa. */
export function entenderFrase(texto: string): {de: string | null; para: string} | null {
  const t = texto.trim();
  const padroes = [
    /^(?:eu\s+)?(?:estou|to|tô|estamos)\s+(?:na|no|em|perto\s+d[aeo])\s+(.+?)\s*,?\s*(?:e\s+)?(?:quero|queria|preciso|vou|gostaria\s+de)\s+(?:ir\s+)?(?:para|pra|pro|até|ao|à|a|na|no)\s+(.+)$/i,
    /^(?:sair\s+)?d[aeo]s?\s+(.+?)\s+(?:para|pra|pro|até|ao|à)\s+(.+)$/i,
    /^(?:como\s+(?:chego|chegar|vou)|quero\s+ir|ir|me\s+leva|leva\s+me)\s+(?:para|pra|pro|até|ao|à|a|na|no)\s+(.+)$/i,
  ];
  const limpa = (s: string) => s.replace(/^(?:a|o|as|os)\s+/i, '').replace(/[?.!]+$/, '').trim();
  for (const [i, re] of padroes.entries()) {
    const m = t.match(re);
    if (m) return i === 2 ? {de: null, para: limpa(m[1])} : {de: limpa(m[1]), para: limpa(m[2])};
  }
  return null;
}
