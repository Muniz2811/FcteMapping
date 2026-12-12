/* Perfil 1: quem é você, o pet, as missões, "Sobre você", configurações, acessibilidade e privacidade. */
import {useEffect, useState} from 'react';
import {irPara} from '../../navegacao.ts';
import {fonte} from '../../FonteDeDados.ts';
import {desligarPrototipo} from '../../prototipo.ts';
import {CHAVES} from '../../../shared/armazem.ts';
import {useGuardado} from '../../useGuardado.ts';
import {resumoPerfil, type PerfilRu} from '../Ru.tsx';
import {MODO_DEV} from '../../../shared/modo.ts';
import {MODO_DEMO, desligarDemo, ligarDemo} from '../../demo.ts';
import {avaliacoesLocais} from '../../avaliar.tsx';
import {lerGrade} from '../../grade.ts';
import {CHAVE_CASA, modoDe, type Casa} from '../../casa.ts';
import {contaDisponivel, entrarComGoogle, sair, useConta} from '../../conta.ts';
import {useGuia} from '../../../pets/usarGuia.ts';
import {ErroDeApi, estadoDaIA} from '../../../shared/api.ts';
import {emitir} from '../../../shared/eventos.ts';
import {Aviso, Avatar, Botao, BotaoIcone, Interruptor, Linha, Lista, Secao, Tela, Texto, Topo} from '../../../ui/index.ts';
import {SeuPet} from './SeuPet.tsx';
import {MissoesDaSemana} from './Missoes.tsx';
import {Acessibilidade, Configuracoes} from './Ajustes.tsx';
import {ConexaoSigaa} from './ConexaoSigaa.tsx';
import {Demonstracao} from './Demonstracao.tsx';
import {modoAvancado} from '../../../shared/modo.ts';

const P = fonte.perfil;

/** O link da tela da equipe: só se /api/ia/estado responde (admin, ou a demonstração). */
function useEquipe(): boolean {
  const {usuario} = useConta();
  const [equipe, setEquipe] = useState(false);
  useEffect(() => {
    if (!usuario && !MODO_DEMO) { setEquipe(false); return; }
    let vivo = true;
    estadoDaIA().then(() => { if (vivo) setEquipe(true); }, (e) => { if (vivo && e instanceof ErroDeApi && !e.offline) setEquipe(false); });
    return () => { vivo = false; };
  }, [usuario]);
  return equipe;
}

type Curso = {nome: string; semestre: number; integralizacao?: number; formado?: boolean};

