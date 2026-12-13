/* Folha inicial do mapa, em duas partes: a meia folha (#inicio-extra) com a aula que vem, a dica do guia e o botão
   principal; e a folha puxada (#inicio-mais) com a semana, o caminho, perguntas e o semestre. Bloco sem dado não
   aparece. Sem grade, quem fala é o recado do guia (telas/mapa). */
import {CHAVES} from '../../../shared/armazem.ts';
import {useEffect, useState} from 'react';
import {carregarObstaculos, type Obstaculo} from '../../../campus/obstaculos.ts';
import {useGuia} from '../../../pets/usarGuia.ts';
import {perguntarNaConversa} from '../../../shared/milton.ts';
import {DIAS, DIAS_LONGOS, dataISO} from '../../../shared/tempo.ts';
import {plural} from '../../../shared/texto.ts';
import {Aviso, Botao, CabecalhoDeCartao, Chip, Chips, DataHora, Esqueleto, Linha, Lista, Secao, SeletorDeDia, Texto} from '../../../ui/index.ts';
import {type AulaGrade} from '../../grade.ts';
import {ComOrigem} from '../../deOndeVeio/DeOndeVeio.tsx';
import {irPara} from '../../navegacao.ts';
import {useGuardado} from '../../useGuardado.ts';
import {montarDica, montarHeroi, montarSemana, montarSemestre, textoCaminho, type Dica, type Heroi, type Ladrilho, type Semana} from './dadosDaFolha.ts';
import './folha.css';

const PERGUNTAS = ['Biblioteca abre até quando?', 'Onde imprimir?', 'Apoio ao estudante'];

/** Muda a cada `ms`: refaz as contas sem recarregar a tela. */
function useBatida(ms: number): number {
  const [n, setN] = useState(0);
  useEffect(() => { const t = setInterval(() => setN((x) => x + 1), ms); return () => clearInterval(t); }, [ms]);
  return n;
}

function Recado({dica, alerta}: {dica: Dica; alerta?: boolean}) {
  const aviso = (
    <Aviso tom={alerta ? 'alerta' : 'ia'} icone={alerta ? 'sistema/acessibilidade' : 'abas/milton-ativo'}>
      {dica.texto}<Texto como="span" tipo="legenda" tom="herdado">{` ${dica.fonte}`}</Texto>
    </Aviso>
  );
  return dica.origem ? <ComOrigem explicacao={dica.origem}>{aviso}</ComOrigem> : aviso;
}

/** Meia folha. `aoMudar`: a folha recolhida mede de novo; `aoTer`: se há aula para mostrar. */
export function FolhaInicial({aoMudar, aoTer}: {aoMudar?: () => void; aoTer?: (tem: boolean) => void}) {
  const [grade] = useGuardado<AulaGrade[]>(CHAVES.grade, []);
  const batida = useBatida(60000);
  const [dia, setDia] = useState<{heroi: Heroi | null; dica: Dica | null} | null>(null);   // null: ainda fazendo a primeira conta
  useEffect(() => {
    let vivo = true;
    // Primeiro a aula sem as contas do mapa, na hora (a folha mostra o resumo enquanto o mapa carrega:
    // campus/entrada.ts); depois a conta completa, com a rota a pé, que espera o mapa montar.
    void montarHeroi(grade, new Date(), true).then((r) => {
      if (vivo && r) setDia((x) => x ?? {heroi: r.heroi, dica: null});
    }).catch(() => null);
    const t = setTimeout(() => void (async () => {
      const h = await montarHeroi(grade, new Date()).catch(() => null);
      const d = await montarDica(Boolean(h && !h.heroi.noite));
      if (vivo) setDia({heroi: h?.heroi ?? null, dica: d || h?.dicaRota || null});
    })(), 600);
    return () => { vivo = false; clearTimeout(t); };
  }, [grade, batida]);
  useEffect(() => { if (dia) { aoTer?.(Boolean(dia.heroi)); aoMudar?.(); } }, [dia]);   // eslint-disable-line react-hooks/exhaustive-deps
  // a primeira conta (sem as rotas do mapa) leva um instante: o esqueleto no formato do cartão da aula
  if (dia === null && grade.length) return <Esqueleto forma="linha" rotulo="Vendo sua próxima aula" />;
  if (!dia?.heroi) return null;
  const {heroi, dica} = dia;
  return (
    <section className="folha-do-dia" aria-label="Seu dia">
      {heroi.rotulo && <Texto tipo="rotulo" tom="secundario">{heroi.rotulo}</Texto>}
      <CabecalhoDeCartao destaque como="h2" inicio={<DataHora hora={heroi.selo} fim={heroi.seloSub} tom={heroi.noite ? 'sutil' : 'destaque'} />} titulo={heroi.titulo}
        legenda={[heroi.sub, heroi.sair?.texto].filter(Boolean).join('. ')} />
      {dica && <Recado dica={dica} />}
      <Botao bloco onClick={heroi.botao.fazer}>{heroi.botao.rotulo}</Botao>
    </section>
  );
}

