/* A tela de carregamento (#abertura, index.html) É a primeira tela: a logo e os adesivos ficam onde estão e o
   "Começar" aparece por cima quando o app está pronto. Ao seguir ela some; voltando ao início, ela volta. */
import {useEffect, useState} from 'react';

const sorteio = (n: number) => `${Math.round((Math.random() * 2 - 1) * n)}px`;

/** Devolve quantos ms esperar até o botão entrar (a logo montada e o último adesivo assentado). */
export function useAberturaDoApp(saindo: boolean): number {
  const [atraso] = useState(() => Math.max(500, 2000 - performance.now()));
  useEffect(() => { document.getElementById('abertura')?.classList.toggle('saindo', saindo); }, [saindo]);
  useEffect(() => {
    const ab = document.getElementById('abertura');
    // um caminho de flutuar diferente para cada adesivo, sorteado a cada abertura (styles/abertura.css)
    ab?.querySelectorAll<HTMLElement>('.ab-ad').forEach((el) => {
      for (const k of ['f1', 'f2', 'f3']) { el.style.setProperty(`--${k}x`, sorteio(26)); el.style.setProperty(`--${k}y`, sorteio(30)); }
      el.style.setProperty('--fr', `${Math.round(4 + Math.random() * 12)}deg`);
      el.style.setProperty('--fd', `${(7 + Math.random() * 6).toFixed(1)}s`);
      el.style.setProperty('--fa', `${(-Math.random() * 2).toFixed(1)}s`);
    });
    const t = setTimeout(() => ab?.classList.add('ab--pronta'), atraso);
    return () => clearTimeout(t);
  }, [atraso]);
  return atraso;
}
