/* "Como vai ser meu dia?" na conversa: um bilhete com a data, quantas aulas, a régua do dia em miniatura, o tempo
   e o dia em ordem (chegar, aulas, vãos com o que dá pra fazer, ir pra casa). (14/12) A conversa não fecha mais
   sozinha: o dia fica aqui; "Ver no mapa" leva à Ilha do Dia (app/ilha) e "Abrir na agenda", ao dia na agenda. */
import {useRef} from 'react';
import {duracao, min, textoDoClima, type PlanoDia} from '../../app/dia.ts';
import {voarParaIlha} from '../../app/ilha/voar.ts';
import {irPara} from '../../app/navegacao.ts';
import {maiuscula, plural} from '../../shared/texto.ts';
import {Acoes, Botao, CabecalhoDeCartao, Cartao, DataHora, Linha, Lista} from '../../ui/index.ts';
import {fechar} from './conversa.ts';

function Regua({plano}: {plano: PlanoDia}) {
  const faixas = plano.blocos.flatMap((b) => (b.tipo === 'aula' || b.tipo === 'buraco' ? [{tipo: b.tipo, ini: min(b.inicio), fim: min(b.fim)}] : []));
  if (!faixas.length) return null;
  const ini = Math.min(...faixas.map((f) => f.ini)) - 30, fim = Math.max(...faixas.map((f) => f.fim)) + 30;
  const pos = (m: number) => ((m - ini) / (fim - ini)) * 100;
  return <div className="chat-regua" aria-hidden="true">{faixas.map((f, i) => <i key={i} className={`chat-faixa--${f.tipo}`} style={{left: `${pos(f.ini)}%`, width: `${pos(f.fim) - pos(f.ini)}%`}} />)}</div>;
}

/** O dia em ordem, como a agenda: chegar, cada aula, o vão com o que dá pra fazer, ir pra casa. */
function OrdemDoDia({plano}: {plano: PlanoDia}) {
  // b.onibus é o link da rota no Google Maps: o texto é como a pessoa vem (Perfil)
  const como = plano.comoVem ? maiuscula(plano.comoVem) : '';
  const linhas = plano.blocos.flatMap((b, i) => {
    if (b.tipo === 'chegada') return [<Linha key={i} icone="badges/onibus" titulo={`${b.hora} chegar ao campus`} texto={[como, b.sairDeCasa && `saia de casa às ${b.sairDeCasa}`].filter(Boolean).join(', ')} />];
    if (b.tipo === 'aula') return [<Linha key={i} icone="badges/aula" titulo={b.nome} texto={`${b.inicio} – ${b.fim}${b.local ? `, ${b.local}` : ''}`} />];
    if (b.tipo === 'buraco') return [<Linha key={i} icone="sistema/grade" titulo={`${b.inicio} – ${b.fim} livre (${duracao(b.minutos)})`} texto={b.sugestoes.slice(0, 2).map((s) => s.titulo).join(' ou ') || undefined} />];
    if (b.tipo === 'saida') return [<Linha key={i} icone="badges/onibus" titulo={`${b.hora} ir pra casa`} texto={[como, b.chegaEmCasa && `chega lá pelas ${b.chegaEmCasa}`].filter(Boolean).join(', ')} />];
    return [];
  });
  return linhas.length ? <Lista variante="trilha" rotulo="O dia em ordem">{linhas}</Lista> : null;
}

export function DiaNoChat({plano}: {plano: PlanoDia}) {
  const raiz = useRef<HTMLDivElement>(null);
  const [, mes, dia] = plano.data.split('-');
  const titulo = plano.semGrade ? 'Sem grade ainda' : !plano.aulas ? 'Dia livre'
    : [plural(plano.aulas, 'aula', 'aulas'), plano.buracos && `${plural(plano.buracos, 'livre', 'livres')} (${duracao(plano.maiorBuraco)})`].filter(Boolean).join(', ');
  return (
    <div ref={raiz}>
      <Cartao variante="sutil" acoes={plano.semGrade ? <Botao tamanho="sm" href="/?tela=grade">Enviar grade</Botao> : <Acoes>
        {plano.aulas > 0 && <Botao tamanho="sm" onClick={() => void voarParaIlha(raiz.current, plano, fechar)}>Ver no mapa</Botao>}
        <Botao tipo="secundario" tamanho="sm" onClick={() => { fechar(); irPara(`grade/semana/${plano.data}`); }}>Abrir na agenda</Botao>
      </Acoes>}>
        <CabecalhoDeCartao inicio={<DataHora dia={dia} mes={`/${mes}`} tom="sutil" />} titulo={titulo}
          legenda={[plano.diaSemana, plano.clima && textoDoClima(plano.clima)].filter(Boolean).join(', ')} />
        <Regua plano={plano} />
        <OrdemDoDia plano={plano} />
      </Cartao>
    </div>
  );
}
