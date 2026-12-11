/* Grava as missões (missoes.ts) neste aparelho. Qualquer parte do app (inclusive o mapa, que não
   importa nada de app/) conta uma ação com: dispatchEvent(new CustomEvent('fcte-acao', {detail: 'rota'})). */
import {gravar, ler} from './armazem.ts';
import {VAZIO, aplicarAcao, fase, type Acao, type EstadoMissoes, type Missao} from './missoes.ts';

export const CHAVE_MISSOES = 'fcte-missoes';
const ACOES: readonly Acao[] = ['avaliar', 'ru', 'presenca', 'foto', 'evento', 'rota', 'placa'];

export const contarAcao = (acao: Acao) => dispatchEvent(new CustomEvent('fcte-acao', {detail: acao}));

/** Última conquista, para o pet reagir quando a pessoa abrir o Perfil. */
export interface Conquista {missoes: Missao[]; subiu: boolean; fase: string; quando: number}
export const CHAVE_CONQUISTA = 'fcte-missao-conquista';

let instalado = false;
export function instalarMissoes(): void {
  if (instalado) return;
  instalado = true;
  addEventListener('fcte-acao', (e) => {
    const acao = (e as CustomEvent).detail as Acao;
    if (!ACOES.includes(acao)) return;
    const antes = ler<EstadoMissoes>(CHAVE_MISSOES, VAZIO);
    const {estado, cumpridas} = aplicarAcao(antes, acao, new Date().toLocaleDateString('sv-SE'));
    gravar(CHAVE_MISSOES, estado);
    if (!cumpridas.length) return;
    const subiu = fase(estado.xp).indice > fase(antes.xp).indice;
    gravar<Conquista>(CHAVE_CONQUISTA, {missoes: cumpridas, subiu, fase: fase(estado.xp).nome, quando: Date.now()});
    dispatchEvent(new CustomEvent('milton-humor', {detail: 'feliz'}));
  });
}
