/* Testar o campus em outra hora, tempo e estação (para mostrar como o mapa reage). Um só desenho para os
   Ajustes do mapa e, na fase 4.5, para o painel do tempo (campus/clima.ts, que hoje tem uma cópia em HTML). */
import {useState} from 'react';
import type {ControleClima} from '../../campus/clima.ts';
import {hhmm, minutoDoDia} from '../../shared/tempo.ts';
import {Botao, Cartao, Chip, Chips, Faixa, Texto} from '../../ui/index.ts';

const TEMPOS: [string, string][] = [['', 'Real'], ['limpo', 'Limpo'], ['nublado', 'Nublado'], ['garoa', 'Garoa'], ['chuva', 'Chuva'], ['tempestade', 'Tempestade'], ['neblina', 'Neblina']];
const ESTACOES: [string, string][] = [['', 'Estação real'], ['chuva', 'Chuvas'], ['seca', 'Seca']];
const horaDaFaixa = (h: number) => hhmm(h * 60, true);

export function SimularTempo({clima, aoMudar}: {clima: ControleClima; aoMudar: () => void}) {
  const sim: {clima?: string | null; hora?: Date | null; estacao?: string | null} = clima.simulacao || {};
  const [hora, setHora] = useState(() => (sim.hora ? sim.hora.getHours() + sim.hora.getMinutes() / 60 : Math.floor(minutoDoDia() / 60)));
  const simulado = Boolean(sim.clima || sim.hora || sim.estacao);
  const feito = (f: () => void) => { f(); aoMudar(); };
  return (
    <Cartao variante="sutil">
      <Texto tipo="corpo-forte">Testar outra hora, tempo e estação</Texto>
      <Faixa rotulo="Hora" valor={hora} min={0} max={23.75} passo={0.25} formatar={horaDaFaixa}
        aoMudar={setHora} aoSoltar={(h) => feito(() => clima.simular(sim.clima || null, horaDaFaixa(h)))} />
      <Chips rotulo="Tempo">
        {TEMPOS.map(([v, r]) => (
          <Chip key={v} tamanho="p" contorno ativo={(sim.clima || '') === v}
            onClick={() => feito(() => clima.simular(v || null, sim.hora ? horaDaFaixa(hora) : null))}>{r}</Chip>
        ))}
      </Chips>
      <Chips rotulo="Estação">
        {ESTACOES.map(([v, r]) => (
          <Chip key={v} tamanho="p" contorno ativo={(sim.estacao || '') === v} onClick={() => feito(() => clima.definirEstacao(v || null))}>{r}</Chip>
        ))}
      </Chips>
      {simulado && <Botao tipo="texto" onClick={() => feito(() => { clima.definirEstacao(null); clima.simular(null, null); })}>Voltar ao agora</Botao>}
    </Cartao>
  );
}
