/* Tour automatizado do app, dentro de um celular na apresentação. O app roda de verdade num
   iframe da mesma origem, em modo demonstração (dados de exemplo só no navegador, demo.ts).
   Um cursor falso vai até o elemento, o holofote escurece o resto da tela e a legenda explica
   o que está acontecendo; depois o clique e a digitação acontecem no próprio app. */
import {prepararDemo} from '../app/demo.ts';
import {CHAVES, sessao} from '../shared/armazem.ts';
import {rumoGet, type ErroRumo} from '../shared/rumo.ts';

interface PassoTour {
  legenda: string;
  /** Só roda se der certo (ex.: o RUmo precisa do token no servidor). */
  se?: (f: Ferramentas) => boolean;
  /** Faz o passo. Recebe as ferramentas do tour; o que não achar em tempo é pulado. */
  fazer(f: Ferramentas): Promise<void>;
}
interface Ferramentas {
  w: Window;
  /** Aviso para o app dentro do iframe (nomes em shared/eventos.ts). */
  avisar(nome: 'fcte-ir' | 'milton-perguntar' | 'milton-fechar', dado?: string): void;
  d: Document;
  achar(sel: string | (() => Element | null | undefined), ms?: number): Promise<HTMLElement | null>;
  porTexto(sel: string, texto: RegExp, ms?: number): Promise<HTMLElement | null>;
  focar(el: Element | null, opcoes?: {margem?: number; sem?: boolean}): Promise<void>;
  clicar(el: Element | null): Promise<void>;
  digitar(el: HTMLInputElement | HTMLTextAreaElement | null, texto: string): Promise<void>;
  ir(tela: string): void;
  esperar(ms: number): Promise<void>;
  esperarResposta(ms?: number): Promise<void>;
  rumo: boolean;
}

class Parado extends Error {}

