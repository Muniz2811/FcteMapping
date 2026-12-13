/* Ponte tipada entre o chat e o motor existente. O GPS das rotas internas fica no navegador. */
import type {Acao} from './chat/tipos.ts';
import type {Alvo, ResultadoRota, Rota} from './rotas.ts';
import type {LngLat} from '../shared/tipos.ts';
import {montarHashRota} from './rota_link.ts';
import {maisPerto} from './mais_perto.ts';
import {CHAVES, gravar, ler} from '../shared/armazem.ts';
import {OPCOES_DE_BANHEIRO, generoDoBanheiro, serveA, type Banheiro} from '../shared/banheiro.ts';
import {permissaoDaLocalizacao, type PermissaoDeLocalizacao} from '../shared/localizacao.ts';

export interface LocalRag {
  predio_id: string; predio: string; ambiente_id: string; nome: string;
  andar: number; andar_nome: string; categoria: string; fonte_n: number;
  /** Destino que não é ambiente de planta: um ponto [lng, lat] (tomada, bebedouro vistos nas fotos da coleta). */
  ponto?: LngLat;
}
export interface PlanoNavegacao {
  operacao: 'listar' | 'contar' | 'proximidade' | 'rota'; locais: LocalRag[]; total: number; acessivel: boolean;
  /** O tipo de lugar, como o Milton fala ("o banheiro", "a cantina"); vazio quando a pessoa citou um nome. */
  procura?: string;
  /** Ressalva que acompanha a resposta ("pode ter mudado desde a foto"). */
  aviso?: string;
  /** Frase que abre toda resposta do pedido ("Sua próxima aula é Cálculo 2, hoje às 10:00."). */
  intro?: string;
}
/** `manual`: a pessoa pediu para dizer de onde sai, então nem a localização já liberada é usada. */
export interface EscolhasNavegacao {origem?: string; destino?: string; andar?: string; manual?: boolean; genero?: string}
/** `alvo`: origem que não é sala (um prédio inteiro, "estou na UED"). */
export interface OpcaoOrigem {chave: string; rotulo: string; predio: string; alvo?: Alvo}
export interface ResolucaoNavegacao {
  texto: string; acoes?: Acao[];
  /** `localizacao`: como está a permissão do navegador, para o botão de ativar a localização. */
  pendencia?: {tipo: 'origem' | 'destino' | 'andar' | 'genero'; opcoes: {chave: string; rotulo: string}[]; localizacao?: PermissaoDeLocalizacao};
}
interface MapaNavegacao {
  existe(local: LocalRag): boolean;
  /** A sala da planta como destino ("uac", "T-005"), para pedidos montados no aparelho (a próxima aula). */
  local(predio: string, id: string): LocalRag | null;
  origens(): OpcaoOrigem[];
  andares(predio: string): {nivel: number; nome: string}[];
  gps(): Promise<{ponto: LngLat; precisao: number; instante: number} | null>;
  dentroDoCampus(p: LngLat): boolean;
  predioEm(p: LngLat): {id: string; nome: string; aoArLivre?: boolean} | null;
  rota(origem: Alvo, destino: Alvo, acessivel: boolean): Promise<ResultadoRota | null>;
  exibir(origem: Alvo, destino: Alvo, rota: Rota, acessivel: boolean): void;
}
let mapa: MapaNavegacao | null = null;
// Só a escolha fica em memória nesta página. Coordenadas não entram no histórico do chat.
// O modo GPS consulta o leitor compartilhado, que renova posições com mais de 30 s.
let origemDaConversa: string | undefined;
let andarDaConversa: {predio: string; nivel: number} | undefined;
export const ORIGEM_GPS = '__gps__';
let avisarMapa: (() => void) | null = null;
// A folha do início pede a caminhada logo ao abrir, antes do mapa registrar o motor de rotas.
const mapaPronto = new Promise<void>((ok) => { avisarMapa = ok; });
export function registrarNavegacaoChat(adaptador: MapaNavegacao) { mapa = adaptador; avisarMapa?.(); }
export function limparOrigemNavegacaoChat() { origemDaConversa = undefined; andarDaConversa = undefined; }

/** Minutos a pé entre dois pontos, sem mostrar a rota (cartão "seu dia"). null sem caminho
    completo ou se o mapa e o cálculo, somados, passarem de `limiteMs`. */
