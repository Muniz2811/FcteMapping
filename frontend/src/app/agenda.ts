/* (11/12) Agenda de um dia, no jeito do Google Agenda: o que vai acontecer, na ordem, e o que o
   guia sugere nos vãos (café no RU antes da primeira aula, almoço, estudar numa sala vazia, um
   evento, jantar antes de ir embora). Cada sugestão espera "Aceitar" ou "Agora não"; a resposta
   fica no aparelho, por dia (CHAVES.agenda). Só com dado que o app tem: grade, casa (Perfil > Como
   você chega), cardápio e horários do RU, salas vazias do SIGAA e eventos. Lógica pura. */
import {hhmm as hora, minutosDe as min} from '../shared/tempo.ts';
import type {Visita} from './ilha_agora.ts';

export type TipoItem = 'casa' | 'aula' | 'sugestao' | 'volta';
export type TipoSugestao = 'cafe' | 'almoco' | 'jantar' | 'estudo' | 'evento';

export interface ItemAgenda {
  id: string; tipo: TipoItem; ini: number; fim?: number;
  titulo: string; sub: string;
  sugestao?: TipoSugestao;
  /** aula: o id da grade (para editar); evento: o id do evento */
  ref?: string;
  /** onde fica (prédio/sala), para "ver no mapa" */
  lugar?: string;
  /** evento: o local como foi escrito ("UED, auditório") */
  local?: string;
  /** aula em que a pessoa disse "Não vou": fica no dia riscada e não conta nos horários */
  faltou?: boolean;
}

export interface AulaDoDia {id: string; nome: string; inicio: string; fim: string; local: string; predio: string; sala: string}
export interface RefeicaoDoDia {id: 'desjejum' | 'almoco' | 'jantar'; nome: string; inicio: string; fim: string; servida: boolean; prato?: string | null}
/** `onde`: o local inteiro, com a sala (`local` é só o prédio, para o texto). */
export interface EventoDoDia {id: string; titulo: string; ini: number; local: string; onde?: string}
export interface SalaLivre {nome: string; ate: number | null; lugar?: string}

export type Respostas = Record<string, Record<string, 'sim' | 'nao'>>;

