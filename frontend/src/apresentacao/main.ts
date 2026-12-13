/* Apresentação do Grupo 04 dentro do próprio app, no estilo do banner do Kampi: cada capítulo é um cartaz
   de cor sólida com o título gigante atrás das peças 3D (no visual 2.5D do mapa); a cor troca numa onda que
   cresce do 3D e a câmera voa entre as estações.
   Teclas: → / espaço / PageDown avançam, ← volta, 1–9 pulam de capítulo, F tela cheia,
   ↑ volta ao começo (com a tela de espera), ↓ vai ao fim; na demonstração → avança o tour (acelera o passo
   em curso ou vai ao próximo) e Shift+→ sai dela. */
import '../styles/tokens/index.css';
import '../styles/base.css';
import '../ui/milton.css';
import '../styles/apresentacao.css';
import * as THREE from 'three';
import {Palco, rotulo} from './palco.ts';
import {cenaArquitetura, cenaCampus, cenaDemo, cenaIA, cenaProblema, cenaRumo, tomada, type Estacao} from './cenas.ts';
import {CAP_FIM, CARTAZ, ROTEIRO, type Passo} from './roteiro.ts';
import {criarTour} from './tour.ts';
import {esc} from '../shared/texto.ts';
import {telaDeEspera} from './espera.ts';
import {criarDesenhista} from './adesivos.ts';
import {iconeDoCapitulo} from './icones.ts';
import {montarQr} from './qr.ts';
import {montarPet} from '../pets/mascote.ts';
import {CSS2DObject} from 'three/examples/jsm/renderers/CSS2DRenderer.js';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;

const palco = new Palco($('#palco'));
// Estações num anel em volta do campus: a névoa esconde as vizinhas.
const RAIO = 230;
const centroDe = (k: number) => k === 0 ? new THREE.Vector3() : new THREE.Vector3(Math.sin((k - 1) / 5 * Math.PI * 2 + .5) * RAIO, 0, Math.cos((k - 1) / 5 * Math.PI * 2 + .5) * RAIO);

const campus = await cenaCampus(palco);
const estacoes: Estacao[] = [
  campus,
  cenaProblema(palco, centroDe(1)),
  cenaIA(palco, centroDe(2)),
  cenaArquitetura(palco, centroDe(3)),
  cenaDemo(palco, centroDe(4)),
  cenaRumo(palco, centroDe(5)),
];

// Mascotes passeando pelo campus da capa.
for (const [id, x, z] of [['capi', -22, 26], ['bia', 30, 14], ['guara', 4, 40]] as const) {
  const el = document.createElement('div');
  el.className = 'ap-pet-campus';
  const r = rotulo('', 'r3d-pet'); r.element.append(el); r.position.set(x, 1, z); campus.grupo.add(r);
  montarPet(el, {id, interativo: false});
}

