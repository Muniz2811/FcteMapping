/* "Sua semana" no jeito do Google Agenda: um dia por vez (setas, tira de dias ou deslizar) e o dia em
   cartões na ordem da hora: sair de casa, aulas, o que o guia sugere nos vãos e a volta pra casa. "Ver o dia no
   mapa" leva o dia para a maquete (app/ilha), com os lugares das sugestões aceitas. */
import {useRef, useState} from 'react';
import {DIAS, DIAS_LONGOS, dataISO, diaDaSemana, somarDias} from '../../../shared/tempo.ts';
import {maiuscula} from '../../../shared/texto.ts';
import {prepararDia} from '../../../campus/dia_chat.ts';
import type {ItemAgenda} from '../../agenda.ts';
import {LUGARES, min, textoDoClima, type Lugar, type PlanoDia} from '../../dia.ts';
import type {AulaGrade} from '../../grade.ts';
import {dispensar, lerIlha, porNoMapa} from '../../ilha/estado.ts';
import {irPara} from '../../navegacao.ts';
import {Botao, Esqueleto, Lista, SeletorDeDia, Texto} from '../../../ui/index.ts';
import {ItemDaAgenda, type Faltas} from './ItemDaAgenda.tsx';
import {SalasAgora} from './SalasAgora.tsx';
import {useAgendaDoDia, type Resposta} from './useAgendaDoDia.ts';
import './agenda.css';

/** O dia vizinho, pulando o domingo. */
const vizinho = (data: string, n: 1 | -1) => { const d = somarDias(data, n); return diaDaSemana(d) === 0 ? somarDias(d, n) : d; };
/** Hoje, se tem aula; senão o próximo dia com aula. */
function primeiroDia(grade: AulaGrade[]): string {
  const hoje = dataISO();
  for (let i = 0; i < 7; i++) { const d = somarDias(hoje, i); if (grade.some((a) => a.dias.includes(diaDaSemana(d)))) return d; }
  return diaDaSemana(hoje) === 0 ? somarDias(hoje, 1) : hoje;
}
const porExtenso = (data: string) => new Date(`${data}T12:00:00`).toLocaleDateString('pt-BR', {day: 'numeric', month: 'long'});

/** O lugar que a pessoa aceitou em cada tempo livre do dia (o pet passa por ele na maquete). */
function lugaresAceitos(plano: PlanoDia, itens: ItemAgenda[], respostas: Record<string, Resposta>): Record<number, Lugar> {
  const escolhas: Record<number, Lugar> = {};
  plano.blocos.filter((b) => b.tipo === 'buraco').forEach((b, n) => {
    const it = itens.find((x) => x.sugestao && x.lugar && respostas[x.id] === 'sim' && x.ini >= min(b.inicio) && x.ini < min(b.fim));
    if (!it) return;
    const [predio, sala = LUGARES.ru.sala] = it.lugar!.split('/');
    escolhas[n] = {predio, sala, nome: it.titulo};
  });
  return escolhas;
}

export function AgendaDia({grade, corrigir, faltasDe, inicial}: {grade: AulaGrade[]; corrigir: (a: AulaGrade) => void; faltasDe: (a: AulaGrade, data: string) => Faltas; inicial?: string}) {
  const [data, setData] = useState(() => (/^\d{4}-\d{2}-\d{2}$/.test(inicial || '') ? inicial! : primeiroDia(grade)));
  const {itens, clima, respostas, responder} = useAgendaDoDia(data, grade);
  const [abrindo, setAbrindo] = useState(false);
  const [pedido, setPedido] = useState(() => lerIlha()?.plano.data);
  const toque = useRef<{x: number; y: number} | null>(null);
  const hoje = dataISO(), dia = diaDaSemana(data), nome = maiuscula(DIAS_LONGOS[dia]);
  const semana = Array.from({length: 6}, (_, i) => somarDias(data, i + 1 - dia));
  const verNoMapa = async () => {
    setAbrindo(true);
    try {
      const plano = await prepararDia({data, rotulo: nome.toLowerCase(), dia});
      porNoMapa(plano, lugaresAceitos(plano, itens || [], respostas));
      irPara(`grade/semana/${data}`, {substituir: true});   // fechar o mapa volta para este dia
      irPara('');
    } finally { setAbrindo(false); }
  };
  return (
    <section className="agenda-dia" aria-label="Agenda do dia"
      onPointerDown={(e) => { toque.current = {x: e.clientX, y: e.clientY}; }}
      onPointerUp={(e) => {
        const t = toque.current; toque.current = null;
        if (t && Math.abs(e.clientX - t.x) > 70 && Math.abs(e.clientY - t.y) < 40) setData(vizinho(data, e.clientX < t.x ? 1 : -1));
      }}>
      <SeletorDeDia rotulo="Dias da semana" valor={data} aoMudar={setData}
        titulo={data === hoje ? 'Hoje' : data === somarDias(hoje, 1) ? 'Amanhã' : nome} texto={<>{`${nome}, ${porExtenso(data)}`}{clima && <><br />{textoDoClima(clima)}</>}</>}
        aoAnterior={() => setData(vizinho(data, -1))} aoProximo={() => setData(vizinho(data, 1))}
        dias={semana.map((x) => { const n = diaDaSemana(x); return {id: x, curto: DIAS[n], numero: Number(x.slice(8)), hoje: x === hoje, livre: !grade.some((a) => a.dias.includes(n))}; })} />
      {itens?.some((it) => it.tipo === 'aula') && <Botao tipo="secundario" bloco icone="acoes/local" carregando={abrindo} onClick={() => void verNoMapa()}>Ver o dia no mapa</Botao>}
      {!itens ? <Esqueleto bloco linhas={4} rotulo="Montando o seu dia…" />
        : !itens.length ? <Texto tipo="apoio" alinhar="centro">Nada marcado neste dia.</Texto>
          : (
            <Lista>
              {itens.map((it) => {
                const aula = it.tipo === 'aula' ? grade.find((a) => a.id === it.ref) : undefined;
                return <ItemDaAgenda key={it.id} it={it} dia={data} resposta={respostas[it.id]} responder={(r) => responder(it, r)}
                  faltas={aula ? faltasDe(aula, data) : null} codigo={aula?.codigo} corrigir={() => aula && corrigir(aula)} />;
              })}
            </Lista>
          )}
      {data === hoje && <SalasAgora data={data} />}
      {data === pedido && <Botao tipo="texto" onClick={() => { dispensar(); setPedido(undefined); }}>Tirar este dia do mapa</Botao>}
    </section>
  );
}