export async function minutosAPe(origem: Alvo, destino: Alvo, limiteMs = 6000): Promise<number | null> {
  const tempo = new Promise<null>((ok) => setTimeout(() => ok(null), limiteMs));
  try {
    // espera o mapa carregar (dentro do mesmo limite) em vez de desistir na hora
    const r = await Promise.race([mapaPronto.then(() => mapa!.rota(origem, destino, false)), tempo]);
    // semAcesso: a sala não tem porta na planta (ex.: I2 da UAC) e a rota para encostada nela;
    // para estimar minutos a pé isso basta
    return r && !('erro' in r) && r.linhas.length ? Math.max(1, Math.round(r.minutos)) : null;
  } catch { return null; }
}
const chave = (l: LocalRag) => (l.ponto ? `p:${l.ponto[0].toFixed(6)},${l.ponto[1].toFixed(6)}` : `${l.predio_id}/${l.ambiente_id}`);
const alvo = (l: LocalRag): Alvo => (l.ponto ? {tipo: 'ponto', lngLat: l.ponto, nome: l.nome} : {tipo: 'sala', predio: l.predio_id, id: l.ambiente_id, nome: l.nome});
/** "Térreo da UAC"; um ponto da coleta pode vir sem andar ou sem prédio. */
const ondeEsta = (l: LocalRag) => [l.andar_nome, l.predio].filter(Boolean).join(' da ') || 'no campus';
const referencia = (l: LocalRag) => `**${l.nome}**, ${ondeEsta(l)}${l.ponto ? '' : ` (${l.ambiente_id})`} [${l.fonte_n}]`;
const ehBanheiro = (plano: PlanoNavegacao) => plano.locais.length > 0 && plano.locais.every((l) => l.categoria === 'banheiro');

const maiuscula = (t: string) => t.replace(/^./, (c) => c.toUpperCase());

/** Onde fica, antes de saber de onde a pessoa sai: já responde o "onde fica?" enquanto pede a origem. */
function ondeFica(locais: LocalRag[], procura: string): string {
  const lugares = [...new Set(locais.map((l) => (l.andar_nome ? `${l.predio} (${l.andar_nome})` : l.predio)).filter(Boolean))];
  const predios = [...new Set(locais.map((l) => l.predio).filter(Boolean))];
  const um = locais[0];
  if (locais.length === 1) return `**${um.nome}** fica ${um.andar_nome ? `no ${ondeEsta(um)}` : um.predio ? `na ${um.predio}` : 'no campus'}. `;
  if (!predios.length) return `Tem ${locais.length} no campus. `;
  if (lugares.length <= 3) return `Tem ${procura ? procura.replace(/^(o|a)\s/, '') : 'esse lugar'} na ${lugares.join(', na ').replace(/, na ([^,]*)$/, ' e na $1')}. `;
  return `Tem ${locais.length} no campus, na ${predios.join(', na ').replace(/, na ([^,]*)$/, ' e na $1')}. `;
}

/** O que falta para achar a origem, na voz do Milton, conforme a permissão de localização. */
function pedirOrigem(plano: PlanoNavegacao, permissao: PermissaoDeLocalizacao | null, varios = true): string {
  const procura = plano.procura || (ehBanheiro(plano) ? 'o banheiro' : '');
  const oQue = plano.operacao !== 'proximidade' || !varios ? `o caminho${procura ? ` ${procura.replace(/^o /, 'até o ').replace(/^a /, 'até a ')}` : ''}`
    : `${procura || 'o lugar'} mais perto de você`;
  if (permissao === 'negada') return `A localização está bloqueada para o Kampi neste navegador. Dá pra liberar nas configurações do site (no cadeado ao lado do endereço), ou me diz onde você está que eu acho ${oQue}.`;
  if (permissao === 'perguntar' || permissao === 'desconhecida') return `Pra eu achar ${oQue}, ativa a localização: ela fica só no seu celular. Se preferir não, me diz onde você está.`;
  return `Me diz onde você está que eu acho ${oQue}.`;
}

/** A sala como destino, depois que o mapa carrega (até `limiteMs`). */
export async function localDaSala(predio: string, id: string, limiteMs = 6000): Promise<LocalRag | null> {
  const tempo = new Promise<null>((ok) => setTimeout(() => ok(null), limiteMs));
  return Promise.race([mapaPronto.then(() => mapa!.local(predio, id)), tempo]);
}

export async function resolverNavegacao(plano: PlanoNavegacao, escolhas: EscolhasNavegacao = {}): Promise<ResolucaoNavegacao> {
  const r = await resolver(plano, escolhas);
  return plano.intro ? {...r, texto: `${plano.intro}\n\n${r.texto}`} : r;
}

