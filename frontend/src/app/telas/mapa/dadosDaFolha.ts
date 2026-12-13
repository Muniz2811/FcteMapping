/* O que a folha inicial do mapa mostra, tudo de dado que o app já tem: a próxima aula (com rota a pé e hora de
   sair de casa), a dica do RUmo, a semana, um obstáculo da coleta e o semestre (faltas e missões). */
import {minutosAPe} from '../../../campus/navegacao_chat.ts';
import type {Obstaculo} from '../../../campus/obstaculos.ts';
import type {Alvo} from '../../../campus/rotas.ts';
import {CHAVES, ler} from '../../../shared/armazem.ts';
import {DIAS, DIAS_LONGOS, dataISO, hhmm, minutosDe} from '../../../shared/tempo.ts';
import {maiuscula} from '../../../shared/texto.ts';
import {chegadaNoCampus, comoVem, horaDeSair, lerCasa, minutosIda, modoDe} from '../../casa.ts';
import {situacao, type RegistroFaltas} from '../../faltas.ts';
import {proximaAula, type AulaGrade} from '../../grade.ts';
import {salasVazias} from '../../ilha/lugares.ts';
import {progresso, VAZIO, type EstadoMissoes} from '../../missoes.ts';
import {abrirNoMapa, irPara} from '../../navegacao.ts';
import {explicacaoDoRecado, type ExplicacaoDaIa} from '../../deOndeVeio/explicacao.ts';
import {cartaoProativo, fonteCurta, semCitacoes} from '../../proativo.ts';
import {carregarOferta} from '../../salas_livres.ts';

const duracao = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60}` : ''}` : `${min} min`);
const localCurto = (l: string) => l.replace(/,\s*/g, ', ');
const sala = (predio: string, id: string): Alvo => ({tipo: 'sala', predio, id});

export interface Heroi {
  /** Linha de cima ("Sua próxima aula"); a aula de outro dia não tem: o dia já está no selo. */
  rotulo?: string; titulo: string; sub: string; selo: string; seloSub: string; noite: boolean;
  botao: {rotulo: string; fazer: () => void};
  /** Hora de sair de casa (Perfil > Como você chega), na primeira aula do dia. */
  sair?: {texto: string; icone: string};
}
/** `origem`: a dica veio de IA ou do RUmo, e o toque longo explica de onde. */
export interface Dica {texto: string; fonte: string; origem?: ExplicacaoDaIa}
export interface Ladrilho {id: string; icone: string; titulo: string; sub: string; fazer: () => void}

function posicao(): Promise<Alvo | null> {
  if (!ler<boolean | null>(CHAVES.localizacao, null) || !navigator.geolocation) return Promise.resolve(null);
  return new Promise((ok) => {
    navigator.geolocation.getCurrentPosition(
      (p) => ok({tipo: 'ponto', lngLat: [p.coords.longitude, p.coords.latitude], nome: 'Você'}),
      () => ok(null), {timeout: 4000, maximumAge: 120000, enableHighAccuracy: false});
  });
}

/** `rapido`: sem rota a pé e sem GPS, para a folha já mostrar a aula enquanto o mapa carrega (a conta
    completa chega depois e completa os minutos). */
