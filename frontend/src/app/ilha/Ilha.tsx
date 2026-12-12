/* Ilha do Dia: a pílula que acompanha o dia (próxima aula, hora de sair, tempo livre, fim). Tocar abre o painel
   com a régua (arrastar toca o dia na maquete do mapa), os blocos do dia e as salas vazias agora.
   Só aparece quando há um dia para acompanhar: depois do "como vai ser meu dia?" no chat, ou sozinha nos dias de
   aula, de 2h30 antes da primeira até 1h30 depois da última. Some com o chat, na navegação, na busca e nas
   telas de fluxo; "Tirar da tela" esconde até o dia seguinte. */
import {useEffect, useMemo, useState, type CSSProperties} from 'react';
import {CHAVES} from '../../shared/armazem.ts';
import {emitir, ouvir} from '../../shared/eventos.ts';
import {maiuscula, plural} from '../../shared/texto.ts';
import {Acoes, Botao, BotaoIcone, CabecalhoDeCartao, Texto, Toque} from '../../ui/index.ts';
import {min, type PlanoDia} from '../dia.ts';
import {marcado, marcar, type RegistroFaltas} from '../faltas.ts';
import {lerGrade} from '../grade.ts';
import {estadoAgora, type Agora} from '../ilha_agora.ts';
import {irPara, telaAtual} from '../navegacao.ts';
import {carregarOferta} from '../salas_livres.ts';
import {useGuardado} from '../useGuardado.ts';
import {BlocosDoDia, SalasAgora, type AulaMarcada} from './Blocos.tsx';
import {dispensar, hojeIso, horaDaRegua, ligarMaquete, minutoAgora} from './estado.ts';
import {Regua, faixasDe} from './Regua.tsx';
import {usarAgora, usarDiaAutomatico, usarFixado, usarLugarNoTopo} from './usarIlha.ts';
import './ilha.css';

const SEM_ILHA = /^(pacotinho|boas-vindas|grade|local|avaliar|disciplina)/;
const resumoDoDia = (p: PlanoDia) => [p.aulas ? plural(p.aulas, 'aula', 'aulas') : 'Sem aulas', p.clima && `${p.clima.min}° a ${p.clima.max}°, ${p.clima.chuva}% de chuva`].filter(Boolean).join(', ');

