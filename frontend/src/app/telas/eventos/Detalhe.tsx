/* Detalhe do evento (Figma 40:1514): capa (o cartaz ou o tema), quando e onde, o que a galera disse
   depois e as ações no pé. Evento do SIGAA tem os links da inscrição; evento de aluno pode ser denunciado. */
import {useState} from 'react';
import {abrirNoMapa, irPara, voltar} from '../../navegacao.ts';
import {CHAVES} from '../../../shared/armazem.ts';
import {useGuardado} from '../../useGuardado.ts';
import {NotaGalera} from '../NotaGalera.tsx';
import {denunciarEvento, entrarEFazer, useConta} from '../../conta.ts';
import {EntrarGoogle} from '../../EntrarGoogle.tsx';
import {Acoes, Botao, Chip, Chips, Estado, Folha, Icone, Imagem, Linha, Lista, Milton, Secao, Tela, Texto, Topo, TelaDeDetalhe} from '../../../ui/index.ts';
import {ddmm, iconeDoTema, lembrarIda, lembrarNome, quando, useEventos, type Evento} from './useEventos.ts';

const MOTIVOS = ['Ofensivo', 'Data ou local errado', 'Não é do campus', 'Spam'];

function Informacoes({e}: {e: Evento}) {
  const s = e.sigaa;
  const linhas: [string, string][] = s
    ? [
        ['Quando', s.periodo ? `${s.periodo}${s.turno ? `, ${s.turno.toLowerCase()}` : ''}` : quando(e)],
        ['Onde', e.local],
        ...(s.tipo ? [['Tipo', `${s.tipo}${s.carga_horaria ? `, ${s.carga_horaria}h` : ''}`] as [string, string]] : []),
        ...(s.inscricao_fim ? [['Inscrição', `até ${ddmm(s.inscricao_fim)}`] as [string, string]] : []),
        ...(s.vagas_restantes != null ? [['Vagas', `${s.vagas_restantes} de ${s.vagas ?? '?'} restantes`] as [string, string]] : []),
      ]
    : [['Quando', quando(e)], ['Onde', e.local], ...(e.temas.length ? [['Temas', e.temas.join(', ')] as [string, string]] : [])];
  return (
    <Lista variante="agrupada">
      {linhas.map(([rotulo, valor]) => <Linha key={rotulo} titulo={valor} texto={rotulo} />)}
      {s && <Linha titulo="Inscrever-se no SIGAA" texto="Abre o site da UnB" href={s.url_inscricao} novaAba seta />}
      {s && <Linha titulo="Ver no SIGAA" texto="Página do evento" href={s.url} novaAba seta />}
      {!s && e.inscricao_url && <Linha titulo="Abrir o link de inscrição" texto="Inscrição" href={e.inscricao_url} novaAba seta />}
    </Lista>
  );
}

function Denunciar({e, aberta, aoFechar}: {e: Evento; aberta: boolean; aoFechar: () => void}) {
  const {usuario} = useConta();
  const [motivo, setMotivo] = useState('');
  const [etapa, setEtapa] = useState<'perguntar' | 'login' | 'feito'>('perguntar');
  const fechar = () => { setEtapa('perguntar'); aoFechar(); };
  const enviar = async () => {
    if (!usuario) { setEtapa('login'); return; }
    try { await denunciarEvento(e.id, motivo); } catch { /* conta como feita: a pessoa não precisa tentar de novo */ }
    setEtapa('feito');
  };
  return (
    <>
      <Folha aberta={aberta && etapa !== 'login'} aoFechar={fechar} rotulo="Denunciar evento"
        titulo={etapa === 'feito' ? 'Obrigado' : 'O que tem de errado?'}
        texto={etapa === 'feito' ? 'Com 3 denúncias o evento sai do ar até alguém conferir.' : 'Escolha um motivo.'}>
        {etapa === 'feito'
          ? <Acoes bloco><Botao bloco onClick={fechar}>Fechar</Botao></Acoes>
          : <>
              <Chips>{MOTIVOS.map((m) => <Chip key={m} contorno ativo={motivo === m} onClick={() => setMotivo(m)}>{m}</Chip>)}</Chips>
              <Acoes bloco><Botao bloco disabled={!motivo} onClick={() => void enviar()}>Denunciar</Botao></Acoes>
            </>}
      </Folha>
      <EntrarGoogle aberta={aberta && etapa === 'login'} aoFechar={fechar}
        aoEntrar={() => void entrarEFazer({tipo: 'denuncia', evento_id: e.id, motivo, depois: `eventos/${e.id}`})} />
    </>
  );
}

