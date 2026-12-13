/* Ilha do Dia: o que mostrar agora (estadoAgora) e por onde o pet anda na maquete (roteiro).
   Lógica pura, sem DOM, testada em tests/test_ilha.py. Horários em minutos do dia. */
import {duracao, hm, min, type Bloco, type Lugar, type PlanoDia} from './dia.ts';

export type Fase = 'amanha' | 'antes' | 'sair' | 'aula' | 'livre' | 'fim' | 'dia-livre';
type Aula = Extract<Bloco, {tipo: 'aula'}>;
export interface Agora {
  fase: Fase;
  titulo: string;
  detalhe: string;
  /** 0..1 dentro do bloco atual (aula ou buraco) */
  progresso: number;
  /** aula que acabou há menos de 1 h: a ilha pergunta se a pessoa foi (contador de faltas) */
  perguntar?: {nome: string; codigo?: string};
  /** link útil agora (ônibus na chegada e na saída) */
  link?: {rotulo: string; url: string};
}

// Horários e linhas do DF no Ponto (Semob): o app não tem a tabela das linhas, então leva até lá.
export const DF_NO_PONTO = 'https://dfnoponto.semob.df.gov.br/pesquisa-geral/';
const FOLGA_PARADA = 4;   // minutos de folga entre descer do ônibus e entrar na sala

const aulasDe = (p: PlanoDia) => p.blocos.filter((b): b is Aula => b.tipo === 'aula');
const textoFalta = (m: number) => (m <= 1 ? 'agora' : `em ${duracao(m)}`);

/** Minutos a pé entre a aula i e a seguinte (o trajeto do plano), ou null se não há trajeto. */
function aPeAte(p: PlanoDia, proxima: Aula): number | null {
  const i = p.blocos.indexOf(proxima);
  for (let k = i - 1; k >= 0 && p.blocos[k].tipo !== 'aula'; k--) {
    const b = p.blocos[k];
    if (b.tipo === 'trajeto') return typeof b.minutos === 'number' ? b.minutos : 5;
  }
  return null;
}