function textoDoCurso(curso: Curso | null, pro: string): string {
  if (!curso) return `Conta seu curso ${pro}`;
  const fase = curso.formado || curso.integralizacao === 100 ? 'formado'
    : `${curso.semestre}º semestre${typeof curso.integralizacao === 'number' ? `, ${curso.integralizacao}% concluído` : ''}`;
  return `${curso.nome.replace('Engenharia', 'Eng.')}, ${fase}`;
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const maiuscula = (s: string) => s.replace(/^./, (c) => c.toUpperCase());

export function PerfilInicio() {
  const g = useGuia();
  const equipe = useEquipe();
  const {usuario, carregando} = useConta();
  const [curso] = useGuardado<Curso | null>(CHAVES.curso, null);
  const [ru] = useGuardado<PerfilRu | null>(CHAVES.ru, null);
  const [casa] = useGuardado<Casa | null>(CHAVE_CASA, null);
  const [interesses] = useGuardado<string[] | null>(CHAVES.interesses, null);
  const [erroLogin, setErroLogin] = useState('');
  const locais = avaliacoesLocais();
  const aulas = lerGrade().length;
  const C = P.contribuicoes;
  const contribuicoes = usuario ? 'O que você avaliou e o que mudou'
    : locais.length ? `${plural(locais.length, 'avaliação guardada', 'avaliações guardadas')} neste celular`
    : C ? `${C.avaliacoes} avaliações, ${C.fotos} fotos, ${C.eventos} eventos` : null;
  const entrar = () => { setErroLogin(''); void entrarComGoogle().catch(() => setErroLogin('Não consegui abrir o login do Google.')); };

  return (
    <Tela topo={
      <Topo titulo={usuario ? `Oi, ${usuario.nome}` : 'Seu perfil'} subtitulo={textoDoCurso(curso, g.pro)}
        inicio={<Avatar tom="acao" tamanho={48} iniciais={usuario?.inicial ?? (contaDisponivel ? undefined : P.inicialSemConta ?? undefined)} icone={usuario || (!contaDisponivel && P.inicialSemConta) ? undefined : 'abas/perfil-inativo'} />}
        direita={<BotaoIcone icone="acoes/editar" rotulo="Editar curso e semestre" tipo="limpo" onClick={() => irPara('grade/curso')} />} />
    }>
      {P.recadoDaSemana && <Aviso milton compacto>{P.recadoDaSemana}</Aviso>}

      <SeuPet />
      <MissoesDaSemana />

      {/* (08/12) Demonstração logo no começo: quem avalia liga e vê o app cheio */}
      <Lista variante="agrupada">
        {equipe && <Linha icone="sistema/grade" titulo="Equipe" texto="O que a IA segurou para revisar e o uso da IA" seta onClick={() => irPara('equipe')} />}
        <Linha rotulo icone="sistema/demo" titulo="Modo demonstração"
          texto={MODO_DEMO ? 'Ligado: estudante fictício, eventos e notas de exemplo' : 'Enche o app com um estudante fictício, eventos e notas de exemplo'}
          direita={<Interruptor ligado={MODO_DEMO} aoMudar={(v) => (v ? ligarDemo('/?tela=perfil') : desligarDemo())} />} />
      </Lista>

      <Secao rotulo="Sobre você">
        <Lista variante="agrupada">
          <Linha icone="sistema/grade" titulo="Aulas e grade" texto={aulas ? `${plural(aulas, 'disciplina', 'disciplinas')} na semana` : 'Me conta suas aulas'} seta onClick={() => irPara('grade/semana')} />
          <ConexaoSigaa />
          <Linha icone="sistema/grade" titulo="Fluxograma do curso" texto="Pré-requisitos, o que já libera e turmas 2026.2" seta onClick={() => irPara('fluxo')} />
          <Linha icone="sistema/faltas" titulo="Contagem de faltas" texto="Quantas ainda cabem em cada disciplina" seta onClick={() => irPara('perfil/faltas')} />
          <Linha icone="badges/ru" titulo="Comida no RU" texto={ru?.feito ? (resumoPerfil(ru) || 'Perfil montado') : 'Me conta como você come'} seta onClick={() => irPara('ru/entrevista')} />
          {(P.ajustesSemServico || MODO_DEMO) && <Linha icone="sistema/interesses" titulo="Interesses"
            texto={maiuscula((interesses || ['Tecnologia', 'Bolsas e editais', 'Esporte']).map((i) => i.toLowerCase()).join(', '))} seta onClick={() => irPara('eventos/interesses')} />}
          <Linha icone="badges/onibus" titulo="Como você chega" texto={casa ? `${modoDe(casa).rotulo} de ${casa.bairro}, ${casa.minutos} min` : 'Para eu dizer a hora de sair de casa'} seta onClick={() => irPara('perfil/casa')} />
          {contribuicoes && <Linha icone="acoes/estrela" titulo="Suas contribuições" texto={contribuicoes} seta onClick={() => irPara('perfil/contribuicoes')} />}
        </Lista>
      </Secao>

      {modoAvancado() && <Demonstracao />}

      <Configuracoes conta={contaDisponivel && (usuario
        ? <Linha icone="sistema/privacidade" titulo={`Conta Google, ${usuario.nome}`} texto="Seu e-mail não aparece pra ninguém" valor="Sair" seta onClick={() => void sair()} />
        : <Linha icone="sistema/privacidade" titulo={carregando ? 'Entrando…' : 'Entrar com Google'} texto="Opcional: só pra avaliar e publicar, e guardar suas preferências" seta onClick={entrar} />)} />

      <Acessibilidade />

      <Secao rotulo="Privacidade">
        <Lista variante="agrupada">
          <Linha icone="sistema/privacidade" titulo={`O que ${g.o} sabe de você`} texto="Ver, editar ou apagar" seta onClick={() => irPara('perfil/sabe')} />
          <Linha icone="sistema/lgpd" titulo="Seus dados e a LGPD" texto="O que guardamos, para quê e como apagar" seta onClick={() => irPara('perfil/privacidade')} />
        </Lista>
      </Secao>

      {MODO_DEV && (
        <Secao rotulo="Desenvolvimento">
          <Lista variante="agrupada">
            <Linha icone="acoes/configuracoes" titulo="Ajustes do mapa" texto="Motor, hora, tempo e botões" seta
              onClick={() => { irPara(''); emitir('mapa-ajustes'); }} />
          </Lista>
        </Secao>
      )}

      {erroLogin && <Aviso tom="perigo" compacto anunciar>{erroLogin}</Aviso>}
      {P.exemplo && (
        <Texto tipo="legenda" alinhar="centro">Modo protótipo: algumas telas usam dados de exemplo. <Botao tipo="texto" tamanho="sm" onClick={desligarPrototipo}>Sair</Botao></Texto>
      )}
    </Tela>
  );
}
