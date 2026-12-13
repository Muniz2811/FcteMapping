/* Um cartão da resposta: a fala do guia, o prato ou o dia, o texto com as fontes, o que falta escolher para uma
   rota, os botões e as perguntas de seguimento. */
import {useEffect, useState} from 'react';
import {modoAvancado} from '../../shared/modo.ts';
import {semAcento} from '../../shared/texto.ts';
import {Acoes, Botao, Campo, Cartao, Chip, Chips, Esqueleto, Etiqueta, Linha, Lista, Texto, Titulo} from '../../ui/index.ts';
import {Origem, type Foco} from '../Origem.tsx';
import {ORIGEM_GPS, limparOrigemNavegacaoChat} from '../navegacao_chat.ts';
import {prepararNavegacao} from './consultar.ts';
import {ponte} from './conversa.ts';
import {DiaNoChat} from './Dia.tsx';
import {PratoNoChat} from './Prato.tsx';
import {Opcoes} from './Opcoes.tsx';
import {TextoDoGuia, inline} from './Texto.tsx';
import type {Parte} from './tipos.ts';

const GRUPO: Record<string, string> = {grupo09: 'Grupo 09', grupo04: 'Grupo 04'};
const FILTRO_DO_RU = /vegan|vegetarian|leve|lactose|gluten|alerg|carne|frango|peixe|suin|porco|calori|protein|sobremesa|doce|fruta|saudavel|dieta|preco|cust|valor|horario|abre|fecha|sem\s/;

/** Só links do próprio app ("/#ued/T-004", "/?tela=ru") ou http(s) externos. */
function urlSegura(url?: string): string | null {
  if (!url) return null;
  if (url.startsWith('/') && !url.startsWith('//')) return url;
  try { const u = new URL(url); return /^https?:$/.test(u.protocol) ? u.href : null; } catch { return null; }
}

