/* O dia no mapa 3D, aberto pela Sua semana: só a régua, para o mapa ficar à vista. Arrastar ou "Tocar o dia" move
   o pet pelos lugares do dia (mapa3d/maquete.ts). Fechar volta para a Sua semana, no mesmo dia. */
import {useEffect, useState} from 'react';
import {ouvir} from '../../shared/eventos.ts';
import {maiuscula} from '../../shared/texto.ts';
import {BotaoIcone, CabecalhoDeCartao} from '../../ui/index.ts';
import {min, textoDoClima, type PlanoDia} from '../dia.ts';
import {voltar} from '../navegacao.ts';
import {hojeIso, horaDaRegua, ligarMaquete, minutoAgora, porNoMapa} from './estado.ts';
import {Regua, faixasDe} from './Regua.tsx';

/** Toca o dia sozinho: a régua anda do começo ao fim em ~14 s. */
function usarTocar(plano: PlanoDia, tocando: boolean, de: number | null, aoAndar: (m: number) => void, aoAcabar: () => void) {
  useEffect(() => {
    if (!tocando) return;
    const f = faixasDe(plano);
    const ini = (f[0]?.ini ?? 480) - 30, fim = (f.at(-1)?.fim ?? 1080) + 30;
    const base = de !== null && de < fim - 10 ? de : ini;
    let quadro = 0, t0 = 0;
    const passo = (t: number) => {
      t0 ||= t;
      const m = base + ((t - t0) / 14000) * (fim - ini);
      if (m >= fim) { aoAndar(fim); aoAcabar(); return; }
      aoAndar(Math.round(m));
      quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [tocando]);   // eslint-disable-line react-hooks/exhaustive-deps
}

export function NoMapa({plano, agora}: {plano: PlanoDia; agora: Date}) {
  const [regua, setRegua] = useState<number | null>(null);
  const [tocando, setTocando] = useState(false);
  const minuto = regua ?? (plano.data === hojeIso(agora) ? minutoAgora(agora) : min(plano.blocos.find((b) => b.tipo === 'aula')?.inicio || '08:00') - 30);
  usarTocar(plano, tocando, regua, setRegua, () => setTocando(false));
  useEffect(() => { horaDaRegua(minuto); }, [minuto]);
  useEffect(() => {
    ligarMaquete(true);
    const parar = ouvir('maquete-nav', () => ligarMaquete(true));   // o mapa 3D pode terminar de carregar depois
    return () => { parar(); ligarMaquete(false); horaDaRegua(null); porNoMapa(null); };
  }, []);
  const [, mes, dia] = plano.data.split('-');
  return (
    <div className="ilha-painel" role="dialog" aria-label="O dia no mapa">
      <CabecalhoDeCartao destaque como="h2" titulo={`${maiuscula(plano.diaSemana)}, ${dia}/${mes}`} legenda={plano.clima && textoDoClima(plano.clima)}
        direita={<BotaoIcone icone="acoes/fechar" rotulo="Voltar para a Sua semana" onClick={() => voltar(`grade/semana/${plano.data}`)} />} />
      <Regua plano={plano} minuto={minuto} tocando={tocando} aoMudar={(m) => { setRegua(m); setTocando(false); }} aoTocar={() => setTocando(!tocando)} />
    </div>
  );
}
