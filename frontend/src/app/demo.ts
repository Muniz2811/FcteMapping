/* Modo demonstração (08/12): um botão no Perfil (e na primeira tela) que enche o app com um
   estudante inventado, para quem vai avaliar (Eldorado, banca) ver tudo funcionando sem
   precisar mandar documento nem fazer login: grade da semana em salas reais do campus, perfil
   do RU, interesses, faltas marcadas, eventos de exemplo e notas de salas. Nada disso é real,
   e o app diz isso numa faixa enquanto o modo estiver ligado. Tudo fica só neste aparelho;
   desligar apaga o que o modo gravou e volta ao app como estava antes (o que a pessoa tinha
   preenchido é guardado e devolvido). */
import {semanaDe} from './missoes.ts';
import {CHAVES, gravar, ler, apagar, gravarTexto, lerTexto} from '../shared/armazem.ts';
import {type AulaGrade} from './grade.ts';
import {type RegistroFaltas} from './faltas.ts';
import {marcarDemonstracao, moderarNaDemo, talvez} from '../shared/api.ts';


export const MODO_DEMO = (() => {
  if (typeof location === 'undefined') return false;   // Node, testes
  const q = new URLSearchParams(location.search).get('demo');
  if (q === '1') return true;   // ?demo=1 liga pelo link (ligarDemo roda no main)
  if (q === '0') return false;
  const guardado = lerTexto(CHAVES.demo);
  // (11/12) Ligada por padrão na primeira abertura: os dados de exemplo entram quando o campus
  // é escolhido (Comeco.tsx) e o "quem é você" fica de fora. Quem desliga no Perfil fica com '0'.
  if (guardado === null) return !lerTexto(CHAVES.boasVindas);
  return guardado === '1';
})();

if (typeof document !== 'undefined') document.documentElement.toggleAttribute('data-demo', MODO_DEMO);

if (MODO_DEMO) marcarDemonstracao();   // X-Kampi-Demo em todo pedido ao servidor (shared/api.ts)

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
const CHAVES_DEMO = [CHAVES.curso, CHAVES.ru, CHAVES.interesses, CHAVES.publico, CHAVES.boasVindas, CHAVES.ruPerguntado, CHAVES.eventosPerguntado, CHAVES.eventosVou, CHAVES.pet, CHAVES.grade, CHAVES.faltas, CHAVES.fluxo,
  CHAVES.avaliacoesLocais, CHAVES.eventosVouLista, CHAVES.prototipo, CHAVES.casa, CHAVES.missoes];

/** Grava o estudante fictício sem recarregar (a apresentação liga antes de abrir o app). */
export function prepararDemo({comPet = true}: {comPet?: boolean} = {}): void {
  const antes: Record<string, string | null> = {};
  for (const k of CHAVES_DEMO) antes[k] = lerTexto(k);
  if (!ler(CHAVES.antesDaDemo, null)) gravar(CHAVES.antesDaDemo, antes);
  gravar(CHAVES.curso, {nome: 'Engenharia de Software', semestre: 5});
  gravar(CHAVES.ru, {objetivo: 'leve', dieta: 'vegetariano', porcao: 1, alergias: ['Lactose'], refeicoes: ['desjejum', 'almoco', 'jantar'], feito: true,
    gostos: ['grao', 'tofu', 'batata', 'massa', 'leguminosas', 'fruta']});
  // (11/12) como o estudante fictício chega: ônibus do Gama, 30 min de porta a porta
  gravar(CHAVES.casa, {bairro: 'Gama', modo: 'onibus', minutos: 30});
  // missões da semana em andamento (o pet no "Seu semestre" e no Perfil)
  gravar(CHAVES.missoes, {xp: 120, semana: semanaDe(new Date().toLocaleDateString('sv-SE')), contagem: {avaliar: 2, rota: 2, ru: 1}, feitas: []});
  gravar(CHAVES.interesses, ['Tecnologia', 'Robótica', 'Bolsas e editais', 'Festas']);
  gravar(CHAVES.publico, 'aluno');
  gravar(CHAVES.boasVindas, true);
  gravar(CHAVES.ruPerguntado, true);
  gravar(CHAVES.eventosPerguntado, true);
  // na primeira abertura o pet sai do pacotinho, logo depois do campus
  if (comPet && !ler(CHAVES.pet, null)) gravar(CHAVES.pet, 'bia');
  gravar(CHAVES.grade, GRADE_DEMO);
  gravar(CHAVES.faltas, faltasDemo());
  gravar(CHAVES.fluxo, FLUXO_DEMO);
  gravar(CHAVES.eventosVou, ['demo-ev-robotica']);
  gravar(CHAVES.eventosVouLista, vouDemo());
  gravar(CHAVES.avaliacoesLocais, avaliacoesDemo());
  // (11/12) A demonstração usa as telas de verdade, com os dados acima e as respostas de exemplo do
  // backend (backend/demo.py). O protótipo antigo (dados fixos de dados.ts) fica desligado: ele
  // mostrava outro "Hackathon hoje" e telas de exemplo que contradiziam a demonstração.
  gravarTexto(CHAVES.demo, '1');
  gravarTexto(CHAVES.versaoDaDemo, VERSAO_DEMO);
  gravarTexto(CHAVES.prototipo, null);
}