// Etiquetas só perto do foco da câmera: o CSS2D não sofre com a névoa e poluiria a tela.
const etiquetas: CSS2DObject[] = [];
palco.cena.traverse((o) => { if (o instanceof CSS2DObject) etiquetas.push(o); });
const tmp = new THREE.Vector3();
let raioFoco = 46, quadro = 0;
type Caixa = {left: number; right: number; top: number; bottom: number};
const cruza = (a: Caixa, b: Caixa, f = 4) => a.left < b.right + f && b.left < a.right + f && a.top < b.bottom + f && b.top < a.bottom + f;
palco.aoQuadro(() => {
  for (const e of etiquetas) {
    e.getWorldPosition(tmp);
    const d = Math.hypot(tmp.x - palco.olhar.x, (tmp.z - palco.olhar.z) * 1.6);
    const o = Math.max(0, Math.min(1, (raioFoco + 10 - d) / 10));
    const el = e.element;
    if (el.dataset.o !== o.toFixed(2)) { el.dataset.o = o.toFixed(2); el.style.opacity = String(o); el.style.pointerEvents = 'none'; }
  }
  // Durante o voo da câmera as etiquetas somem (antes elas pulavam e piscavam a cada quadro).
  document.body.classList.toggle('ap-voando', palco.voando);
  if (palco.voando) { for (const e of etiquetas) { e.element.style.translate = ''; e.element.classList.remove('r3d-sem-lugar'); } return; }
  // Parada a câmera: nada de texto por cima de texto. A etiqueta que encosta no título, no cartão, no QR ou
  // numa etiqueta já posta é empurrada para cima ou para baixo até achar lugar; some só se não houver
  // nenhum. Fica no lugar escolhido enquanto ele estiver livre, para não ficar trocando (de 4 em 4 quadros).
  if (++quadro % 4) return;
  const ocupado: Caixa[] = [];
  const faixa = document.createRange();
  for (const s of document.querySelectorAll<HTMLElement>('.ap-qr, .ap-titulao span, .ap-cartao.visivel .ap-cartao-folha, .ap-cartao.visivel .ap-selo, .ap-capa.visivel > *')) {
    // No título, só onde há letra (a linha é um bloco da largura da maior).
    if (s.parentElement === titulao) faixa.selectNodeContents(s);
    const r = (s.parentElement === titulao ? faixa : s).getBoundingClientRect();
    if (r.width) ocupado.push(r);
  }
  const daTela = ocupado.length;   // até aqui, a interface; depois, as etiquetas já postas
  for (const e of etiquetas) {
    const el = e.element;
    // Etiqueta apagada (fora do passo) não ocupa lugar: antes ela, invisível, expulsava as que estão à vista.
    if (!e.visible || el.dataset.o === '0.00' || !el.isConnected || el.classList.contains('r3d-apagado')) { el.classList.remove('r3d-sem-lugar'); el.style.translate = ''; continue; }
    const atual = Number(el.dataset.dy || 0);
    const r = el.getBoundingClientRect();
    if (!r.width) continue;
    const base = new DOMRect(r.left, r.top - (el.style.translate ? atual : 0), r.width, r.height);
    // O objeto dela está atrás do cartão ou do título: esconde (empurrada, ela flutuaria longe dele).
    if (ocupado.slice(0, daTela).some((o) => cruza(base, o))) { el.classList.add('r3d-sem-lugar'); el.style.translate = ''; continue; }
    const passo = r.height + 6;
    const livre = (dy: number) => {
      const c = new DOMRect(base.left, base.top + dy, base.width, base.height);
      return c.top > 4 && c.bottom < innerHeight - 4 && c.left > 4 && c.right < innerWidth - 4 && !ocupado.some((o) => cruza(c, o));
    };
    // No lugar dela, se der; senão um degrau acima ou abaixo (mantém o já escolhido); mais longe, ela se
    // soltaria do objeto: aí some.
    const opcoes = [0, atual, -passo, passo];
    const dy = opcoes.find(livre);
    el.classList.toggle('r3d-sem-lugar', dy === undefined);
    if (dy === undefined) continue;
    el.dataset.dy = String(dy);
    el.style.translate = dy ? `0 ${dy}px` : '';
    ocupado.push(new DOMRect(base.left, base.top + dy, base.width, base.height));
  }
});

/* ---------------- interface por cima do 3D ---------------- */


const cartao = $('.ap-cartao'), capa = $('.ap-capa'), demoEl = $('.demo');

