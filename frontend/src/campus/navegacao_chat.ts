/* Ponte tipada entre o chat e o motor existente. O GPS das rotas internas fica no navegador. */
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
}
export interface PlanoNavegacao {
  operacao: 'listar' | 'contar' | 'proximidade' | 'rota'; locais: LocalRag[]; total: number; acessivel: boolean;
}
/** `manual`: a pessoa pediu para dizer de onde sai, então nem a localização já liberada é usada. */
export interface EscolhasNavegacao {origem?: string; destino?: string; andar?: string; manual?: boolean; genero?: string}
/** `alvo`: origem que não é sala (um prédio inteiro, "estou na UED"). */
export interface OpcaoOrigem {chave: string; rotulo: string; predio: string; alvo?: Alvo}
export interface ResolucaoNavegacao {
  texto: string; acoes?: {url: string; rotulo: string}[];
  /** `localizacao`: como está a permissão do navegador, para o botão de ativar a localização. */
  pendencia?: {tipo: 'origem' | 'destino' | 'andar' | 'genero'; opcoes: {chave: string; rotulo: string}[]; localizacao?: PermissaoDeLocalizacao};
}
interface MapaNavegacao {
  existe(local: LocalRag): boolean;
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
const chave = (l: LocalRag) => `${l.predio_id}/${l.ambiente_id}`;
const alvo = (l: LocalRag): Alvo => ({tipo: 'sala', predio: l.predio_id, id: l.ambiente_id, nome: l.nome});
const referencia = (l: LocalRag) => `**${l.nome}**, ${l.andar_nome} da ${l.predio} (${l.ambiente_id}) [${l.fonte_n}]`;
const ehBanheiro = (plano: PlanoNavegacao) => plano.locais.length > 0 && plano.locais.every((l) => l.categoria === 'banheiro');

/** O que falta para achar a origem, na voz do Milton, conforme a permissão de localização. */
function pedirOrigem(plano: PlanoNavegacao, permissao: PermissaoDeLocalizacao | null): string {
  const oQue = ehBanheiro(plano) ? 'o banheiro mais perto de você' : plano.operacao === 'proximidade' ? 'o mais perto de você' : 'o caminho';
  if (permissao === 'negada') return `A localização está bloqueada para o Kampi neste navegador. Dá pra liberar nas configurações do site (no cadeado ao lado do endereço), ou me diz onde você está que eu acho ${oQue}.`;
  if (permissao === 'perguntar' || permissao === 'desconhecida') return `Pra eu achar ${oQue}, ativa a localização: ela fica só no seu celular. Se preferir não, me diz onde você está.`;
  return `Me diz onde você está que eu acho ${oQue}.`;
}

export async function resolverNavegacao(plano: PlanoNavegacao, escolhas: EscolhasNavegacao = {}): Promise<ResolucaoNavegacao> {
  if (!mapa) return {texto: 'O mapa ainda está carregando. Aguarde e envie a pergunta novamente.'};
  const locais = plano.locais.filter((l) => mapa!.existe(l));
  if (!locais.length) return {texto: 'Não encontrei um destino compatível entre as fichas e o mapa atual. Informe o prédio e o nome do ambiente.'};
  // Uma versão diferente do mapa não pode produzir um "mais perto" incompleto.
  if (plano.operacao === 'proximidade' && locais.length !== plano.locais.length) {
    return {texto: 'Alguns ambientes do inventário não correspondem ao mapa atual. Não consigo comparar todos os caminhos até a equipe sincronizar os mapas.'};
  }
  if (plano.operacao === 'listar') {
    return {texto: locais.slice(0, 10).map((l) => `- ${referencia(l)}.`).join('\n')
      + (locais.length > 10 ? `\nMostrando 10 de ${locais.length} ambientes.` : ''),
      acoes: locais.slice(0, 10).flatMap((l) => [
        {rotulo: `Ver ${l.nome} no mapa`, url: `/#${chave(l)}`},
        {rotulo: `Como chegar a ${l.nome}`, url: `/#${montarHashRota('', chave(l), plano.acessivel)}`},
      ])};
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
  let motivo = pedirOrigem(plano, permissao);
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
      motivo = permissao === 'negada' ? pedirOrigem(plano, permissao)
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
    return {texto: motivo, pendencia: {tipo: 'origem', localizacao: permissao ?? undefined,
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
  const l = melhor.local, banheiro = ehBanheiro(plano);
  const texto = plano.operacao !== 'proximidade' ? `O caminho é até ${referencia(l)}.\n\nPercurso de aproximadamente **${melhor.rota.metros} m**, cerca de **${melhor.rota.minutos} min** a pé.`
    : `${banheiro ? 'O banheiro mais perto é o' : 'O mais perto é'} **${l.nome}**, ${l.andar_nome} da ${l.predio} [${l.fonte_n}]: ${melhor.rota.metros < 15 ? '**pertinho**, menos de 1 min a pé'
      : `**${melhor.rota.metros} m**, uns **${Math.max(1, Math.round(melhor.rota.minutos))} min** a pé`}.`;
  return {texto: texto
      + (origem.tipo === 'ponto' ? '\nSaindo de onde você está agora.' : `\nSaindo de: **${origem.nome}**.`)
      + (plano.acessivel ? ' Opção sem escadas conforme as plantas; não confirma o funcionamento do elevador.' : '') + avisoGps + ressalva,
    acoes: [{rotulo: 'Ver rota no mapa', url: `/#${montarHashRota(origemCodigo, chave(melhor.local), plano.acessivel)}`} ]};
}
