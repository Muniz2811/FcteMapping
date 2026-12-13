/* Um item do dia: cada tipo com a sua cor e o seu ícone, e as ações que fazem sentido nele. A sugestão
   espera "Aceitar" ou "Agora não"; a refeição mostra a nota que a galera deu àquele prato naquele dia. */
import {abrirNoMapa, irPara} from '../../navegacao.ts';
import type {ItemAgenda, TipoSugestao} from '../../agenda.ts';
import {textoAvaliacoes, useNota} from '../../useNota.ts';
import {CHAVES, ler} from '../../../shared/armazem.ts';
import {dataISO, hhmm, minutoDoDia} from '../../../shared/tempo.ts';
import {Botao, CartaoDeAgenda, Chip, Chips, Etiqueta, Texto, textoNota, type TomDaAgenda} from '../../../ui/index.ts';
import type {Resposta} from './useAgendaDoDia.ts';

/** A contagem da disciplina e a resposta "Fui / Faltei" daquele dia. */
export interface Faltas {texto: string; nivel: string; marcado: 'foi' | 'faltei' | null; marcar: (foi: boolean) => void}

const VISUAL: Record<TipoSugestao, {tom: TomDaAgenda; icone: string}> = {
  cafe: {tom: 'ru', icone: 'ru/cafe'}, almoco: {tom: 'ru', icone: 'ru/almoco'}, jantar: {tom: 'ru', icone: 'ru/jantar'},
  evento: {tom: 'evento', icone: 'badges/evento'}, estudo: {tom: 'estudo', icone: 'grade/documento'},
};
const REFEICAO: Partial<Record<TipoSugestao, string>> = {cafe: 'desjejum', almoco: 'almoco', jantar: 'jantar'};

function NotaDoPrato({alvo}: {alvo: string}) {
  const {resumo, ia} = useNota('ru', alvo);
  if (!resumo && !ia?.frase) return null;
  return (
    <>
      {resumo && <div><Etiqueta tamanho="p" icone="acoes/estrela-cheia">{`${textoNota(resumo.nota)} (${textoAvaliacoes(resumo.total)})`}</Etiqueta></div>}
      {ia?.frase && <Texto tipo="apoio">{ia.frase}</Texto>}
    </>
  );
}

const ComoChegar = ({lugar, tipo}: {lugar?: string; tipo?: 'secundario'}) => (lugar ? <Botao tipo={tipo} tamanho="sm" onClick={() => abrirNoMapa(`#rota=|${lugar}`)}>Como chegar</Botao> : null);

/** A aula já acabou: dá para dizer se a pessoa foi (desliga em Perfil > Contagem de faltas). */
const jaAcabou = (dia: string, fim = 0) => dia < dataISO() || (dia === dataISO() && fim <= minutoDoDia());

function Aula({it, dia, faltas, codigo, corrigir}: {it: ItemAgenda; dia: string; faltas: Faltas | null; codigo?: string; corrigir: () => void}) {
  return (
    <CartaoDeAgenda tom="aula" icone="badges/aula" quando={periodo(it)} selo="Aula" titulo={it.titulo} texto={it.sub}
      acoes={<>
        <ComoChegar lugar={it.lugar} />
        <Botao tipo="texto" onClick={corrigir}>Corrigir</Botao>
        {codigo && <Botao tipo="texto" onClick={() => irPara(`disciplina/${codigo}`)}>Avaliações</Botao>}
      </>}>
      {faltas?.texto && <Texto tipo="apoio" tom={faltas.nivel === 'ok' ? 'secundario' : faltas.nivel === 'atencao' ? 'alerta' : 'perigo'}>{faltas.texto}</Texto>}
      {faltas && jaAcabou(dia, it.fim) && ler(CHAVES.perguntarFaltas, true) && (
        <Chips>{(['foi', 'faltei'] as const).map((r) => <Chip key={r} contorno ativo={faltas.marcado === r} onClick={() => faltas.marcar(r === 'foi')}>{r === 'foi' ? 'Fui' : 'Faltei'}</Chip>)}</Chips>
      )}
    </CartaoDeAgenda>
  );
}

const periodo = (it: ItemAgenda) => `${hhmm(it.ini)}${it.fim ? ` – ${hhmm(it.fim)}` : ''}`;

export interface ItemDaAgendaProps {
  it: ItemAgenda;
  dia: string;
  resposta?: Resposta;
  responder: (r: Resposta | null) => void;
  /** Só nas aulas. */
  faltas: Faltas | null;
  codigo?: string;
  corrigir: () => void;
}

export function ItemDaAgenda({it, dia, resposta, responder, faltas, codigo, corrigir}: ItemDaAgendaProps) {
  if (it.tipo === 'aula') return <Aula it={it} dia={dia} faltas={faltas} codigo={codigo} corrigir={corrigir} />;
  if (!it.sugestao) return <CartaoDeAgenda tom="trajeto" icone="badges/onibus" quando={periodo(it)} selo="Trajeto" titulo={it.titulo} texto={it.sub} />;

  const visual = VISUAL[it.sugestao];
  const desfazer = <Botao tipo="texto" onClick={() => responder(null)}>Desfazer</Botao>;
  if (resposta === 'nao') return <CartaoDeAgenda {...visual} estado="recusado" quando={hhmm(it.ini)} titulo={it.titulo} acoes={desfazer} />;

  const refeicao = REFEICAO[it.sugestao];
  // o voltar do cardápio volta para cá
  const verPrato = refeicao && <Botao tipo="texto" onClick={() => irPara(`ru/${refeicao}`)}>Ver prato</Botao>;
  return (
    <CartaoDeAgenda {...visual} quando={periodo(it)} titulo={it.titulo} texto={it.sub}
      estado={resposta === 'sim' ? 'marcado' : 'sugerido'} selo={resposta === 'sim' ? 'Combinado' : 'Sugestão'}
      acoes={resposta === 'sim' ? <><ComoChegar lugar={it.lugar} tipo="secundario" />{verPrato}{desfazer}</> : <>
        <Botao tamanho="sm" onClick={() => responder('sim')}>Aceitar</Botao>
        <Botao tipo="secundario" tamanho="sm" onClick={() => responder('nao')}>Agora não</Botao>
        {verPrato}
      </>}>
      {refeicao && <NotaDoPrato alvo={`${refeicao}-${dia}`} />}
    </CartaoDeAgenda>
  );
}
