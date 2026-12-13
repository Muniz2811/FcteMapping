/* A régua do dia, na cor do ícone de cada coisa: em dois andares. Na barra, só o que é certo: aulas e sugestões aceitas
   cheias, livres listrados, a ida e a volta de casa em verde. Em cima dela, as sugestões sem resposta, em pastilhas
   tracejadas que caem na barra quando aceitas. E um cursor que se arrasta. Arrastar (ou "Tocar o dia") move o pet na
   maquete do mapa. Em cima dela flutua o bilhete da sugestão da vez (Bilhete.tsx). */
import {useMemo, useRef, type PointerEvent as PE} from 'react';
import {Botao, Icone, Texto, Titulo} from '../../ui/index.ts';
import {diaDaSemana} from '../../shared/tempo.ts';
import {comoVem, lerCasa, minutosIda, minutosVolta} from '../casa.ts';
import {duracao, hm, min, type PlanoDia} from '../dia.ts';
import type {Visita} from '../ilha_agora.ts';
import {Bilhete} from './Bilhete.tsx';

interface Faixa {tipo: 'aula' | 'livre' | 'trajeto' | Visita['tom']; ini: number; fim: number; rotulo: string; visita?: Visita}

export function faixasDe(plano: PlanoDia, visitas: Visita[]): Faixa[] {
  const doDia = plano.blocos.flatMap((b): Faixa[] => (b.tipo === 'aula' ? [{tipo: 'aula', ini: min(b.inicio), fim: min(b.fim), rotulo: b.nome}]
    : b.tipo === 'buraco' ? [{tipo: 'livre', ini: min(b.inicio), fim: min(b.fim), rotulo: `Livre, ${duracao(b.minutos)}`}] : []));
  return [...doDia, ...visitas.map((v): Faixa => ({tipo: v.tom, ini: v.ini, fim: v.fim, rotulo: v.titulo, visita: v}))].sort((a, b) => a.ini - b.ini);
}

/** A ida e a volta de casa, na mesma conta da Sua semana (app/agenda.ts). Sem a casa no Perfil, não há o que mostrar. */
function viagens(plano: PlanoDia, doDia: Faixa[], todas = false): Faixa[] {
  const casa = lerCasa(), certas = doDia.filter((f) => f.tipo !== 'livre' && (todas || !f.visita || f.visita.aceita));
  if (!casa || !certas.length) return [];
  const dia = diaDaSemana(plano.data), chega = certas[0].ini, vai = Math.max(...certas.map((f) => f.fim));
  const sair = plano.blocos.find((b) => b.tipo === 'chegada')?.sairDeCasa;
  // com algo antes da aula a chegada é lá: a caminhada até a sala só conta sem isso
  const ini = certas[0].tipo === 'aula' && sair ? min(sair) : chega - minutosIda(casa, dia) - 5;
  return [{tipo: 'trajeto', ini, fim: chega, rotulo: `Indo pro campus, ${comoVem(casa)}`},
    {tipo: 'trajeto', ini: vai, fim: vai + minutosVolta(casa, dia) + 5, rotulo: `Voltando pra casa, ${comoVem(casa)}`}];
}

/** Duas coisas na mesma hora não se cobrem: a de antes acaba onde a seguinte começa. */
const semAtropelo = (l: Faixa[]): Faixa[] => l.map((f, i) => (l[i + 1] && l[i + 1].ini > f.ini && l[i + 1].ini < f.fim ? {...f, fim: l[i + 1].ini} : f));

const FOLGA_DO_DEDO = 10;   // min em volta de uma sugestão que também contam como toque nela (a faixa do café tem 20 px)

