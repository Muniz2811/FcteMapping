/* Modo demonstração (08/12): um botão no Perfil (e na primeira tela) que enche o app com um
   estudante inventado, para quem vai avaliar (Eldorado, banca) ver tudo funcionando sem
   precisar mandar documento nem fazer login: grade da semana em salas reais do campus, perfil
   do RU, interesses, faltas marcadas, eventos de exemplo e notas de salas. Nada disso é real,
   e o app diz isso numa faixa enquanto o modo estiver ligado. Tudo fica só neste aparelho;
   desligar apaga o que o modo gravou e volta ao app como estava antes (o que a pessoa tinha
   preenchido é guardado e devolvido). */
import {CHAVE_CASA} from './casa.ts';
import {semanaDe} from './missoes.ts';
import {CHAVE_MISSOES} from './missoes_uso.ts';
import {CHAVES, gravar, ler} from './armazem.ts';
import {CHAVE_GRADE, type AulaGrade} from './grade.ts';
import {CHAVE_FALTAS, type RegistroFaltas} from './faltas.ts';

export const CHAVE_DEMO = 'fcte-demo';
const CHAVE_PROTOTIPO = 'fcte-prototipo';
const CHAVE_ANTES = 'fcte-demo-antes';

export const MODO_DEMO = (() => {
  try {
    const q = new URLSearchParams(location.search).get('demo');
    if (q === '1') return true;   // ?demo=1 liga pelo link (ligarDemo roda no main)
    if (q === '0') return false;
    const guardado = localStorage.getItem(CHAVE_DEMO);
    // (11/12) Ligada por padrão na primeira abertura: os dados de exemplo entram quando o campus
    // é escolhido (Comeco.tsx) e o "quem é você" fica de fora. Quem desliga no Perfil fica com '0'.
    if (guardado === null) return !localStorage.getItem(CHAVES.boasVindas);
    return guardado === '1';
  } catch { return false; }
})();

if (typeof document !== 'undefined') document.documentElement.toggleAttribute('data-demo', MODO_DEMO);

/* (11/12) Com a demonstração ligada, toda chamada à API deste servidor leva `X-Kampi-Demo: 1`.
   O backend (backend/demo.py) tenta o serviço de verdade (RUmo, RAG do Grupo 09, Gemini) e, se ele
   não responder, devolve a resposta de exemplo. Sem o cabeçalho, o servidor nunca inventa nada. */
if (MODO_DEMO && typeof window !== 'undefined' && !(window as {__kampiDemo?: boolean}).__kampiDemo) {
  (window as {__kampiDemo?: boolean}).__kampiDemo = true;
  const original = window.fetch.bind(window);
  window.fetch = (entrada: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(entrada instanceof Request ? entrada.url : String(entrada), location.href);
    if (url.origin !== location.origin || !/^\/(api\/|perguntar)/.test(url.pathname)) return original(entrada, init);
    const headers = new Headers(init?.headers || (entrada instanceof Request ? entrada.headers : undefined));
    headers.set('X-Kampi-Demo', '1');
    return original(entrada, {...init, headers});
  };
}

const aula = (id: string, nome: string, codigo: string, dias: number[], inicio: string, fim: string, predio: string, sala: string, local: string): AulaGrade =>
  ({id, nome, codigo, dias, inicio, fim, predio, sala, local, turma: 'Turma 01'});

/** Semana do estudante fictício: Eng. de Software (currículo 2024.2 do RUmo), 5º semestre,
    salas que existem nas plantas. Códigos conferidos no grafo do RUmo em 10/12/2026. */
export const GRADE_DEMO: AulaGrade[] = [
  aula('demo-eda', 'Estruturas de Dados 2', 'FGA0030', [1, 3], '08:00', '09:50', 'uac', 'T-001', 'UAC, I2'),
  aula('demo-req', 'Requisitos de Software', 'FGA0313', [1, 3], '10:00', '11:50', 'uac', 'T-003', 'UAC, I6'),
  aula('demo-fso', 'Fundamentos de Sistemas Operacionais', 'FGA0170', [2, 4], '14:00', '15:50', 'ued', 'T-007', 'UED, Lab. de Software e Simulação'),
  aula('demo-bd', 'Sistemas de Banco de Dados 1', 'FGA0137', [2, 4], '16:00', '17:50', 'uac', 'T-002', 'UAC, I3'),
  aula('demo-ihc', 'Interação Humano Computador', 'FGA0173', [5], '10:00', '11:50', 'ued', 'T-004', 'UED, Lab. de Hardware'),
  // (11/12) quarta à tarde: abre um intervalo de 2 h depois do almoço (a dica "sala vazia" da semana)
  aula('demo-ads', 'Arquitetura e Desenho de Software', 'FGA0208', [3], '14:00', '15:50', 'ued', 'T-007', 'UED, Lab. de Software e Simulação'),
];

