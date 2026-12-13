/* "De onde veio": a setinha embaixo de cada resposta do chat. Abre em camadas, para quem quer conferir
   sem pesar para quem só quer a resposta:
     1. quem respondeu e as fontes, cada uma com a linha exata marcada e o link que abre a página nela;
     2. o trecho inteiro e o caminho da pergunta até a resposta (e, quando não achou, o que foi lido). */
import {useEffect, useRef, useState, type ReactNode} from 'react';
import {Aviso, Botao, Expansivel, Icone, Texto} from '../ui/index.ts';
import {acharProva, afirmacaoDaFonte, dataCurta, documentosQueConcordam, juntarFontes, linkNoPonto, site, type Afirmacao, type Fonte} from './origem.ts';
import {plural} from '../shared/texto.ts';
import type {EtapaDaIa, ExplicacaoDaIa} from '../app/deOndeVeio/explicacao.ts';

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
  /** Como foi feita, etapa por etapa (backend/estrategia.py). */
  estrategia?: EtapaDaIa[];
  modelo?: string; tempo_ms?: number;
}
/** A citação tocada no texto; `vez` muda a cada toque, para abrir de novo a mesma fonte. */
export interface Foco {n: number; vez: number}

function quemRespondeu(p: ParteComOrigem) {
  if (p.dominio === 'mapa') return {nome: 'Mapa do campus', sub: 'Grupo 09', cor: 'mapa'};
  if (p.grupo === 'grupo09') return {nome: 'RAG do campus', sub: 'Grupo 09', cor: 'campus'};
  if (p.grupo === 'grupo04') return {nome: 'RUmo', sub: 'Grupo 04', cor: 'rumo'};
  return {nome: p.rotulo || 'Kampi', sub: '', cor: 'mapa'};
}

const Seta = () => <Icone nome="acoes/avancar" tamanho="m" className="or-seta" />;

/** A folhinha: ao abrir, o marca-texto passa numa linha. Sem fonte, as linhas ficam em branco. */
export const FolhaDeOrigem = ({achou}: {achou: boolean}) => (
  <svg className={`or-folha ${achou ? '' : 'vazia'}`} viewBox="0 0 30 34" aria-hidden="true">
    <path className="papel" d="M7 2h11l9 9v16a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5Z" />
    <path className="dobra" d="M18 2v5a4 4 0 0 0 4 4h5Z" />
    <path className="traco" d="M8 13h6M8 25h9" />
    <path className="marca" pathLength="1" d="M8 19h14" />
  </svg>
);

