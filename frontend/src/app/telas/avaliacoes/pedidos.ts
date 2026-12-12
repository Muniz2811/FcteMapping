/* O que a folha de avaliar pergunta em cada rota:
   avaliar/lugar/<prédio>/<sala> · avaliar/aula/<prédio>/<sala> · avaliar/almoco|jantar|cafe ·
   avaliar/evento/<id> · avaliar/disciplina/<código>. Rota desconhecida: null. */
import type {AlvoTipo} from '../../conta.ts';
import {CHAVES, ler} from '../../../shared/armazem.ts';
import {idDaSala, salaDaRota} from '../../../shared/sala-aberta.ts';
import {dataISO} from '../../../shared/tempo.ts';
import {tipoDoLugar} from './tiposDeLugar.ts';

export interface Pedido {
  titulo: string; sub: string; alvo: AlvoTipo; id: string; marcas: string[];
  /** A IA olha a foto da bandeja e sugere as marcas (só no RU). */
  bandeja?: boolean;
  nota: string;
  /** Onde anotar o "Pular" (app/gatilhos.ts para de pedir depois de três). */
  chavePulo: string;
}

// cada refeição no próprio resumo: o mesmo alvo que a tela do RU lê ("<refeição>-<data>")
const REFEICAO: Record<string, [string, string]> = {almoco: ['almoco', 'o almoço'], jantar: ['jantar', 'o jantar'], cafe: ['desjejum', 'o café']};

export function pedidoDe(tela: string): Pedido | null {
  const [, tipo, alvo, ...resto] = tela.split('/');
  if (REFEICAO[tipo]) {
    const [refeicao, nome] = REFEICAO[tipo];
    return {titulo: `Como tava ${nome}?`, sub: `RU, ${new Date().toLocaleDateString('pt-BR', {weekday: 'long'})}`, alvo: 'ru', id: `${refeicao}-${dataISO()}`,
      marcas: ['Comida boa', 'Porção boa', 'Porção pequena', 'Fila rápida', 'Fila grande', 'Sem sal', 'Frio'], bandeja: true, nota: 'Leva 5 segundos, entra no resumo do RU', chavePulo: 'ru'};
  }
  if (tipo === 'disciplina' && alvo) {
    return {titulo: 'Como tá a disciplina?', sub: `${alvo.toUpperCase()}, anônimo`, alvo: 'disciplina', id: alvo.toUpperCase(),
      marcas: ['Explica bem', 'Provas justas', 'Material bom', 'Muita lista', 'Puxada'], nota: 'Anônima e moderada; sem comentário sobre pessoas', chavePulo: `disciplina/${alvo}`};
  }
  if (tipo === 'evento' && alvo) {
    return {titulo: `Como foi ${ler<Record<string, string>>(CHAVES.eventosNomes, {})[alvo] || 'o evento'}?`, sub: 'Você marcou que ia', alvo: 'evento', id: alvo,
      marcas: ['Valeu a pena', 'Bem organizado', 'Lotado', 'Atrasou', 'Indico'], nota: 'Ajuda quem decide se vai no próximo', chavePulo: `evento/${alvo}`};
  }
  const sala = resto.length ? salaDaRota(alvo, resto.join('/')) : null;
  if (!sala || (tipo !== 'aula' && tipo !== 'lugar')) return null;
  const aula = tipo === 'aula';
  const lugar = tipoDoLugar(sala);
  return {
    titulo: `Como ${aula ? 'tava' : 'tá'} ${/^(sala|lab)/i.test(sala.nome) ? 'a ' : ''}${sala.nome}?`,
    sub: aula ? `${sala.predioNome}, ${ler<{nome?: string}>(CHAVES.aulaQueAcabou, {}).nome || 'sua aula'} acabou agora` : [sala.predioNome, sala.andar].filter(Boolean).join(', '),
    alvo: lugar.alvo, id: idDaSala(sala), marcas: [...lugar.positivas, ...lugar.negativas],
    nota: aula ? 'Pergunto no máximo 1 vez por dia' : 'Leva 5 segundos, entra no resumo', chavePulo: idDaSala(sala),
  };
}