/** Cartaz de exemplo desenhado na hora (canvas), para mostrar a leitura de foto sem câmera. */
async function cartazDeExemplo(): Promise<Blob> {
  const c = document.createElement('canvas'); c.width = 720; c.height = 960;
  const x = c.getContext('2d')!;
  x.fillStyle = '#fbf6ec'; x.fillRect(0, 0, 720, 960);
  x.fillStyle = '#2b8ca3'; x.fillRect(0, 0, 720, 300);
  x.fillStyle = '#f3d27a'; x.beginPath(); x.arc(600, 90, 130, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#fff'; x.font = '700 64px Outfit, sans-serif'; x.fillText('Oficina de', 48, 170); x.fillText('robótica', 48, 245);
  x.fillStyle = '#3b3a36'; x.font = '600 44px "DM Sans", sans-serif';
  x.fillText('com Arduino', 48, 380);
  x.font = '500 38px "DM Sans", sans-serif';
  x.fillText('Sexta, 14h às 17h', 48, 480); x.fillText('UED, Lab. de Hardware', 48, 540); x.fillText('Inscrições: link na bio', 48, 600);
  x.fillStyle = '#c0603a'; x.font = '700 34px Outfit, sans-serif'; x.fillText('FCTE, Gama', 48, 880);
  return new Promise((ok) => c.toBlob((b) => ok(b!), 'image/png'));
}

// Seletores conferidos no app de 13/12 (depois do refactor do frontend): folha do dia, busca, rota com
// partida escolhida, chat do Milton, menu "Tirar foto", telas por rota (fcte-ir) e abas.
const FECHAR_CHAT = 'button[aria-label="Fechar a conversa com o Milton"]';
const PASSOS: PassoTour[] = [
  {legenda: 'Ao abrir o app, o Milton já traz o que importa agora: a próxima aula, com sala e horário, ou um evento do dia.',
    async fazer(f) { await f.achar('.folha-do-dia', 9000); await f.esperar(1500); await f.focar(await f.achar('.folha-do-dia .k-cab-cartao'), {margem: 6}); await f.esperar(300); }},
  {legenda: 'Busca de salas: toque na caixa e digite o código. Aqui, a sala I10.',
    async fazer(f) {
      const campo = await f.achar('#busca') as HTMLInputElement | null;
      await f.focar(campo); await f.clicar(campo); await f.digitar(campo, 'I10'); await f.esperar(1500);
      await f.focar(await f.achar('#resultados li button', 5000), {margem: 4}); await f.esperar(300);
    }},
  {legenda: 'Escolhendo o resultado, o mapa 3D entra no prédio e mostra a sala, com avaliações e o resumo da IA.',
    async fazer(f) { await f.clicar(await f.achar('#resultados li button', 2000)); await f.esperar(2600); await f.focar(await f.achar('#v-detalhe', 4000), {margem: 0}); await f.esperar(300); }},
  {legenda: 'Como chegar: escolhe de onde sai (aqui, a UED) e a rota a pé aparece no mapa, por portas de verdade.',
    async fazer(f) {
      const rota = await f.achar('#d-rota', 4000);
      await f.focar(rota); await f.clicar(rota); await f.esperar(1200);
      const partida = await f.achar('#r-no-mapa', 3000);
      if (partida) { await f.focar(partida, {margem: 2}); await f.clicar(partida); await f.esperar(700); }
      const campo = await f.achar('#busca', 2000) as HTMLInputElement | null;
      await f.focar(campo); await f.digitar(campo, 'UED'); await f.esperar(1300);
      await f.clicar(await f.achar('#resultados li button', 4000)); await f.esperar(2600);
      await f.focar(await f.achar('#v-rota', 4000), {margem: 0}); await f.esperar(300);
    }},
  {legenda: 'A busca entende frase: digite uma pergunta e o app oferece perguntar ao Milton.',
    async fazer(f) {
      (f.d.getElementById('rota-fechar') as HTMLElement | null)?.click(); await f.esperar(400);
      (f.d.getElementById('sair') as HTMLElement | null)?.click();
      f.ir(''); await f.esperar(900);
      const campo = await f.achar('#busca') as HTMLInputElement | null;
      await f.focar(campo); await f.clicar(campo); await f.digitar(campo, 'Onde fica o COSMOS e o LEMA?'); await f.esperar(800);
      const item = await f.porTexto('#resultados li button', /Perguntar/i, 4000);
      await f.focar(item, {margem: 4}); await f.esperar(1400); await f.clicar(item);
    }},
  {legenda: 'Pergunta de lugar: o roteador manda para o inventário do mapa. As duas salas, com andar e o botão Me leva lá.',
    async fazer(f) {
      await f.focar(await f.achar('#conversa', 6000), {margem: 0});
      await f.esperarResposta(30000);
      const ultima = [...f.d.querySelectorAll('#conversa .chat-resposta')].at(-1);
      if (ultima) { ultima.scrollIntoView({block: 'nearest'}); await f.focar(ultima, {margem: 6}); }
      await f.esperar(300);
    }},
  {legenda: 'Pergunta sobre o RU: o mesmo chat chama o RUmo, a API e o RAG do Grupo 04.', se: (f) => f.rumo,
    async fazer(f) { await perguntarNoChat(f, 'O que tem no almoço do RU hoje?'); }},
  {legenda: 'IA com visão: em “Tirar foto” o app lê cartaz, placa de sala, foto de sala e prato do RU.',
    async fazer(f) {
      f.avisar('milton-fechar'); (f.d.querySelector(FECHAR_CHAT) as HTMLElement | null)?.click();
      f.ir(''); await f.esperar(900);
      const mais = await f.achar('#busca-mais', 3000); await f.focar(mais); await f.clicar(mais); await f.esperar(700);
      const tirar = await f.porTexto('.busca-menu button', /Tirar foto/, 3000); await f.focar(tirar, {margem: 4}); await f.esperar(1800);
      f.d.body.click();
      // Simula a foto: um cartaz de exemplo entra no mesmo campo de arquivo que a câmera usa.
      const entrada = f.d.querySelector('input[type="file"][capture="environment"]') as HTMLInputElement | null;
      if (entrada) {
        const W = f.w as unknown as typeof globalThis;
        const blob = await cartazDeExemplo();
        const dt = new W.DataTransfer(); dt.items.add(new W.File([blob], 'cartaz.png', {type: 'image/png'}));
        entrada.files = dt.files; entrada.dispatchEvent(new W.Event('change', {bubbles: true}));
      }
      await f.esperar(1200);
      await f.focar(await f.achar('.k-folha .k-lista', 4000), {margem: 6}); await f.esperar(300);
    }},
  {legenda: 'Cartaz vira evento: o Gemini lê título, data, local e temas, e a pessoa confere antes de publicar.',
    async fazer(f) {
      const cartaz = await f.porTexto('.k-folha button', /^Cartaz/, 2000); await f.focar(cartaz, {margem: 4}); await f.clicar(cartaz); await f.esperar(700);
      const seguir = await f.porTexto('.k-folha button', /^Continuar$/, 2000); await f.focar(seguir); await f.clicar(seguir); await f.esperar(1600);
      const ler = await f.porTexto('.app-tela button', /Ler com IA/, 5000); await f.focar(ler?.closest('.k-secao') ?? await f.achar('.app-tela'), {margem: 4}); await f.esperar(300);
    }},
  {legenda: 'Grade por print ou PDF do SIGAA: a API do Grupo 09 faz o OCR e o Gemini transcreve as turmas.',
    async fazer(f) {
      f.ir('grade/como'); await f.esperar(1300);
      const op = await f.porTexto('.app-tela .k-opcao', /Foto ou print/, 4000); await f.focar(op ?? await f.achar('.app-tela'), {margem: 4}); await f.esperar(300);
    }},
  {legenda: 'Contagem de faltas, com projeção: avisa antes de chegar no limite de cada disciplina.',
    async fazer(f) { f.ir('perfil/faltas'); await f.esperar(1500); await f.focar(await f.achar('.app-tela', 2000), {sem: true}); await f.esperar(300); }},
  {legenda: 'Fluxograma do curso, com o que já foi feito e o que libera em seguida. Vem do RUmo, do Grupo 04.', se: (f) => f.rumo,
    async fazer(f) { f.ir('fluxo'); await f.esperar(1500); await f.focar(await f.achar('.app-tela', 9000), {sem: true}); await f.esperar(300); }},
  {legenda: 'RU: o cardápio de hoje, montado no prato em 3D.',
    async fazer(f) { f.ir(''); await f.esperar(500); const aba = await f.achar('.aba-ru', 3000); await f.focar(aba); await f.clicar(aba); if (!aba) f.ir('ru'); await f.esperar(1800); await f.focar(await f.achar('.app-tela'), {sem: true}); await f.esperar(300); }},
  {legenda: 'Na avaliação do almoço, a foto da bandeja vira marcas: o Gemini diz o que veio do cardápio e o tamanho da porção.',
    async fazer(f) {
      f.ir('avaliar/almoco'); await f.esperar(1500);
      const foto = await f.porTexto('.k-folha button', /bandeja/i, 4000); await f.focar(foto?.closest('.k-cartao') ?? await f.achar('.k-folha'), {margem: 4}); await f.esperar(300);
    }},
  {legenda: 'Eventos do campus, filtrados pelos interesses do estudante.',
    async fazer(f) {
      // A avaliação é uma folha por cima das abas: a navegação por rota fecha ela.
      f.ir('eventos'); await f.esperar(1500);
      await f.focar(await f.achar('.app-tela .k-lista', 5000), {margem: 6}); await f.esperar(300);
    }},
  {legenda: 'Perfil: o pet evolui com as missões da semana.',
    async fazer(f) {
      const aba = await f.achar('.aba-perfil', 3000); await f.focar(aba); await f.clicar(aba); if (!aba) f.ir('perfil');
      await f.esperar(1400); await f.focar(await f.achar('.perfil-pet', 4000), {margem: 4}); await f.esperar(1500);
      const m = await f.porTexto('.app-tela .k-cartao', /Missões da semana/, 1500); if (m) { await f.focar(m, {margem: 4}); }
      await f.esperar(300);
    }},
  {legenda: '“O que o Milton sabe de você”: tudo o que foi aprendido, com onde é usado e um botão para apagar.',
    async fazer(f) {
      f.ir('perfil/sabe'); await f.esperar(1500); await f.focar(await f.achar('.app-tela', 2000), {sem: true}); await f.esperar(300);
    }},
];

/** Digita no chat de verdade e espera a resposta do RAG. */
async function perguntarNoChat(f: Ferramentas, texto: string) {
  const caixa = await f.achar('#mensagem', 2500) as HTMLTextAreaElement | null;
  if (caixa) { await f.focar(caixa); await f.clicar(caixa); await f.digitar(caixa, texto); await f.esperar(500); }
  const enviar = caixa?.form?.querySelector('button[type="submit"]') as HTMLElement | null;
  if (enviar) { await f.focar(enviar); await f.clicar(enviar); } else f.avisar('milton-perguntar', texto);
  await f.esperar(600); await f.focar(await f.achar('#conversa', 3000), {margem: 0});
  await f.esperarResposta(70000);
  const ultima = [...f.d.querySelectorAll('#conversa .chat-resposta')].at(-1);
  if (ultima) { ultima.scrollIntoView({block: 'nearest'}); await f.focar(ultima, {margem: 6}); }
  await f.esperar(300);
}

export interface Tour {iniciar(): Promise<void>; parar(): void; pular(): void; readonly rodando: boolean; readonly terminou: boolean}

export function criarTour(raiz: HTMLElement, aoLegenda: (texto: string, i: number, total: number) => void): Tour {
  const iframe = raiz.querySelector('iframe') as HTMLIFrameElement;
  const holofote = raiz.querySelector('.holofote') as HTMLElement;
  const cursor = raiz.querySelector('.cursor') as HTMLElement;
  // A demonstração não anda sozinha: cada passo faz suas ações e espera o → (proximo). Com → no meio de um
  // passo, as esperas dele zeram (apressar) e ele termina logo.
  let geracao = 0, rodando = false, terminou = false, pularPasso: (() => void) | null = null, proximo: (() => void) | null = null, apressar = false;

  const montarFerramentas = (minha: number): Ferramentas => {
    const vivo = () => { if (minha !== geracao) throw new Parado(); };
    const w = () => iframe.contentWindow as Ferramentas['w'];
    const d = () => iframe.contentDocument!;
    const esperar = (ms: number) => new Promise<void>((ok, nao) => {
      if (apressar) ms = 0;
      const id = setTimeout(() => { pularPasso = null; minha === geracao ? ok() : nao(new Parado()); }, ms);
      pularPasso = () => { clearTimeout(id); pularPasso = null; ok(); };
    });
    const achar: Ferramentas['achar'] = async (sel, ms = 2500) => {
      const fim = performance.now() + ms;
      for (;;) {
        vivo();
        const el = typeof sel === 'string' ? d().querySelector(sel) : sel();
        if (el) return el as HTMLElement;
        if (performance.now() > fim) return null;
        await new Promise((r) => setTimeout(r, 120));
      }
    };
    const porTexto: Ferramentas['porTexto'] = (sel, texto, ms) =>
      achar(() => [...d().querySelectorAll(sel)].find((e) => texto.test(e.textContent || '')), ms);
    let cx = 196, cy = 700;
    // O destaque segue o elemento enquanto o passo dura: folhas sobem e listas crescem depois de medidas
    // (a folha do dia sobe quando os dados de exemplo chegam), e um destaque fixo ficava torto.
    let seguindo: number | undefined;
    const pousar = (el: Element, margem: number) => {
      const q = el.getBoundingClientRect();
      const vw = iframe.clientWidth, vh = iframe.clientHeight;
      const x = Math.max(4, q.left - margem), y = Math.max(4, q.top - margem);
      const l = Math.min(vw - 8, q.width + margem * 2), a = Math.min(vh - 8 - y, q.height + margem * 2);
      Object.assign(holofote.style, {left: `${x}px`, top: `${y}px`, width: `${l}px`, height: `${a}px`});
      return q;
    };
    const focar: Ferramentas['focar'] = async (el, {margem = 8, sem = false} = {}) => {
      vivo();
      clearInterval(seguindo);
      if (!el) { holofote.classList.remove('ligado', 'moldura'); return; }
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > iframe.clientHeight) { el.scrollIntoView({block: 'center'}); await new Promise((ok) => setTimeout(ok, 350)); }
      const q = pousar(el, margem);
      seguindo = window.setInterval(() => { if (minha !== geracao || !el.isConnected) clearInterval(seguindo); else pousar(el, margem); }, 120);
      holofote.classList.toggle('ligado', !sem);
      holofote.classList.toggle('moldura', sem);
      cx = q.left + Math.min(q.width * .5, 60 + q.width * .2); cy = q.top + q.height * .55;
      Object.assign(cursor.style, {transform: `translate(${cx}px, ${cy}px)`});
      cursor.classList.add('visivel');
      await esperar(750);
    };
    const clicar: Ferramentas['clicar'] = async (el) => {
      vivo();
      if (!el) return;
      cursor.classList.remove('clique'); void cursor.offsetWidth; cursor.classList.add('clique');
      await esperar(260);
      (el as HTMLElement).focus?.({preventScroll: true});
      (el as HTMLElement).click();
    };
    const digitar: Ferramentas['digitar'] = async (el, texto) => {
      if (!el) return;
      const proto = el instanceof (w() as unknown as typeof globalThis).HTMLTextAreaElement ? (w() as unknown as typeof globalThis).HTMLTextAreaElement.prototype : (w() as unknown as typeof globalThis).HTMLInputElement.prototype;
      const definir = Object.getOwnPropertyDescriptor(proto, 'value')!.set!;
      definir.call(el, '');
      for (const c of texto) {
        vivo();
        definir.call(el, el.value + c);
        el.dispatchEvent(new (w() as unknown as typeof globalThis).Event('input', {bubbles: true}));
        await new Promise((r) => setTimeout(r, apressar ? 0 : 55 + Math.random() * 70));
      }
    };
    const esperarResposta: Ferramentas['esperarResposta'] = async (ms = 60000) => {
      await esperar(1200);
      const fim = performance.now() + ms;
      while (performance.now() < fim) {
        vivo();
        const pensando = d().getElementById('pensando');
        if (!pensando) return;
        let pulou = false;
        await Promise.race([new Promise((r) => setTimeout(r, 400)), new Promise<void>((r) => { pularPasso = () => { pulou = true; r(); }; })]);
        if (pulou) return;
      }
    };
    const avisar: Ferramentas['avisar'] = (nome, dado) => { w().dispatchEvent(new (w() as unknown as typeof globalThis).CustomEvent(nome, {detail: dado})); };
    const ir = (tela: string) => avisar('fcte-ir', tela);
    return {avisar, get w() { return w(); }, get d() { return d(); }, achar, porTexto, focar, clicar, digitar, ir, esperar, esperarResposta, rumo: false};
  };

  const carregar = () => new Promise<void>((ok) => {
    prepararDemo();
    // Conversa limpa a cada passeio (o chat guarda os turnos na sessão, que o iframe compartilha).
    sessao.apagar(CHAVES.conversa);
    // O celular mostra o app no tema claro (o mesmo do cartaz), seja qual for o tema salvo no navegador.
    iframe.addEventListener('load', () => { iframe.contentDocument!.documentElement.dataset.theme = 'light'; ok(); }, {once: true});
    iframe.src = '/?demo=1';
  });

  return {
    get rodando() { return rodando; },
    get terminou() { return terminou; },
    async iniciar() {
      const minha = ++geracao;
      rodando = true; terminou = false;
      holofote.classList.remove('ligado', 'moldura'); cursor.classList.remove('visivel');
      aoLegenda('Abrindo o app em modo demonstração: grade, fluxo e eventos de exemplo, guardados só neste navegador.', 0, PASSOS.length);
      await carregar();
      const f = montarFerramentas(minha);
      try {
        await f.esperar(1500);
        // O RUmo responde 401 sem o token no servidor: aí os passos dele ficam de fora.
        f.rumo = await rumoGet('grafo', {curriculo_id: 'software-2024-2'}).then(() => true, (e: ErroRumo) => e.status !== 0 && e.status !== 401 && e.status < 500);
        const ativos = PASSOS.filter((p) => !p.se || p.se(f));
        for (let i = 0; i < ativos.length; i++) {
          if (minha !== geracao) return;
          apressar = false;
          aoLegenda(ativos[i].legenda, i + 1, ativos.length);
          try { await ativos[i].fazer(f); } catch (e) { if (e instanceof Parado) throw e; console.warn('passo do tour', i, e); }
          // Espera o → de quem apresenta para seguir.
          await new Promise<void>((ok) => { proximo = ok; });
        }
        terminou = true;
        aoLegenda('Fim do passeio. Tudo isso é o app real, rodando com dados de exemplo.', ativos.length, ativos.length);
      } catch (e) {
        if (!(e instanceof Parado)) console.warn(e);
      } finally {
        if (minha === geracao) rodando = false;
      }
    },
    parar() { geracao++; rodando = false; pularPasso = null; proximo = null; apressar = false; holofote.classList.remove('ligado', 'moldura'); cursor.classList.remove('visivel'); },
    pular() {
      if (proximo) { const ok = proximo; proximo = null; ok(); return; }
      apressar = true; pularPasso?.();
    },
  };
}
