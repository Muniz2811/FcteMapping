/* Altura da folha recolhida no início (Figma 39:1013): mostra até os cartões do dia (RU e
   evento), sem passar de 55% da tela. Usada pelos dois motores. A altura da barra de abas o
   CSS soma por cima (mapa.css: height = --folha + --abas-h). */
export function alturaFolhaInicio(minimo = 178): number {
  const painel = document.getElementById('painel');
  const corpo = painel?.querySelector<HTMLElement>('.cp-sheet-body');
  const inicio = document.getElementById('v-inicio');
  const fim = inicio && !inicio.hidden ? inicio.querySelector<HTMLElement>('.inicio-trilho') : null;
  if (!painel || !corpo || !fim) return Math.max(minimo, Math.min(300, innerHeight * .38));
  // Sem recado do Milton na vez: a folha some (08/12; antes ficava só a alça, uma meia folha
  // vazia atrás das abas). mapa.css esconde a folha com body.folha-vazia enquanto o início está à vista.
  const vazia = !fim.querySelector('.folha-do-dia, .milton-cartao, .ru-cartao, .proxima-aula, .hoje-agora');
  document.body.classList.toggle('folha-vazia', vazia);
  if (vazia) return 0;
  const topoCorpo = corpo.getBoundingClientRect().top - corpo.scrollTop;
  const ateFim = fim.getBoundingClientRect().bottom - topoCorpo;
  const cabeca = corpo.getBoundingClientRect().top - painel.getBoundingClientRect().top;
  // (11/12) A folha reserva embaixo só a barra de abas + 12 px (mapa.css, --abas-folha); daqui
  // mais 4 px dão os 16 px do último cartão até a barra. O corpo da folha corta no padding: o
  // conteúdo não pode contar com a faixa reservada (o chip de baixo ficava cortado).
  const alvo = cabeca + ateFim + 4;
  return Math.round(Math.max(Math.min(minimo, alvo), Math.min(innerHeight * .55, alvo)));
}

/** Altura que mostra o conteúdo inteiro da vista aberta (destino: Figma 11:454), até `teto` da tela. */
export function alturaDoConteudo(teto = .62): number {
  const painel = document.getElementById('painel');
  const corpo = painel?.querySelector<HTMLElement>('.cp-sheet-body');
  if (!painel || !corpo) return innerHeight * .5;
  const vista = [...corpo.children].find((c) => c instanceof HTMLElement && !c.hidden && c.classList.contains('cp-view')) as HTMLElement | undefined;
  const cabeca = corpo.getBoundingClientRect().top - painel.getBoundingClientRect().top;
  const alto = (vista?.scrollHeight ?? corpo.scrollHeight) + cabeca + 16;
  return Math.round(Math.max(160, Math.min(innerHeight * teto, alto)));
}
