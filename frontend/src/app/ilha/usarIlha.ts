/* O que a Ilha do Dia acompanha: a hora, o dia fixado (ou montado sozinho quando há aula) e o lugar dela no
   topo do mapa, ao lado do cartão do tempo. */
import {useEffect, useRef, useState} from 'react';
import {ouvir} from '../../shared/eventos.ts';
import {min} from '../dia.ts';
import {lerGrade} from '../grade.ts';
import {dispensadaHoje, fixarDia, hojeIso, lerIlha, minutoAgora, type DiaFixado} from './estado.ts';

export function usarAgora(): Date {
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 30000);
    const v = () => { if (!document.hidden) setAgora(new Date()); };
    document.addEventListener('visibilitychange', v);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', v); };
  }, []);
  return agora;
}

export function usarFixado(): DiaFixado | null {
  const [f, setF] = useState(() => lerIlha());
  useEffect(() => ouvir('ilha-dia', () => setF(lerIlha())), []);
  return f;
}

/** Monta o dia de hoje sozinho quando há aula e nenhum dia fixado (a grade fica no aparelho). */
export function usarDiaAutomatico(fixado: DiaFixado | null, agora: Date) {
  const tentou = useRef('');
  useEffect(() => {
    const hoje = hojeIso(agora);
    if (fixado || dispensadaHoje() || tentou.current === hoje) return;
    const aulas = lerGrade().filter((a) => a.dias.includes(agora.getDay()) && a.inicio);
    if (!aulas.length) return;
    const m = minutoAgora(agora);
    const ini = Math.min(...aulas.map((a) => min(a.inicio))), fim = Math.max(...aulas.map((a) => min(a.fim || a.inicio) + 110 * Number(!a.fim)));
    if (m < ini - 150 || m > fim + 90) return;
    tentou.current = hoje;
    void import('../../campus/dia_chat.ts')
      .then((d) => d.prepararDia({data: hoje, rotulo: 'hoje', dia: agora.getDay()}))
      .then((p) => fixarDia(p, true))
      .catch(() => { /* sem dia automático */ });
  }, [fixado, agora]);
}

/** O cartão do tempo visível: #hoje-cartao (tempo de hoje no canto do mapa); o chip antigo é reserva. */
function alvoDoTempo(): HTMLElement | null {
  for (const id of ['hoje-cartao', 'clima-chip']) {
    const e = document.getElementById(id);
    if (e && e.getBoundingClientRect().width > 0) return e;
  }
  return null;
}

/** No celular, a ilha fechada fica no topo, ao lado do cartão do tempo: devolve a posição (vira --ilha-topo e
    --ilha-esq) ou null quando ele não está à vista. */
export function usarLugarNoTopo(): {topo: number; esq: number} | null {
  const [lugar, setLugar] = useState<{topo: number; esq: number} | null>(null);
  useEffect(() => {
    let quadro = 0;
    const medir = () => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => {
        const r = alvoDoTempo()?.getBoundingClientRect();
        const novo = r && r.top < innerHeight / 3 && innerWidth < 900 ? {topo: Math.round(r.top), esq: Math.round(r.right + 8)} : null;
        setLugar((v) => (v?.topo === novo?.topo && v?.esq === novo?.esq ? v : novo));
      });
    };
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(document.body);
    const chip = alvoDoTempo();
    if (chip) obs.observe(chip);
    addEventListener('resize', medir);
    // o cartão do tempo entra com animação (transform não dispara o ResizeObserver) e a fonte muda a largura
    // dele ao carregar: mede de novo no fim de cada animação e com as fontes prontas
    addEventListener('animationend', medir, true);
    void document.fonts?.ready.then(medir);
    // trocar de tela muda as classes do body (app-tela-aberta): ao voltar ao mapa, mede de novo
    const mut = new MutationObserver(medir);
    mut.observe(document.body, {attributes: true, attributeFilter: ['class', 'data-mapa-encoberto']});
    // o cartão nasce junto com o mapa: confere de novo enquanto a página termina de montar
    const t = [400, 1500, 4000].map((ms) => setTimeout(() => { const c = alvoDoTempo(); if (c) obs.observe(c); medir(); }, ms));
    return () => { obs.disconnect(); mut.disconnect(); removeEventListener('resize', medir); removeEventListener('animationend', medir, true); t.forEach(clearTimeout); cancelAnimationFrame(quadro); };
  }, []);
  return lugar;
}
