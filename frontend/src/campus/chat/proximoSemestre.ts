/* "Quais disciplinas eu posso cursar semestre que vem?" no chat: a grade do próximo semestre, montada no aparelho
   (campus/proximo_semestre.ts busca, campus/grade_sugerida.ts monta), com o "De onde veio" etapa por etapa. Sem IA. */
import type {EtapaDaIa} from '../../app/deOndeVeio/explicacao.ts';
import {guia} from '../../pets/guia.ts';
import {plural, semAcento} from '../../shared/texto.ts';
import {falaDaGrade} from '../grade_sugerida.ts';
import {faltaParaMontar, prepararProximoSemestre, type PropostaDoSemestre} from '../proximo_semestre.ts';
import type {Parte, Resposta} from './tipos.ts';

/** "Quais disciplinas eu posso cursar semestre que vem?", "o que eu pego no próximo semestre?", "monta minha grade de 2027.1". */
export function pedeProximoSemestre(pergunta: string): boolean {
  const t = semAcento(pergunta);
  const quando = /(semestre|periodo) (que vem|seguinte)|proximo (semestre|periodo)|\b20\d\d[./][12]\b/.test(t);
  const oQue = /disciplinas?|materias?|\bpeg(o|ar|ue)\b|\bcursa(r)?\b|\bfazer\b|\bgrade\b|recomend|sugest|sugere|matricul|mont(a|ar|e)\b|o que (eu )?(faco|pego|curso)/.test(t);
  return quando && oQue && !/(quando|que dia|que data) (comeca|termina|acaba|inicia)/.test(t);
}

const parte = (p: Partial<Parte>): Resposta => ({partes: [{grupo: 'assistente', rotulo: guia().nome, encontrou_base: true, fontes: [], ...p}]});

/** Como a grade foi feita, para o "De onde veio": cada etapa, com o dado e sem IA. */
function etapasDaGrade(p: PropostaDoSemestre): EtapaDaIa[] {
  const e = p.entrada, g = p.grade;
  return [
    {etapa: 'Entender a pergunta', como: 'Regras do Kampi: reconheci “próximo semestre” e “disciplinas/grade” pelas palavras', detalhe: 'Sem IA nesta etapa', ia: false},
    {etapa: 'Seu fluxo', como: `${plural(p.aprovadas, 'disciplina marcada', 'disciplinas marcadas')} como cursada no fluxo e ${plural(p.cursando.length, 'disciplina', 'disciplinas')} da sua grade de agora`,
      detalhe: `${p.curso}, ${p.curriculo}. Fica no aparelho; ao RUmo vão só os códigos`, ia: false},
    {etapa: 'Supor aprovação', como: `Supus que você passa em tudo que cursa agora (${p.cursando.join(', ')})`, detalhe: 'Se reprovar em alguma, o que ela destrava sai da conta', ia: false},
    {etapa: 'Ver o que fica liberado', como: 'RUmo (Grupo 04) cruzou isso com o grafo de pré-requisitos do currículo',
      detalhe: [plural(e.liberadas.length, 'disciplina liberada', 'disciplinas liberadas'), e.incertas.length && `${e.incertas.length} com pré-requisito incerto`, 'Sem IA: regra do fluxograma'].filter(Boolean).join(' · '), ia: false},
    {etapa: 'Priorizar', como: 'Primeiro o que destrava mais disciplinas (gargalos e caminho crítico do RUmo), depois o semestre mais atrasado; co-requisitos juntos',
      detalhe: 'TCC e estágio ficam de fora: pedem carga mínima de créditos', ia: false},
    {etapa: 'Encaixar as turmas', como: `Testei as combinações de turmas da oferta ${p.oferta.periodo} do SIGAA${p.oferta.fonte === 'rumo' ? ' (pelo RUmo)' : ' (cópia do app)'}, sem choque, até ${g.limite} créditos`,
      detalhe: `${g.limite} é a média de créditos por semestre do currículo. Ganha a semana com menos dias no campus, menos buracos e sem trocar de prédio no intervalo. Sem IA`, ia: false},
    {etapa: 'Conferir', como: `A oferta de ${p.semestre} ainda pode mudar: confira turmas e horários no SIGAA na matrícula`, ia: false},
  ];
}

/** A grade do próximo semestre. Falta curso ou grade: pede, com o botão para isso. */
export async function respostaDoProximoSemestre(): Promise<Resposta> {
  const falta = faltaParaMontar();
  if (falta.length) {
    const qual = falta.length === 2 ? 'seu curso e a grade que você cursa agora' : falta[0] === 'curso' ? 'seu curso'
      : 'a grade que você cursa agora (com os códigos das disciplinas, como vem do SIGAA)';
    return parte({
      resposta: `Bora montar! Pra saber o que você pode cursar supondo que você passe em tudo que cursa agora, preciso de ${qual}.`,
      acoes: [...(falta.includes('grade') ? [{url: '/?tela=grade', rotulo: 'Trazer minha grade'}] : []), ...(falta.includes('curso') ? [{url: '/?tela=grade/curso', rotulo: 'Dizer meu curso'}] : [])],
    });
  }
  try {
    const p = await prepararProximoSemestre();
    const semMarcar = p.aprovadas ? '' : ' Você não marcou nada como cursado no fluxo, então contei só o que cursa agora: marque lá o que já fez para a conta ficar certa.';
    return parte({resposta: falaDaGrade(p.grade, p.entrada.liberadas.length, p.semestre) + semMarcar, proximo: p, fontes: p.fontes,
      estrategia: etapasDaGrade(p), rotulo: 'Kampi, com o fluxo do RUmo', acoes: p.grade.escolhas.length ? [] : [{url: '/?tela=fluxo', rotulo: 'Abrir o fluxo'}]});
  } catch (e) {
    return parte({resposta: `Não consegui montar agora: ${(e as Error).message} Tente de novo daqui a pouco.`, acoes: [{url: '/?tela=fluxo', rotulo: 'Abrir o fluxo'}]});
  }
}
