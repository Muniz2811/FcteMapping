/* Ficha da sala no mapa: livre ou com aula agora, os dias da semana, o movimento do dia escolhido (alunos por
   hora, pelas turmas do SIGAA em campus/movimento.ts) e o que tem na sala nesse dia: aulas, com professor e
   matriculados, e eventos marcados nela. Alunos = vagas ocupadas (é a matrícula, não quem foi).
   Sala sem turma e sem evento: nada aparece. */
import {useEffect, useState} from 'react';
import {HORA_INI, alunosPorHora, carregarTurmas, gradeDaSala, noSemestre, nomeCurto, nomeDaDisciplina, type AulaAgora} from '../../../campus/movimento.ts';
import type {SalaAberta} from '../../../shared/sala-aberta.ts';
import {DIAS, DIAS_LONGOS, dataISO, diaDaSemana, hhmm, minutoDoDia, somarDias} from '../../../shared/tempo.ts';
import {plural, semAcento} from '../../../shared/texto.ts';
import {Cartao, CartaoDeAgenda, Colunas, Esqueleto, Indicador, Lista, SeletorDeDia, Texto} from '../../../ui/index.ts';
import {fonte} from '../../FonteDeDados.ts';

interface EventoNaSala {titulo: string; ini: number; fim: number | null; data: string}
interface Dados {grade: Map<number, AulaAgora[]>; eventos: EventoNaSala[]}

/** Eventos desta sala nos próximos 7 dias, pelo local ("UAC, Auditório"). */
async function eventosDaSala(nomes: string[], predio: string): Promise<EventoNaSala[]> {
  const chaves = nomes.map(semAcento).filter((n) => n.length >= 2);
  const hoje = dataISO(), limite = somarDias(hoje, 7);
  return (await fonte.eventos.listar().catch(() => []))
    .filter((e) => {
      const local = semAcento(e.local || '');
      return local.includes(semAcento(predio)) && local.split(/[,·–-]/).some((p) => chaves.includes(p.trim()));
    })
    .map((e) => ({titulo: e.titulo, ini: minutoDoDia(new Date(e.inicio)), fim: e.fim ? minutoDoDia(new Date(e.fim)) : null, data: dataISO(new Date(e.inicio))}))
    .filter((e) => e.data >= hoje && e.data <= limite);
}

async function buscar({predio, codigo, nome}: SalaAberta): Promise<Dados | null> {
  const turmas = await carregarTurmas();
  if (!turmas) return null;
  const grade = gradeDaSala(turmas, predio, codigo);
  const nomes = [...new Set([codigo, nome, ...[...grade.values()].flat().flatMap((a) => a.salas)].filter(Boolean))];
  const eventos = await eventosDaSala(nomes, predio);
  return grade.size || eventos.length ? {grade, eventos} : null;
}

export function AulaNaSala({sala}: {sala: SalaAberta}) {
  const [dados, setDados] = useState<Dados | null | undefined>(undefined);   // undefined: ainda buscando
  const [escolhido, setEscolhido] = useState<number | null>(null);
  useEffect(() => {
    let vivo = true;
    setDados(undefined);
    void buscar(sala).then((d) => { if (vivo) setDados(d); }).catch(() => { if (vivo) setDados(null); });
    return () => { vivo = false; };
  }, [sala.predio, sala.codigo]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (dados === undefined) return <Esqueleto forma="lista" quantos={2} rotulo="Vendo as aulas da sala" />;
  if (!dados) return null;

  const data = dataISO(), hoje = diaDaSemana(data), minuto = minutoDoDia(), emAula = noSemestre(data);
  const aulasDe = (dia: number) => dados.grade.get(dia) || [];
  // a data de cada dia da semana nos próximos 7 dias (hoje conta), para casar os eventos
  const eventosDe = (dia: number) => dados.eventos.filter((e) => e.data === somarDias(data, (dia - hoje + 7) % 7));
  const quantos = (dia: number) => aulasDe(dia).length + eventosDe(dia).length;
  const atual = emAula ? aulasDe(hoje).find((a) => a.ini <= minuto && a.fim > minuto) : undefined;

  const uteis = [1, 2, 3, 4, 5, 6];
  const dia = escolhido ?? [hoje, ...uteis].find((d) => quantos(d)) ?? 1;
  const porHora = alunosPorHora(aulasDe(dia)), max = Math.max(1, ...porHora);
  const itens = [
    ...aulasDe(dia).map((a) => {
      const agora = dia === hoje && a === atual;
      const prof = a.turma.docentes.length ? `Prof. ${a.turma.docentes.map(nomeCurto).join(', ')}` : '';
      return {ini: a.ini, no: <CartaoDeAgenda tom="aula" icone="badges/aula" estado={agora ? 'agora' : 'marcado'} selo={agora ? 'Agora' : 'Aula'} quando={`${hhmm(a.ini)} – ${hhmm(a.fim)}`}
        titulo={nomeDaDisciplina(a.turma.nome)} texto={[prof, plural(a.turma.ocupadas, 'matriculado', 'matriculados')].filter(Boolean).join(', ')} />};
    }),
    ...eventosDe(dia).map((e) => ({ini: e.ini, no: <CartaoDeAgenda tom="evento" icone="badges/evento" selo="Evento" quando={`${hhmm(e.ini)}${e.fim ? ` – ${hhmm(e.fim)}` : ''}`} titulo={e.titulo} />})),
  ].sort((a, b) => a.ini - b.ini);

  return (
    <Cartao como="section" variante="sutil">
      <Texto tipo="corpo-forte"><Indicador tom={atual ? 'alerta' : 'sucesso'} /> {atual ? `Com aula agora, até ${hhmm(atual.fim)}` : 'Livre agora'}</Texto>
      <SeletorDeDia rotulo="Dia da semana" valor={dia} aoMudar={setEscolhido}
        dias={uteis.map((d) => ({id: d, curto: DIAS[d], numero: quantos(d), hoje: d === hoje, livre: !quantos(d), nome: `${DIAS_LONGOS[d]}: ${plural(quantos(d), 'item', 'itens')}`}))} />
      <Colunas alta valores={porHora.map((n) => n / max)} destaque={dia === hoje && emAula ? Math.floor(minuto / 60) - HORA_INI : undefined}
        rotulo={`Alunos nesta sala por hora, ${dia === hoje ? 'hoje' : DIAS_LONGOS[dia]}; no máximo ${max}`} marcas={porHora.map((_, i) => (i % 5 === 0 ? `${HORA_INI + i}h` : ''))} />
      {itens.length ? <Lista>{itens.map((x, i) => <div key={i}>{x.no}</div>)}</Lista> : <Texto tipo="apoio">Sala livre o dia todo.</Texto>}
    </Cartao>
  );
}
