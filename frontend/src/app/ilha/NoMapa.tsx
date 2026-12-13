/* O dia no mapa 3D, aberto pela Sua semana: só a régua, para o mapa ficar à vista. Arrastar ou "Tocar o dia" move
   o pet pelos lugares do dia (mapa3d/maquete.ts). Enquanto o dia é montado e os caminhos são traçados, o pet anda
   pela barra. Fechar volta para a Sua semana, no mesmo dia. */
import {useEffect, useState, type CSSProperties} from 'react';
import {ouvir} from '../../shared/eventos.ts';
import {DIAS_LONGOS, diaDaSemana} from '../../shared/tempo.ts';
import {maiuscula} from '../../shared/texto.ts';
import {BarraDeProgresso, BotaoIcone, CabecalhoDeCartao, Milton, Texto} from '../../ui/index.ts';
import {textoDoClima, type PlanoDia} from '../dia.ts';
import type {Visita} from '../ilha_agora.ts';
import {voltar} from '../navegacao.ts';
import {hojeIso, horaDaRegua, ligarMaquete, minutoAgora, responderVisita, tirarDoMapa, type DiaNoMapa} from './estado.ts';
import {Regua, faixasDe} from './Regua.tsx';

const PASSO_DA_REGUA = 5;   // min: tocando, o mapa anda a cada quadro e a régua na tela só de 5 em 5

/** Toca o dia sozinho: a régua anda do começo ao fim em ~14 s. O mapa recebe a hora exata; o React, só os passos. */
function usarTocar(plano: PlanoDia, visitas: Visita[], tocando: boolean, de: number | null, aoAndar: (m: number) => void, aoAcabar: () => void) {
  useEffect(() => {
    if (!tocando) return;
    const f = faixasDe(plano, visitas.filter((v) => v.aceita));
    const ini = (f[0]?.ini ?? 480) - 30, fim = (f.at(-1)?.fim ?? 1080) + 30;
    const base = de !== null && de < fim - 10 ? de : ini;
    let quadro = 0, t0 = 0, mostrado = -1;
    const passo = (t: number) => {
      t0 ||= t;
      const m = base + ((t - t0) / 14000) * (fim - ini);
      if (m >= fim) { aoAndar(fim); aoAcabar(); return; }
      horaDaRegua(m);
      const r = Math.round(m / PASSO_DA_REGUA) * PASSO_DA_REGUA;
      if (r !== mostrado) { mostrado = r; aoAndar(r); }
      quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [tocando]);   // eslint-disable-line react-hooks/exhaustive-deps
}

function ReguaDoDia({plano, visitas, agora}: {plano: PlanoDia; visitas: Visita[]; agora: Date}) {
  const [regua, setRegua] = useState<number | null>(null);
  const [tocando, setTocando] = useState(false);
  const minuto = regua ?? (plano.data === hojeIso(agora) ? minutoAgora(agora) : (faixasDe(plano, visitas.filter((v) => v.aceita))[0]?.ini ?? 480) - 30);
  usarTocar(plano, visitas, tocando, regua, setRegua, () => setTocando(false));
  useEffect(() => { if (!tocando) horaDaRegua(minuto); }, [minuto, tocando]);
  return <Regua plano={plano} visitas={visitas} minuto={minuto} tocando={tocando} aoMudar={(m) => { setRegua(m); setTocando(false); }} aoTocar={() => setTocando(!tocando)} responder={responderVisita} />;
}

/** O pet anda pela barra: um quarto com o dia montado, o resto com os caminhos traçados. */
function Montando({montado, rotas}: {montado: boolean; rotas: {prontas: number; total: number} | null}) {
  const feito = !montado ? .1 : .25 + (rotas?.total ? .75 * rotas.prontas / rotas.total : 0);
  return (
    <div className="ilha-montando" role="status" style={{'--p': feito} as CSSProperties}>
      <Milton tamanho={64} gesto="andar" seguir={false} />
      <BarraDeProgresso valor={feito} espessura="grossa" rotulo="Montando o seu dia no mapa" />
      <Texto tipo="apoio" tom="secundario">{!montado ? 'Juntando suas aulas e a previsão…' : rotas?.total ? `Traçando seus caminhos, ${Math.min(rotas.prontas + 1, rotas.total)} de ${rotas.total}…` : 'Traçando seus caminhos…'}</Texto>
    </div>
  );
}

export function NoMapa({dia, agora}: {dia: DiaNoMapa; agora: Date}) {
  const {plano, visitas, data, erro} = dia;
  const [rotas, setRotas] = useState<{prontas: number; total: number} | null>(null);
  const [pronto, setPronto] = useState(false);   // depois de pronto não volta ao carregando (plantar um lugar traça outra rota)
  useEffect(() => {
    const parar = [ouvir('maquete-rotas', (r) => { setRotas(r); if (r.prontas >= r.total) setPronto(true); }),
      ouvir('maquete-nav', () => ligarMaquete(true))];   // o mapa 3D pode terminar de carregar depois
    ligarMaquete(true);
    return () => { for (const p of parar) p(); ligarMaquete(false); horaDaRegua(null); tirarDoMapa(); };
  }, []);
  const [, mes, d] = data.split('-');
  return (
    <div className="ilha-painel" role="dialog" aria-label="O dia no mapa">
      <CabecalhoDeCartao destaque como="h2" titulo={`${maiuscula(DIAS_LONGOS[diaDaSemana(data)])}, ${d}/${mes}`} legenda={plano?.clima && textoDoClima(plano.clima)}
        direita={<BotaoIcone icone="acoes/fechar" rotulo="Voltar para a Sua semana" onClick={() => voltar(`grade/semana/${data}`)} />} />
      {erro ? <Texto tipo="apoio">Não consegui montar o seu dia agora. Volte e tente de novo.</Texto>
        : plano && pronto ? <ReguaDoDia plano={plano} visitas={visitas} agora={agora} /> : <Montando montado={Boolean(plano)} rotas={rotas} />}
    </div>
  );
}
