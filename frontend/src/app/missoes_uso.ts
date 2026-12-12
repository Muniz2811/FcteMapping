/* Grava as missões (missoes.ts) neste aparelho. Qualquer parte do app (inclusive o mapa, que não
   importa nada de app/) conta uma ação com: emitir('fcte-acao', 'rota'). */
import {CHAVES, gravar, ler} from '../shared/armazem.ts';
import {VAZIO, aplicarAcao, fase, type Acao, type EstadoMissoes, type Missao} from './missoes.ts';
import {emitir, ouvir} from '../shared/eventos.ts';

const ACOES: readonly Acao[] = ['avaliar', 'ru', 'presenca', 'foto', 'evento', 'rota', 'placa'];

/** Última conquista, para o pet reagir quando a pessoa abrir o Perfil. */
export interface Conquista {missoes: Missao[]; subiu: boolean; fase: string; quando: number}

let instalado = false;
export function instalarMissoes(): void {
  if (instalado) return;
  instalado = true;
  ouvir('fcte-acao', (acao) => {
    if (!ACOES.includes(acao)) return;
    const antes = ler<EstadoMissoes>(CHAVES.missoes, VAZIO);
    const {estado, cumpridas} = aplicarAcao(antes, acao, new Date().toLocaleDateString('sv-SE'));
    gravar(CHAVES.missoes, estado);
    if (!cumpridas.length) return;
    const subiu = fase(estado.xp).indice > fase(antes.xp).indice;
    gravar<Conquista>(CHAVES.conquista, {missoes: cumpridas, subiu, fase: fase(estado.xp).nome, quando: Date.now()});
    emitir('milton-humor', 'feliz');
  });
}
