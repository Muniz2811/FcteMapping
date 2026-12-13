/* Ícones do app (os mesmos do Figma usados nas abas, nas configurações e na barra do mapa) no título do cartão
   de cada capítulo. As etiquetas 3D ficam só com texto: com ícone elas cresciam e se atropelavam. */
import {imgFigma} from '../ui/figma-urls.ts';

/** Ícone de cada capítulo, no título do cartão. */
const DO_CAPITULO: Record<number, string> = {
  1: 'destaques/local', 2: 'abas/mapa-ativo', 3: 'destaques/ia', 4: 'sistema/configuracoes', 5: 'acoes/camera',
  6: 'abas/ru-ativo', 7: 'acoes/passo-a-passo', 8: 'sistema/avisos', 9: 'acoes/estrela-cheia',
};
export const iconeDoCapitulo = (cap: number): string => (DO_CAPITULO[cap] ? imgFigma(DO_CAPITULO[cap], 28) : '');
