/* Rota a pé: pontas, cálculo, resultado, passos, mira e os links (#rota=, #aqui=, #predio). */
import {type Rota} from '../../campus/rotas.ts';
import {lerHashRota, montarHashRota} from '../../campus/rota_link.ts';
import {imgFigma} from '../../ui/figma-urls.ts';
import {guia} from '../../pets/guia.ts';
import {perguntarNaConversa} from '../../shared/milton.ts';
import {semAcento} from '../../shared/texto.ts';
import {metros, distTexto} from '../../shared/geo.ts';
import {$, pino, type Ponta} from './comum.ts';
import {passosDaRota} from '../../shared/passos-rota.ts';
import {carregarObstaculos, obstaculosNaRota, textoDoObstaculo} from '../../campus/obstaculos.ts';
import type {Nav} from './estado.ts';

export function instalarRota(nav: Nav): void {
  const {mapa} = nav;
  /* ---------------------------------------------------------------- rota */
  const codificar = (x: Ponta) => (x.tipo === 'sala' ? `${x.predio}/${x.id}` : x.tipo === 'predio' ? `b:${x.feicao.properties.id}` : `p:${x.lngLat.map((v) => v.toFixed(6)).join(',')}`);
  function decodificar(s: string | null): Ponta | null {
    if (!s) return null;
    if (s.startsWith('p:')) {
      const [lng, lat] = s.slice(2).split(',').map(Number);
      return Number.isFinite(lng) && Number.isFinite(lat) ? {tipo: 'ponto', lngLat: [lng, lat], nome: 'Ponto compartilhado'} : null;
    }
    // (11/12) "q:UED, Lab. de Hardware": local escrito por extenso (eventos). Acha o prédio pela
    // primeira parte e, dentro dele, a sala pelo resto; sem sala, vai pro prédio.
    if (s.startsWith('q:')) return lugarPorNome(s.slice(2));
    if (s.startsWith('b:')) {
      const f = nav.campus?.features.find((k) => k.properties.id === s.slice(2));
      return f ? {tipo: 'predio', feicao: f, nome: String(nav.plantas.get(String(f.properties.predio))?.nome || f.properties.nome)} : null;
    }
    const [predio, id] = s.split('/');
    if (id) {
      const it = nav.indice.find((x) => x.predio === predio && x.sala === id);
      return it ? it.alvo : null;
    }
    const it = nav.indice.find((x) => x.alvo.tipo === 'predio' && x.predio === predio);
    return it ? it.alvo : null;
  }

  function lugarPorNome(texto: string): Ponta | null {
    const limpo = (t: string) => semAcento(t).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
    const [cab, ...resto] = texto.split(/[,·–]/).map(limpo).filter(Boolean);
    if (!cab) return null;
    const predios = nav.indice.filter((x) => x.alvo.tipo === 'predio');
    const predio = predios.find((x) => x.predio === cab.replace(/ /g, '-') || limpo(x.rotulo) === cab)
      || predios.find((x) => limpo(x.rotulo).split(' ')[0] === cab || limpo(x.rotulo).startsWith(cab) || limpo(x.rotulo).includes(cab));
    const sala = resto.join(' ');
    if (predio && sala) {
      const salas = nav.indice.filter((x) => x.sala && x.predio === predio.predio);
      const achou = salas.find((x) => limpo(x.rotulo) === sala) || salas.find((x) => limpo(x.rotulo).includes(sala) || sala.includes(limpo(x.rotulo)));
      if (achou) return achou.alvo;
    }
    if (predio) return predio.alvo;
    // sem prédio na frente ("Praça dos Containers"): qualquer lugar com esse nome
    const qualquer = nav.indice.find((x) => limpo(x.rotulo).includes(cab));
    return qualquer ? qualquer.alvo : null;
  }

  function abrirRota(destino: Ponta | null, origem: Ponta | null = null) {
    const gpsNoCampus = nav.meuPonto && metros(nav.meuPonto, mapa.centro()) < 1500;
    nav.rota = {origem: origem || (gpsNoCampus ? {tipo: 'ponto', lngLat: nav.meuPonto!, nome: 'Sua localização'} : null), destino, acessivel: false, resultado: null};
    ($('r-acessivel-chk') as HTMLInputElement).checked = false;
    nav.mostrar('v-rota', 'meio');
    atualizarCampos();
    calcular();
  }
  function atualizarCampos() {
    if (!nav.rota) return;
    $('r-de').querySelector('.rotulo')!.textContent = nav.rota.origem?.nome || 'Escolha o ponto de partida';
    $('r-de').classList.toggle('vazio', !nav.rota.origem);
    $('r-para').querySelector('.rotulo')!.textContent = nav.rota.destino?.nome || 'Escolha o destino';
    $('r-para').classList.toggle('vazio', !nav.rota.destino);
    $('r-rapidos').hidden = true;   // menu do "De": só abre ao tocar no campo
  }

  const pinoA = pino('origem', '');

  function limparRota() {
    nav.vez++;
    nav.pararNavegacao();
    mapa.rota(null);
    mapa.marcador('origem', null);
    mapa.marcador('destino', null);
    mapa.destino3d(null);
    for (const id of ['r-resumo', 'r-acoes', 'r-calculando', 'r-erro', 'r-milton', 'r-ver-passos']) $(id).hidden = true;
    passosDaRota.publicar({passos: [], atual: -1});
  }
  function calcular() {
    const minha = ++nav.vez;
    if (!nav.rota) return;
    const {origem, destino, acessivel} = nav.rota;
    nav.rota.resultado = null;
    // 'r-ver-passos' também: senão o link da rota anterior fica na tela junto com o erro.
    for (const id of ['r-resumo', 'r-acoes', 'r-erro', 'r-milton', 'r-ver-passos']) $(id).hidden = true;
    passosDaRota.publicar({passos: [], atual: -1});
    if (!origem || !destino) { mapa.rota(null); $('r-calculando').hidden = true; return; }
    $('r-calculando').hidden = false;
    void nav.pedirRota(origem, destino, acessivel).then((res) => {
      if (minha !== nav.vez || !nav.rota) return;
      $('r-calculando').hidden = true;
      if (!res || 'erro' in res || !res.linhas?.length) {
        // Canteiro interditado: trocar a partida não resolve, a mensagem do motor já basta.
        const obra = Boolean(res && 'erro' in res && (res as {detalhe?: string}).detalhe === 'obra');
        $('r-erro').textContent = `${(res && 'erro' in res && res.erro) || 'Não consegui calcular essa rota.'}${obra ? '' : ` Tente outro ponto de partida ou pergunte ${guia().ao}.`}`;
        $('r-erro').hidden = false;
        mapa.rota(null);
        return;
      }
      nav.rota.resultado = res;
      mostrarResultado(res);
      // obstáculo fotografado na coleta perto do caminho (obra, elevador parado): o aviso curto
      void carregarObstaculos().then((lista) => {
        const perto = minha === nav.vez ? obstaculosNaRota(res.linhas, lista) : [];
        if (perto.length) nav.aviso(textoDoObstaculo(perto[0], acessivel), 6000);
      }).catch(() => {});
      history.replaceState(null, '', `${location.pathname}${location.search}#${montarHashRota(origem.nome === 'Sua localização' ? '' : codificar(origem), codificar(destino), acessivel)}`);
    });
  }
  function mostrarResultado(r: Rota) {
    $('r-tempo').textContent = `${r.minutos} min`;
    $('r-distancia').textContent = `${distTexto(r.metros)} a pé${nav.rota?.acessivel ? ', sem escadas' : ''}`;
    $('r-resumo').hidden = false;
    $('r-acoes').hidden = false;
    $('r-iniciar').hidden = nav.navegando;
    $('r-parar').hidden = !nav.navegando;
    $('r-seguir').hidden = true;
    $('r-milton').hidden = false;
    // Passo a passo recolhido: a meia-tela fica pequena e o mapa mostra a rota (28/11).
    const verPassos = $('r-ver-passos');
    verPassos.hidden = false;
    $('r-passos').hidden = true;
    verPassos.setAttribute('aria-expanded', 'false');
    verPassos.textContent = `Ver os ${r.passos.length} passos`;
    passosDaRota.publicar({passos: r.passos.map((p) => ({texto: p.texto, metros: p.metros, manobra: p.icone})), atual: -1});
    const {trechos, internos, pontos} = nav.trechosDa(r);
    mapa.rota(trechos, internos);
    const a = pontos[0], b = pontos[pontos.length - 1];
    if (a) mapa.marcador('origem', a, pinoA);
    mapa.destino3d(b || null);
    mapa.destacarPredio(null);
    mapa.enquadrar(pontos, {duracao: 900});
  }

  $('r-ver-passos').addEventListener('click', () => {
    const abrir = $('r-passos').hidden;
    $('r-passos').hidden = !abrir;
    $('r-ver-passos').setAttribute('aria-expanded', String(abrir));
    $('r-ver-passos').textContent = abrir ? 'Esconder os passos' : `Ver os ${passosDaRota.ler().passos.length} passos`;
  });
  $('r-de').addEventListener('click', () => {
    const opcoes = $('r-rapidos');
    opcoes.hidden = !opcoes.hidden;
    $('r-de').setAttribute('aria-expanded', String(!opcoes.hidden));
    if (!opcoes.hidden) opcoes.scrollIntoView({block: 'nearest', behavior: 'smooth'});
  });
  $('r-para').addEventListener('click', () => nav.escolherCampo('destino'));
  $('r-aqui').addEventListener('click', () => { $('r-rapidos').hidden = true; void nav.usarGps(); });
  $('r-trocar').addEventListener('click', () => {
    if (!nav.rota) return;
    [nav.rota.origem, nav.rota.destino] = [nav.rota.destino, nav.rota.origem];
    atualizarCampos(); calcular();
  });
  $('r-acessivel-chk').addEventListener('change', (e) => { if (nav.rota) { nav.rota.acessivel = (e.target as HTMLInputElement).checked; calcular(); } });
  $('rota-fechar').addEventListener('click', () => { nav.rota = null; limparRota(); history.replaceState(null, '', `${location.pathname}${location.search}`); nav.inicio(); });
  $('r-ver').addEventListener('click', () => { if (nav.rota?.resultado) mapa.enquadrar(nav.trechosDa(nav.rota.resultado).pontos); });
  $('r-compartilhar').addEventListener('click', () => {
    if (!nav.rota?.origem || !nav.rota.destino) return;
    nav.compartilhar(`Rota até ${nav.rota.destino.nome}`, `#${montarHashRota(nav.rota.origem.nome === 'Sua localização' ? codificar({...nav.rota.origem}) : codificar(nav.rota.origem), codificar(nav.rota.destino), nav.rota.acessivel)}`);
  });
  $('r-milton').addEventListener('click', () => { if (nav.rota?.destino) perguntarNaConversa(`Tenho uma dúvida no caminho até ${nav.rota.destino.nome}`); });

  /* ---- marcar no mapa (mira) ---- */
  // Partida: GPS ou escolher na busca (um prédio ou uma sala).
  $('r-no-mapa').addEventListener('click', () => { $('r-rapidos').hidden = true; nav.escolherCampo('origem'); });
  const fecharMira = () => { document.body.classList.remove('mirando'); $('mira').hidden = true; };
  $('mira-cancelar').addEventListener('click', () => { fecharMira(); nav.mostrar('v-rota', 'meio', false); });
  $('mira-gps').addEventListener('click', () => { fecharMira(); void nav.usarGps(); });
  $('mira-confirmar').addEventListener('click', () => {
    fecharMira();
    nav.definirPonta({tipo: 'ponto', lngLat: mapa.centro(), nome: 'Ponto no mapa'}, 'origem');
  });

  /* ---------------------------------------------------------------- links (#...) */
  function aplicarHash() {
    let h = location.hash.slice(1);
    try { h = decodeURIComponent(h); } catch { /* ok */ }
    if (!h || !nav.campus) return;
    if (h.startsWith('rota=')) {
      const link = lerHashRota(h);
      const destino = link && decodificar(link.destino);
      if (!destino) { nav.aviso('Esse destino não existe mais no mapa. Me pergunta pelo nome que eu procuro.', 6000); return; }
      abrirRota(destino, decodificar(link!.origem));
      if (link!.acessivel && nav.rota) { nav.rota.acessivel = true; ($('r-acessivel-chk') as HTMLInputElement).checked = true; calcular(); }
      return;
    }
    if (h.startsWith('aqui=')) {
      const [lat, lng] = h.slice(5).split(',').map(Number);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      mapa.marcador('compartilhado', [lng, lat, .3], pino('destino', imgFigma('destaques/local', 36)));
      mapa.irPara({centro: [lng, lat], zoom: 18.3, duracao: 800});
      return;
    }
    const [predio, sala] = h.split('/');
    const it = sala ? nav.indice.find((x) => x.predio === predio && x.sala === sala) : nav.indice.find((x) => x.alvo.tipo === 'predio' && x.predio === predio);
    if (it) nav.abrirDetalhe(it);
  }
  addEventListener('hashchange', aplicarHash);

  Object.assign(nav, {abrirRota, atualizarCampos, calcular, mostrarResultado, aplicarHash});
}
