/* "Sua semana" no jeito do Google Agenda: um dia por vez (setas, tira de dias ou deslizar) e o dia em
   cartões na ordem da hora: sair de casa, aulas, o que o guia sugere nos vãos e a volta pra casa. */
import {useRef, useState} from 'react';
import {DIAS, DIAS_LONGOS, dataISO, diaDaSemana, somarDias} from '../../../shared/tempo.ts';
import {maiuscula} from '../../../shared/texto.ts';
import type {AulaGrade} from '../../grade.ts';
import {Esqueleto, Lista, SeletorDeDia, Texto} from '../../../ui/index.ts';
import {ItemDaAgenda, type Faltas} from './ItemDaAgenda.tsx';
import {useAgendaDoDia} from './useAgendaDoDia.ts';
import './agenda.css';

/** O dia vizinho, pulando o domingo. */
const vizinho = (data: string, n: 1 | -1) => { const d = somarDias(data, n); return diaDaSemana(d) === 0 ? somarDias(d, n) : d; };
/** Hoje, ou a segunda seguinte no domingo. */
const primeiroDia = () => { const hoje = dataISO(); return diaDaSemana(hoje) === 0 ? somarDias(hoje, 1) : hoje; };
const porExtenso = (data: string) => new Date(`${data}T12:00:00`).toLocaleDateString('pt-BR', {day: 'numeric', month: 'long'});

export function AgendaDia({grade, corrigir, faltasDe}: {grade: AulaGrade[]; corrigir: (a: AulaGrade) => void; faltasDe: (a: AulaGrade) => Faltas | null}) {
  const [data, setData] = useState(primeiroDia);
  const {itens, respostas, responder} = useAgendaDoDia(data, grade);
  const toque = useRef<{x: number; y: number} | null>(null);
  const hoje = dataISO(), dia = diaDaSemana(data), nome = maiuscula(DIAS_LONGOS[dia]);
  const semana = Array.from({length: 6}, (_, i) => somarDias(data, i + 1 - dia));
  return (
    <section className="agenda-dia" aria-label="Agenda do dia"
      onPointerDown={(e) => { toque.current = {x: e.clientX, y: e.clientY}; }}
      onPointerUp={(e) => {
        const t = toque.current; toque.current = null;
        if (t && Math.abs(e.clientX - t.x) > 70 && Math.abs(e.clientY - t.y) < 40) setData(vizinho(data, e.clientX < t.x ? 1 : -1));
      }}>
      <SeletorDeDia rotulo="Dias da semana" valor={data} aoMudar={setData}
        titulo={data === hoje ? 'Hoje' : data === somarDias(hoje, 1) ? 'Amanhã' : nome} texto={`${nome}, ${porExtenso(data)}`}
        aoAnterior={() => setData(vizinho(data, -1))} aoProximo={() => setData(vizinho(data, 1))}
        dias={semana.map((x) => { const n = diaDaSemana(x); return {id: x, curto: DIAS[n], numero: Number(x.slice(8)), hoje: x === hoje, livre: !grade.some((a) => a.dias.includes(n))}; })} />
      {!itens ? <Esqueleto bloco linhas={4} rotulo="Montando o seu dia…" />
        : !itens.length ? <Texto tipo="apoio" alinhar="centro">Nada marcado neste dia.</Texto>
          : (
            <Lista>
              {itens.map((it) => {
                const aula = it.tipo === 'aula' ? grade.find((a) => a.id === it.ref) : undefined;
                return <ItemDaAgenda key={it.id} it={it} dia={data} resposta={respostas[it.id]} responder={(r) => responder(it, r)}
                  faltas={aula ? faltasDe(aula) : null} codigo={aula?.codigo} corrigir={() => aula && corrigir(aula)} />;
              })}
            </Lista>
          )}
    </section>
  );
}
