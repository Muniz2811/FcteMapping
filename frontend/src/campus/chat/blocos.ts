/* Lê o texto do guia (markdown simples vindo dos RAGs) e devolve blocos com forma: parágrafo, título, lista,
   passos, tabela de "rótulo: valor" e números em destaque. Só reorganiza o que já está escrito: não cria valor,
   não tira citação [n]. Quem desenha cada bloco com as peças do kit é o Texto.tsx. */

export interface ParDeValor {rotulo: string; valor: string; nota?: string}
export type Bloco =
  | {tipo: 'paragrafo'; texto: string}
  | {tipo: 'titulo'; texto: string}
  | {tipo: 'lista'; itens: string[]}
  | {tipo: 'passos'; itens: string[]}
  | {tipo: 'pares'; itens: ParDeValor[]}
  | {tipo: 'destaques'; itens: ParDeValor[]};

const ITEM = /^\s*[-•*]\s+(.*)$/;
const NUMERADO = /^\s*(\d{1,2})[.)]\s+(.*)$/;
const TITULO_MD = /^\s*#{1,6}\s+(.*)$/;
const SO_NEGRITO = /^\s*\*\*([^*]{2,80})\*\*:?\s*$/;
const LINHA_TABELA = /^\s*\|.*\|\s*$/;
const SEPARADOR_TABELA = /^\s*\|?[\s:|-]+\|?\s*$/;
// "**Grupo I**: R$ 0,00 [1]", "Grupo II – R$ 2,50", "Café da manhã: 7h às 9h"
const PAR = /^\*{0,2}([^*:–—|]{2,48}?)\*{0,2}\s*(?::|\s[–—-]\s)\s*(.+)$/;
// valor curto que cabe numa métrica: preço, hora, gratuito, número com unidade
const VALOR_CURTO = /^(?:R\$\s?\d[\d.,]*|\d{1,2}h(?:\d{2})?(?:\s*(?:às|a|-|–)\s*\d{1,2}h(?:\d{2})?)?|\d{1,2}:\d{2}(?:\s*(?:às|a|-|–)\s*\d{1,2}:\d{2})?|gratuito|gr[aá]tis|isento|\d+(?:[.,]\d+)?\s?(?:créditos?|horas?|h|semestres?|%)?)$/i;

/** Tira citações e marcas para medir o valor ("R$ 4,50 [1]" → "R$ 4,50"). */
function nu(texto: string): string {
  return texto.replace(/\s*\[\d{1,2}\]/g, '').replace(/\*\*/g, '').replace(/[.;]$/, '').trim();
}

function separarNota(valor: string): {valor: string; nota?: string} {
  // "gratuito (subsídio integral) [1]" → valor "gratuito [1]", nota "subsídio integral"
  const m = valor.match(/^(.*?)\s*\(([^)]{3,160})\)\s*((?:\[\d{1,2}\]\s*)*)[.;]?$/);
  if (!m || !m[1].trim()) return {valor};
  return {valor: `${m[1].trim()}${m[3] ? ' ' + m[3].trim() : ''}`, nota: m[2].trim()};
}

function comoPar(item: string): ParDeValor | null {
  const m = item.replace(/ | /g, ' ').match(PAR);
  if (!m) return null;
  const rotulo = m[1].trim();
  if (/\[\d/.test(rotulo) || rotulo.split(' ').length > 7) return null;
  return {rotulo, ...separarNota(m[2].trim().replace(/[.;,]$/, '').trim())};
}

/** Lista em que (quase) todo item é "rótulo: valor" vira tabela; com valores curtos e até 4 itens, destaques. */
function listaComForma(itens: string[]): Bloco {
  const pares = itens.map(comoPar);
  const validos = pares.filter((p): p is ParDeValor => Boolean(p));
  if (itens.length === 1 && validos.length === 1) return {tipo: 'pares', itens: validos};
  if (itens.length >= 2 && validos.length === itens.length) {
    const curtos = validos.every((p) => VALOR_CURTO.test(nu(p.valor)));
    if (curtos && validos.length <= 4) return {tipo: 'destaques', itens: validos};
    return {tipo: 'pares', itens: validos};
  }
  return {tipo: 'lista', itens};
}

function tabela(linhas: string[]): Bloco | null {
  const celulas = linhas.filter((l) => !SEPARADOR_TABELA.test(l))
    .map((l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
  if (celulas.length < 2 || celulas[0].length < 2) return null;
  const [cabeca, ...corpo] = celulas;
  // "| Grupo | Valor |" com linhas "| I | …": o rótulo curto leva o nome da coluna ("Grupo I")
  const rotulo = (c: string) => (nu(c).length <= 3 ? `${nu(cabeca[0])} ${nu(c)}`.trim() : nu(c)) || '—';
  return {tipo: 'pares', itens: corpo.map((c) => ({rotulo: rotulo(c[0]), valor: c.slice(1, 2).join(''), nota: c.slice(2).filter(Boolean).join(' · ') || undefined}))};
}

export function lerBlocos(texto: string): Bloco[] {
  const blocos: Bloco[] = [];
  const linhas = texto.replace(/\r/g, '').split('\n');
  let i = 0;
  while (i < linhas.length) {
    const linha = linhas[i];
    if (!linha.trim()) { i++; continue; }
    if (LINHA_TABELA.test(linha)) {
      const grupo: string[] = [];
      while (i < linhas.length && LINHA_TABELA.test(linhas[i])) grupo.push(linhas[i++]);
      const t = tabela(grupo);
      blocos.push(t ?? {tipo: 'paragrafo', texto: grupo.join(' ')});
      continue;
    }
    const titulo = linha.match(TITULO_MD)?.[1] ?? linha.match(SO_NEGRITO)?.[1];
    if (titulo) { blocos.push({tipo: 'titulo', texto: titulo.replace(/\*\*/g, '').replace(/:$/, '').trim()}); i++; continue; }
    if (ITEM.test(linha)) {
      const itens: string[] = [];
      while (i < linhas.length && (ITEM.test(linhas[i]) || (!linhas[i].trim() && ITEM.test(linhas[i + 1] || '')))) {
        const m = linhas[i++].match(ITEM);
        if (m) itens.push(m[1].replace(/^#+\s*/, '').trim());
      }
      blocos.push(listaComForma(itens));
      continue;
    }
    if (NUMERADO.test(linha)) {
      const itens: string[] = [];
      while (i < linhas.length && (NUMERADO.test(linhas[i]) || (!linhas[i].trim() && NUMERADO.test(linhas[i + 1] || '')))) {
        const m = linhas[i++].match(NUMERADO);
        if (m) itens.push(m[2].trim());
      }
      blocos.push(itens.length > 1 ? {tipo: 'passos', itens} : {tipo: 'paragrafo', texto: itens[0]});
      continue;
    }
    blocos.push({tipo: 'paragrafo', texto: linha.trim()});
    i++;
  }
  return blocos;
}

/** "Grupo II" → "II": o grupo de acesso do RU citado no rótulo, se houver. */
export function grupoDoRotulo(rotulo: string): string | null {
  return rotulo.replace(/\u202f|\u00a0/g, ' ').match(/^grupo\s+(iv|i{1,3})\b/i)?.[1].toUpperCase() ?? null;
}
