/* Ilha do Dia: a pílula que acompanha o dia que a pessoa pediu no chat ("como vai ser meu dia?"): próxima aula,
   hora de sair, tempo livre, fim. Tocar abre a Sua semana naquele dia. Some com o chat, na navegação, na busca e
   nas telas de fluxo. Quando a Sua semana manda o dia para o mapa, o lugar dela é da régua (NoMapa.tsx). */
import {useEffect, useMemo, useState, type CSSProperties} from 'react';
import {CHAVES} from '../../shared/armazem.ts';
import {emitir, ouvir} from '../../shared/eventos.ts';
import {Botao, Texto, Toque} from '../../ui/index.ts';
import {marcado, marcar, type RegistroFaltas} from '../faltas.ts';
import {lerGrade} from '../grade.ts';
import {estadoAgora, type Agora} from '../ilha_agora.ts';
import {irPara, useTela} from '../navegacao.ts';
import {useGuardado} from '../useGuardado.ts';
import {hojeIso, minutoAgora} from './estado.ts';
import {NoMapa} from './NoMapa.tsx';
import {usarAgora, usarDias, usarLugarNoTopo} from './usarIlha.ts';
import './ilha.css';

const SEM_ILHA = /^(pacotinho|boas-vindas|grade|local|avaliar|disciplina)/;

function Pilula({estado, aoAbrir}: {estado: Agora; aoAbrir: () => void}) {
  return (
    <div className="ilha-topo">
      <Toque className="ilha-pilula" rotulo={`Seu dia: ${estado.titulo}. ${estado.detalhe}. Abrir na Sua semana`} onClick={aoAbrir}>
        <i className="ilha-anel" style={{'--p': Math.max(0, Math.min(1, estado.progresso))} as CSSProperties} aria-hidden="true" />
        <div><Texto como="span" tipo="corpo-forte" linhas={1}>{estado.titulo}</Texto><Texto como="span" tipo="legenda" tom="secundario" linhas={1}>{estado.detalhe}</Texto></div>
      </Toque>
      {estado.link && <Botao tipo="secundario" tamanho="sm" icone="badges/onibus" href={estado.link.url} target="_blank" rel="noreferrer">{estado.link.rotulo}</Botao>}
    </div>
  );
}

export function Ilha() {
  const tela = useTela();
  const lugar = usarLugarNoTopo();
  const agora = usarAgora();
  const {pedido, noMapa} = usarDias();
  const [faltas, setFaltas] = useGuardado<RegistroFaltas>(CHAVES.faltas, {});
  const [chat, setChat] = useState(false);
  const [chegando, setChegando] = useState(false);
  useEffect(() => {
    const parar = [ouvir('milton-chat', setChat), ouvir('ilha-chegou', () => { setChegando(true); setTimeout(() => setChegando(false), 900); })];
    return () => { for (const p of parar) p(); };
  }, []);
  const codigos = useMemo(() => Object.fromEntries(lerGrade().filter((a) => a.codigo).map((a) => [a.nome, a.codigo!])), [pedido]);   // eslint-disable-line react-hooks/exhaustive-deps

  if (noMapa && !tela) return <div className="ilha ilha--maquete"><div className="ilha-corpo"><NoMapa plano={noMapa.plano} agora={agora} /></div></div>;
  const plano = pedido?.plano;
  const estado = plano ? estadoAgora(plano, hojeIso(agora), minutoAgora(agora), codigos) : null;
  if (!plano || !estado) return null;
  const perguntar = estado.perguntar && !marcado(faltas, estado.perguntar, plano.data) ? estado.perguntar : null;
  const aoMarcar = (foi: boolean) => { setFaltas(marcar(faltas, perguntar!, plano.data, foi)); navigator.vibrate?.(12); emitir('fcte-acao', 'presenca'); };
  const classes = ['ilha', `ilha--${estado.fase}`, lugar && 'ilha--no-topo', chegando && 'ilha--chegando'].filter(Boolean).join(' ');

  return (
    <div className={classes} data-oculta={chat || SEM_ILHA.test(tela) || undefined} style={lugar ? {'--ilha-topo': `${lugar.topo}px`, '--ilha-esq': `${lugar.esq}px`} as CSSProperties : undefined}>
      <div className="ilha-corpo">
        <Pilula estado={estado} aoAbrir={() => irPara(`grade/semana/${plano.data}`)} />
        {perguntar && (
          <div className="ilha-pergunta" role="group" aria-label={`Foi na aula de ${perguntar.nome}?`}>
            <Texto como="span" tipo="apoio" linhas={1}>{`Foi em ${perguntar.nome}?`}</Texto>
            <Botao tipo="secundario" tamanho="sm" onClick={() => aoMarcar(true)}>Fui</Botao>
            <Botao tipo="secundario" tamanho="sm" onClick={() => aoMarcar(false)}>Faltei</Botao>
          </div>
        )}
      </div>
    </div>
  );
}