/** Toca o dia sozinho: a régua anda do começo ao fim em ~14 s. */
function usarTocar(plano: PlanoDia | null, tocando: boolean, de: number | null, aoAndar: (m: number) => void, aoAcabar: () => void) {
  useEffect(() => {
    if (!tocando || !plano) return;
    const f = faixasDe(plano);
    const ini = (f[0]?.ini ?? 480) - 30, fim = (f.at(-1)?.fim ?? 1080) + 30;
    const base = de !== null && de < fim - 10 ? de : ini;
    let quadro = 0, t0 = 0;
    const passo = (t: number) => {
      t0 ||= t;
      const m = base + ((t - t0) / 14000) * (fim - ini);
      if (m >= fim) { aoAndar(fim); aoAcabar(); return; }
      aoAndar(Math.round(m));
      quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [tocando]);   // eslint-disable-line react-hooks/exhaustive-deps
}

function Pilula({estado, aoAbrir}: {estado: Agora; aoAbrir: () => void}) {
  return (
    <div className="ilha-topo">
      <Toque className="ilha-pilula" rotulo={`Seu dia: ${estado.titulo}. ${estado.detalhe}`} aria-expanded={false} onClick={aoAbrir}>
        <i className="ilha-anel" style={{'--p': Math.max(0, Math.min(1, estado.progresso))} as CSSProperties} aria-hidden="true" />
        <div><Texto como="span" tipo="corpo-forte" linhas={1}>{estado.titulo}</Texto><Texto como="span" tipo="legenda" tom="secundario" linhas={1}>{estado.detalhe}</Texto></div>
      </Toque>
      {estado.link && <Botao tipo="secundario" tamanho="sm" icone="badges/onibus" href={estado.link.url} target="_blank" rel="noreferrer">{estado.link.rotulo}</Botao>}
    </div>
  );
}

export function Ilha() {
  const lugar = usarLugarNoTopo();
  const agora = usarAgora();
  const fixado = usarFixado();
  usarDiaAutomatico(fixado, agora);
  const [aberta, setAberta] = useState(false);
  const [maquete, setMaquete] = useState(false);
  const [regua, setRegua] = useState<number | null>(null);
  const [tocando, setTocando] = useState(false);
  const [faltas, setFaltas] = useGuardado<RegistroFaltas>(CHAVES.faltas, {});
  const [periodo, setPeriodo] = useState<[string, string] | null>(null);
  const [chat, setChat] = useState(false);
  const [chegando, setChegando] = useState(false);
  useEffect(() => { void carregarOferta().then((o) => setPeriodo(o?.periodo || null)); }, []);
  useEffect(() => {
    const parar = [ouvir('milton-chat', setChat), ouvir('ilha-abrir', () => setAberta(true)), ouvir('ilha-chegou', () => { setChegando(true); setTimeout(() => setChegando(false), 900); })];
    return () => { for (const p of parar) p(); };
  }, []);

  const plano = fixado?.plano || null;
  const hoje = hojeIso(agora);
  const codigos = useMemo(() => Object.fromEntries(lerGrade().filter((a) => a.codigo).map((a) => [a.nome, a.codigo!])), [fixado]);   // eslint-disable-line react-hooks/exhaustive-deps
  const estado = plano ? estadoAgora(plano, hoje, minutoAgora(agora), codigos) : null;
  const minuto = regua ?? (plano?.data === hoje ? minutoAgora(agora) : min(plano?.blocos.find((b) => b.tipo === 'aula')?.inicio || '08:00') - 30);
  usarTocar(plano, tocando, regua, setRegua, () => setTocando(false));

  // Régua -> maquete (o mapa toca o dia); fechar o painel volta para a hora real.
  useEffect(() => { if (maquete) horaDaRegua(minuto); }, [maquete, minuto]);
  useEffect(() => { ligarMaquete(maquete); }, [maquete]);
  useEffect(() => { if (!fixado) { setMaquete(false); setAberta(false); } }, [fixado]);
  useEffect(() => () => ligarMaquete(false), []);

  if (!plano || !estado) return null;
  const oculta = chat || SEM_ILHA.test(telaAtual());
  const verNoMapa = (ligar: boolean) => { if (ligar && telaAtual()) irPara(''); setMaquete(ligar); };
  const fechar = () => { setAberta(false); setTocando(false); setRegua(null); setMaquete(false); };
  const aoMarcar = (aula: AulaMarcada, foi: boolean) => { setFaltas(marcar(faltas, aula, plano.data, foi)); navigator.vibrate?.(12); emitir('fcte-acao', 'presenca'); };
  const perguntar = estado.perguntar && !marcado(faltas, estado.perguntar, plano.data) ? estado.perguntar : null;
  const [, mes, dia] = plano.data.split('-');
  const classes = ['ilha', `ilha--${estado.fase}`, lugar && 'ilha--no-topo', aberta && 'ilha--aberta', maquete && 'ilha--maquete', chegando && 'ilha--chegando'].filter(Boolean).join(' ');

  return (
    <div className={classes} data-oculta={oculta || undefined} style={lugar ? {'--ilha-topo': `${lugar.topo}px`, '--ilha-esq': `${lugar.esq}px`} as CSSProperties : undefined}>
      <div className="ilha-corpo">
        {aberta ? (
          <div className="ilha-painel" role="dialog" aria-label="Seu dia">
            <CabecalhoDeCartao destaque como="h2" titulo={`${maiuscula(plano.diaSemana)}, ${dia}/${mes}`} legenda={resumoDoDia(plano)} direita={<BotaoIcone icone="acoes/fechar" rotulo="Fechar" onClick={fechar} />} />
            {plano.fala && !maquete && <Texto tom="secundario">{plano.fala}</Texto>}
            {plano.aulas > 0 && <Regua plano={plano} minuto={minuto} tocando={tocando} aoMudar={(m) => { setRegua(m); setTocando(false); verNoMapa(true); }} aoTocar={() => { verNoMapa(true); setTocando(!tocando); }} />}
            <div className="ilha-rolagem">
              <BlocosDoDia plano={plano} escolhas={fixado!.escolhas} faltas={faltas} periodo={periodo} hoje={plano.data === hoje} aoMarcar={aoMarcar} />
              {(plano.data === hoje || regua !== null) && <SalasAgora data={plano.data} minuto={minuto} />}
            </div>
            <Acoes alinhar="espalhar">
              {plano.aulas > 0 && <Botao aria-pressed={maquete} onClick={() => verNoMapa(!maquete)}>{maquete ? 'Sair da maquete' : 'Ver o dia no mapa'}</Botao>}
              <Botao tipo="discreto" onClick={() => { setMaquete(false); dispensar(); }}>Tirar da tela</Botao>
            </Acoes>
          </div>
        ) : (
          <>
            <Pilula estado={estado} aoAbrir={() => setAberta(true)} />
            {perguntar && (
              <div className="ilha-pergunta" role="group" aria-label={`Foi na aula de ${perguntar.nome}?`}>
                <Texto como="span" tipo="apoio" linhas={1}>{`Foi em ${perguntar.nome}?`}</Texto>
                <Botao tipo="secundario" tamanho="sm" onClick={() => aoMarcar(perguntar, true)}>Fui</Botao>
                <Botao tipo="secundario" tamanho="sm" onClick={() => aoMarcar(perguntar, false)}>Faltei</Botao>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