/** O texto que aparece. Recusa em linguagem de sistema ("não há evidência nos trechos") não: a fala já disse isso. */
function textoVisivel(p: Parte, temFala: boolean): string {
  const t = p.resposta || '';
  if (!p.encontrou_base && !p.indisponivel && /\btrechos?\b|evid[eê]ncia|fontes da base/i.test(t)) return temFala ? '' : 'Nenhum dos documentos que eu leio fala disso.';
  // no mapa a fonte é uma só e o botão já leva até ela: os [1] repetidos só atrapalham
  if (p.dominio === 'mapa') return p.fontes?.length === 1 ? t.replace(/ ?\[1\]/g, '') : t;
  // citações seguidas ficam grudadas, para nenhum número cair sozinho na outra linha
  return t.replace(/\] +(?=\[\d)/g, ']').replace(/ (?=\[\d)/g, ' ');
}

function EscolherLugar({titulo, opcoes, aoEscolher}: {titulo: string; opcoes: {chave: string; rotulo: string}[]; aoEscolher: (chave: string) => void}) {
  const [q, setQ] = useState('');
  const partes = semAcento(q).split(/\s+/).filter(Boolean);
  const achadas = opcoes.filter((o) => partes.every((x) => semAcento(o.rotulo).includes(x))).slice(0, partes.length ? 8 : 5);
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

const PERGUNTA_DE_ROTA: Record<string, string> = {andar: 'Em qual andar você está?', origem: 'Ou escolha de onde vai sair', destino: 'Para qual ambiente você quer ir?'};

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
  if (falta) {
    return (
      <>
        {falta.tipo === 'origem' && <Botao bloco onClick={() => escolher(ORIGEM_GPS)}>Usar minha localização</Botao>}
        <EscolherLugar titulo={PERGUNTA_DE_ROTA[falta.tipo] || PERGUNTA_DE_ROTA.destino} opcoes={falta.opcoes} aoEscolher={escolher} />
      </>
    );
  }
  if (!p.navegacao || !['rota', 'proximidade'].includes(p.navegacao.operacao)) return null;
  return <Acoes><Botao tipo="texto" onClick={() => { limparOrigemNavegacaoChat(); void refazer({destino: p.navegacao_escolhas?.destino}); }}>Mudar de onde você sai</Botao></Acoes>;
}

/** As opções marcadas viram uma pergunta só ("no café da manhã e no almoço"); uma marcada é a pergunta dela. */
function juntarEscolhas(p: Parte, perguntas: string[]): string {
  const escolhidas = (p.escolha || []).filter((o) => perguntas.includes(o.pergunta));
  if (escolhidas.length < 2 || !p.multipla) return escolhidas[0]?.pergunta || perguntas[0];
  return p.multipla.modelo.replace('{itens}', escolhidas.map((o) => o.valor || o.rotulo).join(p.multipla.juntar));
}

export function ParteDaResposta({parte, fala, pergunta, roteamento}: {parte: Parte; fala?: string; pergunta?: string; roteamento?: string}) {
  const [p, setP] = useState(parte);
  const [foco, setFoco] = useState<Foco | null>(null);
  useEffect(() => setP(parte), [parte]);
  const avancado = modoAvancado();
  const citar = (n: number) => setFoco((f) => ({n, vez: (f?.vez ?? 0) + 1}));
  // "O que tem no almoço?": o prato basta. Com filtro (vegana, mais leve, preço…) precisa do texto do RUmo.
  const soPrato = !avancado && Boolean(p.prato?.itens?.length) && !FILTRO_DO_RU.test(semAcento(p.pergunta || ''));
  const texto = soPrato || p.escolha?.length ? '' : textoVisivel(p, Boolean(fala));
  const acoes = (p.acoes || []).flatMap((a) => { const url = urlSegura(a.url); return url ? [{...a, url}] : []; }).slice(0, avancado ? undefined : 2);
  return (
    <Cartao como="article">
      {avancado && <Acoes><Etiqueta>{p.rotulo || 'Assistente'}</Etiqueta>{GRUPO[p.grupo || ''] && <Texto tipo="legenda">{GRUPO[p.grupo!]}</Texto>}</Acoes>}
      {p.demonstracao && <Acoes><Etiqueta tom="alerta">Resposta de exemplo: o serviço está fora agora</Etiqueta></Acoes>}
      {fala && <Titulo nivel={3} como="p">{inline(fala)}</Titulo>}
      {p.prato && <PratoNoChat prato={p.prato} />}
      {texto && <TextoDoGuia texto={texto} fontes={p.fontes} aoCitar={citar}/>}
      {p.dia && <DiaNoChat plano={p.dia} />}
      <Navegacao p={p} aoMudar={setP} />
      {acoes.length > 0 && (
        <Acoes>
          {acoes.map((a, i) => <Botao key={a.url + i} tipo={i ? 'secundario' : 'principal'} tamanho="sm" href={a.url} {...(a.url.startsWith('/') ? {} : {target: '_blank', rel: 'noopener noreferrer'})}>
            {avancado ? a.rotulo : a.rotulo.replace(/^Ver .+ no mapa$/, 'Ver no mapa')}</Botao>)}
        </Acoes>
      )}
      {p.escolha && p.escolha.length > 0 && (
        <Opcoes pergunta={p.resposta || 'Qual você quer?'} opcoes={p.escolha.map((o) => ({chave: o.pergunta, titulo: o.rotulo, legenda: o.legenda}))}
          aoEscolher={(pergunta) => ponte.perguntar(pergunta)} multipla={Boolean(p.multipla)}
          aoConfirmar={(perguntas) => ponte.perguntar(juntarEscolhas(p, perguntas))} />
      )}
      {p.seguir && p.seguir.length > 0 && <Chips rotulo="Perguntar em seguida">{p.seguir.slice(0, 3).map((q) => <Chip key={q} onClick={() => ponte.perguntar(q)}>{q}</Chip>)}</Chips>}
      <Origem p={p} pergunta={pergunta} roteamento={roteamento} foco={foco} />
      {avancado && (p.request_id || p.base_version) && (
        <Texto tipo="legenda">{[p.request_id && `Execução: ${p.request_id}`, p.base_version && `Base: ${p.base_version}`, p.modelo && `Modelo: ${p.modelo}`, p.backend && `Modo: ${p.backend}`].filter(Boolean).join(', ')}</Texto>
      )}
    </Cartao>
  );
}
