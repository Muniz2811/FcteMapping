/* "O que a galera diz" de qualquer alvo avaliado (refeição, evento, disciplina): busca (useNota) e desenha
   com o CartaoDeNota do kit. Sem nenhuma avaliação, mostra só o convite (ou nada). */
import {Botao, CartaoDeNota} from '../../ui/index.ts';
import type {AlvoTipo} from '../conta.ts';
import {legendaDaNota, useNota} from '../useNota.ts';

export function NotaGalera({alvo, id, titulo = 'O que a galera diz', de, acao, vazio}: {
  alvo: AlvoTipo; id: string; titulo?: string; de: string;
  acao?: {rotulo: string; onClick: () => void}; vazio?: string;
}) {
  const nota = useNota(alvo, id);
  if (nota.carregando || nota.iaCarregando || (!nota.resumo && !nota.ia && !vazio && !acao)) return null;
  return (
    <CartaoDeNota variante="galera" titulo={titulo} nota={nota.resumo?.nota ?? null} legenda={legendaDaNota(nota, de, vazio)} resumo={nota.ia} maxPontos={4}
      acoes={acao && <Botao tipo="secundario" bloco onClick={acao.onClick}>{acao.rotulo}</Botao>} />
  );
}
