/* Apresentação do Grupo 09 dentro do próprio app: um mundo 3D creme (o mesmo do Coleta) com uma
   estação por critério, câmera que voa entre elas, cartões de vidro e o mascote narrando.
   Teclas: → / espaço / PageDown avançam, ← volta, 1–6 pulam de capítulo, F tela cheia,
   na demonstração → pula a espera do passo e Shift+→ sai do tour. */
import '../styles/tokens/index.css';
import '../styles/base.css';
import '../ui/milton.css';
import '../styles/apresentacao.css';
import * as THREE from 'three';
import {Palco, rotulo} from './palco.ts';
import {cenaArquitetura, cenaCampus, cenaDemo, cenaIA, cenaMonitoramento, cenaProblema, cenaProducao, cenaResultados, cenaRumo, tomada, type Estacao} from './cenas.ts';
import {CAPITULOS, ROTEIRO, type Passo} from './roteiro.ts';
import {criarTour} from './tour.ts';
import {montarPet} from '../pets/mascote.ts';
import {CSS2DObject} from 'three/examples/jsm/renderers/CSS2DRenderer.js';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;

const palco = new Palco($('#palco'));
// Estações num anel em volta do campus: a névoa esconde as vizinhas.
const RAIO = 230;
const centroDe = (k: number) => k === 0 ? new THREE.Vector3() : new THREE.Vector3(Math.sin((k - 1) / 8 * Math.PI * 2 + .5) * RAIO, 0, Math.cos((k - 1) / 8 * Math.PI * 2 + .5) * RAIO);

const campus = await cenaCampus(palco);
const estacoes: Estacao[] = [
  campus,
  cenaProblema(palco, centroDe(1)),
  cenaIA(palco, centroDe(2)),
  cenaArquitetura(palco, centroDe(3)),
  cenaDemo(palco, centroDe(4)),
  cenaProducao(palco, centroDe(5)),
  cenaMonitoramento(palco, centroDe(6)),
  cenaResultados(palco, centroDe(7)),
  cenaRumo(palco, centroDe(8)),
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
let raioFoco = 46;
palco.aoQuadro(() => {
  for (const e of etiquetas) {
    e.getWorldPosition(tmp);
    const d = Math.hypot(tmp.x - palco.olhar.x, (tmp.z - palco.olhar.z) * 1.6);
    const o = Math.max(0, Math.min(1, (raioFoco + 10 - d) / 10));
    const el = e.element;
    if (el.dataset.o !== o.toFixed(2)) { el.dataset.o = o.toFixed(2); el.style.opacity = String(o); el.style.pointerEvents = 'none'; }
  }
});

/* ---------------- interface por cima do 3D ---------------- */

const nav = $('.ap-capitulos');
nav.innerHTML = CAPITULOS.map((c, i) => `<button type="button" data-cap="${i + 1}"><i>${i + 1}</i><span>${c}</span></button>`).join('');
nav.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) irCapitulo(Number(b.dataset.cap)); });

const pet = montarPet($('.ap-pet'), {interativo: true});
const fala = $('.ap-fala');
let falaTimer = 0;
function falar(t?: string) {
  clearTimeout(falaTimer);
  if (!t) { fala.classList.remove('visivel'); return; }
  fala.textContent = t; fala.classList.add('visivel');
  pet.gesto('acenar');
  falaTimer = window.setTimeout(() => fala.classList.remove('visivel'), 5200);
}

const ADESIVO: Record<number, string> = {1: 'estrela-azul', 2: 'faisca-amarela', 3: 'respingo-azul', 4: 'risquinhos-amarelos', 5: 'estrela-laranja', 6: 'faisca-roxa', 7: 'combo-coracao'};
const SELOS = {comum: 'Comum aos dois grupos', g09: 'Grupo 09, RAG do campus', g04: 'Grupo 04, RUmo'} as const;
const cartao = $('.ap-cartao'), capa = $('.ap-capa'), demoEl = $('.demo'), flash = $('.ap-flash');
const legenda = $('.demo-legenda p'), legendaN = $('.demo-n'), legendaBarra = $('.demo-barra i');
const tour = criarTour(demoEl, (texto, i, total) => {
  legenda.classList.remove('entra'); void legenda.offsetWidth; legenda.classList.add('entra');
  legenda.textContent = texto;
  // Faísca (símbolo da IA na marca) quando o passo do tour mostra IA.
  $('.demo-faisca').classList.toggle('ligada', /\b(IA|RAG|Gemini|Milton|RUmo|roteador)\b/.test(texto));
  legendaN.textContent = i ? `${i} / ${total}` : '';
  legendaBarra.style.width = `${(i / total) * 100}%`;
});

// O celular cabe na altura da janela.
function ajustarCelular() {
  const s = Math.min(1, (innerHeight - 110) / 860, (innerWidth * .46) / 410);
  demoEl.style.setProperty('--escala', String(s));
}
addEventListener('resize', ajustarCelular); ajustarCelular();