interface Mais {semana: Semana | null; caminho: Dica | null; semestre: Ladrilho[]}

/** Folha puxada pra cima: o que aparece rolando a folha. */
export function FolhaMais() {
  const g = useGuia();
  const [grade] = useGuardado<AulaGrade[]>(CHAVES.grade, []);
  const batida = useBatida(600000);
  const [mais, setMais] = useState<Mais | null>(null);   // null: ainda montando (esqueleto)
  useEffect(() => {
    let vivo = true;
    const d = new Date();
    void Promise.all([
      montarSemana(grade, d).catch(() => null),
      carregarObstaculos().catch(() => [] as Obstaculo[]),
      montarSemestre(grade, g.nome, d).catch(() => ({faltas: null, pet: null})),
    ]).then(([semana, obs, sem]) => {
      if (!vivo) return;
      const recente = [...obs].sort((x, y) => y.quando.localeCompare(x.quando))[0];
      setMais({semana, caminho: recente ? textoCaminho(recente, dataISO(d)) : null, semestre: [sem.faltas, sem.pet].filter((x): x is Ladrilho => Boolean(x))});
    });
    return () => { vivo = false; };
  }, [grade, batida, g.nome]);
  if (!grade.length) return null;
  if (!mais) return <div className="folha-puxada"><Secao titulo="Sua semana"><Esqueleto linhas={2} rotulo="Montando sua semana" /></Secao></div>;
  const {semana, caminho, semestre} = mais;
  return (
    <div className="folha-puxada">
      {semana && (
        <Secao titulo="Sua semana">
          <SeletorDeDia rotulo="Aulas por dia" valor={semana.hoje} aoMudar={() => irPara('grade/semana')}
            dias={semana.dias.map(({dia, n}) => ({id: dia, curto: DIAS[dia], numero: n, livre: !n, nome: `${DIAS_LONGOS[dia]}: ${plural(n, 'aula', 'aulas')}`}))} />
          {semana.dica && <Recado dica={semana.dica} />}
        </Secao>
      )}
      {caminho && <Secao titulo="No seu caminho"><Recado dica={caminho} alerta /></Secao>}
      <Secao titulo={`Pergunte ${g.ao}`}>
        <Chips>{PERGUNTAS.map((p) => <Chip key={p} ia icone="abas/milton-ativo" onClick={() => perguntarNaConversa(p)}>{p}</Chip>)}</Chips>
      </Secao>
      {semestre.length > 0 && (
        <Secao titulo="Seu semestre">
          <Lista variante="embutida">{semestre.map((l) => <Linha key={l.id} icone={l.icone} titulo={l.titulo} texto={l.sub} seta onClick={l.fazer} />)}</Lista>
        </Secao>
      )}
    </div>
  );
}
