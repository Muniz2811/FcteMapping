/* De onde veio a resposta: funções puras usadas pela expansão da mensagem (Origem.tsx). Acham, no
   trecho que o RAG usou, as linhas que sustentam a resposta, e montam o link que abre a página
   original já nesse ponto. */

export interface Fonte {
  n: number | string; url?: string; titulo?: string; pagina?: number | string | null; orgao?: string; doc_id?: string;
  secao?: string; versao?: string; chunk_id?: string; trecho?: string; data_revisao?: string;
}
export interface Afirmacao {texto: string; chunk_ids?: string[]}

const COMUNS = new Set(['para', 'pela', 'pelo', 'como', 'mais', 'esta', 'este', 'essa', 'esse', 'entre', 'sobre', 'fica', 'onde', 'quando', 'qual', 'quais',
  'voce', 'seus', 'suas', 'numa', 'cada', 'tambem', 'funciona', 'campus', 'fcte', 'seja', 'sera', 'pode', 'deve', 'com', 'das', 'dos', 'que', 'nao', 'sao', 'por', 'uma']);
const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Palavras que contam (3+ letras) e números sem zero à esquerda: "07h" e "7h" são a mesma hora. */
export function termos(t: string): Set<string> {
  const s = new Set<string>();
  for (const m of norm(t.replace(/\[\d+\]/g, ' ')).matchAll(/\d+|[a-z]{3,}/g)) {
    const x = /^\d/.test(m[0]) ? String(Number(m[0])) : m[0];
    if (!COMUNS.has(x)) s.add(x);
  }
  return s;
}

/** O trecho em linhas curtas: quebra nas linhas do documento e, nos parágrafos longos, nas frases. */
export function linhasDoTrecho(trecho: string, titulo = ''): string[] {
  const linhas = trecho.split('\n').flatMap((l) => (l.length > 170 ? l.split(/(?<=[.!?;])\s+(?=[A-ZÀ-Ú0-9])/) : [l])).map((l) => l.trim()).filter(Boolean);
  while (linhas.length > 1 && norm(linhas[0]) === norm(titulo)) linhas.shift();
  return linhas;
}

export interface Prova {linhas: string[]; de: number; ate: number; marcadas: Set<number>}

/** A janela de até 5 linhas que cobre mais da afirmação. Números (horário, preço, sala) valem mais. */
export function acharProva(trecho: string, afirmacao: string, titulo = ''): Prova | null {
  const linhas = linhasDoTrecho(trecho, titulo), alvo = termos(afirmacao);
  if (!linhas.length) return null;
  const peso = (x: string) => (/^\d/.test(x) ? 2 : 1);
  const tem = linhas.map((l) => [...termos(l)].filter((x) => alvo.has(x)));
  let melhor = {nota: 0, de: 0, ate: 0};
  for (let de = 0; de < linhas.length; de++) {
    const vistos = new Set<string>();
    let soma = 0;
    for (let ate = de; ate < Math.min(linhas.length, de + 5); ate++) {
      for (const x of tem[ate]) if (!vistos.has(x)) { vistos.add(x); soma += peso(x); }
      const nota = soma - (ate - de) * 0.3;
      if (nota > melhor.nota) melhor = {nota, de, ate};
    }
  }
  if (melhor.nota < 1.5) return {linhas, de: 0, ate: Math.min(1, linhas.length - 1), marcadas: new Set()};
  const marcadas = new Set<number>();
  for (let i = melhor.de; i <= melhor.ate; i++) if (tem[i].length) marcadas.add(i);
  return {linhas, de: melhor.de, ate: melhor.ate, marcadas};
}

/** O que esta fonte sustenta: as afirmações ligadas ao trecho dela ou, sem isso, as frases que a citam. */
export function afirmacaoDaFonte(f: Fonte, resposta: string, afirmacoes: Afirmacao[] = []): string {
  const ligadas = afirmacoes.filter((a) => f.chunk_id && a.chunk_ids?.includes(f.chunk_id)).map((a) => a.texto);
  if (ligadas.length) return ligadas.join(' ');
  const citam = resposta.split(/\n|(?<=\])\s+(?=[A-ZÀ-Ú*-])/).filter((s) => s.includes(`[${f.n}]`));
  return citam.join(' ') || resposta;
}

/** Link que abre a página original rolada e marcada na linha certa (#:~:text=) ou na página do PDF. */
export function linkNoPonto(url: string | undefined, prova: Prova | null, pagina?: number | string | null): string | undefined {
  if (!url || !/^https?:/.test(url) || url.includes('#') || /github\.com/.test(url)) return url;
  if (/\.pdf($|\?)/i.test(url)) return pagina ? `${url}#page=${pagina}` : url;
  if (!prova?.marcadas.size) return url;
  // a linha com número (horário, preço) é a mais específica; depois, a mais longa
  const linha = [...prova.marcadas].map((i) => prova.linhas[i]).sort((a, b) => Number(/\d/.test(b)) - Number(/\d/.test(a)) || b.length - a.length)[0];
  const cod = (t: string) => encodeURIComponent(t).replace(/-/g, '%2D');
  const p = linha.split(/\s+/);
  return `${url}#:~:text=${p.length > 12 ? `${cod(p.slice(0, 5).join(' '))},${cod(p.slice(-4).join(' '))}` : cod(linha)}`;
}

/** Quantos documentos diferentes sustentam a mesma afirmação (o maior caso). */
export function documentosQueConcordam(fontes: Fonte[], afirmacoes: Afirmacao[] = []): number {
  const doc = new Map(fontes.map((f) => [f.chunk_id, f.doc_id]));
  return Math.max(0, ...afirmacoes.map((a) => new Set((a.chunk_ids || []).map((c) => doc.get(c)).filter(Boolean)).size));
}

export function dataCurta(v?: string): {texto: string; antiga: boolean} | null {
  const m = v?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return {texto: d.toLocaleDateString('pt-BR', {day: 'numeric', month: 'short', year: 'numeric'}).replace(/ de /g, ' ').replace('.', ''),
    antiga: Date.now() - d.getTime() > 180 * 864e5};
}

/** O mesmo documento citado várias vezes (o RUmo numera cada linha da tabela) vira um cartão só. Fontes
    com trechos diferentes continuam separadas: cada uma mostra a própria prova. */
export function juntarFontes(fontes: Fonte[]): (Fonte & {ns: number[]})[] {
  const grupos = new Map<string, Fonte & {ns: number[]}>();
  for (const f of fontes) {
    const chave = `${f.doc_id}|${f.url}|${f.pagina ?? ''}|${f.trecho ?? ''}`, g = grupos.get(chave);
    if (g) g.ns.push(Number(f.n)); else grupos.set(chave, {...f, ns: [Number(f.n)]});
  }
  return [...grupos.values()];
}

export const site = (url?: string): string => { try { return new URL(url || '').hostname.replace(/^www\./, ''); } catch { return ''; } };