/* ---------------- cartaz: cor de fundo, faixa em onda e título gigante ---------------- */
const raiz = document.documentElement, fundoCor = $('.ap-fundo-cor'), titulao = $('.ap-titulao');
const desenhista = criarDesenhista($('.ap-adesivos'));
let capCartaz = -1;
function trocarCartaz(cap: number, imediato: boolean) {
  if (cap === capCartaz) return;
  const antes = capCartaz;
  capCartaz = cap;
  const c = CARTAZ[cap];
  raiz.style.setProperty('--ap-tinta', `var(${c.tinta})`);
  raiz.style.setProperty('--ap-fundo', `var(${c.fundo})`);
  raiz.style.setProperty('--ap-destaque', `var(${c.destaque})`);
  raiz.style.setProperty('--ap-base', `var(${c.base ?? c.fundo})`);
  document.body.classList.toggle('com-base', Boolean(c.base));
  // A cor nova cresce numa onda a partir do lado do 3D e vira o fundo.
  const nova = `var(${c.fundo})`;
  if (imediato || antes < 0) fundoCor.style.background = nova;
  else {
    const onda = document.createElement('div');
    onda.className = 'ap-fundo-onda';
    onda.style.background = nova;
    fundoCor.after(onda);
    onda.animate([{clipPath: 'circle(0% at 72% 58%)'}, {clipPath: 'circle(150% at 72% 58%)'}], {duration: 1000, easing: 'cubic-bezier(.45,0,.2,1)'})
      .finished.then(() => { fundoCor.style.background = nova; onda.remove(); });
  }
  // Título: as linhas velhas saem para cima e as novas sobem, uma depois da outra.
  const l1 = titulao.querySelector('.l1') as HTMLElement, l2 = titulao.querySelector('.l2') as HTMLElement;
  const entrar = () => {
    l1.textContent = c.l1; l2.textContent = c.l2;
    titulao.classList.remove('sai'); void titulao.offsetWidth; titulao.classList.add('entra');
  };
  if (imediato) entrar();
  else { titulao.classList.remove('entra'); titulao.classList.add('sai'); window.setTimeout(entrar, 380); }
  // Um adesivo da marca desenhado ao lado do título, enquanto o capítulo dura (some sozinho). Só num lugar
  // livre (fora do título, do cartão e da tela) e com cor que contraste com o fundo do capítulo.
  if (!imediato) window.setTimeout(() => {
    if (capCartaz !== cap) return;
    const lado = parseFloat(getComputedStyle(raiz).getPropertyValue('--ap-espera-adesivo')) * 1.2 || 100;
    const ocupado = [...titulao.querySelectorAll('span')].map((s) => { const r = document.createRange(); r.selectNodeContents(s); return r.getBoundingClientRect(); });
    for (const s of document.querySelectorAll('.ap-cartao.visivel .ap-cartao-folha, .ap-cartao.visivel .ap-selo, .ap-capa.visivel > *')) ocupado.push(s.getBoundingClientRect());
    const livre = (x: number, y: number) => x - lado / 2 > 8 && x + lado / 2 < innerWidth - 8 && y - lado / 2 > 8 && y + lado / 2 < innerHeight - 8 &&
      !ocupado.some((r) => x + lado / 2 > r.left - 12 && x - lado / 2 < r.right + 12 && y + lado / 2 > r.top - 12 && y - lado / 2 < r.bottom + 12);
    const [a, b] = ocupado;
    const lugares: [number, number][] = [
      [a.right + lado * .7, a.top + a.height * .45], [b.right + lado * .7, b.top + b.height * .4],
      [a.right + lado * .7, a.top - lado * .1], [b.right + lado * 1.6, b.top + b.height * .2],
    ];
    const lugar = lugares.find(([x, y]) => livre(x, y));
    if (lugar) desenhista.desenhar(lugar[0], lugar[1], {escala: 1.1, vida: 14000, fundo: getComputedStyle(raiz).getPropertyValue(c.fundo)});
  }, 900);
}
const legenda = $('.demo-legenda p'), legendaN = $('.demo-n'), legendaBarra = $('.demo-barra i');
const tour = criarTour(demoEl, (texto, i, total) => {
  legenda.classList.remove('entra'); void legenda.offsetWidth; legenda.classList.add('entra');
  legenda.textContent = texto;
  legendaN.textContent = i ? `${i} / ${total}` : '';
  legendaBarra.style.width = `${(i / total) * 100}%`;
});

// O celular cabe na altura da janela.
function ajustarCelular() {
  // O celular ocupa a metade direita, sem subir no título (que fica à esquerda).
  const s = Math.min(1, (innerHeight - 70) / 860, (innerWidth * .4) / 410);
  demoEl.style.setProperty('--escala', String(s));
}
addEventListener('resize', ajustarCelular); ajustarCelular();

// O cartão nunca rola: se o texto não cabe na altura, a fonte do corpo desce em passos de 4% (até 64%).
// Antes de diminuir, o cartão se alarga (até 48% da tela); a fonte nunca fica abaixo de 15 px.
function caberNoCartao() {
  const folha = cartao.querySelector('.ap-cartao-folha') as HTMLElement;
  const cabe = () => folha.scrollHeight <= folha.clientHeight + 1;
  cartao.style.width = '';
  folha.style.setProperty('--ap-ajuste', '1');
  for (let l = cartao.offsetWidth; !cabe() && l < innerWidth * .48; l += 24) cartao.style.width = `${l + 24}px`;
  const corpo = parseFloat(getComputedStyle(folha.querySelector('.ap-corpo')!).fontSize) || 20;
  const minimo = Math.max(.6, 15 / corpo);
  for (let s = .96; !cabe() && s >= minimo; s -= .04) folha.style.setProperty('--ap-ajuste', s.toFixed(2));
}
addEventListener('resize', () => caberNoCartao());

