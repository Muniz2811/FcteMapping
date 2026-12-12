/* Para você (Figma 40:1317): filtros, o evento que é a sua cara (o primeiro que bate com seus interesses)
   e os outros, do mais próximo ao mais longe. Publicar cartaz fica no pé quando dá para publicar. */
import {useEffect, useMemo, useState} from 'react';
import {irPara} from '../../navegacao.ts';
import {CHAVES, gravar, ler} from '../../../shared/armazem.ts';
import {useGuardado} from '../../useGuardado.ts';
import {perguntarNaConversa} from '../../../shared/milton.ts';
import {fonte} from '../../FonteDeDados.ts';
import {Acoes, Botao, CaixaMilton, Chip, Chips, DataHora, Estado, Etiqueta, Linha, Lista, Milton, Secao, Tela, Topo} from '../../../ui/index.ts';
import {dataLocal, diaEMes, hojeLocal, hora, inscricaoSigaa, quando, useEventos, type Evento} from './useEventos.ts';

const FILTROS = ['Para você', 'Hoje', 'Semana', 'Editais'] as const;
type Filtro = (typeof FILTROS)[number];

function filtrar(l: Evento[], filtro: Filtro, interesses: string[]): Evento[] {
  const semana = new Date(Date.now() + 7 * 864e5).toISOString();
  if (filtro === 'Hoje') return l.filter((e) => dataLocal(e.inicio) === hojeLocal());
  if (filtro === 'Semana') return l.filter((e) => e.inicio <= semana);
  if (filtro === 'Editais') return l.filter((e) => e.temas.includes('Bolsas e editais'));
  // Para você: primeiro o que bate com os interesses, depois o resto.
  const nota = (e: Evento) => (e.temas.some((t) => interesses.includes(t)) ? 0 : 1);
  return [...l].sort((a, b) => nota(a) - nota(b) || a.inicio.localeCompare(b.inicio));
}

function LinhaDeEvento({e}: {e: Evento}) {
  const {dia, mes} = diaEMes(e.inicio);
  const quandoCurto = e.sigaa?.periodo || (e.sigaa?.semHora ? e.sigaa.turno || 'Dia todo' : hora(e.inicio));
  return (
    <Linha inicio={<DataHora dia={dia} mes={mes} tom="sutil" />} titulo={e.titulo} texto={[quandoCurto, e.local, inscricaoSigaa(e)].filter(Boolean).join(' · ')} seta
      direita={e.sigaa && <Etiqueta tamanho="p">SIGAA</Etiqueta>} onClick={() => irPara(`eventos/${e.id}`)} />
  );
}

export function ListaDeEventos() {
  const {eventos, erro} = useEventos();
  const [interesses] = useGuardado<string[]>(CHAVES.interesses, fonte.eventos.sugestao?.interesses || []);
  const [filtro, setFiltro] = useState<Filtro>('Para você');
  // Fluxos (36:2): os interesses são perguntados na 1ª vez em Eventos, uma vez só.
  useEffect(() => {
    if (interesses.length || ler(CHAVES.eventosPerguntado, false)) return;
    gravar(CHAVES.eventosPerguntado, true);
    irPara('eventos/interesses');
  }, [interesses.length]);

  const lista = useMemo(() => filtrar(eventos || [], filtro, interesses), [eventos, filtro, interesses]);
  const destaque = filtro === 'Para você' && lista[0]?.temas.some((t) => interesses.includes(t)) ? lista[0] : null;
  const resto = destaque ? lista.slice(1) : lista;
  const subtitulo = interesses.length ? `Para você: ${interesses.map((i) => i.toLowerCase()).join(', ')}` : 'Do campus';

  return (
    <Tela topo={<>
      <CaixaMilton topo placeholder="Pergunte dos eventos {ao}…" aoEnviar={perguntarNaConversa} aoFalar={() => irPara('milton/ouvindo')} />
      <Topo titulo="Eventos" subtitulo={subtitulo}
        direita={<Botao tipo="texto" tamanho="sm" onClick={() => irPara('eventos/interesses')}>Interesses</Botao>} />
    </>}
      rodape={fonte.eventos.podePublicar ? <Acoes bloco fixa><Botao bloco icone="acoes/camera" onClick={() => irPara('eventos/cartaz')}>Publicar cartaz</Botao></Acoes> : undefined}>
      <Chips rolar>{FILTROS.map((f) => <Chip key={f} contorno ativo={filtro === f} onClick={() => setFiltro(f)}>{f}</Chip>)}</Chips>

      {erro && <Estado tipo="erro" titulo="Não consegui carregar os eventos" texto="Tenta de novo daqui a pouco." />}
      {!erro && eventos === null && <Estado titulo="Vendo o que tem no campus…" figura={<Milton tamanho={72} humor="pensando" />} />}

      {destaque && (
        <Secao rotulo="Esse é a sua cara">
          <Lista variante="agrupada">
            <Linha milton titulo={destaque.titulo} texto={`${quando(destaque)} · ${destaque.local}`} seta onClick={() => irPara(`eventos/${destaque.id}`)} />
          </Lista>
        </Secao>
      )}
      {resto.length > 0 && (
        <Secao rotulo={destaque ? 'Mais eventos' : 'Próximos'}>
          <Lista variante="agrupada">{resto.map((e) => <LinhaDeEvento key={e.id} e={e} />)}</Lista>
        </Secao>
      )}

      {eventos !== null && !lista.length && (
        <Estado titulo={eventos.length ? 'Nada nesse filtro' : 'Ainda não tem evento publicado'}
          texto="Viu um cartaz no campus? Tira uma foto, confere os dados e publica. Aparece aqui e no mapa pra todo mundo." />
      )}
    </Tela>
  );
}
