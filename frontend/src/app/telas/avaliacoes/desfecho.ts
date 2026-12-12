/* O que dizer depois de enviar, igual na folha e na tela cheia (volta do login do Google). */
import type {UltimaAvaliacao} from '../../useEnviarAvaliacao.tsx';

export interface Desfecho {titulo: string; texto: string; selo: string | null; tom: 'sucesso' | 'alerta'; comemora: boolean}

export function desfechoDe(u: UltimaAvaliacao | null): Desfecho {
  const base = {tom: 'sucesso', selo: null, comemora: false} as const;
  switch (u?.resultado) {
    case 'erro': return {...base, titulo: 'Quase!', texto: 'Entrei na sua conta, mas não consegui enviar a avaliação. Tenta de novo daqui a pouco.'};
    case 'repetida': return {...base, titulo: 'Já anotei hoje', texto: 'Você já avaliou aqui hoje. Amanhã dá pra contar de novo.'};
    case 'local': return {...base, titulo: 'Valeu!', texto: 'Guardei no seu celular. Aparece em Suas contribuições.', selo: '+1 contribuição', comemora: true};
    case 'aprovada_ia': return {...base, titulo: 'Valeu!', texto: 'A triagem da IA leu o comentário e liberou. Entrou no resumo.', selo: 'Aprovado pela IA', comemora: true};
    case 'em_analise': return u.motivo
      ? {titulo: 'Segurei o comentário', texto: `A nota conta, mas a triagem da IA segurou o texto (${u.motivo}). Alguém da equipe confere antes de ele aparecer.`, selo: 'Em revisão', tom: 'alerta', comemora: false}
      : {...base, titulo: 'Valeu!', texto: 'A nota já conta. O comentário passa por uma checagem automática (sem dado pessoal, sem ofensa, sem nome de ninguém) e entra no resumo em instantes.'};
    default: return {...base, titulo: 'Valeu!', texto: 'Entrou no resumo e ajuda quem passa por lá hoje.', selo: '+1 no resumo', comemora: true};
  }
}
