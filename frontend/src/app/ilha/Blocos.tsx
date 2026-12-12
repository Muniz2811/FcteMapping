/* O dia em blocos, com os mesmos cartões da Sua semana: aulas (com "foi na aula?" depois que acabam) e os tempos
   livres, com lugares para "plantar". Embaixo, as salas sem turma na hora da régua. */
import {useEffect, useState} from 'react';
import {CartaoDeAgenda, Chip, Chips, Esqueleto, Lista, Secao, Texto} from '../../ui/index.ts';
import {CHAVES, ler} from '../../shared/armazem.ts';
import {duracao, hm, min, type Bloco, type Lugar, type PlanoDia, type Sugestao} from '../dia.ts';
import {marcado, projecao, situacao, textoSituacao, type RegistroFaltas} from '../faltas.ts';
import {lerGrade} from '../grade.ts';
import {escolher, minutoAgora} from './estado.ts';
import {salasVazias, type SalaVazia} from './lugares.ts';

const ICONE: Record<Sugestao['tipo'], string> = {ru: 'badges/ru', estudo: 'predios/ensino', sala: 'badges/aula', lanche: 'predios/restaurante', descanso: 'clima/sol', evento: 'badges/evento'};
export type AulaMarcada = {nome: string; codigo?: string};
type Aula = Extract<Bloco, {tipo: 'aula'}>;
type Livre = Extract<Bloco, {tipo: 'buraco'}>;

function BlocoDeAula({b, data, hoje, faltas, periodo, aoMarcar}: {b: Aula; data: string; hoje: boolean; faltas: RegistroFaltas; periodo: [string, string] | null; aoMarcar: (aula: AulaMarcada, foi: boolean) => void}) {
  const g = lerGrade().find((a) => a.nome === b.nome);
  const s = g && periodo ? situacao(faltas, g, periodo) : null;
  const prev = g && periodo ? projecao(faltas, g, periodo, data) : null;
  const acabou = hoje && min(b.fim) <= minutoAgora() && min(b.fim) + 600 > minutoAgora();
  const perguntar = g && acabou && ler(CHAVES.perguntarFaltas, true);
  return (
    <CartaoDeAgenda tom="aula" icone="badges/aula" quando={`${b.inicio} – ${b.fim}`} titulo={b.nome} texto={[b.local, s?.faltas && textoSituacao(s)].filter(Boolean).join(', ')}
      acoes={<>
        {perguntar && (['foi', 'faltei'] as const).map((r) => <Chip key={r} contorno ativo={marcado(faltas, g, data) === r} onClick={() => aoMarcar(g, r === 'foi')}>{r === 'foi' ? 'Fui' : 'Faltei'}</Chip>)}
        {b.predio && <Chip contorno icone="acoes/local" href={`/#${b.sala ? `${b.predio}/${b.sala}` : b.predio}`}>Ver no mapa</Chip>}
      </>}>
      {prev?.estoura && <Texto tipo="apoio" tom="alerta">{prev.texto}</Texto>}
    </CartaoDeAgenda>
  );
}

function BlocoLivre({b, n, plantado}: {b: Livre; n: number; plantado?: Lugar}) {
  return (
    <CartaoDeAgenda tom="estudo" icone="clima/sol" estado={plantado ? 'marcado' : 'sugerido'} quando={`${b.inicio} – ${b.fim}`} titulo={`Livre, ${duracao(b.minutos)}`}
      texto={plantado ? plantado.nome : (b.chuva ?? 0) >= 50 ? `${b.chuva}% de chuva` : undefined}
      acoes={b.sugestoes.map((s, k) => {
        const ativo = Boolean(plantado && s.lugar && plantado.predio === s.lugar.predio && plantado.sala === s.lugar.sala);
        return s.lugar ? <Chip key={k} contorno icone={ICONE[s.tipo]} ativo={ativo} onClick={() => { escolher(n, ativo ? null : {...s.lugar!, nome: s.titulo}); navigator.vibrate?.(10); }}>{s.titulo}</Chip>
          : s.url ? <Chip key={k} contorno icone={ICONE[s.tipo]} href={s.url}>{s.titulo}</Chip> : null;
      })} />
  );
}

export function BlocosDoDia({plano, escolhas, ...aula}: {plano: PlanoDia; escolhas: Record<number, Lugar>; faltas: RegistroFaltas; periodo: [string, string] | null; hoje: boolean; aoMarcar: (aula: AulaMarcada, foi: boolean) => void}) {
  const livres = plano.blocos.filter((b): b is Livre => b.tipo === 'buraco');
  return (
    <Lista rotulo="Seu dia">
      {plano.blocos.map((b, i) => {
        if (b.tipo === 'aula') return <BlocoDeAula key={i} b={b} data={plano.data} {...aula} />;
        if (b.tipo !== 'buraco') return null;
        const n = livres.indexOf(b);
        return <BlocoLivre key={i} b={b} n={n} plantado={escolhas[n]} />;
      })}
    </Lista>
  );
}

export function SalasAgora({data, minuto}: {data: string; minuto: number}) {
  const [salas, setSalas] = useState<SalaVazia[] | null | undefined>(undefined);   // undefined: buscando
  const bloco = Math.floor(minuto / 15) * 15;
  useEffect(() => { let vivo = true; void salasVazias(data, bloco).then((l) => { if (vivo) setSalas(l); }).catch(() => { if (vivo) setSalas(null); }); return () => { vivo = false; }; }, [data, bloco]);
  if (salas === undefined) return <Secao rotulo={`Salas vazias às ${hm(bloco)}`}><Esqueleto linhas={2} rotulo="Vendo as salas vazias" /></Secao>;
  if (!salas) return null;
  const com = salas.filter((s) => s.lugar).slice(0, 6);
  return (
    <Secao rotulo={`Salas vazias às ${hm(bloco)}`}>
      {com.length ? <Chips>{com.map((s) => <Chip key={s.nome} href={`/#${s.lugar!.predio}/${s.lugar!.sala}`}>{`${s.nome}, ${s.ate === null ? 'resto do dia' : `até ${hm(s.ate)}`}`}</Chip>)}</Chips>
        : <Texto tipo="apoio">Todas as salas de aula da UAC têm turma nesse horário.</Texto>}
      <Texto tipo="legenda">Sem turma no SIGAA. A sala pode estar trancada.</Texto>
    </Secao>
  );
}
