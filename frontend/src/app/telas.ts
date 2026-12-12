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
  /** Sub-rotas que são só uma folha: a tela fica transparente e o mapa continua à vista e tocável. */
  folha?: RegExp;
}

const sobDemanda = <K extends string>(f: () => Promise<Record<K, Componente>>, nome: K): Componente => lazy(() => f().then((m) => ({default: m[nome] as Componente})));

const Avaliacoes = sobDemanda(() => import('./telas/avaliacoes/index.tsx'), 'Avaliacoes');

const TELAS: Record<string, Tela> = {
  ru: {aba: 'ru', componente: sobDemanda(() => import('./telas/ru/index.tsx'), 'Ru'), semBarra: /^ru\/entrevista/},
  milton: {aba: 'milton', componente: sobDemanda(() => import('./telas/milton/index.tsx'), 'Milton'), semBarra: /^milton\/ouvindo/},
  eventos: {aba: 'eventos', componente: sobDemanda(() => import('./telas/eventos/index.tsx'), 'Eventos'), semBarra: /^eventos\/(interesses|cartaz|confere)/},
  perfil: {aba: 'perfil', componente: sobDemanda(() => import('./telas/perfil/index.tsx'), 'Perfil')},
  fluxo: {aba: 'perfil', componente: sobDemanda(() => import('./telas/fluxo/index.tsx'), 'Fluxo')},
  equipe: {aba: 'perfil', componente: sobDemanda(() => import('./telas/Equipe.tsx'), 'Equipe')},
  avisos: {aba: 'perfil', componente: Notificacoes, semBarra: true},
  grade: {aba: 'mapa', componente: sobDemanda(() => import('./telas/grade/index.tsx'), 'Grade'), semBarra: true},
  sala: {aba: 'mapa', componente: sobDemanda(() => import('./telas/sala/index.tsx'), 'Sala')},
  disciplina: {aba: 'mapa', componente: sobDemanda(() => import('./telas/disciplina/index.tsx'), 'Disciplina'), semBarra: true},
  local: {aba: 'mapa', componente: Avaliacoes, semBarra: true},
  avaliar: {
    aba: (t) => (/^avaliar\/(almoco|jantar|cafe)$/.test(t) ? 'ru' : /^avaliar\/evento\//.test(t) ? 'eventos' : 'mapa'),
    componente: Avaliacoes, semBarra: true, folha: /^avaliar\/(almoco|jantar|cafe|evento\/|disciplina\/|aula\/|lugar\/)/,
  },
  'boas-vindas': {aba: 'mapa', componente: sobDemanda(() => import('./telas/comeco/index.tsx'), 'Abertura'), semBarra: true},
  pacotinho: {aba: 'mapa', componente: Pacotinho, semBarra: true},
  // a vitrine do kit (?tela=dev/componentes)
  ...(PROTOTIPO ? {dev: {aba: 'mapa', componente: sobDemanda(() => import('./telas/Vitrine.tsx'), 'Vitrine'), semBarra: true} satisfies Tela} : {}),
};

/** O que mostrar em `?tela=`. Sem tela (ou rota desconhecida) é o mapa. */
export function telaDe(tela: string): {aba: Aba; componente: Componente | null; semBarra: boolean; folha: boolean} {
  const t = TELAS[tela.split('/')[0]];
  if (!t) return {aba: 'mapa', componente: null, semBarra: false, folha: false};
  return {
    aba: typeof t.aba === 'function' ? t.aba(tela) : t.aba,
    componente: t.componente,
    folha: Boolean(t.folha?.test(tela)),
    semBarra: t.semBarra instanceof RegExp ? t.semBarra.test(tela) : Boolean(t.semBarra),
  };
}
