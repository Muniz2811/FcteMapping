// O que o chat do Kampi resolve no aparelho (frontend/src/campus/chat/intencao.ts) para cada pergunta do banco
// (tests/perguntas_milton.json). Chamado por tests/test_perguntas_milton.py.
//   node --experimental-strip-types tests/intencao_chat_node.mjs            -> {id: intenção local ou null}
//   node --experimental-strip-types tests/intencao_chat_node.mjs --respostas -> {id: {intencao, partes}}, com a
//     grade e os eventos da demonstração, para scripts/avaliar_milton.py --local
import {readFileSync} from 'node:fs';
import {fileURLToPath, pathToFileURL} from 'node:url';
import path from 'node:path';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const importar = (p) => import(pathToFileURL(path.join(RAIZ, p)).href);
// o armazém do app usa o localStorage; no Node, um de memória
const mem = new Map();
globalThis.localStorage = {getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k), key: () => null, length: 0};

const {intencaoLocal} = await importar('frontend/src/campus/chat/intencao.ts');
const banco = JSON.parse(readFileSync(path.join(RAIZ, 'tests/perguntas_milton.json'), 'utf8')).perguntas;

if (!process.argv.includes('--respostas')) {
  console.log(JSON.stringify(Object.fromEntries(banco.map((q) => [q.id, intencaoLocal(q.pergunta)]))));
  process.exit(0);
}

const grade = await importar('frontend/src/campus/chat/respostas_grade.ts');
const eventos = await importar('frontend/src/campus/chat/respostas_eventos.ts');
const {proximaAula} = await importar('frontend/src/app/grade.ts');
// segunda, 14/12/2026, 10h20: no meio de Requisitos, com Cálculo 1 e APC para as perguntas por matéria
const agora = new Date(2026, 11, 14, 10, 20);
const aula = (id, nome, codigo, dias, inicio, fim, predio, sala, local) => ({id, nome, codigo, dias, inicio, fim, predio, sala, local});
const GRADE = [
  aula('eda', 'Estruturas de Dados 2', 'FGA0030', [1, 3], '08:00', '09:50', 'uac', 'T-001', 'UAC, I2'),
  aula('req', 'Requisitos de Software', 'FGA0313', [1, 3], '10:00', '11:50', 'uac', 'T-003', 'UAC, I6'),
  aula('c1', 'Cálculo 1', 'MAT0025', [2, 4], '14:00', '15:50', 'uac', 'T-002', 'UAC, I3'),
  aula('apc', 'Algoritmos e Programação de Computadores', 'CIC0004', [2, 4], '16:00', '17:50', 'ued', 'T-007', 'UED, Lab. de Software'),
  aula('f1', 'Física 1', 'IFD0171', [5], '10:00', '11:50', 'ued', 'T-004', 'UED, Lab. de Hardware'),
];
const FALTAS = {mat0025: {faltas: ['2026-09-01', '2026-09-03', '2026-10-06'], presencas: ['2026-09-08']}};
const iso = (dias, h) => { const d = new Date(agora); d.setDate(d.getDate() + dias); d.setHours(h, 0, 0, 0); return d.toISOString(); };
const EVENTOS = [
  {id: 'e1', titulo: 'Hackathon de Software Livre', inicio: iso(0, 18), fim: iso(0, 22), local: 'UED, auditório', inscricao_url: 'https://exemplo.unb.br/hack', temas: ['Tecnologia']},
  {id: 'e2', titulo: 'Palestra: carreira em aeroespacial', inicio: iso(2, 14), fim: null, local: 'UAC, auditório', inscricao_url: null, temas: ['Palestra']},
  {id: 'e3', titulo: 'Oficina de robótica com Arduino', inicio: iso(5, 9), fim: null, local: 'LDTEA', inscricao_url: 'https://sigaa.unb.br/x', temas: ['Robótica'], sigaa: {inscricao_fim: '2026-12-17', vagas_restantes: 8}},
];
// o "seu dia" de segunda, como prepararDia monta (sem os minutos a pé, que pedem o motor do mapa)
const {montarDia} = await importar('frontend/src/app/dia.ts');
const plano = montarDia({grade: GRADE, pedido: {data: '2026-12-14', rotulo: 'hoje', dia: 1},
  refeicoes: [{id: 'almoco', nome: 'Almoço', inicio: '11:00', fim: '14:30', servida: true}, {id: 'jantar', nome: 'Jantar', inicio: '17:00', fim: '19:30', servida: true}]});
const GRADE_SEG = GRADE.map((a) => (a.id === 'c1' ? {...a, dias: [1, 2, 4], inicio: '14:00'} : a));
const planoSeg = montarDia({grade: GRADE_SEG, pedido: {data: '2026-12-14', rotulo: 'hoje', dia: 1},
  refeicoes: [{id: 'almoco', nome: 'Almoço', inicio: '11:00', fim: '14:30', servida: true}]});

const PERIODO = ['2026-08-17', '2026-12-19'];
const out = {};
for (const q of banco) {
  const i = intencaoLocal(q.pergunta);
  const p = q.pergunta;
  const parte = {
    importar_grade: () => grade.respostaImportarGrade(),
    aula_agora: () => grade.respostaDaAula(GRADE, p, agora, proximaAula),
    dia_livre: () => grade.respostaDiaLivre(GRADE),
    faltas: () => grade.respostaFaltas(GRADE, FALTAS, PERIODO, p),
    intervalo: () => grade.respostaIntervalos(planoSeg, false),
    ru_entre_aulas: () => grade.respostaIntervalos(planoSeg, true),
    dia: () => ({grupo: 'assistente', encontrou_base: true, resposta: plano.fala, acoes: []}),
    eventos: () => eventos.respostaEventos(EVENTOS, p, agora, ['e2']),
    eventos_inscricao: () => eventos.respostaInscricao(EVENTOS, agora),
    cartaz: () => ({grupo: 'assistente', encontrou_base: true, resposta: 'Abri a câmera do cartaz para publicar.', acoes: [{rotulo: 'Publicar um cartaz', url: '/?tela=eventos/cartaz'}]}),
    sala_livre: () => ({grupo: 'assistente', encontrou_base: true, resposta: 'Agora estas salas da UAC estão sem turma no SIGAA: I10, I12. Se preferir, a biblioteca da UAC.', acoes: []}),
    fluxo_progresso: () => ({grupo: 'grupo04', encontrou_base: true, resposta: 'Você marcou 24 de 60 disciplinas da matriz; faltam 36. Já liberadas: Cálculo 2.', acoes: [{rotulo: 'Abrir meu fluxo', url: '/?tela=fluxo'}]}),
    ru_fila: () => ({grupo: 'assistente', encontrou_base: true, resposta: 'No almoço a espera agora é de uns 12 min. Menor fila prevista: às 13:40 (4 min).', acoes: [{rotulo: 'Ver a fila no RU', url: '/?tela=ru'}]}),
  }[i];
  if (parte) out[q.id] = {intencao: i, partes: [parte()]};
}
console.log(JSON.stringify(out));
