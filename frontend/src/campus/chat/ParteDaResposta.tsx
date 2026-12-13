/* Um cartão da resposta: o prato ou o dia, o texto com as fontes, o que falta escolher para uma
   rota, os botões e as perguntas de seguimento. */
import {useEffect, useState} from 'react';
import {modoAvancado} from '../../shared/modo.ts';
import {semAcento} from '../../shared/texto.ts';
import {Acoes, Botao, Campo, Cartao, Chip, Chips, Esqueleto, Etiqueta, Linha, Lista, Texto} from '../../ui/index.ts';
import {ComOrigem, useDeOndeVeio} from '../../app/deOndeVeio/DeOndeVeio.tsx';
import {Origem, explicacaoDaParte} from '../Origem.tsx';
import {ORIGEM_GPS, limparOrigemNavegacaoChat} from '../navegacao_chat.ts';
import {prepararNavegacao} from './consultar.ts';
import {ponte} from './conversa.ts';
import {DiaNoChat} from './Dia.tsx';
import {GradeSugerida} from './GradeSugerida.tsx';
import {PratoNoChat} from './Prato.tsx';
import {Opcoes} from './Opcoes.tsx';
import {LugaresNoMapa, RespostaEmComponentes} from './Componentes.tsx';
import {TextoDoGuia} from './Texto.tsx';
import type {Acao, LugarNaResposta, Parte} from './tipos.ts';

const GRUPO: Record<string, string> = {grupo09: 'Grupo 09', grupo04: 'Grupo 04'};
const FILTRO_DO_RU = /vegan|vegetarian|leve|lactose|gluten|alerg|carne|frango|peixe|suin|porco|calori|protein|sobremesa|doce|fruta|saudavel|dieta|preco|cust|valor|horario|abre|fecha|sem\s/;

/** Só links do próprio app ("/#ued/T-004", "/?tela=ru") ou http(s) externos. */
function urlSegura(url?: string): string | null {
  if (!url) return null;
  if (url.startsWith('/') && !url.startsWith('//')) return url;
  try { const u = new URL(url); return /^https?:$/.test(u.protocol) ? u.href : null; } catch { return null; }
}

/** O texto que aparece. Recusa em linguagem de sistema ("não há evidência nos trechos") vira uma frase de gente. */
function textoVisivel(p: Parte): string {
  const t = p.resposta || '';
  if (!p.encontrou_base && !p.indisponivel && /\btrechos?\b|evid[eê]ncia|fontes da base/i.test(t)) return 'Nenhum dos documentos que eu leio fala disso.';
  // sem os [1] [2] no meio da frase: a origem fica toda em "De onde veio"
  return t.replace(/\s*\[\d{1,2}\]/g, '');
}

/** "S10", "s-10" e "S-010" acham a mesma sala. */
const paraBusca = (t: string) => semAcento(t).replace(/\b([a-z]{1,2})-?0*(\d)/g, '$1$2');

function EscolherLugar({titulo, opcoes, aoEscolher}: {titulo: string; opcoes: {chave: string; rotulo: string}[]; aoEscolher: (chave: string) => void}) {
  const [q, setQ] = useState('');
  const partes = paraBusca(q).split(/\s+/).filter(Boolean);
  const achadas = opcoes.filter((o) => partes.every((x) => paraBusca(o.rotulo).includes(x))).slice(0, partes.length ? 8 : 6);
  return (
    <>
      <Texto tipo="apoio">{titulo}</Texto>
      {opcoes.length > 6 && <Campo tipo="busca" limpar valor={q} aoMudar={setQ} placeholder="Digite o prédio ou a sala" aria-label={titulo} />}
      {achadas.length ? (
        <Lista variante="embutida">{achadas.map((o) => { const t = o.rotulo.split(', '); return <Linha key={o.chave} titulo={t.at(-1)} texto={t.slice(0, -1).join(', ') || undefined} seta onClick={() => aoEscolher(o.chave)} />; })}</Lista>
      ) : <Texto tipo="apoio">Nada com esse nome.</Texto>}
    </>
  );
}

