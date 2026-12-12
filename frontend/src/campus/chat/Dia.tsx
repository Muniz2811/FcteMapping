/* "Como vai ser meu dia?" na conversa: um bilhete com a data, quantas aulas, a régua do dia em miniatura e o
   tempo. O dia recém-montado voa sozinho até a Ilha do Dia (app/ilha) e a conversa fecha; os antigos voltam pelo
   botão. */
import {useEffect, useRef} from 'react';
import {duracao, min, type PlanoDia} from '../../app/dia.ts';
import {voarParaIlha} from '../../app/ilha/voar.ts';
import {emitir} from '../../shared/eventos.ts';
import {plural} from '../../shared/texto.ts';
import {Botao, CabecalhoDeCartao, Cartao, DataHora} from '../../ui/index.ts';
import {fechar} from './conversa.ts';

let novo: string | null = null;   // a data do dia que acabou de ser montado: só ele voa sozinho
export const marcarDiaNovo = (plano: PlanoDia): void => { novo = plano.semGrade ? null : plano.data; };

function Regua({plano}: {plano: PlanoDia}) {
  const faixas = plano.blocos.flatMap((b) => (b.tipo === 'aula' || b.tipo === 'buraco' ? [{tipo: b.tipo, ini: min(b.inicio), fim: min(b.fim)}] : []));
  if (!faixas.length) return null;
  const ini = Math.min(...faixas.map((f) => f.ini)) - 30, fim = Math.max(...faixas.map((f) => f.fim)) + 30;
  const pos = (m: number) => ((m - ini) / (fim - ini)) * 100;
  return <div className="chat-regua" aria-hidden="true">{faixas.map((f, i) => <i key={i} className={`chat-faixa--${f.tipo}`} style={{left: `${pos(f.ini)}%`, width: `${pos(f.fim) - pos(f.ini)}%`}} />)}</div>;
}

export function DiaNoChat({plano}: {plano: PlanoDia}) {
  const raiz = useRef<HTMLDivElement>(null);
  const atual = useRef(plano);
  useEffect(() => { atual.current = plano; });   // a fala do Gemini pode chegar antes do voo: voa a versão mais nova
  const voar = () => voarParaIlha(raiz.current, atual.current, fechar);
  useEffect(() => {
    if (novo !== plano.data) return;
    novo = null;
    const t = setTimeout(() => void voar(), 1400);
    return () => clearTimeout(t);
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const [, mes, dia] = plano.data.split('-');
  const titulo = plano.semGrade ? 'Sem grade ainda' : !plano.aulas ? 'Dia livre'
    : [plural(plano.aulas, 'aula', 'aulas'), plano.buracos && `${plural(plano.buracos, 'livre', 'livres')} (${duracao(plano.maiorBuraco)})`].filter(Boolean).join(', ');
  return (
    <div ref={raiz}>
      <Cartao variante="sutil" acoes={plano.semGrade ? <Botao tamanho="sm" href="/?tela=grade">Enviar grade</Botao>
        : <Botao tamanho="sm" onClick={() => { void voar().then(() => emitir('ilha-abrir')); }}>Acompanhar</Botao>}>
        <CabecalhoDeCartao inicio={<DataHora dia={dia} mes={`/${mes}`} tom="sutil" />} titulo={titulo}
          legenda={[plano.diaSemana, plano.clima && `${plano.clima.min}° a ${plano.clima.max}°, ${plano.clima.chuva}% de chuva`].filter(Boolean).join(', ')} />
        <Regua plano={plano} />
      </Cartao>
    </div>
  );
}