const dur = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ''}` : `${m} min`);

export interface Entrada {
  aulas: AulaDoDia[];
  /** aPe: minutos da parada/entrada até a sala da primeira aula (null: sem cálculo) */
  casa?: {minutos: number; como: string; aPe?: number | null; volta?: number} | null;
  refeicoes?: RefeicaoDoDia[];
  /** refeições que a pessoa marcou na entrevista do RU (vazio: todas) */
  querRefeicoes?: string[];
  eventos?: EventoDoDia[];
  /** salas vazias num intervalo (ini, fim) */
  livres?: (ini: number, fim: number) => SalaLivre[];
  respostas?: Record<string, 'sim' | 'nao'>;
  /** ids das aulas em que a pessoa não vai: o dia se refaz sem elas (sair de casa, vãos, volta) */
  faltas?: string[];
}

/** Os itens do dia na ordem da hora. As sugestões aceitas mudam a hora de sair de casa (café). */
export function montarAgenda(e: Entrada): ItemAgenda[] {
  const todas = [...e.aulas].sort((a, b) => min(a.inicio) - min(b.inicio));
  const aulas = todas.filter((a) => !e.faltas?.includes(a.id));
  const resp = e.respostas || {};
  const quer = (id: string) => !e.querRefeicoes?.length || e.querRefeicoes.includes(id);
  const ref = (id: string) => (e.refeicoes || []).find((r) => r.id === id && r.servida);
  const itens: ItemAgenda[] = [];
  const comPrato = (r: RefeicaoDoDia, padrao: string) => (r.prato ? `Tem ${r.prato.charAt(0).toLowerCase()}${r.prato.slice(1)}` : padrao);

  if (aulas.length) {
    const primeira = min(aulas[0].inicio);
    // café da manhã no RU antes da primeira aula (RU abre às 7h; 25 min de café)
    const cafe = ref('desjejum');
    let chegada = primeira;
    if (cafe && quer('desjejum') && primeira - min(cafe.inicio) >= 30 && primeira <= min(cafe.fim) + 30) {
      const ini = Math.max(min(cafe.inicio), primeira - 35);
      itens.push({id: 'cafe', tipo: 'sugestao', sugestao: 'cafe', ini, fim: ini + 25, titulo: 'Café da manhã no RU',
        sub: `${comPrato(cafe, `Até ${cafe.fim}`)}. Dá tempo antes da aula das ${hora(primeira)}`, lugar: 'ru'});
      if (resp.cafe === 'sim') chegada = ini;
    }
    if (e.casa && e.casa.minutos > 0) {
      // com café, a chegada é no RU (perto da entrada): a caminhada até a sala só conta sem ele
      const aPe = chegada < primeira ? 0 : e.casa.aPe ?? 0;
      const sair = chegada - e.casa.minutos - aPe - 5;
      itens.push({id: 'casa', tipo: 'casa', ini: sair, titulo: 'Sair de casa', sub: `${e.casa.como}, ${e.casa.minutos} min até o campus${chegada < primeira ? ', com o café' : aPe ? `, mais ${aPe} min a pé até a sala` : ''}`});
    }
    aulas.forEach((a, i) => {
      itens.push({id: `aula-${a.id}`, tipo: 'aula', ini: min(a.inicio), fim: min(a.fim), titulo: a.nome, sub: a.local || 'Sala não informada', ref: a.id,
        lugar: a.predio && a.sala ? `${a.predio}/${a.sala}` : undefined});
      const prox = aulas[i + 1];
      if (!prox) return;
      const ini = min(a.fim), fim = min(prox.inicio), livre = fim - ini;
      const almoco = ref('almoco');
      // almoço: o vão cruza o horário do RU (11h–14h30) e cabe 40 min
      if (almoco && quer('almoco') && livre >= 40 && ini < min(almoco.fim) && fim > min(almoco.inicio)) {
        const comeca = Math.max(ini + 5, min(almoco.inicio));
        itens.push({id: `almoco-${i}`, tipo: 'sugestao', sugestao: 'almoco', ini: comeca, fim: Math.min(fim - 10, comeca + 45), titulo: 'Almoçar no RU',
          sub: `${comPrato(almoco, 'Almoço aberto')}. ${comeca < 11 * 60 + 45 || comeca >= 13 * 60 ? 'Nesse horário a fila costuma ser menor' : 'Depois das 12h a fila cresce'}`, lugar: 'ru'});
      }
      // estudo: sobra 1 h ou mais fora do almoço
      const resto = almoco && ini < min(almoco.fim) && fim > min(almoco.inicio) ? livre - 50 : livre;
      if (resto >= 60) {
        const sala = e.livres?.(ini, fim).find((s) => s.lugar);
        itens.push({id: `estudo-${i}`, tipo: 'sugestao', sugestao: 'estudo', ini: fim - resto, fim: fim - 10,
          titulo: sala ? `Estudar na ${sala.nome}` : 'Estudar na Biblioteca',
          sub: sala ? `${dur(resto)} livres; a sala fica vazia${sala.ate ? ` até ${hora(sala.ate)}` : ''}, pela oferta do SIGAA` : `${dur(resto)} livres; a Biblioteca da UAC é silenciosa`,
          lugar: sala?.lugar || 'uac/T-005'});
      }
    });
    const ultima = min(aulas[aulas.length - 1].fim);
    let vai = ultima;
    // a última aula acaba na hora do almoço: almoçar antes de ir pra casa
    const almocoFim = ref('almoco');
    if (almocoFim && quer('almoco') && ultima >= min(almocoFim.inicio) - 30 && ultima < min(almocoFim.fim) - 30) {
      const ini = Math.max(ultima + 5, min(almocoFim.inicio));
      itens.push({id: 'almoco-fim', tipo: 'sugestao', sugestao: 'almoco', ini, fim: ini + 40, titulo: 'Almoçar no RU antes de ir',
        sub: `${comPrato(almocoFim, `Até ${almocoFim.fim}`)}. ${ini < 11 * 60 + 45 || ini >= 13 * 60 ? 'Nesse horário a fila costuma ser menor' : 'Depois das 12h a fila cresce'}`, lugar: 'ru'});
      if (resp['almoco-fim'] === 'sim') vai = ini + 40;
    }
    const jantar = ref('jantar');
    if (jantar && quer('jantar') && ultima >= min(jantar.inicio) - 30 && ultima < min(jantar.fim)) {
      const ini = Math.max(ultima + 5, min(jantar.inicio));
      itens.push({id: 'jantar', tipo: 'sugestao', sugestao: 'jantar', ini, fim: ini + 35, titulo: 'Jantar no RU antes de ir',
        sub: `${comPrato(jantar, `Até ${jantar.fim}`)}. Chega em casa já jantado`, lugar: 'ru'});
      if (resp.jantar === 'sim') vai = ini + 35;
    }
    // evento aceito depois da última aula: a volta fica pra depois dele (1 h, se não diz o fim)
    for (const ev of e.eventos || []) if (resp[`evento-${ev.id}`] === 'sim' && ev.ini >= ultima) vai = Math.max(vai, ev.ini + 60);
    if (e.casa && e.casa.minutos > 0) {
      itens.push({id: 'volta', tipo: 'volta', ini: vai, titulo: 'Ir pra casa', sub: `${e.casa.como}, chega lá pelas ${hora(vai + (e.casa.volta || e.casa.minutos) + 5)}`});
    }
  } else {
    const almoco = ref('almoco');
    if (almoco && quer('almoco')) itens.push({id: 'almoco-livre', tipo: 'sugestao', sugestao: 'almoco', ini: min(almoco.inicio), fim: min(almoco.inicio) + 45,
      titulo: 'Almoçar no RU', sub: `${comPrato(almoco, `De ${almoco.inicio} às ${almoco.fim}`)}`, lugar: 'ru'});
  }
  for (const a of todas) if (e.faltas?.includes(a.id)) {
    itens.push({id: `aula-${a.id}`, tipo: 'aula', ini: min(a.inicio), fim: min(a.fim), titulo: a.nome, sub: a.local || 'Sala não informada', ref: a.id, faltou: true});
  }
  // eventos do dia que não batem com aula
  for (const ev of e.eventos || []) {
    const choca = aulas.some((a) => ev.ini >= min(a.inicio) && ev.ini < min(a.fim));
    itens.push({id: `evento-${ev.id}`, tipo: 'sugestao', sugestao: 'evento', ini: ev.ini, titulo: ev.titulo, ref: ev.id, local: ev.onde || ev.local || undefined,
      sub: `${ev.local ? `${ev.local}. ` : ''}${choca ? 'Bate com uma aula' : aulas.length && ev.ini >= min(aulas[aulas.length - 1].fim) ? 'Depois da última aula: aceitando, a volta fica pra depois' : 'Cabe no seu dia'}`});
  }
  encadear(itens, resp, e, ref, quer, comPrato);
  // a volta pra casa fecha o dia (as sugestões de almoço, jantar ou evento depois da aula vêm antes)
  return itens.sort((a, b) => Number(a.tipo === 'volta') - Number(b.tipo === 'volta') || a.ini - b.ini || ordem(a) - ordem(b));
}

/** (13/12) Uma sugestão aceita gera outras: aulas e o que foi aceito viram compromissos fixos e, em cada vão
   de 1 h ou mais entre eles que ainda não tem sugestão, entra um lugar de estudo; se o vão cruza a hora do
   RU, a refeição também. Ex.: aula até 16h e evento das 18h aceito: estudar das 16h às 17h50. */
function encadear(itens: ItemAgenda[], resp: Record<string, 'sim' | 'nao'>, e: Entrada, ref: (id: string) => RefeicaoDoDia | undefined,
  quer: (id: string) => boolean, comPrato: (r: RefeicaoDoDia, padrao: string) => string): void {
  if (!itens.some((i) => i.sugestao && resp[i.id] === 'sim')) return;
  const fim = (i: ItemAgenda) => i.fim ?? i.ini + 60;   // evento sem fim: 1 h
  const fixos = itens.filter((i) => (i.tipo === 'aula' && !i.faltou) || (i.sugestao && resp[i.id] === 'sim')).sort((a, b) => a.ini - b.ini);
  const vivas = () => itens.filter((i) => i.sugestao && resp[i.id] !== 'nao');
  const ocupado = (a: number, b: number) => vivas().some((i) => i.ini < b && fim(i) > a);
  for (let k = 1; k < fixos.length; k++) {
    let ini = Math.max(...fixos.slice(0, k).map(fim));
    const ate = fixos[k].ini;
    if (ate - ini < 60 || ocupado(ini, ate)) continue;
    // a refeição que cabe no vão (almoço ou jantar), antes do estudo
    for (const id of ['almoco', 'jantar'] as const) {
      const r = ref(id);
      if (!r || !quer(id) || itens.some((i) => i.sugestao === id)) continue;
      const comeca = Math.max(ini + 5, min(r.inicio)), acaba = Math.min(comeca + 40, min(r.fim));
      if (acaba - comeca < 30 || acaba > ate - 10) continue;
      itens.push({id: `${id}-vao-${comeca}`, tipo: 'sugestao', sugestao: id, ini: comeca, fim: acaba, titulo: id === 'almoco' ? 'Almoçar no RU' : 'Jantar no RU',
        sub: `${comPrato(r, `Até ${r.fim}`)}. Cabe antes de ${hora(ate)}`, lugar: 'ru'});
      ini = acaba;
    }
    const resto = ate - ini;
    if (resto < 60) continue;
    const sala = e.livres?.(ini, ate).find((x) => x.lugar);
    itens.push({id: `estudo-vao-${ini}`, tipo: 'sugestao', sugestao: 'estudo', ini, fim: ate - 10,
      titulo: sala ? `Estudar na ${sala.nome}` : 'Estudar na Biblioteca',
      sub: `${dur(resto)} livres até ${hora(ate)}${sala ? '; a sala fica vazia, pela oferta do SIGAA' : '; a Biblioteca da UAC é silenciosa'}`,
      lugar: sala?.lugar || 'uac/T-005'});
  }
}

/** A cor e o ícone de cada sugestão, iguais no cartão e no mapa. */
export const VISUAL_DA_SUGESTAO: Record<TipoSugestao, Pick<Visita, 'tom' | 'icone'>> = {
  cafe: {tom: 'ru', icone: 'ru/cafe'}, almoco: {tom: 'ru', icone: 'ru/almoco'}, jantar: {tom: 'ru', icone: 'ru/jantar'},
  evento: {tom: 'evento', icone: 'badges/evento'}, estudo: {tom: 'estudo', icone: 'grade/documento'},
};

/** As sugestões do dia para o mapa, aceitas ou ainda sem resposta (as recusadas saem). O que bate com uma aula fica de fora: a aula vale. */
export function visitasDoDia(itens: ItemAgenda[], respostas: Record<string, 'sim' | 'nao'>): Visita[] {
  const aulas = itens.filter((i) => i.tipo === 'aula' && !i.faltou);
  return itens.flatMap((i): Visita[] => {
    const onde = i.lugar === 'ru' ? 'ru/T-001' : i.lugar || (i.local ? `q:${i.local}` : '');
    if (!i.sugestao || !onde || respostas[i.id] === 'nao' || aulas.some((a) => i.ini >= a.ini && i.ini < (a.fim ?? a.ini))) return [];
    return [{id: i.id, ini: i.ini, fim: i.fim ?? i.ini + 60, onde, titulo: i.titulo, ...VISUAL_DA_SUGESTAO[i.sugestao], aceita: respostas[i.id] === 'sim'}];
  }).sort((a, b) => a.ini - b.ini);
}

const ordem = (i: ItemAgenda) => ({casa: 0, sugestao: 1, aula: 2, volta: 3})[i.tipo];
