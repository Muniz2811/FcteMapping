/* Tudo que fica guardado neste aparelho passa por aqui. Sem armazenamento (aba anônima, Node) vale só
   enquanto a página estiver aberta.
   - ler/gravar: valor em JSON, com aviso para as outras telas e para a conta (evento fcte-preferencia);
   - lerTexto/gravarTexto: chaves antigas em texto puro ("sim", "escuro"), lidas também fora do app (tema.js);
   - sessao: vale até fechar a aba.
   No React use app/useGuardado.ts. */
import {emitir} from './eventos.ts';

const memoria = new Map<string, unknown>();
type Onde = 'localStorage' | 'sessionStorage';

const bruto = {
  ler(onde: Onde, chave: string): string | null { try { return globalThis[onde].getItem(chave); } catch { return null; } },
  /** false: não deu para guardar. */
  gravar(onde: Onde, chave: string, valor: string | null): boolean {
    try {
      if (valor === null) globalThis[onde].removeItem(chave); else globalThis[onde].setItem(chave, valor);
      return true;
    } catch { return false; }
  },
};
function deJson<T>(v: string | null, padrao: T): T {
  if (v === null) return padrao;
  try { return JSON.parse(v) as T; } catch { return padrao; }
}

export function ler<T>(chave: string, padrao: T): T {
  return deJson(bruto.ler('localStorage', chave), memoria.has(chave) ? memoria.get(chave) as T : padrao);
}
/** `avisar` falso para cache e contador: não é preferência, não sobe para a conta nem redesenha telas. */
export function gravar<T>(chave: string, valor: T, avisar = true): void {
  memoria.set(chave, valor);
  bruto.gravar('localStorage', chave, JSON.stringify(valor));
  if (avisar) emitir('fcte-preferencia', chave);
}
export function apagar(chave: string): void {
  memoria.delete(chave);
  bruto.gravar('localStorage', chave, null);
}

export const lerTexto = (chave: string): string | null => bruto.ler('localStorage', chave);
/** null apaga. Não avisa ninguém: são ajustes lidos ao abrir. */
export function gravarTexto(chave: string, valor: string | null): void { bruto.gravar('localStorage', chave, valor); }
/** Ajuste "sim"/"nao" ligado por padrão. */
export const ligado = (chave: string): boolean => lerTexto(chave) !== 'nao';
export const gravarLigado = (chave: string, sim: boolean): void => gravarTexto(chave, sim ? 'sim' : 'nao');

export const sessao = {
  ler: <T>(chave: string, padrao: T): T => deJson(bruto.ler('sessionStorage', chave), padrao),
  gravar: (chave: string, valor: unknown): void => { bruto.gravar('sessionStorage', chave, JSON.stringify(valor)); },
  apagar: (chave: string): void => { bruto.gravar('sessionStorage', chave, null); },
};

/** Apaga o que o app guardou (chaves fcte-*), menos as de `exceto`. */
export function apagarTudo(exceto: readonly string[]): void {
  let chaves: string[] = [];
  try { chaves = Object.keys(localStorage); } catch { /* sem armazenamento */ }
  for (const k of chaves) if (k.startsWith('fcte-') && !exceto.includes(k)) apagar(k);
}

export const CHAVES = {
  boasVindas: 'fcte-boas-vindas',
  curso: 'fcte-curso',
  interesses: 'fcte-interesses',
  ru: 'fcte-ru-perfil',
  ruPerguntado: 'fcte-ru-perguntado',
  /** Grupo de acesso do RU (I a IV) ou 'nao-sei': o chat mostra só o preço desse grupo. */
  grupoDoRu: 'fcte-ru-grupo',
  avisos: 'fcte-avisos',
  voz: 'fcte-voz',
  ruCache: 'fcte-ru-cache',
  ruFilaAberta: 'fcte-ru-fila-aberta',
  eventosPerguntado: 'fcte-eventos-perguntado',
  agenda: 'fcte-agenda-respostas',
  rodizioDaFolha: 'fcte-recomenda-vez',
  faltas: 'fcte-faltas',
  faltasAjuste: 'fcte-faltas-ajuste',   // {[aula]: total de encontros corrigido}
  perguntarFaltas: 'fcte-faltas-perguntar',
  casa: 'fcte-casa',
  sessaoDaConta: 'fcte-conta',
  avaliacaoPendente: 'fcte-pendente',
  ultimoEvento: 'fcte-ultimo-evento',
  antesDaDemo: 'fcte-demo-antes',
  versaoDaDemo: 'fcte-demo-versao',
  triagensDaDemo: 'fcte-demo-triagens',
  pulos: 'fcte-pulos',
  grade: 'fcte-grade',
  semestreDaGrade: 'fcte-grade-semestre',
  origemDaGrade: 'fcte-grade-origem',
  missoes: 'fcte-missoes',
  conquista: 'fcte-missao-conquista',
  persona: 'fcte-persona',
  recadosDispensados: 'fcte-proativo-dispensados',
  presencaNoRu: 'fcte-ru-presenca',
  codigoDoRu: 'fcte-ru-codigo',
  modoDoPrato: 'fcte-prato-modo',
  pratoManual: 'fcte-ru-prato-manual',
  mapaLeve: 'mapa-leve',
  modoDev: 'fcte-dev',
  modoAvancado: 'fcte-avancado',
  deOndeVeio: 'fcte-de-onde-veio',
  altoContraste: 'fcte-contraste',
  textoMaior: 'fcte-texto-maior',
  ilha: 'fcte-ilha',
  salaAberta: 'fcte-sala-aberta',
  passoDoComeco: 'kampi-comeco-passo',
  eventosVou: 'fcte-eventos-vou',
  eventosVouLista: 'fcte-eventos-vou-lista',
  eventosNomes: 'fcte-eventos-nomes',
  rascunhoEvento: 'fcte-rascunho-evento',
  /** Como terminou o último envio de avaliação. */
  ultimaAvaliacao: 'fcte-ultima-avaliacao',
  /** Guardadas no aparelho quando o site não tem contas. */
  avaliacoesLocais: 'fcte-avaliacoes-locais',
  /** Dia do último pedido de avaliação (no máximo um por dia). */
  ultimoPedido: 'fcte-ultimo-pedido',
  aulaQueAcabou: 'fcte-aula-acabou',
  localizacao: 'fcte-localizacao',
  /** Banheiro que a pessoa usa: 'feminino', 'masculino' ou 'qualquer' (shared/banheiro.ts). */
  banheiro: 'kampi-banheiro',
  pet: 'fcte-pet',
  /** Quem usa (08/12, introdução): 'aluno', 'professor' ou 'externo' (visitante: sem grade). */
  publico: 'fcte-publico',
  /** (11/12) Universidade e campus escolhidos na introdução (ex.: 'unb/gama'); o mapa só carrega depois. */
  campus: 'kampi-campus',
  fluxo: 'fcte-fluxo',
  /** Grade sugerida pelo guia para o próximo semestre e salva pela pessoa: {semestre, aulas: AulaGrade[], salva_em}. */
  gradeProxima: 'kampi-grade-proxima',
  demo: 'fcte-demo',
  prototipo: 'fcte-prototipo',
  /** "Agora não" no pacotinho: (11/12) não abre de novo sozinho; fica no Perfil. */
  pacotinhoDepois: 'fcte-pacotinho-depois',
  clima: 'fcte-clima-v1',
  conversa: 'campus-fcte-chat-v1',
  /** Texto puro: 'auto', 'claro' ou 'escuro' (public/assets/js/tema.js lê antes do app). */
  tema: 'tema',
} as const;
