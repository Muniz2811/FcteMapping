import {semAcento} from '../shared/texto.ts';
/* "Como vai ser meu dia amanhã?": a linha do tempo do dia a partir da grade (que fica no aparelho).
   Aulas, trajetos entre as salas, buracos na grade com o que dá para fazer neles (RU, biblioteca,
   cantina, jardim, eventos), chegada do ônibus e saída. Este módulo é lógica pura (testada no Node
   em tests/test_dia.py); o chat (campus/chat) busca os dados, calcula os tempos a pé e desenha. */

export interface AulaDia {nome: string; dias: number[]; inicio: string; fim: string; predio: string; sala: string; local: string}
export interface RefeicaoDia {id: string; nome: string; inicio: string; fim: string; servida: boolean}
export interface EventoDia {titulo: string; inicio: string; fim: string | null; local: string; url?: string | null}
export interface Lugar {predio: string; sala: string; nome: string}

// Lugares do mapa usados nas sugestões (ids das plantas). O chat confere se ainda existem.
export const LUGARES = {
  biblioteca: {predio: 'uac', sala: 'T-005', nome: 'Biblioteca (UAC)'},
  ru: {predio: 'ru', sala: 'T-001', nome: 'RU'},
  cantinas: [{predio: 'uac', sala: 'T-051', nome: 'Cantina da UAC'}, {predio: 'ued', sala: 'T-028', nome: 'Cantina da UED'}],
  descansos: [{predio: 'uac', sala: 'T-011', nome: 'Jardim da UAC'}, {predio: 'ued', sala: 'T-025', nome: 'Jardim do Pátio da UED'},
    {predio: 'praca-containers-sul', sala: 'V1', nome: 'Varanda dos containers'}],
} as const;

// Paradas de ônibus do mapa (chao.geojson): a da entrada norte e a da via, na frente do LDTEA.
export const PARADAS: {nome: string; lngLat: [number, number]}[] = [
  {nome: 'parada da entrada norte', lngLat: [-48.0446741, -15.9878694]},
  {nome: 'parada da via', lngLat: [-48.0490085, -15.9914363]},
];
// Ônibus: o Google Maps planeja a partir do campus; a pessoa escolhe o destino e o horário.
export const ONIBUS_CHEGADA = 'https://www.google.com/maps/dir/?api=1&destination=-15.9893,-48.0445&travelmode=transit';
export const ONIBUS_SAIDA = 'https://www.google.com/maps/dir/?api=1&origin=-15.9893,-48.0445&travelmode=transit';

/** Previsão do dia (Open-Meteo, já convertida pelo chat): resumo e chance de chuva por hora. */
export interface ClimaDia {rotulo: string; tipo: string; min: number; max: number; chuva: number; horas: {hora: number; chuva: number; temp: number}[]}
export interface ClimaPlano {rotulo: string; icone: string; min: number; max: number; chuva: number}

export type TipoSugestao = 'ru' | 'estudo' | 'sala' | 'lanche' | 'descanso' | 'evento';
export interface Sugestao {tipo: TipoSugestao; titulo: string; detalhe: string; lugar?: Lugar; url?: string; minutos?: number | null}
export type Bloco =
  | {tipo: 'chegada'; hora: string; minutos?: number | null; parada?: string; onibus: string; chuva?: number; sairDeCasa?: string}
  | {tipo: 'aula'; inicio: string; fim: string; nome: string; local: string; predio: string; sala: string}
  | {tipo: 'trajeto'; de: string; para: string; minutos?: number | null; origem: string; destino: string}
  | {tipo: 'buraco'; inicio: string; fim: string; minutos: number; sugestoes: Sugestao[]; chuva?: number}
  | {tipo: 'saida'; hora: string; minutos?: number | null; parada?: string; onibus: string; chuva?: number; chegaEmCasa?: string};
