/* Perfil 2 · O que eu sei de você: o que você contou e o que o app aprendeu pelo uso, tudo neste aparelho,
   cada item com "Apagar"; e "Apagar tudo e recomeçar". */
import {useState} from 'react';
import {voltar} from '../../navegacao.ts';
import {plural} from '../../../shared/texto.ts';
import {fonte} from '../../FonteDeDados.ts';
import {CHAVES, gravar, ler, apagarTudo} from '../../../shared/armazem.ts';
import {resumoPerfil, type PerfilRu} from '../../../ru/perfil.ts';
import {lerGrade} from '../../grade.ts';
import {comoVem, type Casa} from '../../casa.ts';
import {type RegistroFaltas} from '../../faltas.ts';
import {apagarPreferenciasDaConta, contaDisponivel} from '../../conta.ts';
import {sairDoSigaa} from '../../../shared/api.ts';
import {Aviso, Botao, Folha, Linha, Lista, Secao, Tela, Texto, Titulo, Topo} from '../../../ui/index.ts';

interface Saber {titulo: string; onde: string; apagar: () => void}


function Grupo({rotulo, itens}: {rotulo: string; itens: Saber[]}) {
  if (!itens.length) return null;
  return (
    <Secao titulo={rotulo}>
      <Lista variante="agrupada">
        {itens.map((s) => (
          <Linha key={s.titulo} titulo={s.titulo} texto={s.onde}
            direita={<Botao tipo="discreto" tamanho="sm" onClick={s.apagar} aria-label={`Apagar: ${s.titulo}`}>Apagar</Botao>} />
        ))}
      </Lista>
    </Secao>
  );
}

