/* Um item do dia: cada tipo com a sua cor e o seu ícone, e as ações que fazem sentido nele. A sugestão
   espera "Aceitar" ou "Agora não"; a refeição mostra a nota que a galera deu àquele prato naquele dia (o resumo, só no RU). */
import type {ReactElement} from 'react';
import {ComOrigem, LinhaDeOndeVeio} from '../../deOndeVeio/DeOndeVeio.tsx';
import {abrirNoMapa, irPara} from '../../navegacao.ts';
import {VISUAL_DA_SUGESTAO, type ItemAgenda, type TipoSugestao} from '../../agenda.ts';
import {textoAvaliacoes, useNota} from '../../useNota.ts';
import {CHAVES, ler} from '../../../shared/armazem.ts';
import {dataISO, hhmm, minutoDoDia} from '../../../shared/tempo.ts';
import {Botao, CartaoDeAgenda, Etiqueta, Texto, textoNota} from '../../../ui/index.ts';
import type {ItemComOrigem} from './iaDaAgenda.ts';
import type {Resposta} from './useAgendaDoDia.ts';

/** A contagem da disciplina e a falta (ou presença) marcada naquele dia. */
export interface Faltas {texto: string; nivel: string; marcado: 'foi' | 'faltei' | null; marcar: (foi: boolean) => void; desfazer: () => void}

const REFEICAO: Partial<Record<TipoSugestao, string>> = {cafe: 'desjejum', almoco: 'almoco', jantar: 'jantar'};

/** Só a nota: o resumo do que a galera disse fica no RU, ao abrir as avaliações (13/12). */
function NotaDoPrato({alvo}: {alvo: string}) {
  const {resumo} = useNota('ru', alvo);
  if (!resumo) return null;
  return <div><Etiqueta tamanho="p" icone="acoes/estrela-cheia">{`${textoNota(resumo.nota)} (${textoAvaliacoes(resumo.total)})`}</Etiqueta></div>;
}

const ComoChegar = ({lugar}: {lugar?: string}) => (lugar ? <Botao tamanho="sm" onClick={() => abrirNoMapa(`#rota=|${lugar}`)}>Como chegar</Botao> : null);

/** A aula já começou: o botão vira "Faltei"; antes, "Não vou" (desliga em Perfil > Contagem de faltas). */
const jaComecou = (dia: string, ini: number) => dia < dataISO() || (dia === dataISO() && ini <= minutoDoDia());

/** (13/12) Na aula, só "Como chegar" e um botão de falta: "Não vou"/"Faltei", ou desfazer se já registrou. */
function Aula({it, dia, faltas}: {it: ItemAgenda; dia: string; faltas: Faltas | null}) {
  const podeMarcar = faltas && ler(CHAVES.perguntarFaltas, true);
  const faltou = faltas?.marcado === 'faltei';
  // "Não vou": a aula fica riscada no dia (os horários já se refizeram sem ela), com como desfazer
  if (it.faltou && faltas) return <CartaoDeAgenda tom="aula" icone="badges/aula" estado="recusado" quando={hhmm(it.ini)} titulo={it.titulo}
    acoes={<Botao tipo="texto" onClick={faltas.desfazer}>Desfazer falta</Botao>} />;
  return (
    <CartaoDeAgenda tom="aula" icone="badges/aula" quando={periodo(it)} selo="Aula" titulo={it.titulo} texto={it.sub}
      acoes={<>
        <ComoChegar lugar={it.lugar} />
        {podeMarcar && <Botao tipo="secundario" tamanho="sm" onClick={() => (faltou ? faltas.desfazer() : faltas.marcar(false))}>{faltou ? 'Desfazer falta' : jaComecou(dia, it.ini) ? 'Faltei' : 'Não vou'}</Botao>}
      </>}>
      {faltas?.texto && <Texto tipo="apoio" tom={faltas.nivel === 'ok' ? 'secundario' : faltas.nivel === 'atencao' ? 'alerta' : 'perigo'}>{faltas.texto}</Texto>}
    </CartaoDeAgenda>
  );
}

const periodo = (it: ItemAgenda) => `${hhmm(it.ini)}${it.fim ? ` – ${hhmm(it.fim)}` : ''}`;

export interface ItemDaAgendaProps {
  it: ItemComOrigem;
  dia: string;
  resposta?: Resposta;
  responder: (r: Resposta | null) => void;
  /** Só nas aulas. */
  faltas: Faltas | null;
}

export function ItemDaAgenda({it, dia, resposta, responder, faltas}: ItemDaAgendaProps) {
  if (it.tipo === 'aula') return <Aula it={it} dia={dia} faltas={faltas} />;
  if (!it.sugestao) return <CartaoDeAgenda tom="trajeto" icone="badges/onibus" quando={periodo(it)} selo="Trajeto" titulo={it.titulo} texto={it.sub} />;

  const visual = VISUAL_DA_SUGESTAO[it.sugestao];
  const cartao = (c: ReactElement) => (it.origem ? <ComOrigem explicacao={it.origem}>{c}</ComOrigem> : c);
  const desfazer = <Botao tipo="texto" onClick={() => responder(null)}>Desfazer</Botao>;
  if (resposta === 'nao') return cartao(<CartaoDeAgenda {...visual} estado="recusado" quando={hhmm(it.ini)} titulo={it.titulo} acoes={desfazer} />);

  const refeicao = REFEICAO[it.sugestao];
  // o voltar do cardápio volta para cá
  const verPrato = refeicao && <Botao tipo="texto" onClick={() => irPara(`ru/${refeicao}`)}>Ver prato</Botao>;
  return cartao(
    <CartaoDeAgenda {...visual} quando={periodo(it)} titulo={it.titulo} texto={it.sub}
      estado={resposta === 'sim' ? 'marcado' : 'sugerido'} selo={resposta === 'sim' ? 'Combinado' : 'Sugestão'}
      acoes={resposta === 'sim' ? <><ComoChegar lugar={it.lugar} />{verPrato}{desfazer}</> : <>
        <Botao tamanho="sm" onClick={() => responder('sim')}>Aceitar</Botao>
        <Botao tipo="secundario" tamanho="sm" onClick={() => responder('nao')}>Agora não</Botao>
        {verPrato}
      </>}>
      {refeicao && <NotaDoPrato alvo={`${refeicao}-${dia}`} />}
      {it.origem && <LinhaDeOndeVeio explicacao={it.origem} />}
    </CartaoDeAgenda>
  );
}
