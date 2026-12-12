/* Busca: campo, lista de resultados, voz, atalhos e a escolha de partida/destino. */
import {entenderFrase} from '../../campus/rota_link.ts';
import {iconeHtml} from '../../shared/icone-ambiente.ts';
import {imgFigma} from '../../ui/figma-urls.ts';
import {miltonSvg} from '../../ui/milton.ts';
import {lerGrade} from '../../app/grade.ts';
import {guia} from '../../pets/guia.ts';
import {perguntarNaConversa} from '../../shared/milton.ts';
import {$, LARGO, ATALHOS, distanciaM, type Ponta, type Item, type SpeechRecognitionLike} from './comum.ts';
import type {Nav} from './estado.ts';

export function instalarBusca(nav: Nav): void {
  /* ---------------------------------------------------------------- listas */
  function botaoItem(rotulo: string, extra: string, icone: string, ir: () => void): HTMLLIElement {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cp-item';
    b.setAttribute('role', 'option');
    b.innerHTML = `<span class="ico">${icone || imgFigma('destaques/local', 24)}</span>`;
    const txt = document.createElement('span');
    txt.className = 'txt';
    const forte = document.createElement('strong'), peq = document.createElement('small');
    forte.textContent = rotulo; peq.textContent = extra;
    txt.append(forte, peq);
    b.append(txt);
    b.insertAdjacentHTML('beforeend', imgFigma('acoes/avancar', 18, 'seta'));
    b.addEventListener('click', ir);
    li.append(b);
    return li;
  }

  function montarListaPredios() {
    const ul = $('lista-predios');
    const comPlanta = nav.indice.filter((it) => it.alvo.tipo === 'predio' && nav.plantas.has(it.predio));
    ul.replaceChildren(...comPlanta.map((it) => {
      const pl = nav.plantas.get(it.predio)!;
      const n = pl.doc.features.filter((f) => f.properties.tipo === 'ambiente' && f.properties.nomeado).length;
      return botaoItem(it.rotulo, `${it.extra}, ${n} ambientes`, it.icone, () => nav.escolher(it));
    }));
  }

  function mostrarLista(titulo: string, itens: Item[], pergunta = '') {
    $('lista-titulo').textContent = titulo === 'Resultados'
      ? (!itens.length && pergunta ? `${guia().nome} responde` : `${new Set(itens.map((i) => `${i.rotulo}|${i.extra}`)).size} ${itens.length === 1 ? 'resultado' : 'resultados'}`)
      : titulo;
    const lis: HTMLLIElement[] = [];
    // Busca (Figma 52:2833): mais perto primeiro e "2 min a pé" quando há GPS; o mesmo nome no
    // mesmo prédio e andar vira uma linha só ("Sanitário Feminino · UAC · Térreo · 2 aqui").
    const comDist = itens.map((it) => ({it, m: nav.meuPonto ? Math.round(distanciaM(nav.meuPonto, it.centro) * 1.25) : null}));
    if (nav.meuPonto && titulo !== 'Resultados') comDist.sort((a, b) => (a.m ?? 0) - (b.m ?? 0));
    const grupos = new Map<string, {it: Item; m: number | null; n: number}>();
    for (const x of comDist) {
      const chave = `${x.it.rotulo}|${x.it.extra}`;
      const g = grupos.get(chave);
      if (g) { g.n++; if (x.m !== null && (g.m === null || x.m < g.m)) { g.m = x.m; g.it = x.it; } }
      else grupos.set(chave, {...x, n: 1});
    }
    for (const {it, m, n} of grupos.values()) {
      const extra = [it.extra, m !== null ? `${Math.max(1, Math.round(m / 75))} min a pé` : '', n > 1 ? `${n} aqui` : ''].filter(Boolean).join(', ');
      lis.push(botaoItem(it.rotulo, extra, it.icone, () => nav.escolher(it)));
    }
    // Como no Figma (Busca): "Perguntar ao Milton" no fim; sozinho quando nada bate.
    // (29/11) O Milton responde também sobre RU, eventos, disciplinas e transporte: quando a
    // busca é uma pergunta ou fala disso, perguntar a ele vem primeiro.
    if (pergunta && !nav.escolhendo) {
      const assunto = /\?|^(o que|oq|quando|qual|quais|quanto|como|tem |que horas|cad[eê])|\b(ru|card[aá]pio|almo[cç]o|jantar|caf[eé]|comida|evento|palestra|hackathon|disciplina|mat[eé]ria|aula|prova|professor|[oô]nibus|transporte|circular|metr[oô]|carona|hor[aá]rio)\b/i.test(pergunta.trim());
      const li = botaoItem(`Perguntar ${guia().pro}: “${pergunta.length > 48 ? `${pergunta.slice(0, 46)}…` : pergunta}”`,
        assunto ? 'Lugares, RU, eventos, disciplinas e transporte' : `${guia().ele} responde e te leva até lá`,
        miltonSvg(32, assunto ? 'pensando' : 'neutro'), () => { sairDaBusca(); nav.inicio(); perguntarNaConversa(pergunta); });
      li.classList.add('cp-perguntar');
      if (assunto) lis.unshift(li); else lis.push(li);
    }
    if (!lis.length) {
      const li = document.createElement('li');
      li.className = 'cp-vazio';
      li.textContent = nav.plantas.size ? 'Nada encontrado com esse nome.' : 'Carregando as plantas dos prédios…';
      lis.push(li);
    }
    $('resultados').replaceChildren(...lis);
    nav.mostrar('v-lista', 'alto');
  }

  /* ---------------------------------------------------------------- busca */
  const campo = $('busca') as HTMLInputElement;
  function sairDaBusca() {
    campo.value = '';
    $('limpar').hidden = true;
    campo.blur();
  }
  campo.addEventListener('input', () => {
    const q = campo.value;
    $('limpar').hidden = !q;
    if (!q.trim()) {
      if (nav.escolhendo) listaDeEscolha(); else if (!$('v-lista').hidden) nav.inicio();
      return;
    }
    const titulo = nav.escolhendo === 'origem' ? 'De onde você vai sair?' : nav.escolhendo === 'destino' ? 'Para onde você vai?' : 'Resultados';
    const frase = nav.escolhendo ? null : entenderFrase(q);
    mostrarLista(titulo, frase ? [] : nav.procurar(q), q.trim().length > 2 ? q.trim() : '');
    if (frase) {
      const li = botaoItem(frase.de ? `De ${frase.de} para ${frase.para}` : `Ir para ${frase.para}`, 'Traçar a rota a pé', imgFigma('acoes/passo-a-passo', 24), () => rotaPorFrase(frase));
      $('resultados').prepend(li);
    }
  });
  campo.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); $('resultados').querySelector<HTMLButtonElement>('button')?.click(); }
    if (e.key === 'Escape') { sairDaBusca(); nav.voltarVista(); }
  });
  campo.addEventListener('focus', () => { if (campo.value.trim()) nav.altura('alto'); });
  $('limpar').addEventListener('click', () => { campo.value = ''; $('limpar').hidden = true; campo.focus(); campo.dispatchEvent(new Event('input')); });
  $('busca-voltar').addEventListener('click', () => $('lista-voltar').click());
  $('lista-voltar').addEventListener('click', () => { sairDaBusca(); if (nav.escolhendo) { nav.escolhendo = null; nav.mostrar('v-rota', 'meio', false); } else nav.voltarVista(); });

  /* "da LDTEA pra I10", "estou na UED e quero ir pra cantina": abre a rota já com as duas pontas. */
  function rotaPorFrase(frase: {de: string | null; para: string}) {
    const achar = (t: string): Ponta | null => {
      if (/^(aqui|onde estou|minha localiza)/i.test(t)) return nav.meuPonto ? {tipo: 'ponto', lngLat: nav.meuPonto, nome: 'Sua localização'} : null;
      return nav.procurar(t)[0]?.alvo || null;
    };
    const para = achar(frase.para);
    if (!para) { nav.aviso(`Não achei "${frase.para}". Tenta pelo nome ou código da sala?`, 4500); return; }
    const de = frase.de ? achar(frase.de) : null;
    if (frase.de && !de) { nav.aviso(`Não achei "${frase.de}". Tenta pelo nome ou código da sala?`, 4500); return; }
    sairDaBusca();
    nav.abrirRota(para, de);
  }

  /* Voz: "estou na UED e quero ir para a cantina" (reconhecimento de fala do navegador). */
  const Reconhecer = (window as unknown as {SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike}).SpeechRecognition
    || (window as unknown as {webkitSpeechRecognition?: new () => SpeechRecognitionLike}).webkitSpeechRecognition;
  if (Reconhecer) {
    const mic = $('falar');
    mic.hidden = false;
    mic.addEventListener('click', () => {
      const r = new Reconhecer();
      r.lang = 'pt-BR';
      mic.setAttribute('aria-pressed', 'true');
      nav.aviso('Fale, por exemplo: "estou na UED e quero ir para a cantina"');
      r.onresult = (ev) => {
        campo.value = ev.results[0][0].transcript;
        const frase = entenderFrase(campo.value);
        if (frase) rotaPorFrase(frase);
        else if (!nav.procurar(campo.value).length) { const t = campo.value; sairDaBusca(); perguntarNaConversa(t); }
        else { campo.focus(); campo.dispatchEvent(new Event('input')); }
      };
      r.onend = () => mic.setAttribute('aria-pressed', 'false');
      r.onerror = () => nav.aviso('Não consegui ouvir. Tente digitar.');
      r.start();
    });
  }


  /* ---------------------------------------------------------------- atalhos */
  const atalhos = $('atalhos');
  atalhos.replaceChildren(...ATALHOS.map((a) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'u-chip';
    b.setAttribute('aria-pressed', 'false');
    b.innerHTML = `<span class="bola">${iconeHtml(a.icone)}</span>`;
    b.append(a.nome);
    b.addEventListener('click', () => {
      for (const x of atalhos.querySelectorAll('button')) x.setAttribute('aria-pressed', String(x === b));
      const itens = nav.indice.filter((it) => {
        if (!it.sala) return false;
        const f = nav.plantas.get(it.predio)?.doc.features.find((x) => String(x.properties.id) === it.sala);
        return f && a.cats.includes(String(f.properties.categoria)) && (!a.filtro || a.filtro.test(it.rotulo));
      });
      mostrarLista(a.nome, itens);
    });
    return b;
  }));

  /* (08/12) A busca do mapa é a caixa do Milton, como no RU e nos Eventos: o campo aceita
     lugar e pergunta (entenderFrase), e o ícone é o rosto dele no lugar da lupa. */
  function dicaDaBusca() { return `Pergunte algo ${guia().ao}…`; }
  campo.placeholder = dicaDaBusca();
  campo.setAttribute('aria-label', `Buscar um lugar ou perguntar ${guia().ao}`);
  $('milton-busca').innerHTML = miltonSvg(26, 'neutro');
  $('milton-busca').classList.add('cp-search-milton--rosto');
  function definirPonta(x: Ponta, qual: 'origem' | 'destino' | null = nav.escolhendo) {
    const lado = qual || 'destino';
    nav.escolhendo = null;
    sairDaBusca();
    campo.placeholder = dicaDaBusca();
    if (!nav.rota) nav.rota = {origem: null, destino: null, acessivel: false, resultado: null};
    nav.rota[lado] = x;
    nav.mostrar('v-rota', 'meio', false);
    nav.atualizarCampos();
    nav.calcular();
  }
  const PRINCIPAIS = ['ued', 'uac', 'ldtea', 'ru'];
  /** Prédios para tocar direto (os quatro grandes primeiro), sem precisar digitar. */
  function sugestoesDePredio(): Item[] {
    return nav.indice.filter((it) => it.alvo.tipo === 'predio' && it.predio)
      .sort((a, b) => ((PRINCIPAIS.indexOf(a.predio) + 1 || 99) - (PRINCIPAIS.indexOf(b.predio) + 1 || 99)) || a.rotulo.localeCompare(b.rotulo));
  }
  /** Salas das suas aulas (grade), para ir de uma aula a outra sem digitar. */
  function salasDasAulas(): Item[] {
    const vistas = new Set<string>(), out: Item[] = [];
    for (const a of lerGrade()) {
      if (!a.predio || !a.sala || vistas.has(`${a.predio}/${a.sala}`)) continue;
      vistas.add(`${a.predio}/${a.sala}`);
      const it = nav.indice.find((x) => x.alvo.tipo === 'sala' && x.predio === a.predio && x.sala === a.sala);
      if (it) out.push({...it, extra: `Aula, ${a.nome}`});
    }
    return out;
  }
  function listaDeEscolha() {
    const titulo = nav.escolhendo === 'origem' ? 'De onde você vai sair?' : 'Para onde você vai?';
    const lado = nav.escolhendo === 'origem' ? 'destino' : 'origem';
    const outra = nav.rota?.[lado];
    const aulas = salasDasAulas().filter((it) => !(outra?.tipo === 'sala' && it.alvo.tipo === 'sala' && outra.id === it.alvo.id && outra.predio === it.alvo.predio));
    mostrarLista(titulo, [...aulas, ...sugestoesDePredio()]);
    const dica = document.createElement('li');
    dica.className = 'cp-vazio dica-escolha';
    dica.textContent = 'Toque num prédio ou digite o nome da sala na busca lá em cima.';
    $('resultados').prepend(dica);
  }
  function escolherCampo(qual: 'origem' | 'destino') {
    nav.escolhendo = qual;
    campo.value = '';
    $('limpar').hidden = true;
    campo.placeholder = qual === 'origem' ? 'Digite de onde vai sair' : 'Digite para onde vai';
    listaDeEscolha();
    if (LARGO.matches) campo.focus();   // no celular não abre o teclado sozinho: a lista já dá para tocar
  }
  campo.addEventListener('blur', () => { setTimeout(() => { if (!nav.escolhendo) campo.placeholder = dicaDaBusca(); }, 200); });

  Object.assign(nav, {montarListaPredios, mostrarLista, sairDaBusca, escolherCampo, listaDeEscolha, dicaDaBusca, definirPonta});
}