const PERGUNTA_DE_ROTA: Record<string, string> = {andar: 'Em qual andar você está?', origem: 'Onde você está? Um prédio ou uma sala', destino: 'Para qual ambiente você quer ir?'};
/** O botão que dispara o pedido do navegador; bloqueada, o navegador não pergunta de novo, mas tentar não custa. */
const BOTAO_DA_LOCALIZACAO: Record<string, string> = {perguntar: 'Ativar minha localização', desconhecida: 'Ativar minha localização', negada: 'Tentar a localização de novo', concedida: 'Usar minha localização'};

function Navegacao({p, aoMudar}: {p: Parte; aoMudar: (p: Parte) => void}) {
  const [calculando, setCalculando] = useState<'' | 'gps' | 'rota'>('');
  const falta = p.navegacao_pendente;
  const refazer = async (escolhas: Parte['navegacao_escolhas'], gps = false) => {
    setCalculando(gps ? 'gps' : 'rota');
    try { aoMudar(await prepararNavegacao(p, escolhas)); }
    catch { aoMudar({...p, resposta: 'Não consegui calcular o caminho. Escolha a origem e tente novamente.'}); }
    finally { setCalculando(''); }
  };
  const escolher = (valor: string) => { if (falta) void refazer({...p.navegacao_escolhas, [falta.tipo]: valor}, valor === ORIGEM_GPS); };
  if (calculando) return <><Texto tipo="apoio">{calculando === 'gps' ? 'Esperando a localização do navegador…' : 'Comparando os caminhos do campus…'}</Texto><Esqueleto linhas={2} rotulo="Calculando o caminho…" /></>;
  if (falta?.tipo === 'genero') {
    return <Chips rotulo="Qual banheiro você usa">{falta.opcoes.map((o) => <Chip key={o.chave} onClick={() => escolher(o.chave)}>{o.rotulo}</Chip>)}</Chips>;
  }
  if (falta) {
    return (
      <>
        {falta.tipo === 'origem' && falta.localizacao !== 'sem' && <Botao bloco onClick={() => escolher(ORIGEM_GPS)}>{BOTAO_DA_LOCALIZACAO[falta.localizacao || 'concedida']}</Botao>}
        <EscolherLugar titulo={PERGUNTA_DE_ROTA[falta.tipo] || PERGUNTA_DE_ROTA.destino} opcoes={falta.opcoes} aoEscolher={escolher} />
      </>
    );
  }
  if (!p.navegacao || !['rota', 'proximidade'].includes(p.navegacao.operacao)) return null;
  return <Acoes><Botao tipo="texto" onClick={() => { limparOrigemNavegacaoChat(); void refazer({destino: p.navegacao_escolhas?.destino, manual: true}); }}>Mudar de onde você sai</Botao></Acoes>;
}

/** As opções marcadas viram uma pergunta só ("no café da manhã e no almoço"); uma marcada é a pergunta dela. */
function juntarEscolhas(p: Parte, perguntas: string[]): string {
  const escolhidas = (p.escolha || []).filter((o) => perguntas.includes(o.pergunta));
  if (escolhidas.length < 2 || !p.multipla) return escolhidas[0]?.pergunta || perguntas[0];
  return p.multipla.modelo.replace('{itens}', escolhidas.map((o) => o.valor || o.rotulo).join(p.multipla.juntar));
}

/** Lugar do mapa ("/#uac/T-005"); a rota sem lugar dito ("Me leva lá") continua botão. */
const doMapa = (a: Acao) => a.url.startsWith('/#') && (Boolean(a.nome) || !/rota=/.test(a.url));
/** "Ver a biblioteca no mapa" -> "Biblioteca"; a rota sem nome vira "Rota no mapa". */
const nomeDoRotulo = (rotulo: string) => {
  const m = rotulo.match(/^Ver (?:o |a |os |as )?(.+?) no mapa$/i);
  return !m ? rotulo : /^rota$/i.test(m[1]) ? 'Rota no mapa' : m[1].replace(/^./, (c) => c.toUpperCase());
};
/** As ações do mapa viram o cartão do lugar (menos as que um bloco de lugares já mostra); o resto, botões. */
function separarAcoes(p: Parte, avancado: boolean): {lugares: LugarNaResposta[]; botoes: Acao[]} {
  const seguras = (p.acoes || []).flatMap((a) => { const url = urlSegura(a.url); return url ? [{...a, url}] : []; });
  const jaNoCartao = new Set(p.componentes?.blocos.flatMap((b) => (b.tipo === 'lugares' ? b.itens.map((l) => l.href) : [])) || []);
  const lugares = avancado ? [] : seguras.filter((a) => doMapa(a) && !jaNoCartao.has(a.url))
    .map((a) => ({nome: a.nome || nomeDoRotulo(a.rotulo), onde: a.onde || '', href: a.url, categoria: a.categoria}));
  return {lugares, botoes: seguras.filter((a) => avancado || !doMapa(a)).slice(0, avancado ? undefined : 2)};
}

