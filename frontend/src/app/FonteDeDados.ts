/* Fonte de dados das telas: a mesma interface com duas implementações, a real e a de exemplo (modo
   protótipo, ?prototipo=1), escolhida uma vez aqui. A tela pede o dado e não sabe de onde ele veio;
   `PROTOTIPO` só aparece neste arquivo e em app/prototipo.ts (regra prototipo-espalhado).
   Começou com o Perfil (fase 3, tela 1) e Eventos (tela 3); Avaliações e o resto entram na passada de cada tela. */
import {CONTRIBUICOES, DISCIPLINA, EVENTOS, ONIBUS} from './dados.ts';
import {PROTOTIPO} from './prototipo.ts';
import {contaDisponivel, listarEventos} from './conta.ts';
import {MODO_DEMO} from './demo.ts';
import type {EventoComSigaa} from './eventos-sigaa.ts';
import {ZONA} from '../shared/tempo.ts';

export interface Aprendido {titulo: string; onde: string}
export type Contribuicoes = typeof CONTRIBUICOES;

export interface FonteDoPerfil {
  /** As telas mostram dado de exemplo (aviso no pé do Perfil, com "Sair"). */
  exemplo: boolean;
  /** Inicial do avatar de quem ainda não entrou com a conta. */
  inicialSemConta: string | null;
  /** Recado do guia sobre o que aprendeu na semana. */
  recadoDaSemana: string | null;
  /** O que o guia aprendeu pelo uso e você confirmou (além do que fica guardado de verdade). */
  aprendidos: Aprendido[];
  /** Números e mudanças das suas contribuições, sem conta e sem avaliação guardada. */
  contribuicoes: Contribuicoes | null;
  /** Ajustes que ainda não têm serviço por trás (interesses, avisos), só com dado de exemplo. */
  ajustesSemServico: boolean;
}

const perfilReal: FonteDoPerfil = {
  exemplo: false, inicialSemConta: null, recadoDaSemana: null, aprendidos: [], contribuicoes: null, ajustesSemServico: false,
};

const perfilDeExemplo: FonteDoPerfil = {
  exemplo: true,
  inicialSemConta: 'M',
  recadoDaSemana: 'Essa semana aprendi: você prefere a UED e almoça às 12h. Certo?',
  aprendidos: [
    {titulo: 'Almoça por volta das 12h', onde: 'Aprendi pelo uso, você confirmou'},
    {titulo: 'Prefere rampas a escadas', onde: 'Aprendi pelo uso, você confirmou'},
  ],
  contribuicoes: CONTRIBUICOES,
  ajustesSemServico: true,
};

export interface FonteDeEventos {
  exemplo: boolean;
  /** Eventos dos alunos e do SIGAA, do mais próximo ao mais longe. */
  listar: () => Promise<EventoComSigaa[]>;
  /** Dá para publicar cartaz (conta configurada, demonstração ou exemplo). */
  podePublicar: boolean;
  /** Para quem não entrou com a conta, ler e publicar passam pelo exemplo, sem pedir login (nada vai ao ar). */
  publicarDeExemplo: boolean;
  /** Interesses já marcados na primeira vez, com a frase do guia que explica. */
  sugestao: {interesses: string[]; frase: string} | null;
}

const eventosReais: FonteDeEventos = {
  exemplo: false, listar: listarEventos, podePublicar: contaDisponivel || MODO_DEMO, publicarDeExemplo: MODO_DEMO, sugestao: null,
};

/** Os eventos de exemplo (dados.ts) em datas a partir de hoje: o primeiro hoje às 18h, os outros nos dias seguintes. */
function eventosDeExemplo(): EventoComSigaa[] {
  const hoje = new Date().toLocaleDateString('sv-SE', {timeZone: ZONA});
  const dia = (n: number, h: string) => new Date(new Date(`${hoje}T${h}:00-03:00`).getTime() + n * 864e5).toISOString();
  return EVENTOS.map((e, i) => ({
    id: e.id, titulo: e.titulo.replace(/, hoje \d+h$/, ''), local: e.onde.replace(/, \d+ min a pé$/, ''), cartaz: null, inscricao_url: null,
    inicio: dia(i === 0 ? 0 : i + 1, i === 0 ? '18:00' : '14:00'), fim: dia(i === 0 ? 0 : i + 1, i === 0 ? '23:00' : '16:00'),
    temas: e.interesses,
  }));
}

const eventosExemplo: FonteDeEventos = {
  exemplo: true, listar: async () => eventosDeExemplo(), podePublicar: true, publicarDeExemplo: true,
  sugestao: {interesses: ['Tecnologia', 'Bolsas e editais', 'Esporte'], frase: 'Quem é de Software costuma curtir Tecnologia e Robótica. Já sugeri.'},
};

// Com conta ou demonstração, os eventos são reais mesmo no protótipo (a leitura do cartaz e a triagem vêm do backend).
const eventosDoProtótipo = contaDisponivel || MODO_DEMO ? eventosReais : eventosExemplo;

/** Conteúdo, materiais e provas de uma disciplina: ainda sem serviço por trás, só com dado de exemplo. */
export type DisciplinaCompleta = typeof DISCIPLINA;

/** Atalhos que ainda não têm serviço por trás (ônibus em tempo real), no início da aba do Milton. */
const atalhosDeExemplo = [{id: 'onibus', icone: 'badges/onibus', titulo: `${ONIBUS.linha} ${ONIBUS.falta}`, texto: ONIBUS.texto, tela: ''}];

export const fonte = {
  /** A vitrine do kit (?tela=dev/componentes) abre junto com o modo de exemplo. */
  vitrine: PROTOTIPO,
  atalhosDoMilton: PROTOTIPO ? atalhosDeExemplo : [],
  perfil: PROTOTIPO ? perfilDeExemplo : perfilReal,
  disciplina: PROTOTIPO ? DISCIPLINA as DisciplinaCompleta : null,
  eventos: PROTOTIPO ? eventosDoProtótipo : eventosReais,
};
