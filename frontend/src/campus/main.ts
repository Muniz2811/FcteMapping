import '../styles/tokens/index.css';
import '../styles/base.css';
// abertura.css vai embutido no index.html (vite.config.ts, aberturaNaHora): a logo aparece antes de tudo.
import '../styles/campus.css';
import '../styles/clima.css';
import '../styles/chat.css';
import '../styles/config.css';
// Barra de abas e telas do app (Figma "Milton · Design System").
import '../app/main.tsx';
import {preencherGuia} from '../pets/guia.ts';
import {registrarServiceWorker} from '../shared/sw-registro.ts';
import {ouvir} from '../shared/eventos.ts';
import {abrirConversa} from '../shared/milton.ts';

preencherGuia();
// Service worker (src/sw.ts): só depois do load, para não disputar rede com o mapa.
addEventListener('load', () => { void registrarServiceWorker(); }, {once: true});

/* Carregamento: a logo Kampi se monta (styles/abertura.css); frases mudando enquanto o mapa monta. */
{
  const frases = ['Arrumando os prédios…', 'Plantando as árvores…', 'Acendendo os postes…', 'Varrendo as calçadas…', 'Conferindo o cardápio do RU…'];
  let i = 0;
  const t = setInterval(() => {
    const el = document.getElementById('abertura-texto');
    if (!el || !document.getElementById('abertura')) { clearInterval(t); return; }
    if (/Não consegui/.test(el.textContent || '')) return;
    el.textContent = frases[i++ % frases.length];
    // cada frase entra deslizando (abertura.css: .ab-texto.troca)
    el.classList.remove('troca'); void el.offsetWidth; el.classList.add('troca');
  }, 2000);
}

const parametros = new URLSearchParams(location.search);
const perguntaDireta = parametros.has('pergunta');
let mapaSolicitado = false;
function abrirMapa3D() { return import('../mapa3d/main.ts'); }
// Motor 2D (MapLibre) fora de uso: a troca de motor saiu das configurações e da URL.

function iniciarMapaVisivel() {
  // O chat também consulta o mapa para localizar salas e calcular rotas.
  const usaMapa = !document.body.hasAttribute('data-mapa-encoberto')
    || document.body.dataset.aba === 'milton' || perguntaDireta;
  // (11/12) na escolha do campus o mapa ainda não carrega: ao escolher, a página recarrega
  const escolhendoCampus = new URLSearchParams(location.search).get('tela') === 'boas-vindas/campus';
  if (mapaSolicitado || !usaMapa || escolhendoCampus) return;
  mapaSolicitado = true;
  // Motor único: Three.js (o motor MapLibre 2D foi retirado em 10/12/2026).
  void abrirMapa3D();

  const agendar = window.requestIdleCallback || ((f: () => void) => setTimeout(f, 1000));
  agendar(() => {
    void import('./ru_cartao.ts');
    void import('./config.ts').then(() => { configCarregada = true; });
    void import('./chat.tsx');
  }, {timeout: 2500});
}
ouvir('mapa-visibilidade', iniciarMapaVisivel);

if (perguntaDireta) void import('./chat.tsx');

document.getElementById('abrir-assistente')?.addEventListener('click', abrirConversa, {once: true});
document.getElementById('abrir-assistente-2')?.addEventListener('click', abrirConversa, {once: true});
// Antes de o config.ts carregar (ele liga o botão sozinho), o primeiro toque espera por ele.
let configCarregada = false;
document.getElementById('config')?.addEventListener('click', () => {
  if (!configCarregada) void import('./config.ts').then((m) => m.abrirConfiguracoes());
}, {once: true});
