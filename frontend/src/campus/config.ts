/* Configurações do mapa do campus: tudo que dá para ligar, desligar e testar num lugar só.
   - Aparência: tema (automático/claro/escuro) e animação de abertura.
   - Tempo e hora: o mapa reage ao tempo? simular hora, tempo e estação; efeitos na tela
     (chuva, neblina, relâmpago) e postes piscando.
   - Elementos da tela: Milton, botão do tempo, nomes dos prédios, botão Coletar e interior
     dos prédios ao aproximar.
   Cada escolha fica no aparelho (localStorage) e vale na hora. */

import {$} from '../shared/dom.ts';
import {ouvir} from '../shared/eventos.ts';
import {gravarLigado, lerTexto, ligado} from '../shared/armazem.ts';
import {definirTema, ouvirTema, preferenciaDeTema} from '../shared/tema.ts';
import {climaDoMapa} from '../shared/clima-controle.ts';
import {MODO_LEVE, definirModoLeve} from '../shared/modo.ts';
import {hhmm, minutoDoDia} from '../shared/tempo.ts';

// Elementos da tela: classe no <body> esconde cada um.
const ELEMENTOS = [
  {chave: 'tela-milton', rotulo: 'Botão do guia (seu pet)', dica: 'O assistente continua no painel e na busca', classe: 'sem-milton'},
  {chave: 'tela-clima', rotulo: 'Botão do tempo', dica: 'Temperatura e previsão no canto do mapa', classe: 'sem-clima-chip'},
  {chave: 'tela-rotulos', rotulo: 'Nomes dos prédios', dica: 'Badges com o ícone de cada prédio', classe: 'sem-rotulos'},
];
for (const e of ELEMENTOS) document.body.classList.toggle(e.classe, !ligado(e.chave));

const SIMULACOES: [string, string][] = [['', 'Real'], ['limpo', 'Limpo'], ['nublado', 'Nublado'], ['garoa', 'Garoa'], ['chuva', 'Chuva'], ['tempestade', 'Tempestade'], ['neblina', 'Neblina']];
const horaDaFaixa = (h: number) => hhmm(h * 60, true);

const painel = document.createElement('section');
painel.id = 'config-painel';
painel.className = 'cf-painel';
painel.hidden = true;
painel.setAttribute('role', 'dialog');
painel.setAttribute('aria-labelledby', 'cf-titulo');
document.body.append(painel);

function chave(id: string, rotulo: string, dica: string, ligado: boolean): string {
  return `<label class="cf-chave"><input id="${id}" type="checkbox" ${ligado ? 'checked' : ''}>
    <span><strong>${rotulo}</strong>${dica ? `<small>${dica}</small>` : ''}</span></label>`;
}

function grupo(nome: string, opcoes: [string, string][], atual: string | null | undefined, attr: string): string {
  return `<div class="cf-grupo" role="group" aria-label="${nome}">${opcoes.map(([v, r]) =>
    `<button type="button" ${attr}="${v}" aria-pressed="${String((atual || '') === v)}">${r}</button>`).join('')}</div>`;
}

