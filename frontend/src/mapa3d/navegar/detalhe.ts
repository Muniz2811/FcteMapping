/* Ficha do prédio: destino, prévia da rota, movimento e os botões de voltar/fechar. */
import {type Rota} from '../../campus/rotas.ts';
import {tipoDoPredio} from '../../campus/predios_icones.ts';
import {type LngLat} from '../../shared/tipos.ts';
import {carregarTurmas, movimentoDaFila, movimentoDoPredio, temMovimento, type Movimento} from '../../campus/movimento.ts';
import {marcarSalaAberta} from '../../shared/sala-aberta.ts';
import {preencherDestino} from '../../shared/destino.ts';
import {completarFicha, lerFicha, publicarFicha} from '../../shared/ficha-predio.ts';
import {emitir, ouvir} from '../../shared/eventos.ts';
import {perguntarNaConversa} from '../../shared/milton.ts';
import {filaDoRu, talvez} from '../../shared/api.ts';
import {metros, distTexto} from '../../shared/geo.ts';
import {dataISO, minutoDoDia} from '../../shared/tempo.ts';
import {$, LARGO, anelDe, distanciaM, VISTAS, DA_PORTARIA, type Ponta, type Item} from './comum.ts';
import type {Nav} from './estado.ts';

export function instalarDetalhe(nav: Nav): void {
  const {mapa} = nav;
  const {focarSala} = nav;
  // prévia da rota na ficha do prédio (fichaDeLugar)
  let previaFicha: {predio: string; vez: number} | null = null;
  let vezPrevia = 0, ultimaPrevia: {res: Rota; origem: Ponta} | null = null;
  /* ---------------------------------------------------------------- detalhe */
  function escolher(it: Item) {
    if (nav.escolhendo) { nav.definirPonta(it.alvo); return; }
    nav.sairDaBusca();
    abrirDetalhe(it);
  }
  function abrirDetalhe(it: Item) {
    if (it.sala) {
      // A ficha da sala é aberta pelo interior, sem passar por mostrar(): sai do modo busca aqui.
      document.body.classList.remove('buscando');
      $('busca-voltar').hidden = true;
      // A lista sai da frente na hora (a folha desce): a pessoa vê a câmera indo até a sala, e a
      // ficha abre sozinha quando o prédio carrega (interiores.ts).
      for (const x of VISTAS) $(x).hidden = x !== 'v-inicio';
      nav.altura('mini');
      // Sala: a câmera entra no prédio e o interior (interiores.ts) abre a ficha da sala.
      mapa.irPara({centro: it.centro, zoom: 19.4, duracao: 900});
      focarSala(it.predio, it.sala);
      return;
    }
    const f = it.alvo.tipo === 'predio' ? it.alvo.feicao : null;
    // só o nome deste prédio fica no mapa enquanto a folha dele está aberta (interiores.ts)
    emitir('mapa-foco', it.predio);
    marcarSalaAberta(null);   // prédio: o detalhe não é de sala
    mapa.abrirInterior(null);
    preencherPredio(it);
    nav.mostrar('v-detalhe', 'meio');
    if (!LARGO.matches) document.documentElement.style.setProperty('--folha', `${nav.alturaDaFolha()}px`);
    mapa.destacarPredio(it.predio);
    const anel = f ? anelDe(f) : [it.centro];
    // (08/12) Aproxima do prédio, pelo tamanho dele. Enquadrar o contorno inteiro na faixa de
    // mapa que sobra acima da ficha (agora mais alta, com capa) afastava a câmera.
    const raio = Math.max(15, ...anel.map((p) => metros(p as LngLat, it.centro)));
    // Teto 17,9: mais perto que ~230 m o interior abre sozinho (interiores.ts, ABRE_INTERIOR_M).
    mapa.irPara({centro: it.centro, zoom: Math.max(17.1, Math.min(17.6, 18.7 - Math.log2(raio / 25))), duracao: 900});
  }
  /** Ficha do prédio (nome, fatos, dica, botões). Separada do escolher() para poder ser refeita
      quando as plantas chegam: quem abre a ficha nos primeiros segundos ganha o "Ver por dentro"
      assim que a planta do prédio carrega, sem a câmera se mexer de novo. */
  function preencherPredio(it: Item) {
    nav.predioNaFicha = it;
    const f = it.alvo.tipo === 'predio' ? it.alvo.feicao : null;
    const pl = nav.plantas.get(it.predio);
    const tipo = tipoDoPredio({...(f?.properties || {}), nome: it.rotulo});
    // Uma linha só, como no Figma: "3 min a pé · 220 m · 2 andares".
    const partes: string[] = [];
    if (nav.meuPonto) {
      const m = Math.round(distanciaM(nav.meuPonto, it.centro) * 1.25);
      partes.push(`${Math.max(1, Math.round(m / 75))} min a pé`, m >= 1000 ? `${(m / 1000).toLocaleString('pt-BR', {maximumFractionDigits: 1})} km` : `${m} m`);
    }
    const nomeados = pl ? pl.doc.features.filter((x) => x.properties.tipo === 'ambiente' && x.properties.nomeado) : [];
    if (pl) partes.push(`${pl.andares.length} ${pl.andares.length === 1 ? 'andar' : 'andares'}`);
    if (pl && !nav.meuPonto) partes.push(`${nomeados.length} ${nomeados.length === 1 ? 'ambiente' : 'ambientes'}`);
    if (!partes.length) partes.push(tipo.rotulo);
    const nomeCurto = pl?.nome || it.rotulo.split(', ')[0];
    preencherDestino({
      tipo: 'predio', rotuloTipo: tipo.rotulo, nome: it.rotulo, fatos: partes, badge: tipo.icone, cor: tipo.cor,
      // (08/12) sem a fala do Milton: a ficha fica baixa e o prédio aparece inteiro no mapa
      principal: {rotulo: 'Como chegar', ir: () => nav.abrirRota(it.alvo, ultimaPrevia?.origem ?? null)},
      // (13/12) "Ver por dentro" ao lado do "Como chegar": entra pelo térreo, como tocar no andar do
      // seletor do topo (interiores.ts). Só com a planta carregada; ela refaz a ficha quando chega.
      entrar: pl ? {ir: () => emitir('mapa3d-entrar', {predio: it.predio, nivel: pl.andar})} : undefined,
      milton: {ir: () => perguntarNaConversa(`O que tem na ${nomeCurto}?`)},
      cardapio: it.predio === 'ru',
      enviar: {ir: () => compartilhar(`${it.rotulo} no mapa do campus`, `#${it.predio}`)},
    });
    fichaDeLugar(it, tipo.rotulo, pl ? pl.andares.length : 0, nomeados.length, new Set(nomeados.map((x) => String(x.properties.categoria))));
  }

  /* Ficha de lugar como num app de mapa (08/12, pedido com print do Google Maps): nota com
     estrelas, ações redondas ("Como chegar" em destaque, mapa.css), a prévia da rota já
     desenhada no mapa (de você, se o GPS está no campus; senão da portaria norte) e as
     características do prédio em linhas com ícone. Só para prédio; a sala segue a ficha dela. */
  function fichaDeLugar(it: Item, rotuloTipo: string, andares: number, ambientes: number, categorias: Set<string>) {
    const predio = it.predio, mesma = lerFicha()?.predio === predio ? lerFicha() : null;
    // características do prédio, só o que a planta tem de verdade
    const fatos = [{icone: 'acoes/local', texto: 'Campus Gama, FCTE (UnB)'}];
    if (andares) fatos.push({icone: 'acoes/camadas', texto: `${andares} ${andares === 1 ? 'andar' : 'andares'}${ambientes ? `, ${ambientes} ambientes` : ''}`});
    const tem = [categorias.has('banheiro') && 'Banheiro', categorias.has('convivencia') && 'Cantina ou copa', categorias.has('elevador') && 'Elevador', !categorias.has('elevador') && categorias.has('rampa') && 'Rampa'].filter(Boolean) as string[];
    if (tem.length) fatos.push({icone: 'acoes/visto', texto: tem.join(', ')});
    const seguindo = previaFicha?.predio === predio;   // a ficha foi refeita (a planta chegou), a rota já foi pedida
    publicarFicha({
      predio, tipo: rotuloTipo, acessivel: categorias.has('elevador') || categorias.has('rampa') || andares <= 1, fatos,
      movimento: mesma?.movimento ?? null,
      rota: seguindo && mesma ? mesma.rota : {titulo: 'Calculando a rota…', calculando: true, abrir: () => nav.abrirRota(it.alvo)},
    });
    mostrarMovimento(predio);
    if (seguindo) return;
    // prévia da rota: uma vez por prédio aberto (a ficha é refeita quando a planta chega)
    const gpsNoCampus = nav.meuPonto && metros(nav.meuPonto, mapa.centro()) < 1500;
    const origem: Ponta = gpsNoCampus ? {tipo: 'ponto', lngLat: nav.meuPonto!, nome: 'Sua localização'} : DA_PORTARIA;
    const minha = {predio, vez: ++vezPrevia};
    previaFicha = minha;
    ultimaPrevia = null;
    void nav.pedirRota(origem, it.alvo, false).then((res) => {
      if (previaFicha !== minha || nav.predioNaFicha?.predio !== predio || $('v-detalhe').hidden) return;
      ultimaPrevia = res && !('erro' in res) && res.linhas?.length ? {res, origem} : null;
      pintarPrevia();
    });
  }
  /** (11/12) Movimento logo acima do "Como chegar": salas com aula pelo SIGAA (UAC, LDTEA) ou a fila do RU.
      Sem dado, nada. O desenho é do kit (Movimento, em app/telas/DetalhePredio.tsx). */
  function mostrarMovimento(predio: string) {
    if (!temMovimento(predio)) return;
    const pedido: Promise<Movimento | null> = predio === 'ru'
      ? talvez(filaDoRu()).then(movimentoDaFila)
      : carregarTurmas().then((d) => (d ? movimentoDoPredio(d, predio, dataISO(), minutoDoDia()) : null));
    void pedido.then((movimento) => { if (movimento) completarFicha(predio, {movimento}); });
  }
  /** A resposta da rota na ficha. Só o tempo e a distância: o traçado aparece no mapa depois do toque. */
  function pintarPrevia() {
    const it = nav.predioNaFicha;
    if (!it) return;
    if (!ultimaPrevia) {
      completarFicha(it.predio, {rota: {titulo: 'Como chegar', texto: 'Escolha de onde sair', abrir: () => nav.abrirRota(it.alvo)}});
      return;
    }
    const {res, origem} = ultimaPrevia;
    completarFicha(it.predio, {rota: {
      titulo: `${res.minutos} min a pé`, texto: `${distTexto(res.metros)}, saindo ${origem.nome === 'Sua localização' ? 'de onde você está' : 'da portaria norte'}`,
      abrir: () => nav.abrirRota(it.alvo, origem),
    }});
  }
  function apagarPrevia() {
    if (!previaFicha) return;
    previaFicha = null; ultimaPrevia = null;
  }
  /** Toque num prédio (no mapa ou no rótulo): abre o destino dele. */
  function abrirPredio(id: string): boolean {
    const it = nav.indice.find((x) => x.alvo.tipo === 'predio' && (x.predio === id || String(x.alvo.tipo === 'predio' && x.alvo.feicao.properties.id) === id));
    if (!it) return false;
    nav.sairDaBusca();
    abrirDetalhe(it);
    return true;
  }
  // Seletor do topo (interiores.ts): tocar num andar entra no prédio com a ficha aberta; "Fora" volta.
  ouvir('mapa3d-entrar', ({predio, nivel}) => {
    const centro = nav.predioNaFicha?.predio === predio ? nav.predioNaFicha.centro : nav.indice.find((x) => x.predio === predio)?.centro;
    mapa.andar(predio, nivel);
    if (centro) mapa.irPara({centro, zoom: 18.7, duracao: 900});
  });
  ouvir('mapa3d-fora', ({predio}) => {
    const centro = nav.predioNaFicha?.predio === predio ? nav.predioNaFicha.centro : nav.indice.find((x) => x.predio === predio)?.centro;
    if (centro) mapa.irPara({centro, zoom: 17.6, duracao: 800});
  });
  $('detalhe-voltar').addEventListener('click', () => nav.voltarVista());
  // (08/12) Fechar a ficha do prédio ou sair dele ("<" do seletor) volta ao campus inteiro.
  const fichaDePredio = () => !$('v-detalhe').hidden && $('v-detalhe').dataset.tipo === 'predio';
  // (08/12) a ficha de sala também: o X sai do interior e volta à vista geral
  // (a ficha de sala já pode ter sido escondida por interiores.ts, que ouve o mesmo X antes)
  const fichaDeLugar3d = () => ['predio', 'sala'].includes($('v-detalhe').dataset.tipo || '');
  $('detalhe-fechar').addEventListener('click', () => { const volta = fichaDeLugar3d(); nav.inicio(); if (volta) mapa.voltarAoCampus(); });
  $('sair').addEventListener('click', () => { if (fichaDePredio()) nav.inicio(); });
  // Ficha de sala do interior (interiores.ts): "Me leva lá" chega aqui por evento.
  ouvir('mapa3d-rota', (sala) => nav.abrirRota(sala));
  // (08/12) "Sair daqui" na ficha da sala: a sala vira a partida e a lista pede o destino
  // (rota entre salas, com as salas das suas aulas primeiro).
  ouvir('mapa3d-rota-daqui', (sala) => { nav.abrirRota(null, sala); nav.escolherCampo('destino'); });

  function compartilhar(titulo: string, hash: string) {
    const url = `${location.origin}/?motor=three${hash}`;
    if (navigator.share) void navigator.share({title: titulo, url}).catch(() => {});
    else void navigator.clipboard?.writeText(url).then(() => nav.aviso('Link copiado.'));
  }

  Object.assign(nav, {escolher, abrirDetalhe, preencherPredio, apagarPrevia, abrirPredio, compartilhar});
}
