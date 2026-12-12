/* "De onde veio": a setinha embaixo de cada resposta do chat. Abre em camadas, para quem quer conferir
   sem pesar para quem só quer a resposta:
     1. quem respondeu e as fontes, cada uma com a linha exata marcada e o link que abre a página nela;
     2. o trecho inteiro, o caminho da pergunta até a resposta, e o que foi lido e não usado. */
import {useEffect, useId, useRef, useState, type ReactNode} from 'react';
import {acharProva, afirmacaoDaFonte, dataCurta, documentosQueConcordam, juntarFontes, linkNoPonto, site, type Afirmacao, type Fonte} from './origem.ts';

/** Trace do orquestrador do RUmo, resumido pelo backend (consultas_rag.resumir_trace). */
export interface TraceRumo {
  subperguntas: string[];
  execucoes: {agente: string; subpergunta: string; tempo_s: number | null; trechos: number | null; ferramenta: string; erro: string}[];
  validacao: {agente: string; aprovado: boolean; motivos: string[]}[];
  degradado: boolean; avisos: string[];
}
export interface ParteComOrigem {
  grupo?: string; dominio?: string; rotulo?: string; resposta?: string; encontrou_base?: boolean; indisponivel?: boolean; fallback?: boolean;
  fontes?: Fonte[]; afirmacoes?: Afirmacao[]; trechos?: Fonte[]; alertas?: string[]; pergunta?: string; trace?: TraceRumo;
  modelo?: string; tempo_ms?: number;
}
/** A citação tocada no texto; `vez` muda a cada toque, para abrir de novo a mesma fonte. */
export interface Foco {n: number; vez: number}

function quemRespondeu(p: ParteComOrigem) {
  if (p.dominio === 'mapa') return {nome: 'Mapa do campus', sub: 'Plantas mapeadas pelo Grupo 09', cor: 'mapa'};
  if (p.grupo === 'grupo09') return {nome: 'RAG do campus', sub: 'Grupo 09, serviços e lugares', cor: 'campus'};
  if (p.grupo === 'grupo04') return {nome: 'RUmo', sub: 'Grupo 04, RU e disciplinas', cor: 'rumo'};
  return {nome: p.rotulo || 'Kampi', sub: '', cor: 'mapa'};
}

const Seta = () => <svg className="or-seta" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9.5 6 6 6-6" /></svg>;
const Fora = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h10v10M19 5 6 18" /></svg>;

/** Gaveta que abre com altura animada; o conteúdo só existe enquanto aberta (ou fechando). */
function Gaveta({aberta, id, children}: {aberta: boolean; id: string; children: ReactNode}) {
  const [montada, setMontada] = useState(aberta);
  if (aberta && !montada) setMontada(true);
  return (
    <div id={id} className={`or-gaveta ${aberta ? 'aberta' : ''}`} inert={!aberta}
         onTransitionEnd={(e) => { if (e.target === e.currentTarget && !aberta) setMontada(false); }}>
      <div>{montada ? children : null}</div>
    </div>
  );
}

function Camada({titulo, resumo, children}: {titulo: string; resumo?: string; children: ReactNode}) {
  const [aberta, setAberta] = useState(false), id = useId();
  return (
    <div className="or-camada">
      <button type="button" className="or-camada-chave" aria-expanded={aberta} aria-controls={id} onClick={() => setAberta(!aberta)}>
        <span><strong>{titulo}</strong>{resumo ? <small>{resumo}</small> : null}</span><Seta />
      </button>
      <Gaveta aberta={aberta} id={id}>{children}</Gaveta>
    </div>
  );
}

