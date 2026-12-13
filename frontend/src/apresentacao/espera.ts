/* Tela de espera da apresentação: o logo do Kampi troca a cor base pelas cores dos módulos (a cor nova se abre em
   círculo, como a troca de tema do app) e os adesivos da marca vão sendo desenhados em pontos sorteados da
   tela (adesivos.ts). */
import {criarDesenhista} from './adesivos.ts';

const CORES_LOGO = ['--pal-azul-450', '--pal-terracota-350', '--pal-turquesa-375', '--pal-marrom-475', '--pal-lilas-450', '--pal-verde-375'];

export function telaDeEspera(espera: HTMLElement, aoSair: () => void): {ativa: boolean; sair(): void; voltar(animar?: boolean): void} {
  const logo = espera.querySelector('svg') as SVGSVGElement;
  const camada = espera.querySelector('.ap-espera-anel') as HTMLElement;
  const raiz = document.documentElement;
  const tracos = [...logo.querySelectorAll('path')].map((p) => ({p, n: p.getTotalLength()})).filter((t) => t.n > 200);
  const tempoTema = parseFloat(getComputedStyle(raiz).getPropertyValue('--app-root-root-anima')) * 1000 || 650;
  const ciclo = parseFloat(getComputedStyle(raiz).getPropertyValue('--ap-espera-ciclo')) * 1000 || 7000;
  const estado = {ativa: false, sair, voltar};
  espera.hidden = true;
  let desenhista: ReturnType<typeof criarDesenhista> | null = null;

  function desenhar() {
    // Um ponto qualquer da tela, fora do logo.
    const caixa = logo.getBoundingClientRect();
    let x = 0, y = 0;
    for (let k = 0; k < 12; k++) {
      x = Math.random() * innerWidth; y = Math.random() * innerHeight;
      if (x < caixa.left - 40 || x > caixa.right + 40 || y < caixa.top - 40 || y > caixa.bottom + 40) break;
    }
    desenhista?.desenhar(x, y, {fundo: getComputedStyle(espera).backgroundColor});
  }

  // A cor nova do logo se abre num círculo a partir de um ponto do contorno (curva da troca de tema, app.css).
  let cor = 0;
  function trocarCor() {
    cor = (cor + 1) % CORES_LOGO.length;
    const nova = `var(${CORES_LOGO[cor]})`;
    const copia = logo.cloneNode(true) as SVGSVGElement;
    copia.style.color = nova;
    logo.after(copia);
    const t = tracos[Math.floor(Math.random() * tracos.length)];
    const q = t.p.getPointAtLength(Math.random() * t.n).matrixTransform(t.p.getScreenCTM()!);
    const caixa = logo.getBoundingClientRect(), x = q.x - caixa.left, y = q.y - caixa.top;
    const r = Math.hypot(Math.max(x, caixa.width - x), Math.max(y, caixa.height - y));
    copia.animate([{clipPath: `circle(0 at ${x}px ${y}px)`}, {clipPath: `circle(${r}px at ${x}px ${y}px)`}], {duration: tempoTema * 3, easing: 'cubic-bezier(.45,0,.2,1)'})
      .finished.then(() => { logo.style.color = nova; copia.remove(); });
  }

  let relogios: number[] = [];
  const curva = 'cubic-bezier(.45,0,.2,1)';

  /** Mostra a espera (na abertura, ou ao voltar ao começo com ↑). */
  function voltar(animar = true) {
    if (estado.ativa) return;
    estado.ativa = true;
    desenhista ??= criarDesenhista(camada);
    espera.hidden = false;
    document.body.classList.add('esperando');
    // Ao abrir a página ela já está inteira (abrir em círculo mostrava o slide por baixo: piscava); só a
    // volta com ↑ abre em círculo.
    if (animar) espera.animate([{clipPath: 'circle(0% at 50% 50%)'}, {clipPath: 'circle(150% at 50% 50%)'}], {duration: tempoTema * 1.6, easing: curva});
    relogios = [window.setInterval(desenhar, 900), window.setInterval(trocarCor, ciclo)];
    for (let k = 0; k < 4; k++) window.setTimeout(desenhar, k * 250);
  }

  function sair() {
    if (!estado.ativa) return;
    estado.ativa = false;
    relogios.forEach(clearInterval);
    document.body.classList.remove('esperando');
    espera.animate([{clipPath: 'circle(150% at 50% 50%)'}, {clipPath: 'circle(0% at 50% 50%)'}], {duration: tempoTema * 1.6, easing: curva})
      .finished.then(() => { if (estado.ativa) return; espera.hidden = true; camada.querySelectorAll('.ap-adesivo-desenhado').forEach((el) => el.remove()); });
    aoSair();
  }

  if (!location.hash || location.hash === '#0') voltar(false);
  return estado;
}