export function Detalhe({id}: {id: string}) {
  const {eventos, erro} = useEventos();
  const e = eventos?.find((x) => x.id === id);
  const [vou, setVou] = useGuardado<string[]>(CHAVES.eventosVou, []);
  const [denunciando, setDenunciando] = useState(false);
  const sairDaqui = () => voltar('eventos');

  if (!e) {
    return (
      <Tela topo={<Topo titulo="Evento" aoVoltar={sairDaqui} />}>
        <Estado tipo={eventos || erro ? 'erro' : 'vazio'} figura={eventos || erro ? undefined : <Milton tamanho={72} humor="pensando" />}
          titulo={eventos ? 'Esse evento saiu do ar ou já passou' : erro ? 'Não consegui carregar o evento' : 'Carregando…'} />
      </Tela>
    );
  }
  const indo = vou.includes(e.id);
  const temas = e.sigaa?.area ? [e.sigaa.area] : e.temas;
  // "Quero ir" vale também para os do SIGAA: é o que faz o guia perguntar depois como foi (app/gatilhos.ts)
  const acoes = <>
    <Botao bloco aria-pressed={indo} iconeDepois={indo ? 'acoes/check' : undefined}
      onClick={() => { setVou(indo ? vou.filter((x) => x !== e.id) : [...vou, e.id]); lembrarIda(e, !indo); }}>{indo ? 'Vou' : 'Quero ir'}</Botao>
    <Botao bloco tipo="secundario" icone="acoes/a-pe" onClick={() => abrirNoMapa(`#rota=|q:${encodeURIComponent(e.local)}`)}>Ver no mapa</Botao>
  </>;

  return (
    <TelaDeDetalhe titulo={e.titulo} aoVoltar={sairDaqui} acoes={acoes}
      capa={<Imagem src={e.cartaz} alt={`Cartaz: ${e.titulo}`} proporcao="16/9" cantos="cartao" vazio={<Icone nome={iconeDoTema(temas)} tamanho={72} />} />}>
      <Informacoes e={e} />
      {e.sigaa?.resumo && <Secao rotulo="Sobre"><Texto tipo="apoio">{e.sigaa.resumo}</Texto></Secao>}
      {/* (11/12) as avaliações de depois do evento; quem marcou "Vou" avalia quando ele começou */}
      <NotaGalera alvo="evento" id={e.id} de="deste evento"
        acao={indo && new Date(e.inicio).getTime() < Date.now()
          ? {rotulo: 'Avaliar o evento', onClick: () => { lembrarNome(e); irPara(`avaliar/evento/${e.id}`); }}
          : undefined} />
      {e.sigaa
        ? <Texto tipo="legenda">Fonte: SIGAA UnB · Extensão, inscrições abertas no campus Gama</Texto>
        : <Acoes alinhar="espalhar">
            <Texto tipo="legenda" como="span">Publicado por um aluno · conferido por quem publicou</Texto>
            <Botao tipo="texto" tamanho="sm" onClick={() => setDenunciando(true)}>Denunciar</Botao>
          </Acoes>}
      {!e.sigaa && <Denunciar e={e} aberta={denunciando} aoFechar={() => setDenunciando(false)} />}
    </TelaDeDetalhe>
  );
}
