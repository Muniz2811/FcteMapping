/* Missões da semana e evolução do pet (10/12). Tudo neste aparelho, sem ranking nem servidor.
   Cada ação real do app (avaliar, marcar presença, fotografar sala, usar rota...) conta para as
   missões da semana; missão cumprida dá XP, e o XP faz o pet crescer de fase. O pet também reage
   ao momento (sono de madrugada, preocupado com faltas, comemora missão), por regras simples.
   Funções puras (testadas no Node, tests/test_ilha.py); quem grava é missoes_uso.ts. */

export type Acao = 'avaliar' | 'ru' | 'presenca' | 'foto' | 'evento' | 'rota' | 'placa';

export interface EstadoMissoes {
  xp: number;
  semana: string;                         // segunda-feira da semana (AAAA-MM-DD)
  contagem: Partial<Record<Acao, number>>; // ações desta semana
  feitas: string[];                       // ids das missões cumpridas nesta semana
}

export interface Missao {id: string; acao: Acao; meta: number; xp: number; titulo: string}

export const MISSOES: readonly Missao[] = [
  {id: 'presenca-5', acao: 'presenca', meta: 5, xp: 40, titulo: 'Marque fui ou faltei em 5 aulas'},
  {id: 'ru-2', acao: 'ru', meta: 2, xp: 30, titulo: 'Conte como estava o RU 2 vezes'},
  {id: 'avaliar-3', acao: 'avaliar', meta: 3, xp: 30, titulo: 'Avalie 3 lugares do campus'},
  {id: 'foto-1', acao: 'foto', meta: 1, xp: 50, titulo: 'Fotografe uma sala para o mapa'},
  {id: 'evento-1', acao: 'evento', meta: 1, xp: 40, titulo: 'Publique um evento ou leia um cartaz'},
  {id: 'rota-3', acao: 'rota', meta: 3, xp: 20, titulo: 'Use 3 rotas a pé'},
  {id: 'placa-1', acao: 'placa', meta: 1, xp: 20, titulo: 'Descubra onde está pela placa da sala'},
];

export const FASES = [
  {xp: 0, nome: 'Filhote'}, {xp: 100, nome: 'Explorador'}, {xp: 300, nome: 'Veterano'}, {xp: 700, nome: 'Lenda do campus'},
] as const;

export const VAZIO: EstadoMissoes = {xp: 0, semana: '', contagem: {}, feitas: []};

/** Segunda-feira da semana de `hoje` (AAAA-MM-DD), em hora local. */
export function semanaDe(hoje: string): string {
  const [a, m, d] = hoje.split('-').map(Number);
  const dia = new Date(a, m - 1, d);
  dia.setDate(dia.getDate() - ((dia.getDay() + 6) % 7));
  return `${dia.getFullYear()}-${String(dia.getMonth() + 1).padStart(2, '0')}-${String(dia.getDate()).padStart(2, '0')}`;
}

/** Nova semana zera a contagem e as missões; o XP fica. */
export function naSemana(e: EstadoMissoes, hoje: string): EstadoMissoes {
  const semana = semanaDe(hoje);
  return e.semana === semana ? e : {...e, semana, contagem: {}, feitas: []};
}

/** Soma a ação; devolve o novo estado e as missões que acabaram de ser cumpridas. */
export function aplicarAcao(estado: EstadoMissoes, acao: Acao, hoje: string): {estado: EstadoMissoes; cumpridas: Missao[]} {
  const e = naSemana(estado, hoje);
  const contagem = {...e.contagem, [acao]: (e.contagem[acao] || 0) + 1};
  const cumpridas = MISSOES.filter((m) => m.acao === acao && !e.feitas.includes(m.id) && contagem[acao]! >= m.meta);
  return {estado: {...e, contagem, xp: e.xp + cumpridas.reduce((t, m) => t + m.xp, 0), feitas: [...e.feitas, ...cumpridas.map((m) => m.id)]}, cumpridas};
}

export function progresso(e: EstadoMissoes, hoje: string): (Missao & {feito: number; cumprida: boolean})[] {
  const s = naSemana(e, hoje);
  return MISSOES.map((m) => ({...m, feito: Math.min(m.meta, s.contagem[m.acao] || 0), cumprida: s.feitas.includes(m.id)}));
}

export function fase(xp: number): {indice: number; nome: string; proxima: number | null; falta: number} {
  let i = 0;
  while (i + 1 < FASES.length && xp >= FASES[i + 1].xp) i++;
  const proxima = i + 1 < FASES.length ? FASES[i + 1].xp : null;
  return {indice: i, nome: FASES[i].nome, proxima, falta: proxima === null ? 0 : proxima - xp};
}

/* ---------------------------------------------------------------- o pet reage */

export interface Momento {hora: number; faltasEmRisco: number; missaoAgora?: boolean; subiuDeFase?: boolean; ruAberto?: boolean}

/** Gesto do OpenMascot e a frase curta do pet para este momento. Prioridade: conquista, cuidado, rotina. */
export function reacaoDoPet(m: Momento): {gesto: string; frase: string} {
  if (m.subiuDeFase) return {gesto: 'emote-celebrate', frase: 'Cresci! Olha minha nova fase.'};
  if (m.missaoAgora) return {gesto: 'emote-proud', frase: 'Missão cumprida! Mandou bem.'};
  if (m.faltasEmRisco > 0) return {gesto: 'emote-confused', frase: m.faltasEmRisco === 1 ? 'Uma matéria tá perto do limite de faltas.' : `${m.faltasEmRisco} matérias perto do limite de faltas.`};
  if (m.hora >= 23 || m.hora < 5) return {gesto: 'emote-sleepy', frase: 'Já tá tarde… bora descansar?'};
  if (m.ruAberto) return {gesto: 'emote-excited', frase: 'O RU tá aberto. Bateu a fome?'};
  if (m.hora < 10) return {gesto: 'emote-happy', frase: 'Bom dia! Vamos pro campus?'};
  return {gesto: 'emote-playful', frase: 'Tô por aqui se precisar.'};
}
