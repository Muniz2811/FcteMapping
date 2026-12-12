/* (12/12) Compacta: a espera e a rota sempre à vista; gráfico e aviso numa gaveta que lembra se ficou aberta.
   (11/12) Fila do RU, logo abaixo do prato: o horário em cima, a espera em destaque com a rota ao lado,
   o gráfico da refeição inteira (horários com mais gente, com "agora" e "você chega") e o aviso "tô
   chegando" no pé. Espera simulada (SIGAA + quem avisou pelo app + votos de fila, /api/ru/fila). */
import {useEffect, useState} from 'react';
import {abrirNoMapa} from '../../navegacao.ts';
import {CHAVES, gravar} from '../../../shared/armazem.ts';
import {useGuardado} from '../../useGuardado.ts';
import {CHAVE_PRESENCA, avisarPresenca, lerEspera, pararDeAvisar, type Espera} from '../../ruEspera.ts';
import {filaDoRu, talvez} from '../../../shared/api.ts';
import {Botao, CabecalhoDeCartao, Cartao, Colunas, Expansivel, Interruptor, Linha, Lista, Secao} from '../../../ui/index.ts';
import type {Cardapio} from './useCardapio.ts';

type Fila = {nivel: string; texto: string; votos?: number; minutos?: number};
const NIVEL: Record<string, string> = {curta: 'Fila curta', longa: 'Fila grande', dividida: 'Fila média'};
const hm = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));

/** Espera estimada e o tempo a pé daqui, refeitos a cada 2 min. */
function useEspera(dados: Cardapio, avisando: boolean) {
  const [espera, setEspera] = useState<Espera | null>(null);
  const [aPe, setAPe] = useState<number | null>(null);
  useEffect(() => {
    let vivo = true;
    const rodar = async () => {
      const min = await avisarPresenca();
      if (!vivo) return;
      setAPe(min);
      const e = await lerEspera(min, dados.refeicao.id);
      if (vivo) setEspera(e);
    };
    void rodar();
    const t = setInterval(() => void rodar(), 120000);
    return () => { vivo = false; clearInterval(t); };
  }, [dados.refeicao.id, dados.situacao.estado, avisando]);
  return {espera: espera?.refeicao === dados.refeicao.id ? espera : null, aPe};
}

/** Votos "Fila rápida/longa" de quem avaliou nos últimos 40 min. */
function useVotosDeFila(aberto: boolean): Fila | null {
  const [fila, setFila] = useState<Fila | null>(null);
  useEffect(() => {
    if (!aberto) return;
    let vivo = true;
    void talvez(filaDoRu<Fila>()).then((d) => { if (vivo && d && d.nivel !== 'sem_dados') setFila(d); });
    return () => { vivo = false; };
  }, [aberto]);
  return fila;
}

export function FilaDoRu({dados}: {dados: Cardapio}) {
  const [avisando, setAvisando] = useGuardado<boolean>(CHAVE_PRESENCA, false);
  const [localizacao] = useGuardado<boolean | null>(CHAVES.localizacao, null);
  const [detalhes, setDetalhes] = useGuardado<boolean>(CHAVES.ruFilaAberta, false);
  const temLocal = localizacao === true;
  const aberto = dados.situacao.estado === 'aberto';
  const {espera: e, aPe} = useEspera(dados, avisando);
  const fila = useVotosDeFila(aberto);

  // Um título só: o estado da fila já diz que o cartão é a fila ("~" marca a estimativa).
  const valor = e?.aberto && e.espera != null ? (e.espera ? `Fila de ~${e.espera} min` : 'Sem fila')
    : !aberto ? 'RU fechado' : fila ? NIVEL[fila.nivel] || 'Fila do RU' : 'Fila do RU';
  const dica = e?.aberto
    ? (e.se_sair_agora?.espera != null ? `saindo agora, chega ${e.se_sair_agora.chega}` : '')
    : e?.pico?.espera ? `mais cheio por volta das ${e.pico.hora}` : '';
  const legenda = [`${aberto ? 'Aberto' : 'Abre'} ${dados.refeicao.inicio}–${dados.refeicao.fim}`, dica].filter(Boolean).join(' · ');
  const serie = e?.serie || [];
  const max = Math.max(1, ...serie.map((f) => f.espera));
  const minAgora = e?.aberto && e.previsao[0] ? hm(e.previsao[0].hora) : null;
  const faixa = (m: number | null) => (m == null || !serie.length ? -1 : Math.floor((m - hm(serie[0].hora)) / 15));
  const agora = faixa(minAgora);
  const voce = aPe != null && minAgora != null ? faixa(minAgora + aPe) : -1;

  const ligar = () => navigator.geolocation?.getCurrentPosition(() => { gravar(CHAVES.localizacao, true); setAvisando(true); }, () => {}, {timeout: 8000});
  const textoAvisar = temLocal ? 'Só vai “chegando” ou “no RU”, nunca a sua posição.' : 'Usa a localização só aqui no celular.';

  return (
    <Cartao como="section" rotulo="Fila do RU">
      <CabecalhoDeCartao destaque como="h2" titulo={valor} legenda={legenda}
        direita={<Botao tamanho="sm" icone="acoes/chegada" onClick={() => abrirNoMapa(dados.links?.rota || '#rota=|ru')}>{aPe != null ? `${aPe} min` : 'Rota'}</Botao>} />
      <Expansivel variante="link" aberto={detalhes} aoAlternar={setDetalhes}
        chave={detalhes ? 'Menos detalhes' : 'Ver horários e aviso de chegada'}>
        <Lista variante="embutida">
          {serie.length > 1 && (
            <Secao rotulo="Horários com mais gente">
              <Colunas alta valores={serie.map((f) => f.espera / max)} destaque={agora} marca={voce}
                rotulo={serie.map((f) => `${f.hora}: ~${f.espera} min`).join(', ')}
                marcas={serie.map((f) => (f.hora.endsWith(':00') ? `${Number(f.hora.slice(0, 2))}h` : ''))}
                legenda={{destaque: 'agora', marca: 'você chega'}} />
            </Secao>
          )}
          {temLocal
            ? <Linha rotulo titulo="Contar que eu tô chegando" texto={textoAvisar}
                direita={<Interruptor ligado={avisando} aoMudar={(v) => { setAvisando(v); if (!v) void pararDeAvisar(); }} />} />
            : <Linha titulo="Contar que eu tô chegando" texto={textoAvisar}
                direita={<Botao tipo="secundario" tamanho="sm" onClick={ligar}>Ligar</Botao>} />}
        </Lista>
      </Expansivel>
    </Cartao>
  );
}