function Camada({titulo, resumo, children}: {titulo: string; resumo?: string; children: ReactNode}) {
  return (
    <Expansivel className="or-camada" classeChave="or-camada-chave" classeGaveta="or-gaveta" seta={false}
      chave={<><span><strong>{titulo}</strong>{resumo ? <small>{resumo}</small> : null}</span><Seta /></>}>
      {children}
    </Expansivel>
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
  // número só quando ajuda: com uma fonte só, ele repetia o que já está no texto
  const prova = f.trecho ? acharProva(f.trecho, afirmacaoDaFonte(f, p.resposta || '', p.afirmacoes), f.titulo) : null;
  const data = dataCurta(f.data_revisao || f.versao), interno = Boolean(f.url?.startsWith('/'));
  const url = interno ? f.url : linkNoPonto(f.url, prova, f.pagina);
  const rotulo = interno ? 'Ver no mapa' : url === f.url ? 'Abrir documento' : /#page=/.test(url || '') ? `Abrir na página ${f.pagina}` : 'Abrir no ponto exato';
  const linhas = prova ? prova.linhas.map((t, i) => ({t, i})).filter(({i}) => inteiro || (i >= prova.de && i <= prova.ate)) : [];
  const detalhes = [interno ? '' : site(f.url), f.pagina ? `página ${f.pagina}` : '', data ? `conferido em ${data.texto}` : ''].filter(Boolean);
  return (
    <li ref={el} className="or-fonte">
      <div className="or-fonte-cabeca">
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
      {data?.antiga ? <Aviso tom="alerta" compacto>Essa página foi conferida há mais de 6 meses. Vale abrir e confirmar.</Aviso> : null}
      <div className="or-fonte-acoes">
        {url ? <a href={url} target={interno ? undefined : '_blank'} rel={interno ? undefined : 'noopener noreferrer'}>{rotulo}</a> : null}
        {prova && prova.linhas.length > prova.ate - prova.de + 1 ? (
          <Botao tipo="secundario" tamanho="sm" aria-expanded={inteiro} onClick={() => setInteiro(!inteiro)}>{inteiro ? 'Só a parte que usei' : 'Trecho inteiro'}</Botao>
        ) : null}
      </div>
    </li>
  );
}

const seg = (ms: number) => (ms < 950 ? `${Math.max(1, Math.round(ms))} ms` : `${(ms / 1000).toFixed(1).replace('.', ',')} s`);
const contarDocs = (fs: Fonte[]) => new Set(fs.map((f) => f.doc_id || f.titulo)).size;
const FERRAMENTA: Record<string, string> = {cardapio_do_dia: 'cardápio do dia', grafo_fluxo: 'fluxograma do curso', precos: 'tabela de preços', calendario: 'calendário acadêmico'};

/** O caminho da pergunta, como uma rota do mapa: partida, paradas e chegada. */
function Caminho({p, pergunta, roteamento}: {p: ParteComOrigem; pergunta?: string; roteamento?: string}) {
  const paradas: {t: string; d?: string}[] = [];
  const quem = quemRespondeu(p), fontes = p.fontes || [], lidos = p.trechos || [];
  if (pergunta) paradas.push({t: 'Você perguntou', d: `“${pergunta}”`});
  if (p.estrategia?.length) {
    // o backend já diz cada etapa (regras ou LLM, busca, modelo, conferência)
    for (const e of p.estrategia) paradas.push({t: `${e.etapa}${e.ia ? ' · com IA' : ''}`, d: [e.como, e.detalhe].filter(Boolean).join('. ')});
    return <ol className="or-caminho">{paradas.map((x, i) => <li key={i}><strong>{x.t}</strong>{x.d ? <span>{x.d}</span> : null}</li>)}</ol>;
  }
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

/** Para a folha "De onde veio" do app (toque longo ou botão direito numa resposta do chat). */
export function explicacaoDaParte(p: ParteComOrigem, pergunta?: string, roteamento?: string): ExplicacaoDaIa {
  const quem = quemRespondeu(p), fontes = p.fontes || [];
  return {
    oQue: 'Resposta do Milton', quem: `${quem.nome}${quem.sub ? `, ${quem.sub}` : ''}`,
    como: fontes.length ? 'A resposta saiu dos documentos abaixo; cada etapa diz se usou IA e qual modelo.'
      : 'Nenhum documento falava disso; abaixo, o que foi procurado.',
    etapas: p.estrategia, parte: p, pergunta, roteamento,
  };
}

/** O miolo do "De onde veio": fontes com a linha marcada, o caminho e o que foi lido. */
export function DentroDaOrigem({p, pergunta, roteamento, foco, semCaminho}: {p: ParteComOrigem; pergunta?: string; roteamento?: string; foco: Foco | null; semCaminho?: boolean}) {
  const fontes = p.fontes || [], lidos = p.trechos || [];
  const concordam = documentosQueConcordam(fontes, p.afirmacoes), alertas = p.alertas || [];
  const cartoes = juntarFontes(fontes);
  return (
    <div className={`or-dentro origem--${quemRespondeu(p).cor}`}>
      {concordam > 1 && !alertas.length ? <Texto tipo="apoio" tom="sucesso">{`${concordam} documentos dizem a mesma coisa`}</Texto> : null}
      {alertas.length ? <Aviso tom="alerta" compacto>{`Confira na fonte: ${alertas.join(', ')} não aparece nos trechos que usei.`}</Aviso> : null}
      {fontes.length ? <ul className="or-fontes">{cartoes.map((f) => <CartaoFonte key={f.ns[0]} f={f} p={p} foco={foco} />)}</ul>
        : <Texto tipo="apoio">Não quer dizer que não existe, só que nenhum documento que eu leio fala disso.</Texto>}
      <div>
        {!semCaminho && <Camada titulo="Como cheguei nisso" resumo={p.tempo_ms ? seg(p.tempo_ms) : undefined}><Caminho p={p} pergunta={pergunta} roteamento={roteamento} /></Camada>}
        {!fontes.length && lidos.length ? (
          <Camada titulo="O que eu li" resumo={plural(lidos.length, 'trecho', 'trechos')}>
            <ul className="or-lidos">
              {lidos.map((t, i) => {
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
  );
}

/** Tem o que mostrar? Fora do ar ou sem fonte, trecho nem caminho, não. */
export const temOrigem = (p: ParteComOrigem): boolean => !p.indisponivel && Boolean(p.fontes?.length || p.trechos?.length || p.trace);

export function Origem({p, pergunta, roteamento, foco}: {p: ParteComOrigem; pergunta?: string; roteamento?: string; foco: Foco | null}) {
  const [aberta, setAberta] = useState(false), [vez, setVez] = useState(0);
  // tocar numa citação do texto abre a gaveta na fonte dela
  if (foco && foco.vez !== vez) { setVez(foco.vez); setAberta(true); }
  if (!temOrigem(p)) return null;
  const fontes = p.fontes || [], lidos = p.trechos || [];
  const quem = quemRespondeu(p), nomes = [...new Set(fontes.map((f) => f.titulo || 'Fonte'))];
  return (
    <Expansivel className={`origem origem--${quem.cor} ${aberta ? 'aberta' : ''}`} classeChave="or-chave" classeGaveta="or-gaveta" seta={false}
      aberto={aberta} aoAlternar={setAberta} chave={<>
        <FolhaDeOrigem achou={fontes.length > 0} />
        <div className="or-resumo">
          <strong>{fontes.length ? 'De onde veio' : 'Onde procurei'}</strong>
          {/* fechada, o documento; aberta, quem respondeu (o documento já está no cartão) */}
          <div className="or-troca">
            <small aria-hidden={aberta}>{fontes.length ? `${nomes[0]}${nomes.length > 1 ? ` e mais ${nomes.length - 1}` : ''}` : lidos.length ? plural(contarDocs(lidos), 'documento lido', 'documentos lidos') : quem.nome}</small>
            <small aria-hidden={!aberta}><i />{quem.nome}{quem.sub ? `, ${quem.sub}` : ''}</small>
          </div>
        </div>
        <Seta />
      </>}>
      <DentroDaOrigem p={p} pergunta={pergunta} roteamento={roteamento} foco={foco} />
    </Expansivel>
  );
}
