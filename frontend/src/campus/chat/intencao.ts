/* O que o app responde sozinho, antes de perguntar ao servidor: o que depende da grade, das faltas, do fluxo
   marcado e da lista de eventos, que ficam no aparelho. Só regras (sem IA e sem DOM), para o teste do banco de
   perguntas (tests/perguntas_milton.json, tests/intencao_chat_node.mjs) rodar no Node. O resto vai ao /api/chat. */
import {interpretarPedidoDia} from '../../app/dia.ts';
import {semAcento} from '../../shared/texto.ts';

export type IntencaoLocal =
  | 'cartaz' | 'importar_grade' | 'faltas' | 'aula_agora' | 'intervalo' | 'ru_entre_aulas' | 'dia_livre' | 'dia'
  | 'sala_livre' | 'eventos' | 'eventos_inscricao' | 'fluxo_progresso' | 'ru_fila';

/** "Tirei foto de um cartaz", "quero divulgar um evento". */
export const pedeCartaz = (pergunta: string): boolean =>
  /(cartaz|panfleto|flyer)|publicar (um |o )?evento|publico (um |o )?evento|divulgar (um |o )?evento/i.test(pergunta) && /(foto|tirei|fotograf|public|divulg|cartaz)/i.test(pergunta);

export const pedeSalaLivre = (pergunta: string): boolean =>
  /salas? (livres?|vazias?|desocupadas?|disponive(l|is))|onde (eu )?(posso|da pra) estudar( agora)?|tem aula agora na sala/.test(semAcento(pergunta));

const REGRAS: [IntencaoLocal, RegExp][] = [
  // "tem aula agora na sala I10?": a sala citada pelo código, antes do "aula agora" da grade
  ['sala_livre', /\b(tem aula|ta livre|esta livre|ta vazia|esta vazia|ta ocupada|esta ocupada)\b.{0,25}\bsala [a-z]{1,2} ?-?\d{1,3}\b/],
  // "como coloco minhas aulas no app": antes do "seu dia", que pegaria o "minhas aulas"
  ['importar_grade', /\b(importa\w*|coloc\w*|adicion\w*|cadastr\w*|botar|bota|por|ponho|lanc\w*)\b.{0,25}\b(grade|aulas|horarios|turmas)\b|\bgrade do sigaa\b|\bcomprovante de matricula\b/],
  ['faltas', /\bfaltas\b|\breprova\w* por falta|\b(tomar|levar|tomei|levei) falta|\blimite de falta/],
  // o RU dentro do buraco da grade: "dá tempo de almoçar antes da aula?"
  ['ru_entre_aulas', /\b(da|tenho|vai dar|daria) tempo (de|pra|para) (almocar|comer|jantar|ir no ru|ir ao ru)\b|\b(almocar|comer|jantar)\b.{0,30}\b(antes|entre|depois) (da|das|de) (minha |a )?(proxima )?aulas?\b/],
  ['intervalo', /\b(intervalos?|buracos?|janelas?|tempo livre)\b.{0,40}\b(aulas?|hoje|amanha|grade|tenho)\b|\b(tenho|quanto tempo de)\b.{0,15}\b(intervalo|buraco|janela)/],
  ['dia_livre', /\bdias?\b.{0,30}\b(mais livre|mais tranquil\w*|menos aulas?|mais folgad\w*|mais vazio)\b|\bquantas aulas\b.{0,25}\bsemana\b/],
  ['aula_agora', /\b(proxima aula|aula (de )?agora|tenho agora|minha aula (de hoje|e em|fica)|onde e (a )?minha (proxima )?aula|(em )?que sala e (a )?(minha )?aula|onde e a aula d[eo]|onde fica a aula d[eo]|(to|tou|estou|t[oô]) atrasad[oa]|professor (de|da|do)\b)/],
  ['eventos_inscricao', /\b(inscri\w*|inscrev\w*)\b.{0,40}\b(evento|eventos|extensao|palestra|curso|minicurso|workshop)\b|\b(evento|extensao)\b.{0,30}\binscri\w*|\bate quando (posso|da pra) me inscrever\b/],
  ['eventos', /\b(eventos?|palestras?|festas?|hackathons?|workshops?|calourada|semana universitaria|feira de \w+|competic\w*|minicursos?|curso gratuito|rolando no campus|pra fazer no campus)\b/],
  ['fluxo_progresso', /\b(quanto|quantas? \w+|o que) falta\w* (pra|para) (eu )?(me )?forma\w*\b|\bmeu fluxo\b|\bem que semestre (eu )?(to|estou|tou)\b|\b(materias|disciplinas) (que )?(eu )?(posso|consigo) (pegar|cursar|fazer) agora\b/],
  ['ru_fila', /\b(ru|bandejao|restaurante)\b.{0,25}\b(cheio|lotado|vazio|fila|movimento)\b|\bfila do (ru|bandejao)\b|\b(horario|hora) .{0,20}sem fila\b|\btempo de fila\b/],
];

/** A intenção que o app resolve sem servidor, ou null (vai ao /api/chat). */
export function intencaoLocal(pergunta: string): IntencaoLocal | null {
  if (pedeCartaz(pergunta)) return 'cartaz';
  const t = semAcento(pergunta);
  // a grade do próximo semestre é outra conversa (recomendação do RUmo), não a de hoje
  if (/\b(proximo semestre|semestre que vem|proximo periodo)\b/.test(t)) return null;
  for (const [nome, regra] of REGRAS) if (regra.test(t)) return nome;
  if (interpretarPedidoDia(pergunta)) return 'dia';
  if (pedeSalaLivre(pergunta)) return 'sala_livre';
  return null;
}
