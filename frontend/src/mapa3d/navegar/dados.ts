/* Dados do mapa: campus e plantas, índice da busca, motor de rotas no Worker e as pontes com o Milton e a maquete. */
import {type ResultadoRota} from '../../campus/rotas.ts';
import {registrarNavegacaoChat} from '../../campus/navegacao_chat.ts';
import {infoDe} from '../../shared/ambientes.ts';
import {FIGMA_DE} from '../../ui/figma-urls.ts';
import {tipoDoPredio} from '../../campus/predios_icones.ts';
import {type Colecao, type LngLat, type Planta} from '../../shared/tipos.ts';
import {PARADAS} from '../../app/dia.ts';
import {registrarNavDia} from '../maquete.ts';
import {fecharConversa} from '../../shared/milton.ts';
import {dados, planta, plantas as plantasDoServidor, talvez} from '../../shared/api.ts';
import {semAcento} from '../../shared/texto.ts';
import {nomeDoAndar} from '../../shared/andares.ts';
import {$, limpar, LARGO, anelDe, dentroDoAnel, centroDe, type Ponta, type Item} from './comum.ts';
import type {Nav} from './estado.ts';

export function instalarDados(nav: Nav): void {
  /* ---------------------------------------------------------------- dados e índice */
  let rotasProntas: (() => void) | null = null;
  const esperaRotas = new Promise<void>((ok) => { rotasProntas = ok; });
  let worker: Worker | null = null;
  const pedidos = new Map<number, (r: ResultadoRota | null) => void>();
  let seq = 0;

  function alturaPiso(predio: string, andar: number) {
    const props = (nav.plantas.get(predio)?.doc as {properties?: {referencia_vertical_m?: number; pe_direito?: number}} | undefined)?.properties;
    if (!predio || !props) return .05;
    return (props.referencia_vertical_m ?? 0) + andar * (props.pe_direito ?? 4.1) + .12;
  }

  function montarIndice() {
    const itens: Item[] = [];
    for (const f of nav.campus?.features || []) {
      const p = f.properties;
      if (!['predio', 'quadra'].includes(String(p.tipo)) || !(p.nome || p.predio)) continue;
      const planta = p.predio ? nav.plantas.get(String(p.predio)) : undefined;
      const tipo = tipoDoPredio({...p, nome: `${p.nome || ''} ${planta?.titulo || ''}`});
      const rotulo = planta ? `${planta.nome}${planta.titulo ? `, ${planta.titulo}` : ''}` : String(p.nome || p.predio);
      const anel = anelDe(f);
      itens.push({rotulo, extra: planta ? `${planta.andares.length} ${planta.andares.length === 1 ? 'andar' : 'andares'}` : tipo.rotulo,
        icone: FIGMA_DE[tipo.tipo] || 'destaques/local', chave: semAcento(`${rotulo} ${p.nome || ''} ${p.predio || ''} ${tipo.rotulo}`), limpa: limpar(`${rotulo} ${p.predio || ''}`),
        alvo: {tipo: 'predio', feicao: f, nome: planta?.nome || String(p.nome || p.predio)}, centro: centroDe(anel), predio: String(p.predio || p.id || '')});
    }
    for (const pl of nav.plantas.values()) {
      for (const f of pl.doc.features) {
        const s = f.properties;
        if (s.tipo !== 'ambiente' || !s.nomeado) continue;
        const info = infoDe(s);
        const centro = (s.rotulo as LngLat) || centroDe(anelDe(f));
        itens.push({rotulo: String(s.nome), extra: `${pl.nome}, ${nomeDoAndar(pl.andares, Number(s.andar))}`, icone: (info.icone && FIGMA_DE[info.icone]) || 'destaques/local',
          chave: semAcento(`${s.nome} ${info.um} ${s.id} ${pl.nome} ${pl.titulo || ''}`), limpa: limpar(`${s.nome} ${s.id}`),
          alvo: {tipo: 'sala', predio: pl.id, id: String(s.id), nome: `${s.nome} (${pl.nome})`}, centro, predio: pl.id, sala: String(s.id), andar: Number(s.andar)});
      }
    }
    nav.indice = itens;
  }

  function procurar(q: string): Item[] {
    const t = semAcento(q).trim();
    if (!t) return [];
    const partes = t.split(/\s+/), qLimpa = limpar(q);
    const achados = nav.indice.filter((it) => partes.every((p) => it.chave.includes(p) || it.limpa.includes(limpar(p))));
    const nota = (it: Item) => {
      const r = limpar(it.rotulo);
      return (r === qLimpa ? 0 : r.startsWith(qLimpa) ? 1 : r.includes(qLimpa) ? 2 : 3) + (it.sala ? .5 : 0);
    };
    return achados.sort((a, b) => nota(a) - nota(b) || a.rotulo.length - b.rotulo.length).slice(0, 40);
  }

  async function carregar() {
    const [c, lista] = await Promise.all([
      dados<Colecao>('campus.geojson'), talvez(plantasDoServidor()).then((l) => l ?? []),
    ]) as [Colecao, {id: string; nome: string; titulo?: string; ambientes: number}[]];
    nav.campus = c;
    montarIndice();
    const docs = await Promise.all(lista.filter((p) => p.ambientes > 0).map(async (meta) => {
      try {
        const doc = await planta<Colecao & {properties: {andares: {nivel: number; nome: string}[]}}>(meta.id);
        const predio = c.features.find((f) => ['predio', 'quadra'].includes(String(f.properties.tipo)) && f.properties.predio === meta.id);
        if (!predio) return null;
        doc.features = doc.features.filter((f) => ['ambiente', 'piso', 'porta', 'parede', 'degrau', 'rampa_trecho', 'elemento_3d'].includes(String(f.properties.tipo)));
        return {id: meta.id, nome: meta.nome, titulo: meta.titulo, doc, andares: doc.properties.andares, andar: doc.properties.andares[0]?.nivel ?? 0, predio} as Planta;
      } catch { return null; }
    }));
    for (const p of docs) if (p) nav.plantas.set(p.id, p);
    montarIndice();
    // A ficha de um prédio já estava aberta antes das plantas chegarem: refaz com andares e "Ver por dentro".
    const aberto = nav.predioNaFicha;
    if (aberto && nav.plantas.has(aberto.predio) && !$('v-detalhe').hidden && $('d-nome').textContent === aberto.rotulo) {
      nav.preencherPredio(nav.indice.find((x) => x.alvo.tipo === 'predio' && x.predio === aberto.predio) || aberto);
      if (!LARGO.matches) document.documentElement.style.setProperty('--folha', `${nav.alturaDaFolha()}px`);
    }
    // motor de rotas num Worker (o A* não trava o mapa)
    try {
      worker = new Worker(new URL('../../campus/rotas_worker.ts', import.meta.url), {type: 'module'});
      worker.onmessage = ({data}) => {
        if (data.tipo === 'pronto') rotasProntas?.();
        if (data.tipo === 'rota') { pedidos.get(data.id)?.(data.r); pedidos.delete(data.id); }
      };
      worker.onerror = () => { for (const f of pedidos.values()) f(null); pedidos.clear(); };
      worker.postMessage({tipo: 'iniciar', campus: c, chaoUrl: '/assets/data/chao.geojson', plantas: [...nav.plantas.values()].map(({id, nome, titulo, doc, andares, predio}) => ({id, nome, titulo, doc, andares, andar: 0, predio}))});
    } catch (e) { console.warn('rotas sem Worker', e); }
    registrarChat();
    registrarMaquete();
    nav.aplicarHash();
  }

  /* O Milton (campus/chat) pergunta ao mapa e pede para mostrar a rota: ponte em navegacao_chat.ts. */
  function registrarChat() {
    const limite = nav.campus?.features.find((f) => f.properties.tipo === 'campus');
    // prédios com nome como ponto de partida; os maiores (mais ambientes na planta: UAC, UED, LDTEA, RU) na frente
    const predios = () => (nav.campus?.features || [])
      .filter((f) => f.properties.tipo === 'predio' && f.properties.predio && f.properties.nome)
      .map((f) => {
        const id = String(f.properties.predio), nome = nav.plantas.get(id)?.nome || String(f.properties.nome);
        return {chave: `b:${f.properties.id}`, predio: id, rotulo: `Prédio, ${nome}`, alvo: {tipo: 'predio' as const, feicao: f, nome},
          tamanho: nav.plantas.get(id)?.doc.features.filter((x) => x.properties.tipo === 'ambiente').length || 0};
      })
      .sort((a, b) => b.tamanho - a.tamanho || a.rotulo.localeCompare(b.rotulo))
      .map(({tamanho: _, ...o}) => o);
    registrarNavegacaoChat({
      local: (predio, id) => {
        const p = nav.plantas.get(predio), f = p?.doc.features.find((x) => x.properties.tipo === 'ambiente' && String(x.properties.id) === id);
        if (!p || !f) return null;
        const andar = Number(f.properties.andar) || 0;
        return {predio_id: predio, predio: p.nome, ambiente_id: id, nome: String(f.properties.nome || id), andar,
          andar_nome: nomeDoAndar(p.andares, andar), categoria: String(f.properties.categoria || 'sala'), fonte_n: 1};
      },
      existe: (l) => {
        const f = nav.plantas.get(l.predio_id)?.doc.features.find((x) => x.properties.tipo === 'ambiente' && String(x.properties.id) === l.ambiente_id);
        return Boolean(f && f.properties.andar === l.andar && f.properties.nome === l.nome);
      },
      // primeiro os prédios ("estou na UED"), depois as salas de cada planta
      origens: () => [...predios(), ...[...nav.plantas.values()].flatMap((p) => p.doc.features
        .filter((f) => f.properties.tipo === 'ambiente' && f.properties.nomeado && f.properties.id && !['jardim', 'outro'].includes(String(f.properties.categoria)))
        .map((f) => ({chave: `${p.id}/${f.properties.id}`, predio: p.id, rotulo: `${p.nome}, ${nomeDoAndar(p.andares, Number(f.properties.andar))}, ${f.properties.nome} (${f.properties.id})`})))
        .sort((a, b) => a.rotulo.localeCompare(b.rotulo))],
      gps: () => nav.gps.obter(),
      andares: (id) => nav.plantas.get(id)?.andares || [],
      dentroDoCampus: (p) => (limite ? dentroDoAnel(p, anelDe(limite)) : true),
      predioEm: (p) => {
        const f = nav.campus?.features.find((x) => ['predio', 'quadra'].includes(String(x.properties.tipo)) && dentroDoAnel(p, anelDe(x)));
        return f ? {id: String(f.properties.predio || f.properties.id), nome: String(f.properties.nome || ''), aoArLivre: Boolean(f.properties.ao_ar_livre)} : null;
      },
      rota: (origem, destino, acessivel) => pedirRota({...origem, nome: origem.nome || 'Partida'} as Ponta, {...destino, nome: destino.nome || 'Destino'} as Ponta, acessivel),
      exibir: (origem, destino, r, acessivel) => {
        nav.rota = {origem: {...origem, nome: origem.nome || 'Partida'} as Ponta, destino: {...destino, nome: destino.nome || 'Destino'} as Ponta, acessivel, resultado: r};
        ($('r-acessivel-chk') as HTMLInputElement).checked = acessivel;
        fecharConversa();
        nav.mostrar('v-rota', 'meio');
        nav.atualizarCampos();
        nav.mostrarResultado(r);
      },
    });
  }

  /* Maquete do dia (maquete.ts): pontos do dia ("predio/sala", "predio" ou "parada:i") no mapa
     e rotas a pé entre eles, com o mesmo motor da navegação. */
  function registrarMaquete() {
    const ponto = (p: string): {alvo: Ponta; pos: [number, number, number]} | null => {
      if (p.startsWith('parada:')) {
        const pr = PARADAS[Number(p.slice(7))] || PARADAS[0];
        return {alvo: {tipo: 'ponto', lngLat: pr.lngLat, nome: pr.nome}, pos: [pr.lngLat[0], pr.lngLat[1], .05]};
      }
      const [predio, sala] = p.split('/');
      const it = sala ? nav.indice.find((x) => x.predio === predio && x.sala === sala) : nav.indice.find((x) => x.alvo.tipo === 'predio' && x.predio === predio);
      return it ? {alvo: it.alvo, pos: [it.centro[0], it.centro[1], it.sala ? alturaPiso(predio, it.andar ?? 0) : .05]} : null;
    };
    registrarNavDia({
      ponto: (p) => ponto(p)?.pos || null,
      achar: (p) => {
        if (!p.startsWith('q:')) return ponto(p) ? p : null;
        const alvo = nav.lugarPorNome(p.slice(2));
        const achado = alvo?.tipo === 'sala' ? `${alvo.predio}/${alvo.id}` : alvo?.tipo === 'predio' ? String(alvo.feicao.properties.predio || '') : '';
        return achado && ponto(achado) ? achado : null;
      },
      rota: async (de, para) => {
        const a = ponto(de), b = ponto(para);
        if (!a || !b) return null;
        const r = await pedirRota(a.alvo, b.alvo, false);
        if (!r || 'erro' in r || !r.linhas?.length) return null;
        const {trechos, internos, pontos} = nav.trechosDa(r);
        return {trechos, internos, pontos, minutos: Math.max(1, Math.round(r.minutos))};
      },
    });
  }

  function pedirRota(origem: Ponta, destino: Ponta, acessivel: boolean): Promise<ResultadoRota | null> {
    return esperaRotas.then(() => new Promise((ok) => {
      const id = ++seq;
      pedidos.set(id, ok);
      worker!.postMessage({tipo: 'rota', id, origem, destino, acessivel});
      setTimeout(() => { if (pedidos.has(id)) { pedidos.delete(id); ok({erro: 'A rota demorou demais. Tente de novo.'}); } }, 25000);
    }));
  }

  Object.assign(nav, {carregar, procurar, alturaPiso, pedirRota});
}
