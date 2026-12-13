/* A régua do dia: aulas cheias, livres listrados e um cursor que se arrasta. Arrastar (ou "Tocar o dia") move o
   pet na maquete do mapa. */
import {useMemo, useRef, type PointerEvent as PE} from 'react';
import {Botao, Texto, Titulo} from '../../ui/index.ts';
import {duracao, hm, min, type PlanoDia} from '../dia.ts';

interface Faixa {tipo: 'aula' | 'livre'; ini: number; fim: number; rotulo: string}

export function faixasDe(plano: PlanoDia): Faixa[] {
  return plano.blocos.flatMap((b): Faixa[] => (b.tipo === 'aula' ? [{tipo: 'aula', ini: min(b.inicio), fim: min(b.fim), rotulo: b.nome}]
    : b.tipo === 'buraco' ? [{tipo: 'livre', ini: min(b.inicio), fim: min(b.fim), rotulo: `Livre, ${duracao(b.minutos)}`}] : []));
}

export function Regua({plano, minuto, aoMudar, tocando, aoTocar}: {plano: PlanoDia; minuto: number; aoMudar: (m: number) => void; tocando: boolean; aoTocar: () => void}) {
  const faixas = useMemo(() => faixasDe(plano), [plano]);
  const ini = Math.floor(((faixas[0]?.ini ?? 480) - 40) / 60) * 60, fim = Math.ceil(((faixas.at(-1)?.fim ?? 1080) + 40) / 60) * 60;
  const x = (m: number) => `${((Math.max(ini, Math.min(fim, m)) - ini) / (fim - ini)) * 100}%`;
  const ultima = useRef(-1);
  const mover = (e: PE<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const m = Math.round((ini + ((e.clientX - r.left) / r.width) * (fim - ini)) / 5) * 5;
    const k = faixas.findIndex((f) => m >= f.ini && m < f.fim);
    if (k !== ultima.current) { ultima.current = k; navigator.vibrate?.(6); }
    aoMudar(Math.max(ini, Math.min(fim, m)));
  };
  const horas = Array.from({length: (fim - ini) / 60 + 1}, (_, i) => ini + i * 60);
  return (
    <div className="ilha-regua">
      <div className="ilha-regua-cabeca">
        <div><Titulo nivel={2} como="strong">{hm(minuto)}</Titulo><Texto tipo="apoio" tom="secundario" linhas={1}>{faixas.find((f) => minuto >= f.ini && minuto < f.fim)?.rotulo || 'Em trânsito'}</Texto></div>
        <Botao tipo="secundario" tamanho="sm" onClick={aoTocar}>{tocando ? 'Pausar' : 'Tocar o dia'}</Botao>
      </div>
      <div className="ilha-trilho" role="slider" tabIndex={0} aria-label="Hora do dia" aria-valuemin={ini} aria-valuemax={fim} aria-valuenow={minuto} aria-valuetext={hm(minuto)}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); mover(e); }}
        onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) mover(e); }}
        onKeyDown={(e) => { if (e.key === 'ArrowRight') aoMudar(Math.min(fim, minuto + 10)); if (e.key === 'ArrowLeft') aoMudar(Math.max(ini, minuto - 10)); }}>
        {faixas.map((f, i) => <i key={i} className={`ilha-faixa ilha-faixa--${f.tipo}`} style={{left: x(f.ini), width: `calc(${x(f.fim)} - ${x(f.ini)})`}} />)}
        {horas.map((h) => <i key={h} className="ilha-tique" style={{left: x(h)}} data-h={h % 120 === 0 ? `${h / 60}h` : undefined} />)}
        <i className="ilha-cursor" style={{left: x(minuto)}} />
      </div>
    </div>
  );
}