/* (11/12) Versão dos dados de exemplo: quando muda (entrou casa, gostos do RU, missões...), quem já
   está com a demonstração ligada recebe os dados novos ao abrir o app, sem desligar e ligar. */
const VERSAO_DEMO = '2026-12-11-agenda';
export function atualizarDemo(): void {
  if (lerTexto(CHAVES.demo) === '1' && lerTexto(CHAVES.versaoDaDemo) !== VERSAO_DEMO) prepararDemo();
}

export function ligarDemo(irPara = '/'): void {
  prepararDemo();
  location.href = irPara;
}

/** Tira o estudante de exemplo e devolve o que a pessoa tinha, sem recarregar. */
export function sairDaDemo(): void {
  const antes = ler<Record<string, string | null> | null>(CHAVES.antesDaDemo, null) || {};
  // na primeira abertura a demonstração já vale, mas o estudante ainda não foi gravado: nada a devolver
  if (lerTexto(CHAVES.demo) === '1') for (const k of CHAVES_DEMO) gravarTexto(k, antes[k] ?? null);
  apagar(CHAVES.antesDaDemo);
  gravarTexto(CHAVES.demo, '0');   // '0' e não vazio: vazio liga de novo na primeira abertura
}

export function desligarDemo(): void {
  sairDaDemo();
  location.href = '/?prototipo=0';
}

/* ---------- a conta de verdade e a demonstração (app/conta.ts) ---------- */

/** A grade é a do estudante fictício? (Antes de 13/12 ela subia para a conta de quem entrava com o Google.) */
export const gradeDeExemplo = (aulas: {id: string}[]): boolean => aulas.length > 0 && aulas.every((a) => String(a.id).startsWith('demo-'));

/** A conta já tem dado que a pessoa mesma pôs: grade, curso, RU, faltas ou fluxo. */
export function contaTemDados(preferencias: Record<string, unknown>, aulas: {id: string}[]): boolean {
  if (gradeDeExemplo(aulas)) return false;   // o resto subiu junto com ela
  return aulas.length > 0 || [CHAVES.curso, CHAVES.ru, CHAVES.faltas, CHAVES.fluxo].some((k) => Boolean(preferencias[k]));
}

/* ---------- moderação na demonstração (sem conta e sem gravar nada no banco) ---------- */

export interface TriagemDemo {moderacao: 'publicada' | 'pendente'; motivo: string | null}

/** Triagem do texto pelas regras de verdade do backend e pelo verificador de exemplo (POST /api/demo/moderar). */
export async function moderarDemo(texto: string, tipo: 'avaliacao' | 'evento'): Promise<TriagemDemo> {
  // sem servidor: publica, como a regra sem IA
  return await talvez(moderarNaDemo<TriagemDemo>({texto: texto.slice(0, 1200), tipo})) ?? {moderacao: 'publicada', motivo: null};
}

/** "Publica" o evento só neste aparelho: a triagem decide e a tela Publicado mostra o resultado. */
export async function publicarEventoDemo(e: {titulo: string; local: string; inscricao_url: string | null}): Promise<string> {
  const triagem = await moderarDemo(`${e.titulo}\nLocal: ${e.local}\nLink: ${e.inscricao_url || ''}`, 'evento');
  const id = `demo-${Date.now().toString(36)}`;
  gravar(CHAVES.triagensDaDemo, {...ler<Record<string, TriagemDemo>>(CHAVES.triagensDaDemo, {}), [id]: triagem});
  return id;
}

export const situacaoDemo = (id: string): TriagemDemo | null => ler<Record<string, TriagemDemo>>(CHAVES.triagensDaDemo, {})[id] || null;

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

const MARCAS = ['Ar funcionando', 'Muitas tomadas', 'Projetor ok', 'Cadeiras ruins', 'Poucas tomadas', 'Barulho'];
const COMENTARIOS = ['Boa pra estudar depois do almoço.', 'O ar condicionado às vezes falha.', 'Tem tomada em quase todas as mesas.', 'Fica cheia na troca de aula.', 'Projetor nítido, dá pra ver do fundo.'];
export function detalhesDemo(alvo: string, id: string) {
  const h = hash(`${alvo}/${id}`);
  const marcas = [0, 1, 2].map((k) => ({marca: MARCAS[(h >>> (k * 3)) % MARCAS.length], vezes: 12 - k * 4})).filter((m, i, a) => a.findIndex((x) => x.marca === m.marca) === i);
  const recentes = [0, 1].map((k) => ({id: `demo-${k}`, nota: 4 + (k ? 0 : 1), comentario: COMENTARIOS[(h >>> (k * 5)) % COMENTARIOS.length], criado_em: new Date(Date.now() - (k + 1) * 2 * 864e5).toISOString()}));
  return {marcas, recentes};
}