// Tela de espera (espera.ts): some na primeira tecla ou clique. O campus já fica pronto por baixo dela:
// subir os prédios só na saída fazia o mapa trocar de cara durante o círculo (uma piscada).
const espera = telaDeEspera($('.ap-espera'), () => undefined);
$('.ap-espera').addEventListener('click', () => espera.sair());

// Escala animada de uma estação (0 = some). O último pedido vence: cada estação guarda o seu.
const escalas = new Map<Estacao, number>();
function escalar(e: Estacao, alvo: number, ms: number, atraso: number) {
  const id = (escalas.get(e) ?? 0) + 1;
  escalas.set(e, id);
  if (alvo > 0 && !e.grupo.visible) { e.grupo.visible = true; e.grupo.scale.setScalar(.001); }
  const de = e.grupo.scale.x, t0 = performance.now() + atraso;
  const passo = (agora: number) => {
    if (escalas.get(e) !== id) return;
    const k = Math.min(1, Math.max(0, (agora - t0) / ms));
    // some acelerando; aparece com uma mola no fim
    const f = alvo > 0 ? (k >= 1 ? 1 : 1 + 2.70158 * (k - 1) ** 3 + 1.70158 * (k - 1) ** 2) : k * k;
    e.grupo.scale.setScalar(Math.max(.001, de + (alvo - de) * f));
    if (k < 1) requestAnimationFrame(passo);
    else if (alvo === 0) { e.grupo.visible = false; e.grupo.scale.setScalar(1); }
  };
  requestAnimationFrame(passo);
}

let atual = -1;
/* Troca de estação: uma cortina na cor do próximo capítulo se abre em círculo por cima de tudo (como a troca
   de tema do app); coberta a tela, a cena troca de uma vez (câmera, título, cartão) e, quando a cortina sai,
   a nova ilha cresce do centro. Dentro da mesma estação a câmera voa normalmente. */
const cortina = $('.ap-cortina');
let emCortina = false, pendente = -1;
function mostrar(i: number, imediato = false) {
  i = Math.max(0, Math.min(ROTEIRO.length - 1, i));
  if (emCortina) { pendente = i; return; }
  if (i === atual) return;
  const antes = atual >= 0 ? ROTEIRO[atual] : null;
  const p = ROTEIRO[i];
  if (imediato || !antes || antes.cena === p.cena) { aplicar(i, imediato); return; }
  emCortina = true; pendente = -1;
  const tempo = (parseFloat(getComputedStyle(raiz).getPropertyValue('--app-root-root-anima')) || .65) * 1000;
  cortina.style.background = `var(${CARTAZ[p.cap].fundo})`;
  cortina.hidden = false;
  cortina.animate([{clipPath: 'circle(0% at 72% 58%)'}, {clipPath: 'circle(150% at 72% 58%)'}], {duration: tempo * 1.3, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'forwards'})
    .finished.then(() => {
      aplicar(i, true);
      const est = estacoes[p.cena];
      est.grupo.scale.setScalar(.001);
      escalar(est, 1, 1100, 120);
      if (p.cena === 0) campus.subir(1);
      return cortina.animate([{opacity: 1}, {opacity: 0}], {duration: tempo, easing: 'ease-out'}).finished;
    })
    .then(() => {
      cortina.getAnimations().forEach((a) => a.cancel());
      cortina.hidden = true;
      emCortina = false;
      if (pendente >= 0 && pendente !== atual) mostrar(pendente);
    });
}