export interface PlanoDia {
  data: string; rotulo: string; diaSemana: string; aulas: number; buracos: number; maiorBuraco: number;
  semGrade: boolean; livre: boolean; blocos: Bloco[]; extrasLivre: Sugestao[]; fala: string; falaIa?: boolean;
  clima?: ClimaPlano;
  /** "de ônibus", "de carro": como a pessoa vem (Perfil > Como você chega). */
  comoVem?: string;
  /** Chance de chuva hora a hora (0–23), para a maquete do dia mostrar a chuva na hora certa. */
  chuvaHoras?: number[];
}

/** "20° a 30°, 82% de chuva" */
export const textoDoClima = (c: {min: number; max: number; chuva: number}) => `${Math.round(c.min)}° a ${Math.round(c.max)}°, ${Math.round(c.chuva)}% de chuva`;

const ICONE_CLIMA: Record<string, string> = {limpo: '☀️', poucas_nuvens: '🌤️', parcial: '⛅', nublado: '☁️', neblina: '🌫️',
  garoa: '🌦️', chuva: '🌧️', pancadas: '🌧️', tempestade: '⛈️', neve: '❄️'};
/** Maior chance de chuva nas horas que cruzam [ini, fim) minutos. */
export function chuvaEntre(clima: ClimaDia, ini: number, fim: number): number {
  const h = clima.horas.filter((x) => x.hora * 60 + 60 > ini && x.hora * 60 < fim);
  return h.length ? Math.max(...h.map((x) => x.chuva)) : clima.chuva;
}

/** Junta a previsão ao plano: chuva em cada buraco, na chegada e na saída; com chuva provável no
    intervalo, a sugestão de descansar ao ar livre sai. */
export function aplicarClima(plano: PlanoDia, clima: ClimaDia | null | undefined): PlanoDia {
  if (!clima) return plano;
  plano.clima = {rotulo: clima.rotulo, icone: ICONE_CLIMA[clima.tipo] || '🌡️', min: Math.round(clima.min), max: Math.round(clima.max), chuva: Math.round(clima.chuva)};
  if (clima.horas.length) plano.chuvaHoras = Array.from({length: 24}, (_, h) => Math.round(clima.horas.find((x) => x.hora === h)?.chuva ?? 0));
  for (const b of plano.blocos) {
    if (b.tipo === 'buraco') {
      b.chuva = chuvaEntre(clima, min(b.inicio), min(b.fim));
      if (b.chuva >= 50) b.sugestoes = b.sugestoes.filter((s) => s.tipo !== 'descanso');
    } else if (b.tipo === 'chegada') b.chuva = chuvaEntre(clima, min(b.hora) - 60, min(b.hora));
    else if (b.tipo === 'saida') b.chuva = chuvaEntre(clima, min(b.hora), min(b.hora) + 60);
  }
  return plano;
}

/** Uma frase sobre o tempo para a fala do guia (ou vazio sem previsão). */
export function falaClima(plano: PlanoDia): string {
  const c = plano.clima;
  if (!c) return '';
  const chuvas = plano.blocos.flatMap((b) => (b.tipo === 'chegada' || b.tipo === 'saida' || b.tipo === 'buraco' ? [b.chuva || 0] : []));
  if (c.chuva >= 50 || chuvas.some((x) => x >= 50)) return ` Previsão de chuva (${Math.max(c.chuva, ...chuvas)}%) e ${c.min}° a ${c.max}°: leva guarda-chuva!`;
  if (c.max >= 31) return ` Vai fazer calor, até ${c.max}°: leva uma garrafinha de água.`;
  if (c.min <= 14) return ` Começa frio, ${c.min}°: leva um casaquinho.`;
  return ` Tempo firme, de ${c.min}° a ${c.max}°.`;
}