export function OQueSei() {
  const [, setTique] = useState(0);
  const atualizar = () => setTique((t) => t + 1);
  const apagarChave = (chave: string) => () => { gravar(chave, null); atualizar(); };
  const [exemplos, setExemplos] = useState(fonte.perfil.aprendidos);
  const [confirmar, setConfirmar] = useState(false);

  // Memória de verdade (10/12): o que o app guardou enquanto você usava. Tudo neste aparelho;
  // é isso (e só isso) que pode entrar no "seu dia" do guia.
  const aprendidos: Saber[] = exemplos.map((a) => ({...a, apagar: () => setExemplos(exemplos.filter((x) => x.titulo !== a.titulo))}));
  const faltas = ler<RegistroFaltas>(CHAVES.faltas, {});
  const nFaltas = Object.values(faltas).reduce((t, r) => t + (r?.faltas?.length || 0), 0);
  const nMarcadas = Object.values(faltas).reduce((t, r) => t + (r?.faltas?.length || 0) + (r?.presencas?.length || 0), 0);
  const casa = ler<Casa | null>(CHAVES.casa, null);
  if (casa?.bairro) aprendidos.push({titulo: `Mora em ${casa.bairro}, vem ${comoVem(casa)} (${casa.minutos} min)`, onde: 'Folha do mapa, a hora de sair de casa', apagar: apagarChave(CHAVES.casa)});
  if (nMarcadas) aprendidos.push({titulo: `${plural(nFaltas, 'falta', 'faltas')} em ${nMarcadas} aulas marcadas`, onde: 'Faltas, conto o ritmo e aviso antes do limite', apagar: apagarChave(CHAVES.faltas)});
  const vou = ler<{id: string; fim: string; titulo?: string}[]>(CHAVES.eventosVouLista, []).filter((e) => new Date(e.fim).getTime() > Date.now());
  if (vou.length) aprendidos.push({titulo: `Vai a: ${vou.map((e) => e.titulo || 'evento').slice(0, 3).join(', ')}`, onde: 'Eventos, te lembro antes de começar', apagar: apagarChave(CHAVES.eventosVouLista)});
  if (ler<unknown>(CHAVES.fluxo, null)) aprendidos.push({titulo: 'Disciplinas já feitas no fluxo', onde: 'Fluxo, uso para sugerir o próximo semestre', apagar: apagarChave(CHAVES.fluxo)});
  if (ler<unknown>(CHAVES.localizacao, null)) aprendidos.push({titulo: 'Você deixou eu usar a localização', onde: 'Mapa, a posição não sai do celular', apagar: apagarChave(CHAVES.localizacao)});
  if (ler<unknown>('fcte-sala-aberta', null)) aprendidos.push({titulo: 'Última sala que você abriu', onde: 'Mapa, para avaliar depois da aula', apagar: apagarChave('fcte-sala-aberta')});

  const curso = ler<{nome: string; semestre: number} | null>(CHAVES.curso, null);
  const ru = ler<PerfilRu | null>(CHAVES.ru, null);
  const interesses = ler<string[] | null>(CHAVES.interesses, null);
  const grade = lerGrade();
  const contou: Saber[] = [];
  if (curso) contou.push({titulo: `${curso.nome.replace('Engenharia', 'Eng.')}, ${curso.semestre}º semestre`, onde: 'No Mapa', apagar: apagarChave(CHAVES.curso)});
  if (ru?.feito) contou.push({titulo: (resumoPerfil(ru) || 'Perfil do RU').replace(/^./, (c) => c.toUpperCase()), onde: 'No RU', apagar: apagarChave(CHAVES.ru)});
  if (grade.length) contou.push({titulo: `Grade: ${plural(grade.length, 'disciplina', 'disciplinas')}`, onde: 'No Mapa', apagar: apagarChave(CHAVES.grade)});
  const banheiro = ler<string | null>(CHAVES.banheiro, null);
  if (banheiro) contou.push({titulo: banheiro === 'qualquer' ? 'Banheiro: tanto faz' : `Usa o banheiro ${banheiro}`, onde: 'No Milton, o banheiro mais perto', apagar: apagarChave(CHAVES.banheiro)});
  if (interesses?.length) contou.push({titulo: interesses.join(', '), onde: 'Em Eventos', apagar: apagarChave(CHAVES.interesses)});

  const recomecar = () => {
    // O pet fica: escolheu, é dele (não vira um jeito de trocar).
    apagarTudo([CHAVES.prototipo, CHAVES.pet]);
    for (const k of Object.values(CHAVES)) if (k !== CHAVES.pet) gravar(k, null);
    void apagarPreferenciasDaConta();
    void sairDoSigaa();      // apaga também o cookie com a senha cifrada do SIGAA
    setExemplos([]);
    setConfirmar(false);
    atualizar();
  };
  const vazio = !contou.length && !aprendidos.length;
  return (
    <Tela topo={<Topo titulo="O que eu sei de você" subtitulo="Tudo fica no seu celular" milton aoVoltar={() => voltar('perfil')} />}
      rodape={vazio ? undefined : <Botao tipo="texto" bloco onClick={() => setConfirmar(true)}>Apagar tudo e recomeçar</Botao>}>
      {vazio && <Aviso milton>Ainda não sei nada de você. O que você me contar aparece aqui, e dá pra apagar quando quiser.</Aviso>}
      <Grupo rotulo="Você me contou" itens={contou} />
      <Grupo rotulo="Aprendi pelo uso" itens={aprendidos} />
      <Folha aberta={confirmar} aoFechar={() => setConfirmar(false)} rotulo="Apagar tudo">
        <Titulo nivel={2}>Apagar tudo?</Titulo>
        <Texto tipo="apoio">Curso, perfil do RU, interesses e o que eu aprendi (menos o seu pet) saem deste aparelho{contaDisponivel ? ' e da sua conta' : ''}. Não dá pra desfazer.</Texto>
        <Botao tipo="perigo" bloco onClick={recomecar}>Apagar tudo</Botao>
        <Botao tipo="discreto" onClick={() => setConfirmar(false)}>Cancelar</Botao>
      </Folha>
    </Tela>
  );
}
