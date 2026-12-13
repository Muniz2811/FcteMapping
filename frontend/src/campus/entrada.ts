/* Entrada do app (12/12): enquanto o mapa 3D carrega, a folha do início sobe quase até o topo com o
   resumo do dia (próxima aula, sua semana…) e a logo fica pequena na faixa de cima. Com o mapa pronto
   (mapa3d/main.ts chama terminarEntrada), a folha desce com mola até a altura de sempre, a logo some e os
   prédios sobem do chão (cena.ts, subirPredios). Sem resumo para mostrar, ou com uma tela do app por
   cima, fica a abertura de sempre (só a logo). */
import {ouvir} from '../shared/eventos.ts';
import '../styles/entrada.css';

const raiz = document.documentElement;
const temResumo = () => !!document.querySelector('#v-inicio .folha-do-dia');
const naIntro = () => /^\?tela=boas-vindas/.test(location.search) || !!document.querySelector('.bv-intro');

export function prepararEntrada(): void {
  const painel = document.getElementById('painel');
  if (!painel) return;
  const obs = new MutationObserver(() => ver());
  const pararDeOuvir = ouvir('folha-inicio-mudou', () => ver());
  function parar() { obs.disconnect(); pararDeOuvir(); }
  function ver() {
    if (raiz.classList.contains('mapa-pronto')) { parar(); return; }
    if (document.body.hasAttribute('data-mapa-encoberto') || naIntro() || !temResumo()) return;
    raiz.classList.add('entrada-folha');
    parar();
  }
  obs.observe(painel, {childList: true, subtree: true});
  ver();
}

/** O mapa ficou pronto: a folha desce. Devolve se a entrada com a folha estava acontecendo. */
export function terminarEntrada(): boolean {
  if (!raiz.classList.contains('entrada-folha')) return false;
  raiz.classList.replace('entrada-folha', 'entrada-descendo');
  // a classe sai quando a descida termina: a duração vem do token (--entrada-dura), com folga para a mola
  const dura = parseFloat(getComputedStyle(raiz).getPropertyValue('--entrada-dura')) * 1000 || 1600;
  setTimeout(() => raiz.classList.remove('entrada-descendo'), dura + 500);
  return true;
}