function CartaoFonte({f, p, foco}: {f: Fonte & {ns: number[]}; p: ParteComOrigem; foco: Foco | null}) {
  const el = useRef<HTMLLIElement>(null), citacao = useRef<HTMLQuoteElement>(null), [inteiro, setInteiro] = useState(false);
  const vezEmFoco = foco && f.ns.includes(foco.n) ? foco.vez : 0;
  useEffect(() => {
    const li = el.current;
    if (!vezEmFoco || !li) return;
    li.classList.remove('em-foco'); void li.offsetWidth; li.classList.add('em-foco');
    // espera a gaveta abrir para rolar até a fonte certa
    const t = setTimeout(() => li.scrollIntoView({block: 'nearest', behavior: 'smooth'}), 420);
    return () => clearTimeout(t);
  }, [vezEmFoco]);
  // o trecho inteiro já abre rolado na parte marcada
  useEffect(() => {
    const q = citacao.current, m = q?.querySelector('mark');
    if (inteiro && q && m) q.scrollTop = m.getBoundingClientRect().top - q.getBoundingClientRect().top - 48;
  }, [inteiro]);
  const prova = f.trecho ? acharProva(f.trecho, afirmacaoDaFonte(f, p.resposta || '', p.afirmacoes), f.titulo) : null;
  const data = dataCurta(f.data_revisao || f.versao), interno = Boolean(f.url?.startsWith('/'));
  const url = interno ? f.url : linkNoPonto(f.url, prova, f.pagina);
  const rotulo = interno ? 'Ver no mapa' : url === f.url ? 'Abrir documento' : /#page=/.test(url || '') ? `Abrir na página ${f.pagina}` : 'Abrir no ponto exato';
  const linhas = prova ? prova.linhas.map((t, i) => ({t, i})).filter(({i}) => inteiro || (i >= prova.de && i <= prova.ate)) : [];
  const detalhes = [interno ? '' : site(f.url), f.pagina ? `página ${f.pagina}` : '', data ? `conferido em ${data.texto}` : ''].filter(Boolean);
  return (
    <li ref={el} className="or-fonte">
      <div className="or-fonte-topo">
        <span className="or-ns">{f.ns.map((n) => <span key={n} className="or-n">{n}</span>)}</span>
        <div>
          <strong>{f.titulo || f.doc_id || 'Fonte'}</strong>
          {detalhes.length ? <small>{detalhes.map((x) => <span key={x}>{x}</span>)}</small> : null}
        </div>
      </div>
      {linhas.length ? (
        <blockquote ref={citacao} className={inteiro ? 'inteiro' : ''}>
          {linhas.map(({t, i}) => <p key={i}>{prova!.marcadas.has(i) ? <mark>{t}</mark> : t}</p>)}
        </blockquote>
      ) : null}
      {data?.antiga ? <p className="or-aviso">Essa página foi conferida há mais de 6 meses. Vale abrir e confirmar.</p> : null}
      <div className="or-fonte-acoes">
        {url ? <a href={url} target={interno ? undefined : '_blank'} rel={interno ? undefined : 'noopener noreferrer'}>{rotulo}{interno ? null : <Fora />}</a> : null}
        {prova && prova.linhas.length > prova.ate - prova.de + 1 ? (
          <button type="button" aria-expanded={inteiro} onClick={() => setInteiro(!inteiro)}>{inteiro ? 'Só a parte que usei' : 'Trecho inteiro'}</button>
        ) : null}
      </div>
    </li>
  );
}

const seg = (ms: number) => (ms < 950 ? `${Math.max(1, Math.round(ms))} ms` : `${(ms / 1000).toFixed(1).replace('.', ',')} s`);
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const contarDocs = (fs: Fonte[]) => new Set(fs.map((f) => f.doc_id || f.titulo)).size;
const FERRAMENTA: Record<string, string> = {cardapio_do_dia: 'cardápio do dia', grafo_fluxo: 'fluxograma do curso', precos: 'tabela de preços', calendario: 'calendário acadêmico'};

/** O caminho da pergunta, como uma rota do mapa: partida, paradas e chegada. */
function Caminho({p, pergunta, roteamento}: {p: ParteComOrigem; pergunta?: string; roteamento?: string}) {
  const paradas: {t: string; d?: string}[] = [];
  const quem = quemRespondeu(p), fontes = p.fontes || [], lidos = p.trechos || [];
  if (pergunta) paradas.push({t: 'Você perguntou', d: `“${pergunta}”`});
  if (p.pergunta && pergunta && p.pergunta.trim().toLowerCase() !== pergunta.trim().toLowerCase()) paradas.push({t: 'Entendi assim', d: `“${p.pergunta}”`});
  paradas.push({t: p.dominio === 'mapa' ? 'Procurei no mapa do campus' : `Mandei para o ${quem.nome}`,
    d: roteamento === 'llm' ? 'A IA escolheu quem responde melhor' : 'Reconheci o assunto pelas palavras'});
  if (p.fallback) paradas.push({t: 'Usei o RAG reserva', d: 'O principal não respondeu a tempo'});
  for (const e of p.trace?.execucoes || []) {
    paradas.push({t: e.agente, d: [e.ferramenta ? `consultou: ${FERRAMENTA[e.ferramenta] || e.ferramenta.replace(/_/g, ' ')}` : '',
      e.trechos ? `leu ${plural(e.trechos, 'trecho', 'trechos')}` : '', typeof e.tempo_s === 'number' ? seg(e.tempo_s * 1000) : '', e.erro ? `falhou: ${e.erro}` : ''].filter(Boolean).join(', ')});
  }
  if (lidos.length) {
    paradas.push({t: `Li ${plural(lidos.length, 'trecho', 'trechos')} de ${plural(contarDocs(lidos), 'documento', 'documentos')}`,
      d: fontes.length ? `Usei ${new Set(fontes.map((f) => f.chunk_id)).size} na resposta` : 'Nenhum respondia a pergunta'});
  }
  for (const v of p.trace?.validacao || []) paradas.push({t: v.aprovado ? 'Validador aprovou' : 'Validador pediu correção', d: v.motivos.join('; ') || 'Conferiu se valores e citações batem com a fonte'});
  if (p.trace?.degradado) paradas.push({t: 'Modo reduzido', d: 'Copiei as frases das fontes, sem redação por IA'});
  paradas.push({t: p.encontrou_base ? 'Resposta pronta' : 'Não achei', d: [p.tempo_ms ? `em ${seg(p.tempo_ms)}` : '', p.modelo ? `redação: ${p.modelo}` : ''].filter(Boolean).join(', ')});
  return <ol className="or-caminho">{paradas.map((x, i) => <li key={i}><strong>{x.t}</strong>{x.d ? <span>{x.d}</span> : null}</li>)}</ol>;
}

