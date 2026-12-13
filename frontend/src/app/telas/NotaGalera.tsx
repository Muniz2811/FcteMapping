/* "O que a galera diz" de qualquer alvo avaliado (refeição, evento, disciplina): busca (useNota) e desenha
   com o CartaoDeNota do kit. Sem nenhuma avaliação, mostra só o convite (ou nada). Enquanto busca, o esqueleto. */
import {NotaComOrigem} from '../deOndeVeio/NotaComOrigem.tsx';
import {Botao} from '../../ui/index.ts';
import type {AlvoTipo} from '../conta.ts';
import {legendaDaNota, useNota} from '../useNota.ts';

export function NotaGalera({alvo, id, titulo = 'O que a galera diz', de, acao, vazio}: {
  alvo: AlvoTipo; id: string; titulo?: string; de: string;
  acao?: {rotulo: string; onClick: () => void}; vazio?: string;
}) {
  const nota = useNota(alvo, id);
  const esperando = nota.carregando || nota.iaCarregando;
  if (!esperando && !nota.resumo && !nota.ia && !vazio && !acao) return null;
  return (
    <NotaComOrigem variante="galera" titulo={titulo} carregando={esperando} nota={nota.resumo?.nota ?? null} legenda={esperando ? '' : legendaDaNota(nota, de, vazio)} ia={nota.ia} maxPontos={4}
      acoes={!esperando && acao && <Botao tipo="secundario" bloco onClick={acao.onClick}>{acao.rotulo}</Botao>} />
  );
}