export function ParteDaResposta({parte, pergunta, roteamento}: {parte: Parte; pergunta?: string; roteamento?: string}) {
  const [p, setP] = useState(parte);
  useEffect(() => setP(parte), [parte]);
  const avancado = modoAvancado(), deOndeVeio = useDeOndeVeio();
  // "O que tem no almoço?": o prato basta. Com filtro (vegana, mais leve, preço…) precisa do texto do RUmo.
  const soPrato = !avancado && Boolean(p.prato?.itens?.length) && !FILTRO_DO_RU.test(semAcento(p.pergunta || ''));
  const pecas = avancado ? undefined : p.componentes;
  // com as peças do LLM ou do mapa, o texto corrido sai; os cards do leitor fixo vêm junto do texto
  const texto = soPrato || p.escolha?.length || (pecas && pecas.origem !== 'leitor') ? '' : textoVisivel(p);
  const {lugares, botoes: acoes} = separarAcoes(p, avancado);
  return (
    <ComOrigem explicacao={explicacaoDaParte(p, pergunta, roteamento)}>
    <Cartao como="article">
      {avancado && <Acoes><Etiqueta>{p.rotulo || 'Assistente'}</Etiqueta>{GRUPO[p.grupo || ''] && <Texto tipo="legenda">{GRUPO[p.grupo!]}</Texto>}</Acoes>}
      {p.demonstracao && <Acoes><Etiqueta tom="alerta">Resposta de exemplo: o serviço está fora agora</Etiqueta></Acoes>}
      {p.prato && <PratoNoChat prato={p.prato} />}
      {texto && <TextoDoGuia texto={texto} />}
      {pecas && !soPrato && <RespostaEmComponentes c={pecas} />}
      {p.dia && <DiaNoChat plano={p.dia} />}
      {p.proximo && <GradeSugerida proposta={p.proximo} aoMudar={(proximo) => setP({...p, proximo})} />}
      <Navegacao p={p} aoMudar={setP} />
      {lugares.length > 0 && <LugaresNoMapa itens={lugares} />}
      {acoes.length > 0 && (
        <Acoes>
          {acoes.map((a, i) => <Botao key={a.url + i} tipo={i ? 'secundario' : 'principal'} tamanho="sm" href={a.url} {...(a.url.startsWith('/') ? {} : {target: '_blank', rel: 'noopener noreferrer'})}>
            {a.rotulo}</Botao>)}
        </Acoes>
      )}
      {p.escolha && p.escolha.length > 0 && (
        <Opcoes pergunta={p.resposta || 'Qual você quer?'} opcoes={p.escolha.map((o) => ({chave: o.pergunta, titulo: o.rotulo, legenda: o.legenda}))}
          aoEscolher={(pergunta) => ponte.perguntar(pergunta)} multipla={Boolean(p.multipla)}
          aoConfirmar={(perguntas) => ponte.perguntar(juntarEscolhas(p, perguntas))} />
      )}
      {p.seguir && p.seguir.length > 0 && <Chips rotulo="Perguntar em seguida">{p.seguir.slice(0, 3).map((q) => <Chip key={q} onClick={() => ponte.perguntar(q)}>{q}</Chip>)}</Chips>}
      {deOndeVeio && <Origem p={p} pergunta={pergunta} roteamento={roteamento} foco={null} />}
      {avancado && (p.request_id || p.base_version) && (
        <Texto tipo="legenda">{[p.request_id && `Execução: ${p.request_id}`, p.base_version && `Base: ${p.base_version}`, p.modelo && `Modelo: ${p.modelo}`, p.backend && `Modo: ${p.backend}`].filter(Boolean).join(', ')}</Texto>
      )}
    </Cartao>
    </ComOrigem>
  );
}