export function estadoAgora(plano: PlanoDia, hoje: string, agora: number, codigos: Record<string, string> = {}): Agora | null {
  if (plano.data < hoje) return null;
  const aulas = aulasDe(plano);
  const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  if (plano.data > hoje) {
    if (!aulas.length) return {fase: 'dia-livre', titulo: `${cap(plano.diaSemana)} livre`, detalhe: 'Sem aulas na grade', progresso: 0};
    return {fase: 'amanha', titulo: `${cap(plano.diaSemana)}, ${aulas.length} aula${aulas.length > 1 ? 's' : ''}`,
      detalhe: `Começa ${aulas[0].inicio}, ${aulas[0].local}`, progresso: 0};
  }
  if (!aulas.length) return plano.semGrade ? null : {fase: 'dia-livre', titulo: 'Hoje é dia livre', detalhe: 'Sem aulas na grade', progresso: 0};

  // Aula que acabou há menos de 1 h (para o "foi na aula?").
  const recente = [...aulas].reverse().find((a) => agora >= min(a.fim) && agora < min(a.fim) + 60);
  const perguntar = recente ? {nome: recente.nome, codigo: codigos[recente.nome]} : undefined;

  const chegada = plano.blocos.find((b) => b.tipo === 'chegada');
  const saida = plano.blocos.find((b) => b.tipo === 'saida');
  const primeira = aulas[0], ultima = aulas[aulas.length - 1];

  if (agora < min(primeira.inicio)) {
    const ape = chegada?.tipo === 'chegada' && typeof chegada.minutos === 'number' ? chegada.minutos : null;
    const falta = min(primeira.inicio) - agora;
    const parada = chegada?.tipo === 'chegada' && chegada.parada ? chegada.parada : 'parada';
    const descer = ape === null ? null : hm(min(primeira.inicio) - ape - FOLGA_PARADA);
    return {
      fase: ape !== null && falta <= ape + FOLGA_PARADA + 30 ? 'sair' : 'antes',
      titulo: `${primeira.nome} ${textoFalta(falta)}`,
      detalhe: descer ? `Esteja na ${parada} até ${descer}, ${ape} min a pé até ${primeira.local}` : primeira.local,
      progresso: 0, perguntar, link: {rotulo: 'Ônibus', url: DF_NO_PONTO},
    };
  }
  for (let i = 0; i < aulas.length; i++) {
    const a = aulas[i], ini = min(a.inicio), fim = min(a.fim);
    if (agora >= ini && agora < fim) {
      return {fase: 'aula', titulo: a.nome, detalhe: `até ${a.fim}, ${a.local}`, progresso: (agora - ini) / Math.max(1, fim - ini), perguntar};
    }
    const prox = aulas[i + 1];
    if (prox && agora >= fim && agora < min(prox.inicio)) {
      const falta = min(prox.inicio) - agora, ape = aPeAte(plano, prox);
      if (ape !== null && falta <= ape + 3) {
        return {fase: 'sair', titulo: `Hora de ir: ${prox.nome}`, detalhe: `${ape} min a pé até ${prox.local}`, progresso: 1, perguntar};
      }
      const buraco = plano.blocos.find((b) => b.tipo === 'buraco' && b.inicio === a.fim);
      if (buraco?.tipo === 'buraco') {
        const ideia = buraco.sugestoes[0];
        return {fase: 'livre', titulo: `Livre até ${prox.inicio}`, detalhe: ideia ? `${ideia.titulo}, ${ideia.detalhe}` : `Depois: ${prox.nome}`,
          progresso: (agora - fim) / Math.max(1, min(prox.inicio) - fim), perguntar};
      }
      return {fase: 'antes', titulo: `${prox.nome} ${textoFalta(falta)}`, detalhe: prox.local, progresso: 0, perguntar};
    }
  }
  if (agora < min(ultima.fim) + 90) {
    const s = saida?.tipo === 'saida' ? saida : null;
    return {fase: 'fim', titulo: 'Aulas encerradas',
      detalhe: s && typeof s.minutos === 'number' ? `${s.minutos} min a pé até a ${s.parada}` : 'Bom descanso!',
      progresso: 1, perguntar, link: {rotulo: 'Ônibus', url: DF_NO_PONTO}};
  }
  return null;
}

/* ---------------------------------------------------------------- roteiro da maquete */

/** Um lugar do dia: sala ("predio/sala"), prédio ("predio") ou parada ("parada:0"). */
export type Ponto = string;
export type Trecho =
  | {tipo: 'parado'; ini: number; fim: number; onde: Ponto; rotulo: string; visita?: string}
  | {tipo: 'andando'; ini: number; fim: number; de: Ponto; para: Ponto};
/** Uma sugestão da Sua semana (café, almoço, estudo, evento, jantar); só a aceita entra no roteiro. `onde` pode vir por extenso
    ("q:UED, auditório"): o mapa troca pelo ponto. */
export interface Visita {id: string; ini: number; fim: number; onde: Ponto; titulo: string; tom: 'ru' | 'estudo' | 'evento'; icone: string; aceita: boolean}

export const pontoDe = (l: {predio: string; sala: string}): Ponto => (l.sala ? `${l.predio}/${l.sala}` : l.predio);

/**
 * O dia como uma sequência de trechos parados e andando, do primeiro ônibus até o último.
 * `escolhas[i]` é o lugar escolhido para o i-ésimo buraco (a pessoa "planta" uma sugestão);
 * `aPe(de, para)` dá os minutos de caminhada (o mapa calcula; sem rota, 5 min);
 * `visitas` são as sugestões aceitas, antes, entre e depois das aulas.
 */
