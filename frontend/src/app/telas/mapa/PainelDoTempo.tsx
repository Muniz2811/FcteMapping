/* Painel do tempo (toque no cartão do tempo no topo do mapa): agora, umidade e vento, as próximas 24 horas,
   7 dias com a faixa de temperatura, testar outra hora e tempo (SimularTempo) e a chave do mapa que reage.
   O dado vem do clima do mapa (shared/tempo-agora.ts). */
import {useState, useSyncExternalStore} from 'react';
import {Aviso, Cartao, Folha, Icone, Interruptor, Linha, Metrica, Metricas, Secao, Texto, Titulo} from '../../../ui/index.ts';
import {FIGMA_DE} from '../../../ui/figma-urls.ts';
import {tempoDoCampus, type EstadoDoTempo} from '../../../shared/tempo-agora.ts';
import {climaDoMapa} from '../../../shared/clima-controle.ts';
import {climaDoCodigo, rumoDoVento} from '../../../campus/sol.ts';
import {ZONA} from '../../../shared/tempo.ts';
import {SimularTempo} from '../SimularTempo.tsx';
import './PainelDoTempo.css';

const graus = (t: number | null | undefined) => (t == null || Number.isNaN(t) ? '–' : `${Math.round(t)}°`);
const horaDe = (iso: string | null | undefined) => (iso || '').slice(11, 16);
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const iconeDoClima = (nome: string) => FIGMA_DE[nome] || 'clima/nuvem';
function diaSemana(iso: string, i: number): string {
  if (i === 0) return 'Hoje';
  if (i === 1) return 'Amanhã';
  const [a, m, d] = iso.split('-').map(Number);
  return DIAS[new Date(Date.UTC(a, m - 1, d)).getUTCDay()];
}
/** O céu do herói (degradê em PainelDoTempo.css). */
function ceuDe({amb}: EstadoDoTempo): string {
  const t = amb.clima.tipo;
  if (amb.fase === 'noite') return 'noite';
  if (['limpo', 'poucas_nuvens', 'parcial'].includes(t)) return amb.fase === 'dia' ? 'sol' : 'tarde';
  if (['nublado', 'neblina', 'tempestade'].includes(t)) return t;
  return amb.clima.chove ? 'chuva' : 'nublado';
}

/** Hoje, no topo do mapa: ícone, graus e o céu (o cartão #inicio-dia). */
export function useTempoAgora(): {icone: string; graus: string; ceu: string} {
  const e = useSyncExternalStore(tempoDoCampus.ouvir, tempoDoCampus.ler);
  if (!e) return {icone: 'clima/nuvem', graus: '—', ceu: 'Tempo no campus'};
  const c = e.dados?.json?.current;
  const real = c && !e.tempo?.simulado;
  const fase: Record<string, string> = {noite: 'Noite', aurora: 'Amanhecer', crepusculo: 'Anoitecer', dourada: 'Sol baixo', dia: 'Dia'};
  return {icone: iconeDoClima(e.amb.clima.icone), graus: real ? graus(c.temperature_2m) : '—', ceu: e.tempo ? e.amb.clima.rotulo : fase[e.amb.fase]};
}

function Horas({d}: {d: EstadoDoTempo['dados'] & object}) {
  const h = d.json.hourly, c = d.json.current;
  const inicio = Math.max(0, h.time.findIndex((t: string) => t >= c.time.slice(0, 13)));
  return (
    <ol className="pt-horas" aria-label="Previsão por hora">
      {h.time.slice(inicio, inicio + 24).map((t: string, i: number) => {
        const k = inicio + i, hora = Number(t.slice(11, 13)), ic = climaDoCodigo(h.weather_code[k], hora >= 6 && hora < 18);
        const prob = h.precipitation_probability?.[k];
        return (
          <li key={t} className={i === 0 ? 'pt-hora-agora' : undefined}>
            <Texto como="span" tipo="legenda" tom="herdado">{i === 0 ? 'Agora' : `${hora}h`}</Texto>
            <Icone nome={iconeDoClima(ic.icone)} tamanho={30} rotulo={ic.rotulo} />
            <Texto como="strong" tipo="corpo-forte" tom="herdado">{graus(h.temperature_2m[k])}</Texto>
            <Texto como="span" tipo="legenda" tom={i === 0 ? 'herdado' : 'acao'}>{prob ? `${prob}%` : ' '}</Texto>
          </li>
        );
      })}
    </ol>
  );
}

