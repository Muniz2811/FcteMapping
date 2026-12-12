/* Modo protótipo: as telas do Figma que ainda não têm backend (grade, eventos, avaliações,
   perfil, notificações, disciplina, próxima aula) usam dados de exemplo (dados.ts).
   No site público elas não aparecem, para ninguém ler dado inventado como real.
   Liga com ?prototipo=1 (fica guardado neste aparelho)
   e desliga com ?prototipo=0. */
import {CHAVES, gravarTexto, lerTexto} from '../shared/armazem.ts';

export const PROTOTIPO = (() => {
  const q = new URLSearchParams(location.search).get('prototipo');
  if (q === '1') gravarTexto(CHAVES.prototipo, '1');
  if (q === '0') { gravarTexto(CHAVES.prototipo, null); return false; }
  return q === '1' || lerTexto(CHAVES.prototipo) === '1';
})();

export function desligarPrototipo(): void {
  gravarTexto(CHAVES.prototipo, null);
  location.search = '?prototipo=0';
}
