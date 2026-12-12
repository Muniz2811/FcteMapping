/* O tema escolhido (automático, claro ou escuro) e a troca em círculo a partir do toque. Usado no começo e
   em Perfil > Configurações. */
import {useEffect, useState} from 'react';
import {flushSync} from 'react-dom';
import {definirTema, ouvirTema, preferenciaDeTema} from '../shared/tema.ts';
import {trocarTemaDe} from './tema-transicao.ts';

export const TEMAS = [
  {id: 'auto', nome: 'Automático', texto: 'Igual ao celular'},
  {id: 'claro', nome: 'Claro', texto: 'Papel creme'},
  {id: 'escuro', nome: 'Escuro', texto: 'Azul profundo'},
] as const;

export const nomeDoTema = (id: string): string => TEMAS.find((t) => t.id === id)?.nome ?? 'Automático';

export function useTema(): [string, (p: string, el: Element | null, depois?: () => void) => void] {
  const [pref, setPref] = useState(preferenciaDeTema);
  useEffect(() => ouvirTema(setPref), []);
  const mudar = (p: string, el: Element | null, depois?: () => void) => {
    trocarTemaDe(el, () => { definirTema(p); flushSync(() => { setPref(p); depois?.(); }); });
  };
  return [pref, mudar];
}
