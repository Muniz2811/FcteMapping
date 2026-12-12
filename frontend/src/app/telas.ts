/* Registro das telas: uma linha por tela, com a rota (?tela=), a aba que a tinge e como carregar. Tela nova
   entra só aqui (e no arquivo dela). As telas baixam quando são abertas.
   `aba` e `semBarra` aceitam função quando dependem da sub-rota ("avaliar/almoco" é do RU). */
import {lazy, type ComponentType} from 'react';
import type {Aba} from './navegacao.ts';
import {PROTOTIPO} from './prototipo.ts';
import {Notificacoes} from './telas/Estados.tsx';
import {Pacotinho} from './telas/preguica.ts';

export type Componente = ComponentType<{tela: string}>;
interface Tela {
  aba: Aba | ((tela: string) => Aba);
  componente: Componente;
  /** Ocupa a tela toda, sem a barra de abas (entrevista, câmera, abertura). */
  semBarra?: boolean | RegExp;
}

const sobDemanda = <K extends string>(f: () => Promise<Record<K, Componente>>, nome: K): Componente => lazy(() => f().then((m) => ({default: m[nome] as Componente})));

const Avaliacoes = sobDemanda(() => import('./telas/Avaliacoes.tsx'), 'Avaliacoes');
const AvaliarAgora = sobDemanda(() => import('./telas/AvaliarAgora.tsx'), 'AvaliarAgora');

/** A avaliação rápida, na folha por cima do mapa; o resto de "avaliar" é tela inteira. */
const ehAvaliarAgora = (tela: string) => /^avaliar\/(almoco|jantar|cafe|evento\/|disciplina\/|aula\/|lugar\/)/.test(tela);

const TELAS: Record<string, Tela> = {
  ru: {aba: 'ru', componente: sobDemanda(() => import('./telas/ru/index.tsx'), 'Ru'), semBarra: /^ru\/entrevista/},
  milton: {aba: 'milton', componente: sobDemanda(() => import('./telas/MiltonTela.tsx'), 'MiltonTela'), semBarra: /^milton\/ouvindo/},
  eventos: {aba: 'eventos', componente: sobDemanda(() => import('./telas/eventos/index.tsx'), 'Eventos'), semBarra: /^eventos\/(interesses|cartaz|confere)/},
  perfil: {aba: 'perfil', componente: sobDemanda(() => import('./telas/perfil/index.tsx'), 'Perfil')},
  fluxo: {aba: 'perfil', componente: sobDemanda(() => import('./telas/Fluxo.tsx'), 'Fluxo')},
  equipe: {aba: 'perfil', componente: sobDemanda(() => import('./telas/Equipe.tsx'), 'Equipe')},
  avisos: {aba: 'perfil', componente: Notificacoes, semBarra: true},
  grade: {aba: 'mapa', componente: sobDemanda(() => import('./telas/Grade.tsx'), 'Grade'), semBarra: true},
  sala: {aba: 'mapa', componente: sobDemanda(() => import('./telas/Sala.tsx'), 'Sala')},
  disciplina: {aba: 'mapa', componente: sobDemanda(() => import('./telas/Disciplina.tsx'), 'Disciplina'), semBarra: true},
  local: {aba: 'mapa', componente: Avaliacoes, semBarra: true},
  avaliar: {
    aba: (t) => (/^avaliar\/(almoco|jantar|cafe)$/.test(t) ? 'ru' : /^avaliar\/evento\//.test(t) ? 'eventos' : 'mapa'),
    componente: Avaliacoes, semBarra: true,
  },
  'boas-vindas': {aba: 'mapa', componente: sobDemanda(() => import('./telas/Abertura.tsx'), 'Abertura'), semBarra: true},
  pacotinho: {aba: 'mapa', componente: Pacotinho, semBarra: true},
  // a vitrine do kit (?tela=dev/componentes)
  ...(PROTOTIPO ? {dev: {aba: 'mapa', componente: sobDemanda(() => import('./telas/Vitrine.tsx'), 'Vitrine'), semBarra: true} satisfies Tela} : {}),
};

/** O que mostrar em `?tela=`. Sem tela (ou rota desconhecida) é o mapa. */
export function telaDe(tela: string): {aba: Aba; componente: Componente | null; semBarra: boolean} {
  const t = TELAS[tela.split('/')[0]];
  if (!t) return {aba: 'mapa', componente: null, semBarra: false};
  return {
    aba: typeof t.aba === 'function' ? t.aba(tela) : t.aba,
    componente: ehAvaliarAgora(tela) ? AvaliarAgora : t.componente,
    semBarra: t.semBarra instanceof RegExp ? t.semBarra.test(tela) : Boolean(t.semBarra),
  };
}
