/* Folha (painel de baixo): alturas, arrastar (alça e conteúdo), troca de vista e o aviso curto. */
import {alturaDoConteudo, alturaFolhaInicio} from '../../shared/folha-inicio.ts';
import {ouvir} from '../../shared/eventos.ts';
import {arrastarNaVertical, rolagemNoTopo} from '../../shared/arraste.ts';
import {$, LARGO, VISTAS, type Vista} from './comum.ts';
import type {Nav} from './estado.ts';

export function instalarFolha(nav: Nav): void {
  const {mapa} = nav;
  let historico: Vista[] = [];
  // Recolhida, a folha mostra o início inteiro (Figma 39:1013: próxima aula, dica, botão e os
  // cartões do dia), até 55% da tela; o resto rola.
  const alturaInicio = () => alturaFolhaInicio(120);
  type Altura = 'mini' | 'baixo' | 'meio' | 'alto';
  // mini: só a alça aparece e o mapa fica livre (arrastando para baixo ou tocando na alça).
  const ALTURA_PX: Record<Altura, () => number> = {mini: () => 52, baixo: () => alturaInicio(), meio: () => innerHeight * .5, alto: () => innerHeight - 170};
  function altura(nome: Altura) {
    const painel = $('painel');
    // (08/12) Recolher a folha com a ficha de prédio/sala aberta deixava a folha vazia e o seletor
    // de andares sozinho em cima do mapa: recolher fecha a ficha (volta ao início).
    if (nome === 'mini' && !$('v-detalhe').hidden && ['predio', 'sala'].includes($('v-detalhe').dataset.tipo || '')) { inicio(); return; }
    painel.dataset.altura = nome;
    painel.style.removeProperty('height');
    if (LARGO.matches) { document.documentElement.style.removeProperty('--folha'); return; }
    document.documentElement.style.setProperty('--folha', `${Math.round(ALTURA_PX[nome]())}px`);
    document.body.classList.toggle('folha-aberta', nome === 'meio' || nome === 'alto');
    document.body.classList.toggle('folha-recolhida', nome === 'mini');
    $('alca').setAttribute('aria-label', nome === 'mini' ? 'Abrir o painel' : 'Recolher o painel');
    $('alca').setAttribute('aria-expanded', String(nome !== 'mini'));
  }

  // Os recados do Milton entram e saem do início: a folha recolhida acompanha a altura.
  // Sem recado nenhum, folha meio aberta no início não mostra nada: desce até a alça. Vale ao
  // voltar de outra tela (ex.: a Grade) e quando o cartão muda de tamanho.
  const ajustarInicio = () => {
    if ($('v-inicio').hidden || document.body.classList.contains('app-tela-aberta') || $('painel').classList.contains('arrastando')) return;
    const alt = $('painel').dataset.altura;
    const vazio = !document.querySelector('#v-inicio .folha-do-dia, #v-inicio .recado-do-guia');
    document.body.classList.toggle('folha-vazia', vazio);
    if (alt === 'baixo' || (vazio && alt === 'meio')) altura('baixo');
  };
  ouvir('folha-inicio-mudou', ajustarInicio);
  addEventListener('popstate', () => setTimeout(ajustarInicio, 60));
  new MutationObserver(() => setTimeout(ajustarInicio, 60)).observe(document.body, {attributes: true, attributeFilter: ['class']});
  {
    const extra = document.getElementById('inicio-extra');
    if (extra && 'ResizeObserver' in window) new ResizeObserver(() => ajustarInicio()).observe(extra);
  }

  // Quem abre a ficha de sala (interiores.ts) muda o data-altura direto: a folha só fica
  // "recolhida" (conteúdo escondido) enquanto estiver mesmo em 'mini'.
  new MutationObserver(() => {
    const mini = $('painel').dataset.altura === 'mini';
    document.body.classList.toggle('folha-recolhida', mini);
    $('alca').setAttribute('aria-expanded', String(!mini));
  }).observe($('painel'), {attributes: true, attributeFilter: ['data-altura']});

  /* Arrastar a folha (shared/arraste.ts): pela alça ou pelo conteúdo, ela segue o dedo e, ao soltar, encaixa
     na altura para onde ia (um puxão conta). Pelo conteúdo, descer só puxa a folha com a rolagem no topo e
     subir só puxa enquanto ela não está toda aberta; no resto o conteúdo rola. Descer até embaixo com a
     ficha de prédio/sala aberta fecha a ficha (altura('mini')). Toque na alça, Enter e espaço: recolhe/volta. */
  {
    const alca = $('alca'), painel = $('painel');
    alca.setAttribute('role', 'button');
    alca.tabIndex = 0;
    alca.removeAttribute('aria-hidden');
    alca.setAttribute('aria-controls', 'painel');
    let h0 = 0;
    const atual = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--folha')) || ALTURA_PX.baixo();
    const alternar = () => altura(painel.dataset.altura === 'mini' ? 'baixo' : 'mini');
    // as alturas em que a folha pode parar: no início todas; numa vista (ficha, rota) o meio é o do conteúdo
    const paradas = (): [Altura, number][] => $('v-inicio').hidden
      ? [['mini', ALTURA_PX.mini()], ['meio', alturaDaFolha()], ['alto', ALTURA_PX.alto()]]
      : (Object.keys(ALTURA_PX) as Altura[]).map((n) => [n, ALTURA_PX[n]()]);
    const PUXAO = .5;   // px/ms: um puxão leva para a próxima parada naquela direção
    arrastarNaVertical(painel, {
      soMouseEm: '#alca',
      pode: (dy, alvo) => {
        if (LARGO.matches || document.body.classList.contains('buscando') || document.body.classList.contains('teclado-aberto')) return false;
        if (alca.contains(alvo)) return true;
        return dy > 0 ? rolagemNoTopo(alvo, painel) : atual() < ALTURA_PX.alto() - 2;
      },
      aoComecar: () => { h0 = atual(); painel.classList.add('arrastando'); },
      aoMover: (dy) => {
        const h = Math.max(ALTURA_PX.mini(), Math.min(ALTURA_PX.alto(), h0 - dy));
        document.documentElement.style.setProperty('--folha', `${Math.round(h)}px`);
      },
      aoSoltar: (dy, v) => {
        painel.classList.remove('arrastando');
        const h = h0 - dy, lista = paradas().sort((x, y) => x[1] - y[1]);
        let alvo = lista.reduce((x, y) => (Math.abs(y[1] - h) < Math.abs(x[1] - h) ? y : x));
        if (v > PUXAO) alvo = [...lista].reverse().find((p) => p[1] < h - 1) ?? lista[0];
        else if (v < -PUXAO) alvo = lista.find((p) => p[1] > h + 1) ?? lista[lista.length - 1];
        altura(alvo[0]);
        if (alvo[0] === 'meio' && $('v-inicio').hidden) requestAnimationFrame(ajustar);
      },
    });
    alca.addEventListener('click', alternar);
    alca.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); alternar(); } });
  }
  // O início ganha conteúdo depois (React: próxima aula, cartões do dia): a folha acompanha.
  new ResizeObserver(() => {
    if ($('painel').dataset.altura === 'baixo' && !$('v-inicio').hidden && !$('painel').classList.contains('arrastando')) altura('baixo');
  }).observe($('v-inicio'));
  /* Meia-tela do tamanho do que mostra (28/11: a da rota sobrava espaço vazio): destino, rota e
     lista ficam na altura do conteúdo, até 62% da tela; o mapa fica com o resto. */
  /* (08/12) Ficha de prédio: no máximo ~44% da tela (o resto rola dentro da folha), para o
     prédio caber inteiro no mapa acima dela. */
  const alturaDaFolha = () => alturaDoConteudo(!$('v-detalhe').hidden && $('v-detalhe').dataset.tipo === 'predio' ? .44 : .62);
  const ajustar = () => {
    const painel = $('painel');
    if (LARGO.matches || painel.dataset.altura !== 'meio' || painel.classList.contains('arrastando') || document.body.classList.contains('buscando')) return;
    document.documentElement.style.setProperty('--folha', `${alturaDaFolha()}px`);
  };
  const vigiaAltura = new ResizeObserver(() => requestAnimationFrame(ajustar));
  for (const v of ['v-detalhe', 'v-rota']) vigiaAltura.observe($(v));
  function mostrar(v: Vista, alt?: 'baixo' | 'meio' | 'alto', empilhar = true) {
    const atual = VISTAS.find((x) => !$(x).hidden);
    if (empilhar && atual && atual !== v && atual !== 'v-lista') historico.push(atual);
    // saiu da ficha do prédio: a prévia da rota sai do mapa (indo para a rota, ela é refeita lá)
    if (v !== 'v-detalhe') nav.apagarPrevia();
    // Direção da entrada (movimento.css): para a frente vem da direita; voltando, da esquerda.
    $('painel').dataset.dir = empilhar && v !== 'v-inicio' ? 'frente' : 'tras';
    for (const x of VISTAS) $(x).hidden = x !== v;
    $('painel').querySelector('.cp-sheet-body')!.scrollTop = 0;
    // Figma 52:2833 (Busca): os resultados viram uma tela própria, com voltar ao lado do campo.
    const buscando = v === 'v-lista' && !LARGO.matches;
    document.body.classList.toggle('buscando', buscando);
    $('busca-voltar').hidden = !buscando;
    if (alt) altura(alt);
    if (alt === 'meio') requestAnimationFrame(ajustar);
    if (buscando) {
      const topo = document.querySelector('.cp-top .cp-search')!.getBoundingClientRect().bottom + 12;
      document.documentElement.style.setProperty('--folha', `${Math.round(innerHeight - topo)}px`);
    }
  }
  function voltarVista() {
    const anterior = historico.pop();
    if (!anterior || anterior === 'v-inicio') { inicio(); return; }
    mostrar(anterior, 'meio', false);
  }
  function inicio() {
    historico = [];
    mapa.destacarPredio(null);
    nav.escolhendo = null;
    mostrar('v-inicio', 'baixo', false);
  }

  /* (08/12) Afastou o mapa bem além do prédio (pinça ou roda) com a ficha aberta: a ficha e o
     seletor de andares saem, em vez de ficarem presos em cima da vista do campus inteiro. */
  {
    let t = 0;
    const conferir = () => {
      clearTimeout(t);
      t = window.setTimeout(() => {
        if ($('v-detalhe').hidden || $('v-detalhe').dataset.tipo !== 'predio' || document.body.classList.contains('interior-aberto')) return;
        if (mapa.zoom() < 16.4) inicio();
      }, 450);
    };
    mapa.canvas.addEventListener('wheel', conferir, {passive: true});
    mapa.canvas.addEventListener('pointerup', conferir);
    mapa.canvas.addEventListener('touchend', conferir, {passive: true});
  }

  function aviso(texto: string, ms = 3500) {
    const el = $('aviso');
    el.textContent = texto;
    el.hidden = false;
    clearTimeout(Number(el.dataset.t));
    el.dataset.t = String(setTimeout(() => { el.hidden = true; }, ms));
  }

  Object.assign(nav, {altura, mostrar, voltarVista, inicio, aviso, alturaDaFolha});
}