/** Fluxo do estudante fictício: 1º ao 4º semestre cursados (software-2024-2). */
export const FLUXO_DEMO = {
  curriculo_id: 'software-2024-2',
  aprovadas: [
    'CIC0004', 'FGA0163', 'FGA0168', 'FGA0302', 'MAT0025',
    'FGA0084', 'FGA0157', 'IFD0171', 'IFD0173', 'MAT0026', 'MAT0031',
    'FGA0071', 'FGA0073', 'FGA0085', 'FGA0133', 'FGA0158', 'FGA0160', 'FGA0164',
    'FGA0108', 'FGA0142', 'FGA0146', 'FGA0303', 'FGA0307', 'FGA0312',
  ],
};
const CHAVE_FLUXO = 'fcte-fluxo';   // o mesmo de telas/Fluxo.tsx

/** Eventos de exemplo, sempre nos próximos dias (datas relativas a hoje). */
export function eventosDemo() {
  const em = (dias: number, hora: number, duracaoH: number) => {
    const d = new Date(); d.setDate(d.getDate() + dias); d.setHours(hora, 0, 0, 0);
    const f = new Date(d); f.setHours(hora + duracaoH);
    return [d.toISOString(), f.toISOString()] as const;
  };
  const ev = (id: string, titulo: string, dias: number, hora: number, h: number, local: string, temas: string[]) => {
    const [inicio, fim] = em(dias, hora, h);
    return {id: `demo-ev-${id}`, titulo, inicio, fim, local, inscricao_url: null, temas, cartaz: null};
  };
  return [
    ev('robotica', 'Oficina de robótica com Arduino', 1, 14, 3, 'UED, Lab. de Hardware', ['Tecnologia', 'Robótica']),
    ev('hackathon', 'Hackathon FCTE: soluções para o campus', 3, 9, 8, 'UAC, Auditório', ['Tecnologia', 'Bolsas e editais']),
    ev('palestra-ia', 'Palestra: IA generativa na engenharia', 5, 19, 2, 'UAC, Auditório', ['Tecnologia']),
    ev('feira', 'Feira de extensão e projetos', 7, 10, 6, 'Praça dos Containers', ['Festas', 'Bolsas e editais']),
  ];
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function diasAtras(n: number, diaSemana: number[]): string[] {
  const out: string[] = [];
  const d = new Date();
  for (let i = 1; i < 60 && out.length < n; i++) {
    d.setDate(d.getDate() - 1);
    if (diaSemana.includes(d.getDay())) out.push(iso(d));
  }
  return out;
}

/** Algumas faltas e presenças já marcadas, para o contador aparecer com cores diferentes. */
function faltasDemo(): RegistroFaltas {
  const r: RegistroFaltas = {};
  const pres = (a: AulaGrade, faltas: number, presencas: number) => {
    const datas = diasAtras(faltas + presencas, a.dias);
    r[(a.codigo || a.nome).toLowerCase()] = {faltas: datas.slice(0, faltas).sort(), presencas: datas.slice(faltas).sort()};
  };
  pres(GRADE_DEMO[0], 1, 9);
  pres(GRADE_DEMO[1], 4, 6);
  pres(GRADE_DEMO[2], 7, 4);
  pres(GRADE_DEMO[3], 0, 10);
  return r;
}

/** Avaliações que o estudante fictício já fez (aparecem em "Suas contribuições"). */
function avaliacoesDemo() {
  const dia = (n: number) => new Date(Date.now() - n * 864e5).toISOString();
  return [
    {alvo_tipo: 'ru', alvo_id: 'ru', nota: 5, marcas: ['Comida boa', 'Fila rápida'], comentario: 'Strogonoff de grão de bico muito bom.', criado_em: dia(1)},
    {alvo_tipo: 'sala', alvo_id: 'uac/T-001', nota: 4, marcas: ['Ar funcionando', 'Projetor ok'], comentario: null, criado_em: dia(2)},
    {alvo_tipo: 'local', alvo_id: 'uac/T-005', nota: 5, marcas: ['Tranquilo', 'Muitas tomadas'], comentario: 'Ótima pra estudar depois do almoço.', criado_em: dia(4)},
  ];
}

/** Evento que o estudante marcou "vou" (lembrete e "O que eu sei de você"). */
function vouDemo() {
  const e = eventosDemo()[0];
  return [{id: e.id, titulo: e.titulo, fim: e.fim}];
}

/** Chaves que o modo grava (o que estava nelas antes é guardado para devolver depois). */
const CHAVES_DEMO = [CHAVES.curso, CHAVES.ru, CHAVES.interesses, CHAVES.publico, CHAVES.boasVindas, CHAVES.ruPerguntado, CHAVES.eventosPerguntado, CHAVES.eventosVou, CHAVES.pet, CHAVE_GRADE, CHAVE_FALTAS, CHAVE_FLUXO,
  'fcte-avaliacoes-locais', 'fcte-eventos-vou-lista', CHAVE_PROTOTIPO, CHAVE_CASA, CHAVE_MISSOES];

/** Grava o estudante fictício sem recarregar (a apresentação liga antes de abrir o app). */
export function prepararDemo({comPet = true}: {comPet?: boolean} = {}): void {
  const antes: Record<string, string | null> = {};
  try { for (const k of CHAVES_DEMO) antes[k] = localStorage.getItem(k); } catch { /* ok */ }
  if (!ler(CHAVE_ANTES, null)) gravar(CHAVE_ANTES, antes);
  gravar(CHAVES.curso, {nome: 'Engenharia de Software', semestre: 5});
  gravar(CHAVES.ru, {objetivo: 'leve', dieta: 'vegetariano', porcao: 1, alergias: ['Lactose'], refeicoes: ['desjejum', 'almoco', 'jantar'], feito: true,
    gostos: ['grao', 'tofu', 'batata', 'massa', 'leguminosas', 'fruta']});
  // (11/12) como o estudante fictício chega: ônibus do Gama, 30 min de porta a porta
  gravar(CHAVE_CASA, {bairro: 'Gama', modo: 'onibus', minutos: 30});
  // missões da semana em andamento (o pet no "Seu semestre" e no Perfil)
  gravar(CHAVE_MISSOES, {xp: 120, semana: semanaDe(new Date().toLocaleDateString('sv-SE')), contagem: {avaliar: 2, rota: 2, ru: 1}, feitas: []});
  gravar(CHAVES.interesses, ['Tecnologia', 'Robótica', 'Bolsas e editais', 'Festas']);
  gravar(CHAVES.publico, 'aluno');
  gravar(CHAVES.boasVindas, true);
  gravar(CHAVES.ruPerguntado, true);
  gravar(CHAVES.eventosPerguntado, true);
  // na primeira abertura o pet sai do pacotinho, logo depois do campus
  if (comPet && !ler(CHAVES.pet, null)) gravar(CHAVES.pet, 'bia');
  gravar(CHAVE_GRADE, GRADE_DEMO);
  gravar(CHAVE_FALTAS, faltasDemo());
  gravar(CHAVE_FLUXO, FLUXO_DEMO);
  gravar(CHAVES.eventosVou, ['demo-ev-robotica']);
  gravar('fcte-eventos-vou-lista', vouDemo());
  gravar('fcte-avaliacoes-locais', avaliacoesDemo());
  // (11/12) A demonstração usa as telas de verdade, com os dados acima e as respostas de exemplo do
  // backend (backend/demo.py). O protótipo antigo (dados fixos de dados.ts) fica desligado: ele
  // mostrava outro "Hackathon hoje" e telas de exemplo que contradiziam a demonstração.
  try { localStorage.setItem(CHAVE_DEMO, '1'); localStorage.setItem(CHAVE_VERSAO_DEMO, VERSAO_DEMO); localStorage.removeItem(CHAVE_PROTOTIPO); } catch { /* ok */ }
}

/* (11/12) Versão dos dados de exemplo: quando muda (entrou casa, gostos do RU, missões...), quem já
   está com a demonstração ligada recebe os dados novos ao abrir o app, sem desligar e ligar. */
const VERSAO_DEMO = '2026-12-11-agenda';
const CHAVE_VERSAO_DEMO = 'fcte-demo-versao';
export function atualizarDemo(): void {
  try {
    if (localStorage.getItem(CHAVE_DEMO) !== '1' || localStorage.getItem(CHAVE_VERSAO_DEMO) === VERSAO_DEMO) return;
    prepararDemo();
  } catch { /* ok */ }
}

export function ligarDemo(irPara = '/'): void {
  prepararDemo();
  location.href = irPara;
}

export function desligarDemo(): void {
  const antes = ler<Record<string, string | null> | null>(CHAVE_ANTES, null) || {};
  try {
    for (const k of CHAVES_DEMO) {
      const v = antes[k];
      if (v === null || v === undefined) localStorage.removeItem(k); else localStorage.setItem(k, v);
    }
    localStorage.removeItem(CHAVE_ANTES);
    localStorage.setItem(CHAVE_DEMO, '0');   // '0' e não vazio: vazio liga de novo na primeira abertura
  } catch { /* ok */ }
  location.href = '/?prototipo=0';
}

/* ---------- moderação na demonstração (sem conta e sem gravar nada no banco) ---------- */

export interface TriagemDemo {moderacao: 'publicada' | 'pendente'; motivo: string | null}
const CHAVE_TRIAGENS = 'fcte-demo-triagens';

/** Triagem do texto pelas regras de verdade do backend e pelo verificador de exemplo (POST /api/demo/moderar). */
export async function moderarDemo(texto: string, tipo: 'avaliacao' | 'evento'): Promise<TriagemDemo> {
  try {
    const r = await fetch('/api/demo/moderar', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({texto: texto.slice(0, 1200), tipo})});
    if (r.ok) return await r.json() as TriagemDemo;
  } catch { /* sem servidor: publica, como a regra sem IA */ }
  return {moderacao: 'publicada', motivo: null};
}