export function roteiro(plano: PlanoDia, escolhas: Record<number, Lugar | undefined>, aPe: (de: Ponto, para: Ponto) => number,
  paradas: {chegada: number; saida: number} = {chegada: 0, saida: 0}, visitas: Visita[] = []): Trecho[] {
  const aulas = aulasDe(plano).filter((a) => a.predio);
  if (!aulas.length) return [];
  const t: Trecho[] = [];
  const minutos = (de: Ponto, para: Ponto) => (de === para ? 0 : Math.max(1, Math.round(aPe(de, para))));
  const parar = (ini: number, fim: number, onde: Ponto, rotulo: string, visita?: string) => {
    if (fim > ini) t.push({tipo: 'parado', ini, fim, onde, rotulo, ...(visita ? {visita} : {})});
  };
  const andar = (ini: number, fim: number, de: Ponto, para: Ponto) => { if (de !== para) t.push({tipo: 'andando', ini, fim, de, para}); };
  /** De `de` até `destino` passando pelas visitas. `chegaEm`: a hora da aula que espera; null: vai quando a última visita acabar. */
  const passar = (de: Ponto, desde: number, lista: Omit<Visita, 'id' | 'tom' | 'icone' | 'aceita'>[], destino: Ponto, chegaEm: number | null, rotulo: string) => {
    let aqui: {onde: Ponto; desde: number; ate: number; rotulo: string; visita?: string} = {onde: de, desde, ate: desde, rotulo};
    const seguir = (para: Ponto, hora: number) => {
      const m = minutos(aqui.onde, para), sai = Math.max(aqui.ate, hora - m);
      parar(aqui.desde, sai, aqui.onde, aqui.rotulo, aqui.visita);
      andar(sai, sai + m, aqui.onde, para);
      return sai + m;
    };
    for (const v of lista) {
      const chega = seguir(v.onde, v.ini);
      aqui = {onde: v.onde, desde: chega, ate: Math.max(chega, v.fim), rotulo: v.titulo, visita: (v as Visita).id};
    }
    if (chegaEm === null) return seguir(destino, aqui.ate);
    // a aula não espera: a visita acaba a tempo da caminhada
    const m = minutos(aqui.onde, destino), sai = Math.max(aqui.desde, chegaEm - m);
    parar(aqui.desde, sai, aqui.onde, aqui.rotulo, aqui.visita);
    andar(sai, Math.max(sai, chegaEm), aqui.onde, destino);
    return chegaEm;
  };
  const entre = (a: number, b: number) => visitas.filter((v) => v.aceita && v.ini >= a && v.ini < b);
  const p0 = `parada:${paradas.chegada}`, p1 = `parada:${paradas.saida}`;
  const primeira = aulas[0], cedo = entre(0, min(primeira.inicio));
  const alvo = cedo[0] ? {onde: cedo[0].onde, hora: cedo[0].ini} : {onde: pontoDe(primeira), hora: min(primeira.inicio)};
  passar(p0, alvo.hora - minutos(p0, alvo.onde) - 20, cedo, pontoDe(primeira), min(primeira.inicio), 'Chegada');
  let nBuraco = 0;
  aulas.forEach((a, i) => {
    const aqui = pontoDe(a), fim = min(a.fim);
    t.push({tipo: 'parado', ini: min(a.inicio), fim, onde: aqui, rotulo: a.nome});
    const prox = aulas[i + 1];
    if (!prox) return;
    const buraco = plano.blocos.find((b) => b.tipo === 'buraco' && b.inicio === a.fim);
    const escolhido = buraco ? escolhas[nBuraco++] : undefined;
    const lista = escolhido ? [{ini: fim, fim, onde: pontoDe(escolhido), titulo: escolhido.nome}] : entre(fim, min(prox.inicio));
    passar(aqui, fim, lista, pontoDe(prox), min(prox.inicio), 'Intervalo');
  });
  const ultima = aulas[aulas.length - 1], fim = min(ultima.fim);
  const saiu = passar(pontoDe(ultima), fim, entre(fim, 24 * 60), p1, null, 'Intervalo');
  t.push({tipo: 'parado', ini: saiu, fim: saiu + 20, onde: p1, rotulo: 'Saída'});
  return t;
}

/** Onde o pet está no minuto m: trecho e fração (0..1) dele. */
export function ondeEsta(t: Trecho[], m: number): {i: number; frac: number} | null {
  if (!t.length) return null;
  if (m <= t[0].ini) return {i: 0, frac: 0};
  for (let i = 0; i < t.length; i++) {
    if (m < t[i].fim) return {i, frac: Math.min(1, Math.max(0, (m - t[i].ini) / Math.max(1, t[i].fim - t[i].ini)))};
  }
  return {i: t.length - 1, frac: 1};
}