const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const min = (hhmm: string) => { const [h, m] = String(hhmm || '').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
export const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const duracao = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`);
const horaFala = (hhmm: string) => { const m = min(hhmm); return m % 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` : `${m / 60}h`; };
const dataIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Reconhece o pedido e o dia: hoje, amanhã, depois de amanhã ou um dia da semana. */
export function interpretarPedidoDia(texto: string, agora = new Date()): {data: string; rotulo: string; dia: number} | null {
  const t = semAcento(texto);
  const pedido = /\b(meu dia|minha agenda|minha rotina|meus horarios|minhas aulas|que aulas? (eu )?tenho|tenho aula|quais aulas|como (vai ser|sera|vai ficar|fica|e) (o )?meu|planej\w* (o |meu )?dia|agenda (de|da|do) (hoje|amanha)|minhas? (primeira |ultima )?aulas? (de |d[ao] )?(hoje|amanha|segunda|terca|quarta|quinta|sexta)|acaba minha)/.test(t);
  if (!pedido) return null;
  const base = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
  let soma = 0, rotulo = 'hoje';
  const semana = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'].findIndex((d) => new RegExp(`\\b${d}\\b`).test(t));
  if (/depois de amanha/.test(t)) { soma = 2; rotulo = 'depois de amanhã'; }
  else if (/\bamanha\b/.test(t)) { soma = 1; rotulo = 'amanhã'; }
  else if (semana >= 0) { soma = (semana - base.getDay() + 7) % 7; rotulo = soma === 0 ? 'hoje' : soma === 1 ? 'amanhã' : DIAS[semana]; }
  base.setDate(base.getDate() + soma);
  return {data: dataIso(base), rotulo, dia: base.getDay()};
}

const perto = <T extends Lugar>(lista: readonly T[], predio: string) => lista.find((l) => l.predio === predio) || lista[0];

/** Sugestões para um buraco [ini, fim) antes da aula em `proxima` (prédio). */
export function sugerir(ini: number, fim: number, proxima: string, refeicoes: RefeicaoDia[], pratos: Record<string, string>, eventos: EventoDia[], data: string): Sugestao[] {
  const s: Sugestao[] = [];
  const livre = fim - ini;
  const ref = refeicoes.find((r) => r.servida && r.id !== 'desjejum' && Math.min(fim, min(r.fim)) - Math.max(ini, min(r.inicio)) >= 35);
  if (ref) s.push({tipo: 'ru', titulo: `${ref.nome} no RU`, detalhe: `${ref.inicio}–${ref.fim}${pratos[ref.id] ? `, ${pratos[ref.id]}` : ''}`, lugar: LUGARES.ru});
  if (livre >= 50) s.push({tipo: 'estudo', titulo: 'Estudar na biblioteca', detalhe: 'Cabines individuais e mesas para grupo', lugar: LUGARES.biblioteca});
  if (!ref && livre >= 30) { const c = perto(LUGARES.cantinas, proxima); s.push({tipo: 'lanche', titulo: 'Lanchar na cantina', detalhe: c.nome, lugar: c}); }
  if (livre >= 30) { const d = perto(LUGARES.descansos, proxima); s.push({tipo: 'descanso', titulo: 'Descansar ao ar livre', detalhe: d.nome, lugar: d}); }
  for (const e of eventos) {
    if (!e.inicio || e.inicio.slice(0, 10) !== data) continue;
    const ei = min(e.inicio.slice(11, 16)), ef = e.fim && e.fim.slice(0, 10) === data ? min(e.fim.slice(11, 16)) : ei + 60;
    if (ei < fim && ef > ini) s.push({tipo: 'evento', titulo: e.titulo, detalhe: `${e.inicio.slice(11, 16)}, ${e.local}`, url: e.url || undefined});
  }
  return s.slice(0, 5);
}