function aplicar(i: number, imediato: boolean) {
  const antes = atual >= 0 ? ROTEIRO[atual] : null;
  const p = ROTEIRO[i];
  atual = i;
  history.replaceState(null, '', `#${i}`);

  const est = estacoes[p.cena];
  for (const [k, e] of estacoes.entries()) { e.grupo.visible = k === p.cena; if (k === p.cena) e.grupo.scale.setScalar(1); }
  est.passo(p.modo);
  // Título e cartão à esquerda: o centro óptico do 3D vai para a direita e cruza o fim do título.
  palco.desvio = p.demo ? 0 : p.corpo && !p.capa ? .27 : .22;
  campus.subir(1);
  // Cada estação só mostra a área do passo; o raio só evita etiquetas de longe.
  raioFoco = p.cena === 0 ? 140 : p.cena === 3 ? 80 : 50;
  const dist = antes ? estacoes[antes.cena].centro.distanceTo(est.centro) : 0;
  // Com cartão de texto à esquerda, a câmera recua um pouco (o 3D fica menor) e o quadro vai mais à direita
  // (desvio): os desenhos cabem na metade livre da tela em vez de passar por baixo do cartão.
  const comCartao = Boolean(p.corpo) && !p.capa && !p.demo;
  const recuo = comCartao ? 1.2 : 1;
  const pos: [number, number, number] = [0, 1, 2].map((k) => p.alvo[k] + (p.pos[k] - p.alvo[k]) * recuo) as [number, number, number];
  palco.irPara(tomada(est.centro, pos, p.alvo, p.fov), imediato ? .01 : dist > 1 ? 2.8 : 1.5);

  if (antes?.demo && !p.demo) { tour.parar(); demoEl.classList.remove('visivel'); }
  if (p.demo && !antes?.demo) { demoEl.classList.add('visivel'); void tour.iniciar(); }
  document.body.classList.toggle('em-demo', Boolean(p.demo));

  trocarCartaz(p.cap, imediato);

  capa.classList.toggle('visivel', Boolean(p.capa));
  // Só a capa troca o texto da capa: um slide comum deixa o da capa que está saindo (senão o HTML do cartão
  // aparecia como texto cru enquanto a capa sumia).
  if (p.capa) {
    capa.querySelector('h1')!.textContent = p.titulo;
    capa.querySelector('.ap-capa-sub')!.textContent = p.corpo || '';
    capa.classList.toggle('fim', p.cap === CAP_FIM);
  }

  cartao.classList.remove('visivel');
  window.setTimeout(() => {
    if (ROTEIRO[atual] !== p) return;
    const selo = cartao.querySelector('.ap-selo') as HTMLElement;
    selo.textContent = p.cap >= 6 && p.cap < CAP_FIM ? 'RUmo, Grupo 04' : '';
    cartao.querySelector('h2')!.innerHTML = iconeDoCapitulo(p.cap) + esc(p.titulo);
    cartao.querySelector('.ap-corpo')!.innerHTML = p.corpo || '';
    caberNoCartao();
    cartao.classList.toggle('visivel', !p.capa);
    cartao.classList.toggle('lateral', Boolean(p.demo));
  }, imediato ? 0 : 520);

  $('.ap-contador').textContent = `${i + 1}/${ROTEIRO.length}`;
  ($('.ap-progresso i') as HTMLElement).style.width = `${(i / (ROTEIRO.length - 1)) * 100}%`;
}

function irCapitulo(c: number) { const i = ROTEIRO.findIndex((p: Passo) => p.cap === c); if (i >= 0) mostrar(i); }

addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  const p = ROTEIRO[atual];
  if (espera.ativa) { if (e.key === 'ArrowDown' || e.key === 'End') { espera.sair(); mostrar(ROTEIRO.length - 1); return; } if (!['Shift', 'Control', 'Alt', 'Meta', 'ArrowUp', 'Home'].includes(e.key)) { e.preventDefault(); espera.sair(); } return; }
  if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(e.key)) {
    e.preventDefault();
    // Na demonstração, → avança o tour (acelera o passo em curso, ou vai ao próximo); Shift+→ sai dela.
    if (p.demo && tour.rodando && !e.shiftKey) { tour.pular(); return; }
    mostrar(atual + 1);
  } else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); mostrar(atual - 1); }
  else if (/^[1-9]$/.test(e.key)) irCapitulo(Number(e.key));
  // ↑ / Home: volta ao começo, com a tela de espera; ↓ / End: vai para o último slide.
  else if (e.key === 'ArrowUp' || e.key === 'Home') { e.preventDefault(); mostrar(0); espera.voltar(); }
  else if (e.key === 'ArrowDown' || e.key === 'End') { e.preventDefault(); mostrar(ROTEIRO.length - 1); }
  else if (e.key.toLowerCase() === 'f') { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen(); }
  else if (e.key.toLowerCase() === 'r' && p.demo) void tour.iniciar();
});
// O iframe do app rouba o foco do teclado; ao sair dele, as setas voltam a valer.
addEventListener('blur', () => setTimeout(() => { if (document.activeElement?.tagName === 'IFRAME') (document.activeElement as HTMLElement).blur(); }, 0));

const inicial = Number(location.hash.slice(1)) || 0;
mostrar(inicial, true);
// Trocar o #n na barra de endereço pula para o slide.
addEventListener('hashchange', () => { const n = Number(location.hash.slice(1)); if (Number.isInteger(n)) mostrar(n); });
document.body.classList.add('pronto');
void montarQr($('.ap-qr'));
