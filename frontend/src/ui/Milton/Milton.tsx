import {useEffect, useRef} from 'react';
import {ICONE_PET_MAX, montarPet, petDoGuia, urlIconePet, type PetMontado} from '../../pets/mascote.ts';
import {petPorId, type PetId} from '../../pets/index.ts';
import {CHAVES} from '../../shared/armazem.ts';
import {useGuardado} from '../../app/useGuardado.ts';

/* ---------- Milton (o guia) ---------- */

/* O guia do app: o pet escolhido no pacotinho (pets/mascote.ts), animado, olhando para o dedo.
   O robô antigo saiu (02/12). Antes da escolha aparece o Milton (a baratinha), ou `petAntes` (a introdução mostra
   um bicho por passo, como prévia do pacotinho). Menor que 36 px, fica parado. `global`: recebe o
   humor e os gestos do app inteiro (milton-humor, milton-gesto). O nome Milton ficou no código. */
/* (11/12) Onde a logo aparece. Pequeno (até 48 px), o guia vira o ícone da logo (o capelo da IA). Ela
   marca só o que a IA faz de verdade: a caixa de pergunta, a resposta, o recado que ela puxa sozinha,
   o resumo de avaliações e a leitura de foto. Esses lugares passam `ia`. Sem `ia`, o ícone pequeno
   não aparece: cabeçalho de tela, lista vazia, erro e nota tinham a logo só de enfeite, e ela
   perdia o sentido. Grande (> 48 px), é o pet animado, como antes. */
export function Milton({tamanho = 40, humor = 'neutro', seguir = true, rotulo = '', className = '', global = false, gesto, petAntes, ia = false}:
  {tamanho?: number; humor?: string; seguir?: boolean; rotulo?: string; className?: string; corpo?: boolean; global?: boolean; gesto?: string; petAntes?: PetId; ia?: boolean}) {
  const el = useRef<HTMLSpanElement>(null);
  const vivo = useRef<PetMontado | null>(null);
  const [pet] = useGuardado<string | null>(CHAVES.pet, null);
  const id = petPorId(pet)?.id ?? petAntes;
  useEffect(() => {
    if (!el.current || tamanho <= ICONE_PET_MAX) return;
    const alvo = el.current;
    vivo.current = montarPet(alvo, {humor, global, interativo: seguir, parado: tamanho < 36, ...(id ? {id} : {})});
    return () => { vivo.current?.destruir(); vivo.current = null; alvo.replaceChildren(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seguir, global, id]);
  useEffect(() => { vivo.current?.humor(humor); }, [humor]);
  useEffect(() => { if (gesto) vivo.current?.gesto(gesto); }, [gesto]);
  if (tamanho <= ICONE_PET_MAX) {
    // (12/12) pequeno = ícone do pet de capelo, não o bicho animado
    if (!ia) return null;
    return <span className={`milton milton--icone ${className}`} style={{width: tamanho, height: tamanho}} role={rotulo ? 'img' : undefined} aria-label={rotulo || undefined} aria-hidden={rotulo ? undefined : true}>
      <img src={urlIconePet(id ?? petDoGuia())} width={tamanho} height={tamanho} alt="" draggable={false} />
    </span>;
  }
  return <span ref={el} className={`milton ${tamanho >= 44 ? 'milton--grande' : ''} ${className}`} style={{width: tamanho, height: tamanho}} role={rotulo ? 'img' : undefined} aria-label={rotulo || undefined} aria-hidden={rotulo ? undefined : true} />;
}