export function montarDia(opcoes: {grade: AulaDia[]; pedido: {data: string; rotulo: string; dia: number}; refeicoes?: RefeicaoDia[]; pratos?: Record<string, string>; eventos?: EventoDia[]; clima?: ClimaDia | null;
  /** Como a pessoa chega (Perfil > Como você chega): tempo de porta a porta e o jeito ("de ônibus"). */
  casa?: {minutos: number; como: string; bairro: string} | null}): PlanoDia {
  const {grade, pedido} = opcoes;
  const refeicoes = opcoes.refeicoes || [], eventos = opcoes.eventos || [], pratos = opcoes.pratos || {};
  const diaSemana = DIAS[pedido.dia];
  const aulas = grade.filter((a) => a.dias.includes(pedido.dia) && a.inicio)
    .map((a) => ({...a, fim: a.fim || hm(min(a.inicio) + 110)}))
    .sort((a, b) => min(a.inicio) - min(b.inicio))
    .filter((a, i, l) => i === 0 || !(a.inicio === l[i - 1].inicio && a.nome === l[i - 1].nome));
  const base = {data: pedido.data, rotulo: pedido.rotulo, diaSemana, aulas: aulas.length, semGrade: !grade.length};
  if (!aulas.length) {
    const extras = sugerir(7 * 60, 22 * 60, 'uac', refeicoes, pratos, eventos, pedido.data).filter((s) => s.tipo === 'ru' || s.tipo === 'evento');
    const fala = !grade.length
      ? 'Ainda não tenho sua grade. Manda o comprovante de matrícula na aba Grade que eu monto seu dia rapidinho!'
      : `${cap(pedido.rotulo)} (${diaSemana}) você não tem aula. Dia livre!${extras.some((e) => e.tipo === 'evento') ? ' Separei uns eventos que estão rolando.' : ''}`;
    const livre = aplicarClima({...base, buracos: 0, maiorBuraco: 0, livre: grade.length > 0, blocos: [], extrasLivre: extras, fala}, opcoes.clima);
    if (grade.length) livre.fala += falaClima(livre);
    return livre;
  }
  const blocos: Bloco[] = [];
  const primeira = aulas[0];
  // (11/12) com a casa contada: sair de casa = 1ª aula − viagem − 5 min de folga; chegar em casa =
  // fim da última aula + viagem + 5 (é a hora em que a pessoa costuma ir embora, pela grade)
  const casa = opcoes.casa && opcoes.casa.minutos > 0 ? opcoes.casa : null;
  blocos.push({tipo: 'chegada', hora: primeira.inicio, onibus: ONIBUS_CHEGADA, ...(casa ? {sairDeCasa: hm(Math.max(0, min(primeira.inicio) - casa.minutos - 5))} : {})});
  let buracos = 0, maior = 0;
  aulas.forEach((a, i) => {
    blocos.push({tipo: 'aula', inicio: a.inicio, fim: a.fim, nome: a.nome, local: a.local, predio: a.predio, sala: a.sala});
    const prox = aulas[i + 1];
    if (!prox) return;
    const ini = min(a.fim), fim = min(prox.inicio), livre = fim - ini;
    if (livre >= 30) {
      buracos++; maior = Math.max(maior, livre);
      blocos.push({tipo: 'buraco', inicio: a.fim, fim: prox.inicio, minutos: livre, sugestoes: sugerir(ini, fim, prox.predio, refeicoes, pratos, eventos, pedido.data)});
    }
    if (a.predio && prox.predio && (a.predio !== prox.predio || a.sala !== prox.sala)) {
      blocos.push({tipo: 'trajeto', de: a.local, para: prox.local, origem: a.sala ? `${a.predio}/${a.sala}` : a.predio,
        destino: prox.sala ? `${prox.predio}/${prox.sala}` : prox.predio});
    }
  });
  const ultima = aulas[aulas.length - 1];
  blocos.push({tipo: 'saida', hora: ultima.fim, onibus: ONIBUS_SAIDA, ...(casa ? {chegaEmCasa: hm((min(ultima.fim) + casa.minutos + 5) % 1440)} : {})});
  const plano: PlanoDia = {...base, buracos, maiorBuraco: maior, livre: false, blocos, extrasLivre: [], fala: '', ...(casa ? {comoVem: casa.como.slice(0, 30)} : {})};
  aplicarClima(plano, opcoes.clima);
  plano.fala = falaRegras(plano, aulas) + falaClima(plano);
  return plano;
}

/** Salas de aula vazias (oferta do SIGAA) nos buracos de 50 min ou mais: entra depois da
    biblioteca. `livres(ini, fim)` devolve as salas sem aula no intervalo, a melhor primeiro. */