async function resolver(plano: PlanoNavegacao, escolhas: EscolhasNavegacao): Promise<ResolucaoNavegacao> {
  if (!mapa) return {texto: 'O mapa ainda está carregando. Aguarde e envie a pergunta novamente.'};
  const locais = plano.locais.filter((l) => (l.ponto ? mapa!.dentroDoCampus(l.ponto) : mapa!.existe(l)));
  if (!locais.length) return {texto: 'Não encontrei um destino compatível entre as fichas e o mapa atual. Informe o prédio e o nome do ambiente.'};
  // Uma versão diferente do mapa não pode produzir um "mais perto" incompleto.
  if (plano.operacao === 'proximidade' && locais.length !== plano.locais.length) {
    return {texto: 'Alguns ambientes do inventário não correspondem ao mapa atual. Não consigo comparar todos os caminhos até a equipe sincronizar os mapas.'};
  }
  if (plano.operacao === 'listar') {
    return {texto: locais.slice(0, 10).map((l) => `- ${referencia(l)}.`).join('\n')
      + (locais.length > 10 ? `\nMostrando 10 de ${locais.length} ambientes.` : ''),
      // um cartão por lugar; a ficha dele no mapa já tem o "Como chegar"
      acoes: locais.slice(0, 10).map((l) => ({rotulo: `Ver ${l.nome} no mapa`, url: `/#${chave(l)}`, nome: l.nome, onde: maiuscula(ondeEsta(l)), categoria: l.categoria}))};
  }
  // Banheiro mais perto: só do que a pessoa usa. Ainda não disse? Pergunta antes de sugerir (e guarda).
  let candidatos = locais;
  const umGenero = new Set(locais.map((l) => generoDoBanheiro(l.nome))).size === 1;   // "banheiro feminino mais perto"
  if (plano.operacao === 'proximidade' && ehBanheiro(plano) && !umGenero) {
    if (OPCOES_DE_BANHEIRO.some((o) => o.id === escolhas.genero)) gravar(CHAVES.banheiro, escolhas.genero);
    const usa = ler<Banheiro | null>(CHAVES.banheiro, null);
    if (!usa) return {texto: 'Antes de eu sugerir: qual banheiro você usa? Fica guardado no seu perfil, e dá pra trocar lá quando quiser.',
      pendencia: {tipo: 'genero', opcoes: OPCOES_DE_BANHEIRO.map((o) => ({chave: o.id, rotulo: o.rotulo}))}};
    candidatos = locais.filter((l) => serveA(l.nome, usa));
  }
  if (escolhas.destino) candidatos = candidatos.filter((l) => chave(l) === escolhas.destino);
  if (!candidatos.length) return {texto: 'Esse destino não faz parte dos ambientes encontrados.'};
  if (plano.operacao === 'rota' && candidatos.length > 1) {
    return {texto: 'Encontrei mais de um ambiente com esse nome. Para qual deles você quer ir?',
      pendencia: {tipo: 'destino', opcoes: candidatos.map((l) => ({chave: chave(l), rotulo: `${l.nome} — ${l.predio}, ${l.andar_nome}`}))}};
  }
  const origens = mapa.origens();
  let origem: Alvo | null = null;
  let filtroPredio: string | null = null;
  let opcoesAndar: {chave: string; rotulo: string}[] = [];
  let avisoGps = '';
  let origemEscolhida = escolhas.origem ?? (escolhas.manual ? undefined : origemDaConversa);
  // Sem origem: com a localização já liberada, lê o GPS calado; senão o texto pede, conforme a permissão.
  let permissao = origemEscolhida || escolhas.manual ? null : await permissaoDaLocalizacao();
  if (permissao === 'concedida') origemEscolhida = ORIGEM_GPS;
  const varios = candidatos.length > 1;
  let motivo = pedirOrigem(plano, permissao, varios);
  if (origemEscolhida && origemEscolhida !== ORIGEM_GPS) {
    const o = origens.find((o) => o.chave === origemEscolhida);
    if (o) {
      const [predio, id] = o.chave.split('/');
      origem = o.alvo ?? {tipo: 'sala', predio, id, nome: o.rotulo};
      andarDaConversa = undefined;
    }
  } else if (origemEscolhida === ORIGEM_GPS) {
    const gps = await mapa.gps();
    if (gps) gravar(CHAVES.localizacao, true);   // deixou usar: o resto do app (folha, RU) também pode
    if (gps && Date.now() - gps.instante >= 0 && Date.now() - gps.instante <= 30000 && mapa.dentroDoCampus(gps.ponto)) {
      if (Number.isFinite(gps.precisao) && gps.precisao > 35) {
        avisoGps = `\nO GPS informa uma precisão aproximada de ${Math.round(gps.precisao)} m. A rota parte do mesmo ponto indicado no mapa.`;
      }
      const predio = mapa.predioEm(gps.ponto);
      // Praças com planta (como os containers) não têm ambiguidade de andar.
      // Seu contorno serve ao mapa, mas a origem continua sendo o ponto do GPS.
      if (predio && !predio.aoArLivre) {
        filtroPredio = predio.id;
        const andares = mapa.andares(predio.id);
        opcoesAndar = andares.map((a) => ({chave: `${predio.id}/${a.nivel}`, rotulo: a.nome}));
        const escolhido = andares.find((a) => escolhas.andar
          ? escolhas.andar === `${predio.id}/${a.nivel}`
          : andarDaConversa?.predio === predio.id && andarDaConversa.nivel === a.nivel);
        if (escolhido) {
          andarDaConversa = {predio: predio.id, nivel: escolhido.nivel};
          origem = {tipo: 'ponto', lngLat: gps.ponto, predio: predio.id, andar: escolhido.nivel, nome: 'Sua localização'};
          avisoGps += `\nAndar informado: **${escolhido.nome}** da ${predio.nome}. O GPS não mede o andar.`;
        }
        motivo = `O GPS aponta para a ${predio.nome}, mas não identifica o andar. Selecione em qual andar você está; a rota será calculada em seguida.`;
      } else {
        andarDaConversa = undefined;
        origem = {tipo: 'ponto', lngLat: gps.ponto, nome: 'Sua localização'};
      }
    } else if (gps && !mapa.dentroDoCampus(gps.ponto)) {
      permissao = 'concedida';
      motivo = 'Pelo GPS você está fora do campus. Me diz de onde vai sair, aqui dentro.';
    } else {
      permissao = await permissaoDaLocalizacao();
      motivo = permissao === 'negada' ? pedirOrigem(plano, permissao, varios)
        : 'Não consegui ler sua localização agora. Tenta de novo, ou me diz onde você está.';
    }
  }
  if (!origem) {
    if (filtroPredio && opcoesAndar.length) {
      origemDaConversa = ORIGEM_GPS;
      return {texto: motivo, pendencia: {tipo: 'andar', opcoes: opcoesAndar}};
    }
    origemDaConversa = undefined;
    andarDaConversa = undefined;
    return {texto: (plano.operacao === 'proximidade' ? ondeFica(candidatos, plano.procura || '') : '') + motivo, pendencia: {tipo: 'origem', localizacao: permissao ?? undefined,
      opcoes: origens.filter((o) => !filtroPredio || o.predio === filtroPredio).map(({chave, rotulo}) => ({chave, rotulo}))}};
  }
  origemDaConversa = origemEscolhida;
  if (candidatos.length > 80) return {texto: 'Há muitos destinos para comparar de uma vez. Informe o tipo de ambiente ou um prédio.'};
  const tentativas = await Promise.all(candidatos.map(async (local) => ({local, rota: await mapa!.rota(origem!, alvo(local), plano.acessivel)})));
  const {ordem, incompletas} = maisPerto(tentativas, chave);
  const melhor = ordem[0];
  if (!melhor) return {texto: 'Não encontrei um caminho completo nas plantas para essa origem e esses destinos. Escolha outro ponto de partida ou confira o mapa.'};
  const ressalva = incompletas ? '\nNão foi possível comparar todos os destinos; esta é a menor entre as rotas completas calculadas.' : '';
  const origemCodigo = origem.tipo === 'sala' ? `${origem.predio}/${origem.id}` : origem.tipo === 'predio' ? `b:${origem.feicao.properties.id}` : '';
  // Mais perto: a resposta fica no chat, com o botão da rota. Rota pedida: abre o mapa direto.
  if (plano.operacao !== 'proximidade') mapa.exibir(origem, alvo(melhor.local), melhor.rota, plano.acessivel);
  const l = melhor.local, procura = plano.procura || (ehBanheiro(plano) ? 'o banheiro' : '');
  const distancia = melhor.rota.metros < 15 ? '**pertinho**, menos de 1 min a pé'
    : `**${melhor.rota.metros} m**, uns **${Math.max(1, Math.round(melhor.rota.minutos))} min** a pé`;
  const lugar = `**${l.nome}**, ${ondeEsta(l)} [${l.fonte_n}]`;
  const texto = plano.operacao !== 'proximidade' ? `O caminho é até ${referencia(l)}.\n\nPercurso de aproximadamente **${melhor.rota.metros} m**, cerca de **${melhor.rota.minutos} min** a pé.`
    : ordem.length > 1 && procura ? `${maiuscula(procura)} mais perto: ${lugar}. ${maiuscula(distancia)}.`
    : `${lugar}: ${distancia}.`;
  return {texto: texto
      + (origem.tipo === 'ponto' ? '\nSaindo de onde você está agora.' : `\nSaindo de: **${origem.nome}**.`)
      + (plano.acessivel ? ' Opção sem escadas conforme as plantas; não confirma o funcionamento do elevador.' : '') + avisoGps + ressalva
      + (plano.aviso ? `\n${plano.aviso}` : ''),
    acoes: [{rotulo: 'Ver rota no mapa', url: `/#${montarHashRota(origemCodigo, chave(melhor.local), plano.acessivel)}`,
      nome: l.nome, onde: `${maiuscula(ondeEsta(l))} · ${melhor.rota.metros} m a pé`, categoria: l.categoria}]};
}
