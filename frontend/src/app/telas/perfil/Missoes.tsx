/* Missões da semana (missoes.ts): ações reais do app, contadas só neste aparelho. No Perfil é um cartão só:
   o placar da semana e as 2 mais perto de acabar, cada uma com a sua barra; "Ver todas" abre a subtela. */
import {CHAVES} from '../../../shared/armazem.ts';
import {useGuardado} from '../../useGuardado.ts';
import {irPara, voltar} from '../../navegacao.ts';
import {progresso, VAZIO, type EstadoMissoes} from '../../missoes.ts';
import {CHAVE_MISSOES} from '../../missoes_uso.ts';
import {petPorId, type PetId} from '../../../pets/index.ts';
import {Botao, CabecalhoDeCartao, Cartao, Etiqueta, Linha, Lista, Tela, Texto, Topo} from '../../../ui/index.ts';

function useMissoes() {
  const [id] = useGuardado<PetId | null>(CHAVES.pet, null);
  const [estado] = useGuardado<EstadoMissoes>(CHAVE_MISSOES, VAZIO);
  const lista = progresso(estado, new Date().toLocaleDateString('sv-SE'));
  return {temPet: !!petPorId(id), lista, feitas: lista.filter((m) => m.cumprida).length};
}

type Missao = ReturnType<typeof progresso>[number];

function LinhaDeMissao({m}: {m: Missao}) {
  return (
    <Linha titulo={m.titulo} texto={m.cumprida ? undefined : `${m.feito} de ${m.meta}`}
      progresso={m.cumprida ? undefined : m.feito / m.meta}
      direita={m.cumprida ? <Etiqueta tom="sucesso" tamanho="p" icone="acoes/check">Feita</Etiqueta> : <Etiqueta tamanho="p">+{m.xp} XP</Etiqueta>} />
  );
}

const placar = (feitas: number, total: number) => <Etiqueta tom={feitas === total ? 'sucesso' : 'sutil'} tamanho="p">{feitas} de {total}</Etiqueta>;

export function MissoesDaSemana() {
  const {temPet, lista, feitas} = useMissoes();
  if (!temPet) return null;
  const proximas = lista.filter((m) => !m.cumprida).sort((a, b) => b.feito / b.meta - a.feito / a.meta).slice(0, 2);
  return (
    <Cartao cabecalho={<CabecalhoDeCartao titulo="Missões da semana" legenda="Zera toda segunda" direita={placar(feitas, lista.length)} />}
      acoes={<Botao tipo="texto" tamanho="sm" onClick={() => irPara('perfil/missoes')}>Ver todas</Botao>}>
      {proximas.length
        ? <Lista variante="embutida">{proximas.map((m) => <LinhaDeMissao key={m.id} m={m} />)}</Lista>
        : <Texto tipo="apoio">Todas feitas nesta semana. Segunda tem mais.</Texto>}
    </Cartao>
  );
}

export function TelaDeMissoes() {
  const {lista, feitas} = useMissoes();
  return (
    <Tela topo={<Topo titulo="Missões da semana" subtitulo={`${feitas} de ${lista.length} feitas`} aoVoltar={() => voltar('perfil')} />}>
      <Lista variante="agrupada">{lista.map((m) => <LinhaDeMissao key={m.id} m={m} />)}</Lista>
      <Texto tipo="legenda">Zera toda segunda. Sem ranking: o progresso é só seu e fica neste celular.</Texto>
    </Tela>
  );
}
