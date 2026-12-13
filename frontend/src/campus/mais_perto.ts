/* Qual destino fica mais perto, pelas rotas a pé calculadas (não pela linha reta): o Milton usa para o
   "banheiro mais perto" e tests/test_banheiro_mais_perto.py roda a mesma função no Node.
   Empate em metros: a chave decide, para a resposta não mudar de uma vez para outra. */
import type {ResultadoRota, Rota} from './rotas.ts';

export interface Tentativa<T> {local: T; rota: ResultadoRota | null}

/** Rota que chega de verdade: sem erro, com caminho, e sem parar encostada numa sala sem porta. */
const rotaCompleta = (r: ResultadoRota | null): r is Rota =>
  r !== null && !('erro' in r) && !r.semAcesso && r.linhas.length > 0;

/** Os destinos por percurso, do mais perto ao mais longe, só os de rota completa. `incompletas`: quantos
    não deu para calcular (erro ou tempo esgotado não provam que o destino seja mais longe); destino sem
    porta na planta (`semAcesso`) não conta: ninguém chega nele. */
export function maisPerto<T>(tentativas: Tentativa<T>[], chave: (local: T) => string): {ordem: {local: T; rota: Rota}[]; incompletas: number} {
  const ordem = tentativas.flatMap((t) => (rotaCompleta(t.rota) ? [{local: t.local, rota: t.rota}] : []));
  ordem.sort((a, b) => a.rota.metros - b.rota.metros || chave(a.local).localeCompare(chave(b.local)));
  return {ordem, incompletas: tentativas.filter((t) => t.rota === null || 'erro' in t.rota).length};
}