export async function montarHeroi(grade: AulaGrade[], agora: Date, rapido = false): Promise<{heroi: Heroi; dicaRota: Dica | null} | null> {
  const prox = proximaAula(grade, agora);
  if (!prox) return null;
  const a = prox.aula;
  const m = agora.getHours() * 60 + agora.getMinutes();
  // primeira aula do dia e a pessoa contou de onde vem: a hora de sair de casa
  const casa = lerCasa();
  const primeiraDoDia = !grade.some((x) => x.dias.includes(prox.dia) && minutosDe(x.inicio) < prox.inicioMin);
  let sair: Heroi['sair'];
  if (casa && primeiraDoDia && prox.faltaMin > 0) {
    const peCampus = !rapido && a.predio && a.sala ? await minutosAPe(chegadaNoCampus(casa), sala(a.predio, a.sala), 20000).catch(() => null) : null;
    // (11/12) o tempo daquele dia, com o trânsito do horário quando veio do Google Maps
    const h = horaDeSair(casa, prox.inicioMin, peCampus, prox.dia);
    const ida = minutosIda(casa, prox.dia);
    const icone = modoDe(casa).icone;
    sair = !prox.hoje || h > m
      ? {texto: `Saia de casa às ${hhmm(((h % 1440) + 1440) % 1440)}, ${comoVem(casa)}`, icone}
      : prox.faltaMin <= ida + (peCampus ?? 0) + 30 ? {texto: `Saindo agora, chega às ${hhmm((m + ida + (peCampus ?? 0)) % 1440)}`, icone} : undefined;
  }
  if (prox.hoje) {
    const anterior = grade.filter((x) => x.dias.includes(agora.getDay()) && minutosDe(x.fim) <= m).sort((x, y) => x.fim.localeCompare(y.fim)).pop();
    const gps = rapido ? null : await posicao();
    const deOnde: Alvo | null = gps || (anterior?.predio && anterior.sala ? sala(anterior.predio, anterior.sala) : null);
    const pe = !rapido && deOnde && a.predio && a.sala ? await minutosAPe(deOnde, sala(a.predio, a.sala)) : null;
    const emAula = prox.faltaMin === 0;
    const de = !gps && anterior?.predio && anterior.sala ? `${anterior.predio}/${anterior.sala}` : '';
    const sairRota = prox.inicioMin - (pe ?? 0) - 3;
    return {
      heroi: {
        rotulo: emAula ? `Em aula até ${a.fim}` : 'Sua próxima aula', titulo: a.nome,
        sub: `${localCurto(a.local)}${pe ? `, ${pe} min a pé` : ''}`,
        selo: a.inicio.replace(/^0/, ''), seloSub: emAula ? 'agora' : `em ${duracao(prox.faltaMin)}`, noite: false,
        sair: anterior ? undefined : sair,
        botao: a.predio && a.sala
          ? {rotulo: 'Me leva pra aula', fazer: () => abrirNoMapa(`#rota=${de}|${a.predio}/${a.sala}`)}
          : {rotulo: 'Ver minha semana', fazer: () => irPara('grade/semana')},
      },
      // sem cartão do RUmo, a dica é a hora de sair (rota a pé do próprio mapa)
      dicaRota: pe && !emAula && sairRota > m ? {texto: `Saindo às ${hhmm(sairRota)} você chega com folga.`, fonte: 'Rota a pé do mapa', origem: ORIGEM_SAIR} : null,
    };
  }
  const amanha = (agora.getDay() + 1) % 7 === prox.dia;
  return {
    heroi: {
      titulo: a.nome,
      sub: localCurto(a.local), selo: a.inicio.replace(/^0/, ''), seloSub: amanha ? 'amanhã' : DIAS[prox.dia].toLowerCase(), noite: true,
      botao: {rotulo: 'Ver minha semana', fazer: () => irPara('grade/semana')}, sair,
    },
    dicaRota: null,
  };
}

export async function montarDica(heroiTipoAula: boolean): Promise<Dica | null> {
  const c = await cartaoProativo().catch(() => null);
  if (!c) return null;
  // o cartão de aula repete o selo: dele vale a mensagem; dos outros, o título
  const texto = c.tipo === 'aula' && heroiTipoAula ? semCitacoes(c.mensagem) : `${c.titulo.replace(/[.!]$/, '')}.`;
  const fonte = fonteCurta(c);
  return {texto, fonte: `${fonte ? `${fonte}, ` : ''}RUmo`, origem: explicacaoDoRecado(c)};
}

const ORIGEM_SAIR: ExplicacaoDaIa = {
  oQue: 'Hora de sair', quem: 'Regras do Kampi, sem IA',
  como: 'Somei a caminhada pela rota a pé do mapa até a sala e uma folga antes do início da aula.',
  base: 'Sua grade e a rota a pé do mapa',
};

const origemDoIntervalo = (comSala: boolean): ExplicacaoDaIa => ({
  oQue: 'Intervalo da semana', quem: 'Regras do Kampi, sem IA',
  como: `Procurei na sua grade o maior intervalo de 1 h 30 ou mais entre duas aulas${comSala ? ' e uma sala sem turma nesse horário' : ''}.`,
  base: comSala ? 'Sua grade e a oferta de turmas do SIGAA' : 'Sua grade',
});

export interface Semana {dias: {dia: number; n: number}[]; hoje: number; dica: Dica | null}

