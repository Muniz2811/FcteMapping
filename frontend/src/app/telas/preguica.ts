/* (11/12) Tela carregada sob demanda que pode ser baixada antes (preCarregar). Com o arquivo já
   baixado, o React.lazy resolve na hora (o "then" responde no mesmo instante) e a troca de tela
   não passa pelo quadro vazio do Suspense: a transição vai direto de uma tela para a outra. */
import {lazy, type ComponentType} from 'react';

type Tela = ComponentType<{tela: string}>;

export function telaPreguicosa<K extends string>(f: () => Promise<Record<K, Tela>>, nome: K) {
  let pronto: Tela | null = null;
  let baixando: Promise<Tela> | null = null;
  const baixar = () => (baixando ??= f().then((m) => (pronto = m[nome])));
  const Componente = lazy(() => (pronto
    ? {then: (ok: (m: {default: Tela}) => void) => ok({default: pronto!})} as unknown as Promise<{default: Tela}>
    : baixar().then((t) => ({default: t}))));
  return Object.assign(Componente, {preCarregar: () => { void baixar(); }});
}

/** O pacotinho vem logo depois da escolha do campus (Comeco.tsx), que o baixa antes. */
export const Pacotinho = telaPreguicosa(() => import('./pacotinho/index.tsx'), 'Pacotinho');