let atual = -1;
function mostrar(i: number, imediato = false) {
  i = Math.max(0, Math.min(ROTEIRO.length - 1, i));
  if (i === atual) return;
  const antes = atual >= 0 ? ROTEIRO[atual] : null;
  const p = ROTEIRO[i];
  atual = i;
  history.replaceState(null, '', `#${i}`);

  const est = estacoes[p.cena];
  for (const [k, e] of estacoes.entries()) e.grupo.visible = k === p.cena || k === antes?.cena || k === 0;
  setTimeout(() => { if (ROTEIRO[atual] === p) for (const [k, e] of estacoes.entries()) e.grupo.visible = k === p.cena || k === 0; }, 2600);
  est.passo(p.modo);
  // Com o cartão à esquerda, o centro óptico vai para a direita (o 3D não fica atrás do texto).
  palco.desvio = p.capa || p.demo ? 0 : .13;
  campus.subir(1);
  // Cada estação só mostra a área do passo; o raio só evita etiquetas de longe.
  raioFoco = p.capa ? 90 : p.cena === 3 ? 80 : 50;
  const dist = antes ? estacoes[antes.cena].centro.distanceTo(est.centro) : 0;
  palco.irPara(tomada(est.centro, p.pos, p.alvo, p.fov), imediato ? .01 : dist > 1 ? 2.8 : 1.5);

  if (antes?.demo && !p.demo) { tour.parar(); demoEl.classList.remove('visivel'); }
  if (p.demo && !antes?.demo) { demoEl.classList.add('visivel'); void tour.iniciar(); }
  document.body.classList.toggle('em-demo', Boolean(p.demo));

  // Troca de capítulo: título grande passando pela tela.
  if (!imediato && p.cap !== antes?.cap && p.cap >= 1 && p.cap <= 6) {
    flash.innerHTML = `<img src="/assets/marca/adesivos/${ADESIVO[p.cap]}.png" alt=""><span>${p.cap}</span><b>${CAPITULOS[p.cap - 1]}</b>`;
    flash.classList.remove('passa'); void flash.offsetWidth; flash.classList.add('passa');
  }

  capa.classList.toggle('visivel', Boolean(p.capa));
  const h1 = capa.querySelector('h1')!;
  if (p.titulo === 'Kampi') h1.innerHTML = '<img src="/assets/marca/kampi-horizontal-cor.svg" alt="Kampi">'; else h1.textContent = p.titulo;
  h1.classList.toggle('logo', p.titulo === 'Kampi');
  capa.querySelector('.ap-capa-sub')!.textContent = p.corpo || '';
  capa.classList.toggle('fim', p.cap === 7);

  cartao.classList.remove('visivel');
  window.setTimeout(() => {
    if (ROTEIRO[atual] !== p) return;
    const selo = cartao.querySelector('.ap-selo') as HTMLElement;
    selo.textContent = p.selo ? SELOS[p.selo] : '';
    selo.dataset.selo = p.selo || '';
    cartao.querySelector('h2')!.textContent = p.titulo;
    cartao.querySelector('.ap-corpo')!.innerHTML = p.corpo || '';
    cartao.classList.toggle('visivel', !p.capa);
    cartao.classList.toggle('lateral', Boolean(p.demo));
    // Um adesivo da marca por tela (docs/marca): faísca no que é IA, estrela no Grupo 09, faísca roxa no Grupo 04.
    const adesivo = cartao.querySelector('.ap-cartao-adesivo') as HTMLImageElement;
    const nome = ADESIVO[p.cap] || '';
    adesivo.hidden = !nome;
    if (nome) { adesivo.src = `/assets/marca/adesivos/${nome}.png`; adesivo.classList.remove('cola'); void adesivo.offsetWidth; adesivo.classList.add('cola'); }
  }, imediato ? 0 : 520);

  nav.querySelectorAll('button').forEach((b) => b.classList.toggle('ativo', Number(b.dataset.cap) === p.cap));
  nav.classList.toggle('visivel', p.cap >= 1 && p.cap <= 6);
  $('.ap-contador').textContent = `${i + 1} / ${ROTEIRO.length}`;
  ($('.ap-progresso i') as HTMLElement).style.width = `${(i / (ROTEIRO.length - 1)) * 100}%`;
  window.setTimeout(() => falar(p.fala), imediato ? 300 : 1400);
}

function irCapitulo(c: number) { const i = ROTEIRO.findIndex((p: Passo) => p.cap === c); if (i >= 0) mostrar(i); }

addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  const p = ROTEIRO[atual];
  if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(e.key)) {
    e.preventDefault();
    if (p.demo && tour.rodando && !e.shiftKey) { tour.pular(); return; }
    mostrar(atual + 1);
  } else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); mostrar(atual - 1); }
  else if (/^[1-6]$/.test(e.key)) irCapitulo(Number(e.key));
  else if (e.key === 'Home') mostrar(0);
  else if (e.key === 'End') mostrar(ROTEIRO.length - 1);
  else if (e.key.toLowerCase() === 'f') { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen(); }
  else if (e.key.toLowerCase() === 'r' && p.demo) void tour.iniciar();
});
$('.ap-seta-prox').addEventListener('click', () => mostrar(atual + 1));
$('.ap-seta-ant').addEventListener('click', () => mostrar(atual - 1));
// O iframe do app rouba o foco do teclado; ao sair dele, as setas voltam a valer.
addEventListener('blur', () => setTimeout(() => { if (document.activeElement?.tagName === 'IFRAME') (document.activeElement as HTMLElement).blur(); }, 0));

const inicial = Number(location.hash.slice(1)) || 0;
mostrar(inicial, true);
document.body.classList.add('pronto');