function Dias({d}: {d: EstadoDoTempo['dados'] & object}) {
  const dd = d.json.daily;
  const baixa = Math.min(...dd.temperature_2m_min), alta = Math.max(...dd.temperature_2m_max), faixa = Math.max(1, alta - baixa);
  return (
    <ol className="pt-dias" aria-label="Previsão para 7 dias">
      {dd.time.map((t: string, i: number) => {
        const ic = climaDoCodigo(dd.weather_code[i]), prob = dd.precipitation_probability_max?.[i];
        const ini = ((dd.temperature_2m_min[i] - baixa) / faixa) * 100, fim = ((dd.temperature_2m_max[i] - baixa) / faixa) * 100;
        return (
          <li key={t}>
            <Texto como="strong" tipo="corpo-forte">{diaSemana(t, i)}</Texto>
            <Icone nome={iconeDoClima(ic.icone)} tamanho={28} rotulo={`${ic.rotulo}${prob ? `, ${prob}% de chuva` : ''}`} />
            <Texto como="span" tom="secundario">{graus(dd.temperature_2m_min[i])}</Texto>
            <div className="pt-barra" aria-hidden="true"><div style={{left: `${ini.toFixed(1)}%`, right: `${(100 - fim).toFixed(1)}%`}} /></div>
            <Texto como="strong" tipo="corpo-forte">{graus(dd.temperature_2m_max[i])}</Texto>
            <Texto como="small" tipo="legenda" tom="secundario">Sol {horaDe(dd.sunrise[i])} às {horaDe(dd.sunset[i])}</Texto>
          </li>
        );
      })}
    </ol>
  );
}

export function PainelDoTempo({aberto, aoFechar}: {aberto: boolean; aoFechar: () => void}) {
  const e = useSyncExternalStore(tempoDoCampus.ouvir, tempoDoCampus.ler);
  const [, redesenhar] = useState(0);
  const clima = climaDoMapa();
  if (!e) return null;
  const d = e.dados?.json, c = d?.current, dd = d?.daily;
  const real = c && !e.tempo?.simulado;
  const temp = real ? graus(c.temperature_2m) : '';
  return (
    <Folha aberta={aberto} aoFechar={aoFechar} rotulo="Tempo no campus">
      <div className="pt-heroi" data-ceu={ceuDe(e)}>
        <div>
          <Titulo nivel={3} como="h2" tom="herdado">Tempo no campus</Titulo>
          <Titulo nivel={1} como="strong" tom="herdado" className="pt-graus">{temp || e.amb.clima.rotulo}</Titulo>
          {temp && <Texto tipo="corpo-forte" tom="herdado">{e.amb.clima.rotulo}</Texto>}
          <Texto tipo="apoio" tom="herdado">
            {[dd && `Máx ${graus(dd.temperature_2m_max[0])}`, dd && `Mín ${graus(dd.temperature_2m_min[0])}`, real && `Sensação ${graus(c.apparent_temperature)}`].filter(Boolean).join(' · ')}
          </Texto>
        </div>
        <Icone nome={iconeDoClima(e.amb.clima.icone)} tamanho={96} />
      </div>
      {e.simulado && <Aviso compacto>Simulação ligada: o mapa mostra outra hora ou outro tempo, não o agora.</Aviso>}
      {e.erro && <Aviso compacto tom="alerta">{e.erro}</Aviso>}
      {c ? (
        <>
          <Metricas colunas={4}>
            <Metrica valor={`${Math.round(c.relative_humidity_2m)}%`} legenda="Umidade" />
            <Metrica valor={`${Math.round(c.wind_speed_10m)} km/h`} legenda={`Vento ${rumoDoVento(c.wind_direction_10m)}`} />
            <Metrica valor={`${String(Math.round((c.precipitation || 0) * 10) / 10).replace('.', ',')} mm`} legenda="Chuva agora" />
            <Metrica valor={`${Math.round(c.cloud_cover)}%`} legenda="Nuvens" />
          </Metricas>
          <Secao rotulo="Próximas horas"><Cartao variante="sutil"><Horas d={e.dados!} /></Cartao></Secao>
          <Secao rotulo="Próximos 7 dias"><Cartao variante="sutil"><Dias d={e.dados!} /></Cartao></Secao>
        </>
      ) : !e.erro && <Aviso compacto>Buscando a previsão…</Aviso>}
      {clima && <>
        <SimularTempo clima={clima} aoMudar={() => redesenhar((n) => n + 1)} />
        <Linha rotulo titulo="O mapa reage ao tempo e à hora" texto="Luz do sol, noite com postes acesos, chuva e neblina reais"
          direita={<Interruptor ligado={e.reativo} aoMudar={(v) => clima.definirReativo(v)} rotulo="O mapa reage ao tempo e à hora" />} />
      </>}
      {c && (
        <Texto tipo="legenda" tom="secundario" alinhar="centro">
          Atualizado às {new Date(e.dados!.quando).toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit', timeZone: ZONA})}, dados Open-Meteo (CC BY 4.0)
        </Texto>
      )}
    </Folha>
  );
}