/** "Publica" o evento só neste aparelho: a triagem decide e a tela Publicado mostra o resultado. */
export async function publicarEventoDemo(e: {titulo: string; local: string; inscricao_url: string | null}): Promise<string> {
  const triagem = await moderarDemo(`${e.titulo}\nLocal: ${e.local}\nLink: ${e.inscricao_url || ''}`, 'evento');
  const id = `demo-${Date.now().toString(36)}`;
  gravar(CHAVE_TRIAGENS, {...ler<Record<string, TriagemDemo>>(CHAVE_TRIAGENS, {}), [id]: triagem});
  return id;
}

export const situacaoDemo = (id: string): TriagemDemo | null => ler<Record<string, TriagemDemo>>(CHAVE_TRIAGENS, {})[id] || null;

/* ---------- notas de exemplo para as fichas de prédio e sala ---------- */

function hash(t: string): number {
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Nota fictícia e estável por lugar (3,4 a 4,9; 6 a 85 avaliações). */
export function resumoDemo(alvo: string, id: string): {total: number; nota: number; ultima: string} {
  const h = hash(`${alvo}/${id}`);
  return {total: 6 + (h % 80), nota: Math.round((3.4 + ((h >>> 8) % 16) / 10) * 10) / 10, ultima: new Date(Date.now() - ((h >>> 4) % 9) * 864e5).toISOString()};
}

const MARCAS = ['Ar gelado', 'Tomadas', 'Quadro bom', 'Silenciosa', 'Projetor ok', 'Wi-Fi bom', 'Cadeiras ruins', 'Lotada'];
const COMENTARIOS = ['Boa pra estudar depois do almoço.', 'O ar condicionado às vezes falha.', 'Tem tomada em quase todas as mesas.', 'Fica cheia na troca de aula.', 'Projetor nítido, dá pra ver do fundo.'];
export function detalhesDemo(alvo: string, id: string) {
  const h = hash(`${alvo}/${id}`);
  const marcas = [0, 1, 2].map((k) => ({marca: MARCAS[(h >>> (k * 3)) % MARCAS.length], vezes: 12 - k * 4})).filter((m, i, a) => a.findIndex((x) => x.marca === m.marca) === i);
  const recentes = [0, 1].map((k) => ({id: `demo-${k}`, nota: 4 + (k ? 0 : 1), comentario: COMENTARIOS[(h >>> (k * 5)) % COMENTARIOS.length], criado_em: new Date(Date.now() - (k + 1) * 2 * 864e5).toISOString()}));
  return {marcas, recentes};
}