export async function montarSemana(grade: AulaGrade[], agora: Date): Promise<Semana | null> {
  if (!grade.length) return null;
  const dias = [1, 2, 3, 4, 5].map((dia) => ({dia, n: grade.filter((a) => a.dias.includes(dia)).length}));
  // o maior intervalo entre duas aulas (90 min ou mais) a partir de hoje, e uma sala vazia nele
  let melhor: {dia: number; ini: number; fim: number} | null = null;
  for (let k = 0; k < 7; k++) {
    const dia = (agora.getDay() + k) % 7;
    const aulas = grade.filter((a) => a.dias.includes(dia)).sort((x, y) => x.inicio.localeCompare(y.inicio));
    for (let i = 1; i < aulas.length; i++) {
      const ini = minutosDe(aulas[i - 1].fim), fim = minutosDe(aulas[i].inicio);
      if (k === 0 && ini < agora.getHours() * 60 + agora.getMinutes()) continue;
      if (fim - ini >= 90 && (!melhor || fim - ini > melhor.fim - melhor.ini)) melhor = {dia: k, ini, fim};
    }
  }
  let dica: Dica | null = null;
  if (melhor) {
    const data = new Date(agora.getTime() + melhor.dia * 864e5);
    const nome = melhor.dia === 0 ? 'Hoje' : melhor.dia === 1 ? 'Amanhã' : maiuscula(DIAS_LONGOS[data.getDay()]);
    const vazias = await salasVazias(dataISO(data), melhor.ini, melhor.fim).catch(() => null);
    const s = vazias?.find((v) => v.lugar);
    dica = {texto: `${nome} você tem ${duracao(melhor.fim - melhor.ini)} livres entre aulas.${s ? ` A ${s.nome} fica vazia nesse horário.` : ''}`,
      fonte: s ? 'Sua grade, oferta do SIGAA' : 'Sua grade', origem: origemDoIntervalo(Boolean(s))};
  }
  return {dias, hoje: agora.getDay(), dica};
}

export function textoCaminho(o: Obstaculo, hoje: string): {texto: string; fonte: string} {
  const dias = Math.max(0, Math.round((Date.parse(hoje) - Date.parse(o.quando)) / 864e5));
  const quando = dias === 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`;
  const onde = [o.nome, o.predio.toUpperCase()].filter(Boolean).join(' da ');
  return {texto: `${maiuscula(o.tipo)}: ${onde}, relatado ${quando}.`, fonte: 'Coleta revisada'};
}

export interface Semestre {faltas: Ladrilho | null; pet: Ladrilho | null}

export async function montarSemestre(grade: AulaGrade[], nomePet: string, agora: Date): Promise<Semestre> {
  const reg = ler<RegistroFaltas>(CHAVES.faltas, {});
  const periodo = (await carregarOferta().catch(() => null))?.periodo || ['2026-08-17', '2026-12-19'] as [string, string];
  // a disciplina com menos faltas sobrando (as que já têm registro)
  const porNome = new Map<string, AulaGrade & {todos: number[]}>();
  for (const a of grade) { const j = porNome.get(a.nome); if (j) j.todos = [...new Set([...j.todos, ...a.dias])]; else porNome.set(a.nome, {...a, todos: [...a.dias]}); }
  const sits = [...porNome.values()].map((a) => ({a, s: situacao(reg, {...a, dias: a.todos}, periodo)})).filter((x) => x.s.faltas > 0);
  sits.sort((x, y) => x.s.restam - y.s.restam);
  const f = sits[0];
  const faltas: Ladrilho | null = f ? {id: 'faltas', icone: 'sistema/faltas', titulo: f.a.nome, fazer: () => irPara('perfil/faltas'),
    sub: f.s.restam > 0 ? `Cabem ${f.s.restam} ${f.s.restam === 1 ? 'falta' : 'faltas'}` : 'Sem faltas sobrando'} : null;
  const NOME: Record<string, [string, string]> = {avaliar: ['avaliação', 'avaliações'], ru: ['relato do RU', 'relatos do RU'], presenca: ['presença', 'presenças'],
    foto: ['foto', 'fotos'], evento: ['evento', 'eventos'], rota: ['rota a pé', 'rotas a pé'], placa: ['placa', 'placas']};
  const lista = progresso(ler<EstadoMissoes>(CHAVES.missoes, VAZIO), dataISO(agora)).filter((p) => !p.cumprida && p.feito > 0 && p.feito < p.meta)
    .sort((x, y) => (x.meta - x.feito) - (y.meta - y.feito));
  const mi = lista[0];
  const pet: Ladrilho | null = mi ? {id: 'pet', icone: 'sistema/interesses', titulo: nomePet, fazer: () => irPara('perfil'),
    sub: `Falta ${mi.meta - mi.feito} ${NOME[mi.acao][mi.meta - mi.feito === 1 ? 0 : 1]}`} : null;
  return {faltas, pet};
}
