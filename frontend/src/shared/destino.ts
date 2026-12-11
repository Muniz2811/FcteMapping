/* Folha do lugar tocado (Figma 11:454 Destino e 73:7742 Sala · meia-tela), igual nos dois
   motores. Preenche o #v-detalhe do index.html: badge do lugar, nome, uma linha de dados, a dica
   do Milton, a ação principal e as secundárias. Quem chama decide o que cada botão faz. */
import {miltonSvg} from '../ui/milton.ts';
import {urlFigma} from '../ui/figma-urls.ts';

export interface Acao {rotulo?: string; ir: () => void}

export interface Destino {
  tipo: 'predio' | 'sala';
  rotuloTipo: string;          // "Ensino", "Sala de aula, UED"
  nome: string;
  fatos: string[];             // uma linha: "3 min a pé, 220 m, 2 andares"
  badge: string;               // HTML do ícone (badge ilustrado do Figma)
  cor?: string;                // cor da pastilha
  dica?: string;               // a dica do Milton (uma frase); vazia esconde
  principal: Acao & {rotulo: string};
  entrar?: Acao;               // "Ver por dentro" (prédio com planta)
  ficha?: Acao;                // "Abrir ficha" (sala: folha aberta)
  milton?: Acao;               // "Perguntar" (abre a conversa)
  cardapio?: boolean;          // RU: atalho para o cardápio
  enviar?: Acao;               // "Enviar" (link do lugar)
  daqui?: Acao;                // "Sair daqui": rota começando neste lugar (sala → sala)
}

const $ = (id: string) => document.getElementById(id) as HTMLElement;

function ligar(id: string, acao: Acao | undefined) {
  const b = $(id);
  if (!b) return;
  b.hidden = !acao;
  (b as HTMLButtonElement).onclick = acao ? (e) => { e.preventDefault(); acao.ir(); } : null;
  if (acao?.rotulo) b.querySelector('.rotulo')!.textContent = acao.rotulo;
}

/* (11/12) Ícones das ações no estilo do app, sem a bolinha em volta: os coloridos (Milton, RU)
   entram como imagem; os de traço do Figma (acoes/*) viram máscara, para seguir a cor do tema. */
const ICONES: Record<string, {img?: string; mascara?: string}> = {
  'd-milton': {img: 'abas/milton-ativo'}, 'd-cardapio': {img: 'glifos/ru'},
  'd-compartilhar': {mascara: 'acoes/compartilhar'}, 'd-entrar': {mascara: 'acoes/interior'}, 'd-ficha': {mascara: 'acoes/aproximar'},
};
function iconesDasAcoes() {
  for (const [id, ic] of Object.entries(ICONES)) {
    const b = $(id), velho = b?.querySelector(':scope > svg');
    const url = urlFigma(ic.img || ic.mascara!);
    if (!b || !velho || !url) continue;
    const novo = document.createElement(ic.img ? 'img' : 'span');
    novo.className = ic.img ? 'ic-app' : 'ic-app ic-mascara';
    novo.setAttribute('aria-hidden', 'true');
    if (novo instanceof HTMLImageElement) { novo.src = url; novo.alt = ''; } else novo.style.setProperty('--ic', `url("${url}")`);
    velho.replaceWith(novo);
  }
}

export function preencherDestino(d: Destino): void {
  const v = $('v-detalhe');
  if (!v) return;
  iconesDasAcoes();
  v.dataset.tipo = d.tipo;
  $('d-tipo').textContent = d.rotuloTipo;
  $('d-rotulo').textContent = d.rotuloTipo;
  $('d-nome').textContent = d.nome;
  const linha = document.createElement('li');
  linha.textContent = d.fatos.filter(Boolean).join(', ');
  $('d-fatos').replaceChildren(linha);
  const av = $('d-avatar');
  av.innerHTML = d.badge;
  av.style.setProperty('--tipo', d.cor || 'var(--aba-mapa)');
  // A dica é a fala do Milton (28/11): um balão de gibi com o retrato dele, dentro da folha.
  $('d-dica').hidden = !d.dica;
  if (d.dica) {
    $('d-dica-milton').innerHTML = miltonSvg(40, 'apontando');
    $('d-dica-texto').textContent = d.dica;
  }
  $('d-nota-chip').hidden = true;
  ligar('d-rota', d.principal);
  ligar('d-entrar', d.entrar);
  ligar('d-ficha', d.ficha);
  ligar('d-milton', d.milton);
  ligar('d-compartilhar', d.enviar);
  ligar('d-daqui', d.daqui);
  $('d-cardapio').hidden = !d.cardapio;
  // O Milton (cartão do início) aponta para a folha que abriu e volta ao normal.
  dispatchEvent(new CustomEvent('milton-humor', {detail: 'apontando'}));
  dispatchEvent(new CustomEvent('milton-gesto', {detail: 'apontar'}));
  clearTimeout(Number(v.dataset.tHumor));
  v.dataset.tHumor = String(setTimeout(() => dispatchEvent(new CustomEvent('milton-humor', {detail: 'neutro'})), 2600));
}

/** Dica do Milton para um prédio, a partir do que a planta tem de verdade. */
export function dicaDoPredio(nome: string, categorias: Set<string>, andares: number): string {
  const tem: string[] = [];
  if (categorias.has('banheiro')) tem.push('banheiro');
  if (categorias.has('convivencia')) tem.push('cantina ou copa');
  if (categorias.has('elevador')) tem.push('elevador');
  else if (categorias.has('rampa')) tem.push('rampa');
  if (!tem.length) return andares > 1 ? `${nome} tem ${andares} andares. Toque em Ver por dentro para escolher a sala.` : '';
  const lista = tem.length > 1 ? `${tem.slice(0, -1).join(', ')} e ${tem.at(-1)}` : tem[0];
  return `Tem ${lista} aqui dentro.${andares > 1 ? ` São ${andares} andares.` : ''}`;
}
