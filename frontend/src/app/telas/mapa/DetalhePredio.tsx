/* Ficha do prédio na folha do mapa: nota, movimento e como chegar. Os dados vêm do motor do mapa
   (shared/ficha-predio.ts) e o desenho é todo do kit. Cada bloco entra no seu lugar do index.html
   (#d-lugar-nota, #d-mov, #d-lugar-predio), porque os botões da ficha ficam entre eles. */
import {useSyncExternalStore, type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {HORA_INI, NOME_NIVEL, nomeCurto, nomeDaDisciplina, type Movimento as Dados, type MovimentoAulas} from '../../../campus/movimento.ts';
import {lerFicha, ouvirFicha} from '../../../shared/ficha-predio.ts';
import {CartaoDeLugar, CartaoDeNota, Icone, Movimento, type HoraDoMovimento, type MovimentoProps} from '../../../ui/index.ts';
import {textoAvaliacoes, useNota} from '../../useNota.ts';
import {hhmm} from '../../../shared/tempo.ts';

function Em({id, children}: {id: string; children: ReactNode}) {
  const alvo = document.getElementById(id);
  return alvo ? createPortal(children, alvo) : null;
}

/** 23 -> "23"; 137 -> "140": é a matrícula, não uma contagem, então não finge precisão. */
const aprox = (n: number) => (n < 20 ? n : Math.round(n / 10) * 10);

function horaDe(m: MovimentoAulas, i: number): HoraDoMovimento {
  const hora = HORA_INI + i, n = m.porHora[i], salas = m.salasPorHora[i], agora = hora === m.horaAgora;
  const quando = agora ? `Agora (${hora}h)` : `Às ${hora}h`;
  const aulas = agora ? m.aulas : [];
  return {
    frase: n
      ? <span>{quando}: <strong>cerca de {aprox(n)} alunos</strong> em aula, em {salas} de {m.total} salas (uns {Math.round(n / Math.max(1, salas))} por sala).</span>
      : <span>{quando}: nenhuma aula prevista nas {m.total} salas.</span>,
    fonte: 'Estimativa pelas matrículas no SIGAA.',
    turmas: aulas.slice(0, 4).map((a) => {
      const salasDaTurma = [...a.salas, ...a.outras];
      return {
        titulo: nomeDaDisciplina(a.turma.nome),
        texto: [`${salasDaTurma.length > 1 ? 'entre ' : ''}${salasDaTurma.join(' e ')}`, a.turma.docentes.map(nomeCurto).join(', '), `até ${hhmm(a.fim)}`].filter(Boolean).join(' · '),
        valor: a.turma.ocupadas, dica: `${a.turma.ocupadas} alunos matriculados de ${a.turma.vagas} vagas`,
      };
    }),
    mais: aulas.length > 4 ? `e mais ${aulas.length - 4} turmas` : undefined,
  };
}

function movimentoEmTela(m: Dados): MovimentoProps {
  const base = {nivel: m.nivel, titulo: `${NOME_NIVEL[m.nivel]} agora`};
  if (m.tipo === 'fila') return {...base, texto: m.texto};
  const max = Math.max(1, ...m.porHora);
  return {
    ...base, texto: m.pessoas ? `Cerca de ${aprox(m.pessoas)} alunos em aula` : 'Nenhuma aula agora',
    dia: {
      valores: m.porHora.map((n) => n / max), agora: m.horaAgora === null ? undefined : m.horaAgora - HORA_INI,
      // começa na hora de agora; fora do horário de aula, no pico do dia
      inicial: m.horaAgora !== null ? m.horaAgora - HORA_INI : Math.max(0, m.porHora.indexOf(max)),
      rotulo: 'Alunos em aula por hora, hoje', rotuloDe: (i) => `${HORA_INI + i}h: ${m.porHora[i] ? `cerca de ${aprox(m.porHora[i])} alunos` : 'sem aula'}`,
      marcas: ['7h', '12h', '17h', '22h'], detalhe: (i) => horaDe(m, i),
    },
  };
}

export function DetalhePredio() {
  const ficha = useSyncExternalStore(ouvirFicha, lerFicha);
  const nota = useNota('local', ficha ? `predio-${ficha.predio}` : '');
  if (!ficha) return null;
  const {rota} = ficha;
  return (
    <>
      <Em id="d-lugar-nota">
        <CartaoDeNota key={ficha.predio} titulo="Avaliações" nota={nota.resumo?.nota ?? null} resumo={nota.ia} carregando={nota.carregando}
          legenda={nota.resumo ? textoAvaliacoes(nota.resumo.total) : 'Sem avaliações ainda'}>
          <span>{ficha.tipo}</span>
          {ficha.acessivel && <strong><Icone nome="sistema/acessibilidade" tamanho={18} />Acessível</strong>}
        </CartaoDeNota>
      </Em>
      <Em id="d-mov">{ficha.movimento && <Movimento key={ficha.predio} {...movimentoEmTela(ficha.movimento)} />}</Em>
      <Em id="d-lugar-predio"><CartaoDeLugar rota={{titulo: rota.titulo, texto: rota.texto, calculando: rota.calculando, onClick: rota.abrir}} fatos={ficha.fatos} /></Em>
    </>
  );
}
