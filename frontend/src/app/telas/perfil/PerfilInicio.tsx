/* Perfil 1: quem é você, o pet e as missões; o resto são quatro entradas que abrem a sua subtela, como nos
   ajustes do celular (Sobre você, Configurações, Acessibilidade, Privacidade e dados), cada uma com o resumo
   do que está valendo. */
import {useEffect, useState} from 'react';
import {irPara} from '../../navegacao.ts';
import {fonte} from '../../FonteDeDados.ts';
import {desligarPrototipo} from '../../prototipo.ts';
import {CHAVES} from '../../../shared/armazem.ts';
import {useGuardado} from '../../useGuardado.ts';
import {MODO_DEMO, desligarDemo, ligarDemo} from '../../demo.ts';
import {lerGrade} from '../../grade.ts';
import {plural} from '../../../shared/texto.ts';
import {contaDisponivel, entrarComGoogle, sair, useConta} from '../../conta.ts';
import {useGuia} from '../../../pets/usarGuia.ts';
import {ErroDeApi, estadoDaIA} from '../../../shared/api.ts';
import {Aviso, Avatar, Botao, BotaoIcone, Interruptor, Linha, Lista, Tela, Texto, Topo} from '../../../ui/index.ts';
import {SeuPet} from './SeuPet.tsx';
import {MissoesDaSemana} from './Missoes.tsx';
import {resumoDeAcessibilidade} from './Ajustes.tsx';
import {nomeDoTema, useTema} from '../../useTema.ts';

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


/** Resumo de "Sobre você": o que já está contado, ou o convite. */
function resumoSobreVoce(aulas: number, ru: boolean): string {
  const partes = [aulas && plural(aulas, 'disciplina', 'disciplinas'), ru && 'RU'].filter(Boolean);
  return partes.length ? `${partes.join(', ')}, como você chega e mais` : 'Aulas, faltas, RU e como você chega';
}

export function PerfilInicio() {
  const g = useGuia();
  const equipe = useEquipe();
  const {usuario, carregando} = useConta();
  const [curso] = useGuardado<Curso | null>(CHAVES.curso, null);
  const [ru] = useGuardado<{feito?: boolean} | null>(CHAVES.ru, null);
  const [tema] = useTema();
  const [erroLogin, setErroLogin] = useState('');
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

      <Lista variante="agrupada">
        <Linha icone="sistema/grade" titulo="Sobre você" texto={resumoSobreVoce(lerGrade().length, !!ru?.feito)} seta onClick={() => irPara('perfil/sobre')} />
        <Linha icone="sistema/configuracoes" titulo="Configurações" texto={`Tema ${nomeDoTema(tema).toLowerCase()}, voz e modo leve`} seta onClick={() => irPara('perfil/ajustes')} />
        <Linha icone="sistema/acessibilidade" titulo="Acessibilidade" texto={resumoDeAcessibilidade()} seta onClick={() => irPara('perfil/acessibilidade')} />
        <Linha icone="sistema/privacidade" titulo="Privacidade e dados" texto={`O que ${g.o} sabe de você e a LGPD`} seta onClick={() => irPara('perfil/dados')} />
      </Lista>

      <Lista variante="agrupada">
        {contaDisponivel && (usuario
          ? <Linha icone="sistema/privacidade" titulo={`Conta Google, ${usuario.nome}`} texto="Seu e-mail não aparece pra ninguém" valor="Sair" seta onClick={() => void sair()} />
          : <Linha icone="sistema/privacidade" titulo={carregando ? 'Entrando…' : 'Entrar com Google'} texto="Opcional: só pra avaliar e publicar" seta onClick={entrar} />)}
        {/* (08/12) Demonstração à vista: quem avalia liga e vê o app cheio */}
        <Linha rotulo icone="sistema/demo" titulo="Modo demonstração"
          texto={MODO_DEMO ? 'Ligado: estudante fictício e dados de exemplo' : 'Enche o app com um estudante fictício'}
          direita={<Interruptor ligado={MODO_DEMO} aoMudar={(v) => (v ? ligarDemo('/?tela=perfil') : desligarDemo())} />} />
        {/* (13/12) A apresentação do Grupo 04 (apresentacao.html), com o app ao vivo dentro do celular. */}
        <Linha icone="acoes/passo-a-passo" titulo="Apresentação do projeto" texto="Os slides do Grupo 04, com o app ao vivo" seta href="/apresentacao.html" />
        {equipe && <Linha icone="sistema/grade" titulo="Equipe" texto="O que a IA segurou para revisar e o uso da IA" seta onClick={() => irPara('equipe')} />}
      </Lista>

      {erroLogin && <Aviso tom="perigo" compacto anunciar>{erroLogin}</Aviso>}
      {P.exemplo && (
        <Texto tipo="legenda" alinhar="centro">Modo protótipo: algumas telas usam dados de exemplo. <Botao tipo="texto" tamanho="sm" onClick={desligarPrototipo}>Sair</Botao></Texto>
      )}
    </Tela>
  );
}