export function Regua({plano, visitas, minuto, aoMudar, tocando, aoTocar, responder}: {plano: PlanoDia; visitas: Visita[]; minuto: number; aoMudar: (m: number) => void; tocando: boolean; aoTocar: () => void;
  responder: (id: string, r: 'sim' | 'nao' | null) => void}) {
  const {faixas, ini, fim} = useMemo(() => {
    const doDia = faixasDe(plano, visitas);
    const juntas = [...viagens(plano, doDia), ...doDia].sort((a, b) => a.ini - b.ini);   // a viagem fica por baixo do que começa junto
    // a escala já conta com tudo aceito: aceitar não mexe na régua
    const limites = [...juntas, ...viagens(plano, doDia, true)];
    return {faixas: juntas, ini: Math.floor((Math.min(...limites.map((f) => f.ini)) - 20) / 60) * 60, fim: Math.ceil((Math.max(...limites.map((f) => f.fim)) + 20) / 60) * 60};
  }, [plano, visitas]);
  const fracao = (m: number) => (Math.max(ini, Math.min(fim, m)) - ini) / (fim - ini), x = (m: number) => `${fracao(m) * 100}%`;
  const pendentes = semAtropelo(faixas.filter((f) => f.visita && !f.visita.aceita));
  const firmes = faixas.filter((f) => !f.visita || f.visita.aceita);
  const certas = [...firmes.filter((f) => f.tipo === 'livre'), ...semAtropelo(firmes.filter((f) => f.tipo !== 'livre'))];   // o listrado fica por baixo
  const ultima = useRef(-1);
  const mover = (e: PE<HTMLDivElement>, tocou = false) => {
    const r = e.currentTarget.getBoundingClientRect();
    let m = Math.round((ini + ((e.clientX - r.left) / r.width) * (fim - ini)) / 5) * 5;
    const perto = tocou && faixas.find((f) => f.visita && m >= f.ini - FOLGA_DO_DEDO && m < f.fim + FOLGA_DO_DEDO);
    if (perto && !faixas.some((f) => f !== perto && f.tipo !== 'livre' && f.tipo !== 'trajeto' && m >= f.ini && m < f.fim)) m = Math.max(perto.ini, Math.min(perto.fim - 5, m));
    const k = faixas.findLastIndex((f) => m >= f.ini && m < f.fim);
    if (k !== ultima.current) { ultima.current = k; navigator.vibrate?.(6); }
    aoMudar(Math.max(ini, Math.min(fim, m)));
  };
  // sobra tempo depois de uma parada (evento às 9h, aula às 14h): é tempo livre, não caminhada
  const proxima = faixas.find((f) => f.ini > minuto);
  const aqui = faixas.findLast((f) => minuto >= f.ini && minuto < f.fim);
  // o bilhete: a sugestão sob o cursor ou, fora dela, a próxima sem resposta
  const semResposta = visitas.filter((v) => !v.aceita), proximaSugestao = semResposta.find((v) => v.ini > minuto) || semResposta[0];
  const visita = tocando ? undefined : aqui?.visita || proximaSugestao;
  const rotulo = aqui?.rotulo
    || (proxima && proxima !== faixas[0] && proxima.ini - minuto > 30 ? `Livre até ${hm(proxima.ini)}` : 'Em trânsito');
  const horas = Array.from({length: (fim - ini) / 60 + 1}, (_, i) => ini + i * 60);
  return (
    <div className="ilha-regua">
      {visita && <Bilhete key={`${visita.id}${visita.aceita}`} visita={visita} posicao={fracao((visita.ini + visita.fim) / 2)}
        responder={(r) => { if (r === 'sim') aoMudar(visita.ini); responder(visita.id, r); }}
        aoVerProxima={proximaSugestao && (() => aoMudar(proximaSugestao.ini))} />}
      <div className="ilha-regua-cabeca">
        <div><Titulo nivel={2} como="strong">{hm(minuto)}</Titulo><Texto tipo="apoio" tom="secundario" linhas={1}>{rotulo}</Texto></div>
        <Botao tipo="secundario" tamanho="sm" onClick={aoTocar}>{tocando ? 'Pausar' : 'Tocar o dia'}</Botao>
      </div>
      <div className={`ilha-trilho${visitas.length ? ' ilha-trilho--com-fila' : ''}`} role="slider" tabIndex={0} aria-label="Hora do dia" aria-valuemin={ini} aria-valuemax={fim} aria-valuenow={minuto} aria-valuetext={hm(minuto)}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); mover(e, true); }}
        onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) mover(e); }}
        onKeyDown={(e) => { if (e.key === 'ArrowRight') aoMudar(Math.min(fim, minuto + 10)); if (e.key === 'ArrowLeft') aoMudar(Math.max(ini, minuto - 10)); }}>
        {certas.map((f) => <i key={`${f.tipo}${f.ini}${f.visita?.id ?? ''}`} className={`ilha-faixa ilha-tom--${f.tipo}${f.visita ? ' ilha-faixa--aceita' : ''}`} style={{left: x(f.ini), width: `calc(${x(f.fim)} - ${x(f.ini)})`}} />)}
        {pendentes.map((f) => (
          <i key={f.visita!.id} className={`ilha-pastilha ilha-tom--${f.tipo}${f.visita === visita ? ' ilha-pastilha--davez' : ''}`} style={{left: x((f.ini + f.fim) / 2), width: `calc(${x(f.fim)} - ${x(f.ini)})`}}>
            <Icone nome={f.visita!.icone} tamanho="p" tinta />
          </i>
        ))}
        {horas.map((h) => <i key={h} className="ilha-tique" style={{left: x(h)}} data-h={h % 120 === 0 ? `${h / 60}h` : undefined} />)}
        <i className="ilha-cursor" style={{left: x(minuto)}} />
      </div>
    </div>
  );
}
