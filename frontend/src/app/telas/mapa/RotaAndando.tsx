/* Rota em andamento: a instrução no topo, "Pode falar", "Centralizar" (quando a pessoa arrastou o mapa) e, no pé,
   a hora de chegada com "Encerrar". Os números são do motor do mapa (mapa3d/navegar.ts), lidos do painel da rota. */
import {useEffect, useState} from 'react';
import {MANOBRA} from '../../../shared/manobra.ts';
import {hhmm, minutoDoDia} from '../../../shared/tempo.ts';
import {Botao, CabecalhoDeCartao, Icone, Linha, Texto, Titulo} from '../../../ui/index.ts';
import {irPara} from '../../navegacao.ts';

const el = (id: string) => document.getElementById(id);
const texto = (id: string) => el(id)?.textContent || '';

/** Redesenha quando o painel da rota muda (passo novo, "Centralizar" à mostra) e a cada 15 s, pela hora de chegar. */
function useRota() {
  const [, setTique] = useState(0);
  useEffect(() => {
    const mexeu = () => setTique((t) => t + 1);
    const obs = new MutationObserver(mexeu);
    const passos = el('r-passos'), seguir = el('r-seguir');
    if (passos) obs.observe(passos, {subtree: true, attributes: true, childList: true});
    if (seguir) obs.observe(seguir, {attributes: true, attributeFilter: ['hidden']});
    const t = setInterval(mexeu, 15000);
    return () => { obs.disconnect(); clearInterval(t); };
  }, []);
  const passo = el('r-passos')?.querySelector('.cp-step.atual') || el('r-passos')?.querySelector('.cp-step');
  return {
    instrucao: passo?.querySelector('.txt')?.firstChild?.textContent || 'Siga a linha no mapa',
    metros: passo?.querySelector('.txt small')?.textContent || 'Agora',
    manobra: MANOBRA[[...(passo?.classList || [])].find((c) => c in MANOBRA) || 'reto'] || 'seguir-reto',
    arrastou: Boolean(el('r-seguir') && !el('r-seguir')!.hidden),
    chega: hhmm((minutoDoDia() + (parseInt(texto('r-tempo'), 10) || 0)) % 1440),
    resumo: [texto('r-tempo'), texto('r-distancia').replace(' a pé', ''), el('r-para')?.querySelector('.rotulo')?.textContent].filter(Boolean).join(', '),
  };
}

export function RotaAndando() {
  const r = useRota();
  return (
    <>
      <div className="nav-faixa" role="status" aria-live="polite">
        <Icone nome={`acoes/${r.manobra}`} tamanho={30} />
        <div><Titulo nivel={2} como="strong" tom="herdado">{r.metros}</Titulo><Texto tipo="apoio" tom="herdado">{r.instrucao}</Texto></div>
      </div>
      <Linha className="nav-falar" milton titulo="Pode falar" texto="“Tem banheiro no caminho?”" onClick={() => irPara('milton/ouvindo')} />
      {r.arrastou && <Botao className="nav-centralizar" icone="acoes/minha-localizacao" onClick={() => el('r-seguir')?.click()}>Centralizar</Botao>}
      <div className="nav-rodape"><CabecalhoDeCartao destaque como="h2" titulo={`Chega ${r.chega}`} legenda={r.resumo} direita={<Botao tipo="secundario" onClick={() => el('r-parar')?.click()}>Encerrar</Botao>} /></div>
    </>
  );
}