export function sugerirSalas(plano: PlanoDia, livres: (ini: number, fim: number) => {nome: string; lugar?: Lugar; ate: number | null}[]): PlanoDia {
  for (const b of plano.blocos) {
    if (b.tipo !== 'buraco' || b.minutos < 50) continue;
    const l = livres(min(b.inicio), min(b.fim))[0];
    if (!l) continue;
    const s: Sugestao = {tipo: 'sala', titulo: `Sala ${l.nome} vazia`, detalhe: `Sem aula no SIGAA ${l.ate === null ? 'até o fim do dia' : `até ${hm(l.ate)}`}`, lugar: l.lugar};
    const i = b.sugestoes.findIndex((x) => x.tipo === 'estudo');
    b.sugestoes.splice(i >= 0 ? i + 1 : b.sugestoes.length, 0, s);
    b.sugestoes = b.sugestoes.slice(0, 5);
  }
  return plano;
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Texto do guia por regras: vale sozinho e é o plano B se o Gemini não responder. */
export function falaRegras(plano: PlanoDia, aulas: {inicio: string; fim: string; local: string}[]): string {
  const n = aulas.length;
  let t = `${cap(plano.rotulo)} (${plano.diaSemana}) você tem ${n} aula${n > 1 ? 's' : ''}, das ${horaFala(aulas[0].inicio)} às ${horaFala(aulas[n - 1].fim)}.`;
  const b = plano.blocos.find((x): x is Extract<Bloco, {tipo: 'buraco'}> => x.tipo === 'buraco' && x.minutos === plano.maiorBuraco);
  if (b) {
    const ideias = [...new Set(b.sugestoes.filter((s) => s.tipo !== 'evento').map((s) => ({ru: 'almoçar no RU', estudo: 'estudar na biblioteca', sala: 'estudar numa sala vazia', lanche: 'fazer um lanche', descanso: 'descansar no jardim'}[s.tipo as 'ru'])))].slice(0, 2);
    t += ` Tem um buraco de ${duracao(b.minutos)} a partir das ${horaFala(b.inicio)}${ideias.length ? `: dá pra ${ideias.join(' e ')}` : ''}.`;
  } else if (n > 1) t += ' Sem buracos grandes: é aula atrás de aula, então leva um lanchinho!';
  return t;
}

/** Resumo enviado ao Gemini para a fala: só o que o cartão mostra (sem ids, sem dados da conta). */
/** Sair de casa, ir embora (fim da última aula) e chegar em casa, quando a pessoa contou de onde vem. */
function casaDoResumo(plano: PlanoDia) {
  const ch = plano.blocos.find((b) => b.tipo === 'chegada'), sa = plano.blocos.find((b) => b.tipo === 'saida');
  if (!ch || !sa || ch.tipo !== 'chegada' || sa.tipo !== 'saida' || !ch.sairDeCasa || !sa.chegaEmCasa) return null;
  return {sair_de_casa: ch.sairDeCasa, ir_embora: sa.hora, chega_em_casa: sa.chegaEmCasa, como: plano.comoVem || ''};
}

export function resumoParaFala(plano: PlanoDia) {
  return {
    rotulo: plano.rotulo, dia_semana: plano.diaSemana, livre: plano.livre, sem_grade: plano.semGrade,
    aulas: plano.blocos.flatMap((b) => (b.tipo === 'aula' ? [{nome: b.nome.slice(0, 80), inicio: b.inicio, fim: b.fim, local: b.local.slice(0, 60)}] : [])),
    buracos: plano.blocos.flatMap((b) => (b.tipo === 'buraco' ? [{inicio: b.inicio, fim: b.fim, sugestoes: b.sugestoes.map((s) => s.titulo.slice(0, 80)), chuva: b.chuva ?? null}] : [])),
    extras: plano.extrasLivre.map((s) => s.titulo.slice(0, 80)),
    casa: casaDoResumo(plano),
    clima: plano.clima ? {rotulo: plano.clima.rotulo.slice(0, 40), min: plano.clima.min, max: plano.clima.max, chuva: plano.clima.chuva,
      chuva_chegada: plano.blocos.find((b) => b.tipo === 'chegada')?.chuva ?? null, chuva_saida: plano.blocos.find((b) => b.tipo === 'saida')?.chuva ?? null} : null,
  };
}
