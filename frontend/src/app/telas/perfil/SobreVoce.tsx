/* Perfil > Sobre você: aulas, SIGAA, fluxo, faltas, RU, interesses, como você chega e contribuições. */
import {irPara, voltar} from '../../navegacao.ts';
import {fonte} from '../../FonteDeDados.ts';
import {CHAVES} from '../../../shared/armazem.ts';
import {useGuardado} from '../../useGuardado.ts';
import {resumoPerfil, type PerfilRu} from '../../../ru/perfil.ts';
import {MODO_DEMO} from '../../demo.ts';
import {avaliacoesLocais} from '../../useEnviarAvaliacao.tsx';
import {lerGrade} from '../../grade.ts';
import {modoDe, type Casa} from '../../casa.ts';
import {useConta} from '../../conta.ts';
import {CabecalhoDeCartao, Cartao, Linha, Lista, Segmentado, Tela, Topo} from '../../../ui/index.ts';
import {OPCOES_DE_BANHEIRO, type Banheiro} from '../../../shared/banheiro.ts';
import {ConexaoSigaa} from './ConexaoSigaa.tsx';
import {plural} from '../../../shared/texto.ts';

const P = fonte.perfil;
const maiuscula = (s: string) => s.replace(/^./, (c) => c.toUpperCase());

export function SobreVoce() {
  const {usuario} = useConta();
  const [ru] = useGuardado<PerfilRu | null>(CHAVES.ru, null);
  const [casa] = useGuardado<Casa | null>(CHAVES.casa, null);
  const [interesses] = useGuardado<string[] | null>(CHAVES.interesses, null);
  const [banheiro, setBanheiro] = useGuardado<Banheiro | null>(CHAVES.banheiro, null);
  const locais = avaliacoesLocais();
  const aulas = lerGrade().length;
  const C = P.contribuicoes;
  const contribuicoes = usuario ? 'O que você avaliou e o que mudou'
    : locais.length ? `${plural(locais.length, 'avaliação guardada', 'avaliações guardadas')} neste celular`
    : C ? `${C.avaliacoes} avaliações, ${C.fotos} fotos, ${C.eventos} eventos` : null;
  return (
    <Tela topo={<Topo titulo="Sobre você" subtitulo="O que eu uso para te ajudar no campus" aoVoltar={() => voltar('perfil')} />}>
      <Lista variante="agrupada">
        <Linha icone="sistema/grade" titulo="Aulas e grade" texto={aulas ? `${plural(aulas, 'disciplina', 'disciplinas')} na semana` : 'Me conta suas aulas'} seta onClick={() => irPara('grade/semana')} />
        <ConexaoSigaa />
        <Linha icone="sistema/grade" titulo="Fluxograma do curso" texto="Pré-requisitos, o que já libera e turmas 2026.2" seta onClick={() => irPara('fluxo')} />
        <Linha icone="sistema/faltas" titulo="Contagem de faltas" texto="Quantas ainda cabem em cada disciplina" seta onClick={() => irPara('perfil/faltas')} />
      </Lista>
      <Lista variante="agrupada">
        <Linha icone="badges/ru" titulo="Comida no RU" texto={ru?.feito ? (resumoPerfil(ru) || 'Perfil montado') : 'Me conta como você come'} seta onClick={() => irPara('ru/entrevista')} />
        {(P.ajustesSemServico || MODO_DEMO) && <Linha icone="sistema/interesses" titulo="Interesses"
          texto={maiuscula((interesses || ['Tecnologia', 'Bolsas e editais', 'Esporte']).map((i) => i.toLowerCase()).join(', '))} seta onClick={() => irPara('eventos/interesses')} />}
        <Linha icone="badges/onibus" titulo="Como você chega" texto={casa ? `${modoDe(casa).rotulo} de ${casa.bairro}, ${casa.minutos} min` : 'Para eu dizer a hora de sair de casa'} seta onClick={() => irPara('perfil/casa')} />
        {contribuicoes && <Linha icone="acoes/estrela" titulo="Suas contribuições" texto={contribuicoes} seta onClick={() => irPara('perfil/contribuicoes')} />}
      </Lista>
      <Cartao cabecalho={<CabecalhoDeCartao titulo="Banheiro que você usa" legenda={banheiro ? 'O Milton recomenda o mais perto deste tipo' : 'O Milton pergunta no primeiro pedido'} />}>
        <Segmentado rotulo="Banheiro que você usa" valor={banheiro || ('' as Banheiro)} aoMudar={setBanheiro} opcoes={OPCOES_DE_BANHEIRO} />
      </Cartao>
    </Tela>
  );
}
