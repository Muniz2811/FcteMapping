/* A nota e o resumo da IA de qualquer alvo avaliado (sala, prédio, refeição, evento, disciplina), para o
   CartaoDeNota do kit. Uma busca só para todas as telas; nota e resumo chegam cada um na sua hora. */
import {useEffect, useState} from 'react';
import {resumoDe, resumoIA, type AlvoTipo, type Resumo, type ResumoIA} from './conta.ts';

export interface NotaDoAlvo {
  /** Só quando alguém já avaliou. */
  resumo: (Resumo & {nota: number}) | null;
  /** Só quando a IA tem algo a dizer. */
  ia: ResumoIA | null;
  carregando: boolean;
  iaCarregando: boolean;
}
const VAZIA: NotaDoAlvo = {resumo: null, ia: null, carregando: true, iaCarregando: true};

/** `id` vazio: ainda não se sabe o alvo (o cardápio não chegou), não busca nada. */
export function useNota(alvo: AlvoTipo, id: string): NotaDoAlvo {
  const [nota, setNota] = useState<NotaDoAlvo>(VAZIA);
  useEffect(() => {
    let vivo = true;
    setNota(VAZIA);
    if (!id) return;
    const juntar = (parte: Partial<NotaDoAlvo>) => { if (vivo) setNota((n) => ({...n, ...parte})); };
    void resumoDe(alvo, id).catch(() => null).then((r) => juntar({resumo: r && r.total > 0 && r.nota !== null ? {...r, nota: r.nota} : null, carregando: false}));
    void resumoIA(alvo, id).then((r) => juntar({ia: r && (r.frase || r.pontos.length) ? r : null, iaCarregando: false}));
    return () => { vivo = false; };
  }, [alvo, id]);
  return nota;
}

export const textoAvaliacoes = (n: number) => `${n} ${n === 1 ? 'avaliação' : 'avaliações'}`;
const textoComentarios = (n: number) => `${n} ${n === 1 ? 'comentário' : 'comentários'}`;

/** "18 avaliações de…" · "3 comentários de…" · ou o texto de quando não há nada. */
export function legendaDaNota({resumo, ia}: NotaDoAlvo, de: string, vazio = ''): string {
  return resumo ? `${textoAvaliacoes(resumo.total)} ${de}` : ia ? `${textoComentarios(ia.base.comentarios)} ${de}` : vazio;
}