function desenhar() {
  const clima = climaDoMapa();
  const sim: {clima?: string | null; hora?: Date | null; estacao?: string | null} = clima?.simulacao || {};
  const tema = preferenciaDeTema();
  const horaSim = sim.hora ? sim.hora.getHours() + sim.hora.getMinutes() / 60
    : Math.floor(minutoDoDia() / 60);
  const interiores = $('interiores')?.getAttribute('aria-pressed') !== 'false';
  painel.innerHTML = `
    <header class="cf-topo">
      <h2 id="cf-titulo">Configurações</h2>
      <button class="cf-fechar" type="button" aria-label="Fechar as configurações"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    </header>
    <div class="cf-corpo">
      <h3>Aparência</h3>
      ${grupo('Tema', [['auto', 'Automático'], ['claro', 'Claro'], ['escuro', 'Escuro']], tema, 'data-tema')}
      ${chave('cf-intro', 'Animação de abertura', 'A câmera desce até o campus ao abrir', (lerTexto('sem-intro') ?? (MODO_LEVE ? 'sim' : 'nao')) !== 'sim')}
      ${chave('cf-leve', 'Modo leve', 'Para celular mais fraco: menos detalhe e resolução menor (recarrega o mapa)', MODO_LEVE)}

      <h3>Tempo e hora</h3>
      ${clima ? `
      ${chave('cf-reativo', 'O mapa reage ao tempo e à hora', 'Sol, noite com postes acesos, chuva, neblina e estação reais', clima.reativo)}
      ${chave('cf-efeitos', 'Chuva e neblina na tela', 'Gotas, névoa e relâmpagos por cima do mapa', clima.efeitos)}
      ${chave('cf-pisca', 'Postes piscando à noite', 'Alguns postes com lâmpada falhando, como no campus', clima.pisca)}
      <div class="cf-teste">
        <p class="cf-teste-tit">Testar outra hora, tempo e estação</p>
        <label class="cf-hora"><span>Hora: <strong id="cf-hora-txt">${horaDaFaixa(horaSim)}</strong></span>
          <input id="cf-hora" type="range" min="0" max="23.75" step="0.25" value="${horaSim.toFixed(2)}" aria-label="Hora simulada"></label>
        ${grupo('Tempo', SIMULACOES, sim.clima, 'data-clima')}
        ${grupo('Estação', [['', 'Estação real'], ['chuva', 'Chuvas'], ['seca', 'Seca']], sim.estacao, 'data-estacao')}
        <button type="button" class="cf-agora" ${sim.clima || sim.hora || sim.estacao ? '' : 'hidden'}>Voltar ao agora</button>
      </div>` : '<p class="cf-nota">O tempo ainda está carregando…</p>'}

      <h3>Elementos da tela</h3>
      ${ELEMENTOS.map((e) => chave(`cf-${e.chave}`, e.rotulo, e.dica, ligado(e.chave))).join('')}
      ${chave('cf-interiores', 'Interior dos prédios ao aproximar', 'Desligado, aproximar mostra só o prédio por fora (mais leve)', interiores)}
    </div>`;

  painel.querySelector('.cf-fechar')!.addEventListener('click', () => abrir(false));
  const marcado = (e: Event) => (e.target as HTMLInputElement).checked;
  painel.querySelectorAll<HTMLElement>('[data-tema]').forEach((b) => b.addEventListener('click', () => {
    definirTema(b.dataset.tema!);
    desenhar();
  }));
  $('cf-intro').addEventListener('change', (e) => gravarLigado('sem-intro', !marcado(e)));
  $('cf-leve').addEventListener('change', (e) => { definirModoLeve(marcado(e)); location.reload(); });
  if (clima) {
    $('cf-reativo').addEventListener('change', (e) => clima.definirReativo(marcado(e)));
    $('cf-efeitos').addEventListener('change', (e) => clima.definirEfeitos(marcado(e)));
    $('cf-pisca').addEventListener('change', (e) => clima.definirPisca(marcado(e)));
    const faixa = $('cf-hora');
    const climaAtual = () => painel.querySelector<HTMLElement>('[data-clima][aria-pressed=true]')?.dataset.clima || null;
    faixa.addEventListener('input', () => { $('cf-hora-txt').textContent = horaDaFaixa(Number(faixa.value)); });
    faixa.addEventListener('change', () => { clima.simular(climaAtual(), horaDaFaixa(Number(faixa.value))); desenhar(); });
    painel.querySelectorAll<HTMLElement>('[data-clima]').forEach((b) => b.addEventListener('click', () => {
      clima.simular(b.dataset.clima || null, clima.simulacao.hora ? horaDaFaixa(Number(faixa.value)) : null);
      desenhar();
    }));
    painel.querySelectorAll<HTMLElement>('[data-estacao]').forEach((b) => b.addEventListener('click', () => { clima.definirEstacao(b.dataset.estacao || null); desenhar(); }));
    painel.querySelector('.cf-agora')!.addEventListener('click', () => { clima.definirEstacao(null); clima.simular(null, null); desenhar(); });
  }
  for (const e of ELEMENTOS) {
    $(`cf-${e.chave}`).addEventListener('change', (ev) => {
      gravarLigado(e.chave, marcado(ev));
      document.body.classList.toggle(e.classe, !marcado(ev));
    });
  }
  $('cf-interiores').addEventListener('change', (ev) => {
    const ligado = $('interiores')?.getAttribute('aria-pressed') !== 'false';
    if (ligado !== marcado(ev)) $('interiores')?.click();
  });
}

function abrir(sim: boolean): void {
  painel.hidden = !sim;
  $('config')?.setAttribute('aria-expanded', String(sim));
  document.body.classList.toggle('config-aberta', sim);
  if (sim) { desenhar(); painel.querySelector<HTMLElement>('.cf-fechar')?.focus(); } else $('config')?.focus({preventScroll: true});
}

$('config')?.addEventListener('click', () => abrir(Boolean(painel.hidden)));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !painel.hidden) abrir(false); });
document.addEventListener('pointerdown', (e) => {
  if (!painel.hidden && !painel.contains(e.target as Node) && !$('config')?.contains(e.target as Node)) abrir(false);
});
ouvir('clima-pronto', () => { if (!painel.hidden) desenhar(); });
ouvirTema(() => { if (!painel.hidden) desenhar(); });
export const abrirConfiguracoes = () => abrir(true);
