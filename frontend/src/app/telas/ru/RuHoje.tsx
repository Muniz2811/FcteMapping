/* Seu RU hoje (Figma 19:1307): o prato montado do seu perfil, a fila, o que a galera diz, o convite da
   entrevista. Cardápio primeiro (28/11): a entrevista
   é um convite, nunca uma tela cheia ao tocar na aba. */
import {NotaComOrigem} from '../../deOndeVeio/NotaComOrigem.tsx';
import {useEffect, useMemo, useState} from 'react';
import {irPara, voltar} from '../../navegacao.ts';
import {CHAVES} from '../../../shared/armazem.ts';
import {useGuardado} from '../../useGuardado.ts';
import {perguntarNaConversa} from '../../../shared/milton.ts';
import {legendaDaNota, useNota} from '../../useNota.ts';
import {PERFIL_PADRAO, ROTULO_REFEICAO, alergenoDe, aplicarManual, descreverPrato, montarPrato, resumoPerfil, type Manual, type PerfilRu} from '../../../ru/perfil.ts';
import {Botao, CaixaMilton, Estado, Linha, Milton, Tela, Topo, textoNota} from '../../../ui/index.ts';
import {diaCurto, itensDe, useCardapio} from './useCardapio.ts';
import {Refeicoes} from './Refeicoes.tsx';
import {CartaoDoPrato} from './CartaoDoPrato.tsx';
import {FilaDoRu} from './FilaDoRu.tsx';
import {MontarPrato} from './MontarPrato.tsx';

const ORDEM_DO_NOME = ['proteina', 'feijao', 'legume', 'salada', 'arroz', 'pao', 'complemento', 'fruta'];
const ARTIGO: Record<string, string> = {desjejum: 'o café', almoco: 'o almoço', jantar: 'o jantar'};

export function RuHoje({inicial = null}: {inicial?: string | null}) {
  const [perfil] = useGuardado<PerfilRu>(CHAVES.ru, PERFIL_PADRAO);
  const [refeicao, setRefeicao] = useState<string | null>(inicial);
  useEffect(() => { if (inicial) setRefeicao(inicial); }, [inicial]);
  const {dados, erro, carregando} = useCardapio(refeicao);
  const itens = useMemo(() => itensDe(dados), [dados]);
  const sugerido = useMemo(() => montarPrato(itens, dados?.refeicao.id === 'desjejum', perfil), [itens, dados?.refeicao.id, perfil]);
  const chaveManual = dados ? `${dados.data}|${dados.refeicao.id}` : '';
  const [manual, setManual] = useGuardado<Manual | null>(CHAVES.pratoManual, null);
  const prato = useMemo(() => aplicarManual(sugerido, itens, manual, chaveManual), [sugerido, itens, manual, chaveManual]);
  const [montando, setMontando] = useState(false);

  const galera = useNota('ru', dados ? `${dados.refeicao.id}-${dados.data}` : '');
  const deHoje = `do ${(ROTULO_REFEICAO[dados?.refeicao.id || ''] || 'RU').toLowerCase()} de hoje`;
  const nomes = ORDEM_DO_NOME.map((gr) => prato.escolha[gr]?.nome).filter(Boolean).slice(0, 3) as string[];
  const titulo = nomes.map((n, i) => (i ? n.toLowerCase() : n).split(/ (ao|à|com|de|e) /)[0]).join(', ').replace(/, ([^,]*)$/, ' e $1');
  const etiquetas = [...new Set(Object.values(prato.escolha).flatMap((i) => i?.tags || []))].filter((t) => !/vegan|vegetar/.test(t)).slice(0, 2);
  const nota = prato.tirados.length
    ? `Tirei ${prato.tirados.map((i) => `${i.nome.split(' ')[0].toLowerCase()} (${alergenoDe(i, perfil) || 'você marcou'})`).join(', ')} do seu prato.`
    : prato.manual ? 'Prato montado por você.'
    : perfil.feito ? 'Montei o prato com o que você me contou.' : 'Me conta como você come que eu monto o prato pra você.';
  const abrirCardapio = () => irPara(`ru/cardapio${refeicao ? `/${refeicao}` : ''}`);

  return (
    <Tela topo={<>
      <CaixaMilton topo placeholder="Pergunte do RU {ao}…" aoEnviar={perguntarNaConversa} aoFalar={() => irPara('milton/ouvindo')} />
      {/* (11/12) aberta pelo "Ver prato" da agenda (ru/<refeição>): volta para a semana */}
      <Topo titulo="Seu RU hoje" aoVoltar={inicial ? () => voltar('grade/semana') : undefined}
        subtitulo={`${dados ? diaCurto(dados) : 'Restaurante Universitário'}${perfil.feito && resumoPerfil(perfil) ? `, ${resumoPerfil(perfil)}` : ''}`}
        direita={<Milton tamanho={48} humor={carregando ? 'pensando' : erro ? 'erro' : 'neutro'} />} />
    </>}>
      <Refeicoes refeicoes={dados?.refeicoes || []} atual={dados?.refeicao.id || refeicao || 'almoco'} aoEscolher={setRefeicao} />

      {erro ? (
        <Estado tipo="erro" titulo={erro} acao={{rotulo: 'Tentar de novo', onClick: () => setRefeicao(refeicao === null ? '' : null)}} />
      ) : (
        <CartaoDoPrato prato={prato} carregando={carregando} titulo={titulo} nota={nota} etiquetas={etiquetas}
          combina={perfil.feito && itens.length > 0 && Object.values(prato.escolha).some(Boolean)}
          notaHoje={galera.resumo ? {texto: textoNota(galera.resumo.nota), total: galera.resumo.total} : null}
          descricao={descreverPrato(prato.grupos, prato.escolha, prato.extras)}
          vazio={itens.length ? null : dados?.cardapio.aviso || 'O RU ainda não publicou esta refeição. Tento de novo mais tarde.'}
          aoAbrir={abrirCardapio} aoMontar={() => setMontando(true)} />
      )}

      {dados && !erro && <FilaDoRu dados={dados} />}

      {/* (11/12) a avaliação sempre à vista: nota, frase da IA e "Avaliar" (folha rápida, foto opcional) no mesmo cartão */}
      {dados && !erro && (
        <NotaComOrigem variante="galera" titulo="O que a galera diz" nota={galera.resumo?.nota ?? null} ia={galera.ia} maxPontos={4}
          legenda={legendaDaNota(galera, deHoje, `Ninguém avaliou ${deHoje.replace(/^do/, 'o')} ainda`)}
          acoes={itens.length > 0 && <Botao bloco onClick={() => irPara(`avaliar/${dados.refeicao.id === 'desjejum' ? 'cafe' : dados.refeicao.id}`)}>{`Avaliar ${ARTIGO[dados.refeicao.id] || 'a refeição'}`}</Botao>} />
      )}

      {itens.length > 0 && !erro && (
        <MontarPrato aberta={montando} aoFechar={() => setMontando(false)} grupos={prato.grupos} itens={itens}
          escolha={prato.escolha} extras={prato.extras} perfil={perfil}
          aoSalvar={(escolha, extras) => setManual({chave: chaveManual, escolha, extras})} aoRestaurar={() => setManual(null)} />
      )}

      {!perfil.feito && (
        <Linha icone="badges/ru" titulo="Monto o prato pra você?" texto="4 perguntas rápidas: objetivo, como você come, alergias e refeições." seta onClick={() => irPara('ru/entrevista')} />
      )}
    </Tela>
  );
}