export function Origem({p, pergunta, roteamento, foco}: {p: ParteComOrigem; pergunta?: string; roteamento?: string; foco: Foco | null}) {
  const [aberta, setAberta] = useState(false), [vez, setVez] = useState(0), id = useId();
  // tocar numa citação do texto abre a gaveta na fonte dela
  if (foco && foco.vez !== vez) { setVez(foco.vez); setAberta(true); }
  const fontes = p.fontes || [], lidos = p.trechos || [];
  if (p.indisponivel || (!fontes.length && !lidos.length && !p.trace)) return null;
  const quem = quemRespondeu(p), usados = new Set(fontes.map((f) => f.chunk_id));
  const sobra = lidos.filter((t) => !usados.has(t.chunk_id));
  const concordam = documentosQueConcordam(fontes, p.afirmacoes), alertas = p.alertas || [];
  const aprovado = p.trace?.validacao?.length ? p.trace.validacao.every((v) => v.aprovado)
    : Boolean(p.afirmacoes?.length && p.afirmacoes.every((a) => a.chunk_ids?.length));
  const cartoes = juntarFontes(fontes), nomes = [...new Set(fontes.map((f) => f.titulo || 'Fonte'))];
  return (
    <div className={`origem origem--${quem.cor} ${aberta ? 'aberta' : ''}`}>
      <button type="button" className="or-chave" aria-expanded={aberta} aria-controls={id} onClick={() => setAberta(!aberta)}>
        <span className="or-folhas" aria-hidden="true">{(cartoes.length ? cartoes.slice(0, 3).map((f) => f.ns[0]) : ['?']).map((n, i) => <i key={i}>{n}</i>)}</span>
        {fontes.length ? (
          <span className="or-resumo"><strong>De onde veio</strong><small>{nomes[0]}{nomes.length > 1 ? ` e mais ${nomes.length - 1}` : ''}</small></span>
        ) : (
          <span className="or-resumo"><strong>Onde procurei</strong><small>{lidos.length ? plural(contarDocs(lidos), 'documento lido', 'documentos lidos') : quem.nome}</small></span>
        )}
        <Seta />
      </button>
      <Gaveta aberta={aberta} id={id}>
        <div className="or-dentro">
          <p className="or-quem"><i aria-hidden="true" /><span><strong>{quem.nome}</strong>{quem.sub ? <small>{quem.sub}</small> : null}</span></p>
          {fontes.length && !alertas.length && (concordam > 1 || aprovado) ? (
            <p className="or-selo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
              {concordam > 1 ? `${concordam} documentos dizem a mesma coisa` : 'Tudo que eu disse tem fonte'}</p>
          ) : null}
          {alertas.length ? <p className="or-aviso">{`Confira na fonte: ${alertas.join(', ')} não aparece nos trechos que usei.`}</p> : null}
          {fontes.length ? <ul className="or-fontes">{cartoes.map((f) => <CartaoFonte key={f.ns[0]} f={f} p={p} foco={foco} />)}</ul>
            : <p className="or-nada">Não quer dizer que não existe, só que nenhum documento que eu leio fala disso.</p>}
          <div>
            <Camada titulo="Como cheguei nisso" resumo={p.tempo_ms ? seg(p.tempo_ms) : undefined}><Caminho p={p} pergunta={pergunta} roteamento={roteamento} /></Camada>
            {sobra.length ? (
              <Camada titulo={fontes.length ? 'Li e não usei' : 'O que eu li'} resumo={plural(sobra.length, 'trecho', 'trechos')}>
                <ul className="or-lidos">
                  {sobra.map((t, i) => {
                    const secao = t.secao?.split(' > ').at(-1);
                    return (
                      <li key={i}>
                        {t.url && !/github\.com/.test(t.url) ? <a href={t.url} target="_blank" rel="noopener noreferrer">{t.titulo}</a> : <span>{t.titulo}</span>}
                        {secao && secao !== t.titulo ? <small>{secao}</small> : null}
                      </li>
                    );
                  })}
                </ul>
              </Camada>
            ) : null}
          </div>
        </div>
      </Gaveta>
    </div>
  );
}
