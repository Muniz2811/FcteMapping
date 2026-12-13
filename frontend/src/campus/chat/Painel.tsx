/* O painel da conversa: topo, mensagens e a caixa de pergunta. "Ver no mapa" e as citações do mapa só trocam o #
   da URL: o mapa (mapa3d/navegar.ts) abre o lugar sem recarregar; no celular, onde o painel cobre o mapa, ele fecha. */
import {Fragment, useCallback, useEffect, useRef, useState, type MouseEvent} from 'react';
import {fixarDia, lerIlha} from '../../app/ilha/estado.ts';
import {abrirNoMapa} from '../../app/navegacao.ts';
import {useGuia} from '../../pets/usarGuia.ts';
import {emitir} from '../../shared/eventos.ts';
import {AreaDeTexto, BotaoIcone, Botao, Topo} from '../../ui/index.ts';
import {falaDoDia} from '../dia_chat.ts';
import {useLoja} from '../loja.ts';
import {limparOrigemNavegacaoChat} from '../navegacao_chat.ts';
import {Abertura} from './Abertura.tsx';
import {carregar, consultar, pedeCartaz, pedeSalaLivre, respostaDasSalas, respostaDoCartaz, respostaDoDia, salvar} from './consultar.ts';
import {pedeProximoSemestre, respostaDoProximoSemestre} from './proximoSemestre.ts';
import {estado, fechar, humor, ponte} from './conversa.ts';
import {pedeAProximaAula, respostaDaAula} from './respostas_aula.ts';
import {respostaLocal} from './respostas_locais.ts';
import {Pensando, Pergunta, RespostaDoGuia} from './Mensagens.tsx';
import type {Resposta, Turno} from './tipos.ts';

const STATUS: Record<string, string> = {thinking: 'pensando…', offline: 'sem internet', comemorando: 'chegamos!'};

/** A lista de turnos (guardada na sessão) e como perguntar. */
function useConversa(aoResponder: (longa: boolean) => void) {
  const [turnos, setTurnos] = useState<Turno[]>(carregar);
  const [pendente, setPendente] = useState<string | null>(null);
  const ultimos = useRef(turnos);
  const ocupado = useRef(false);
  const mudar = useCallback((novos: Turno[]) => { ultimos.current = novos; salvar(novos); setTurnos(novos); }, []);

  const perguntar = useCallback(async (bruto: string) => {
    const pergunta = bruto.trim();
    if (!pergunta || ocupado.current) return;
    const juntar = (resposta: Resposta) => mudar([...ultimos.current, {pergunta, resposta}]);
    // "Tirei foto de um cartaz": abre a câmera do cartaz em vez de mandar para a IA
    if (pedeCartaz(pergunta)) { juntar(respostaDoCartaz()); fechar(); emitir('fcte-ir', 'eventos/cartaz'); return; }
    ocupado.current = true;
    setPendente(pergunta);
    humor('thinking');
    aoResponder(false);
    // grade de hoje, faltas, eventos, fluxo e fila do RU o app responde sozinho (respostas_locais.ts)
    const doDia = pedeProximoSemestre(pergunta) ? respostaDoProximoSemestre() : pedeAProximaAula(pergunta) ? respostaDaAula()
      : (respostaLocal(pergunta) ?? respostaDoDia(pergunta));
    const resposta = await (doDia ?? (pedeSalaLivre(pergunta) ? respostaDasSalas() : consultar(pergunta, ultimos.current)));
    const plano = resposta.partes?.[0]?.dia;
    humor(resposta.offline ? 'offline' : resposta.erro ? 'confuso' : resposta.milton?.humor || 'happy');
    juntar(resposta);
    // "Onde fica a I10?": um lugar só já abre na tela (no mapa, com a ficha da sala); dois ou mais, a pessoa escolhe
    const lugar = lugarUnico(resposta);
    if (lugar) setTimeout(() => abrirLugar(lugar), 900);
    setPendente(null);
    ocupado.current = false;
    aoResponder(Boolean(plano || resposta.partes?.[0]?.proximo));
    // A fala do guia vem do Gemini, com a personalidade do chat; enquanto isso vale o texto por regras.
    if (!plano || plano.semGrade) return;
    const fala = await falaDoDia(plano);
    if (!fala) return;
    const ilha = lerIlha();
    if (ilha?.plano.data === plano.data) fixarDia({...ilha.plano, fala, falaIa: true});
    mudar(ultimos.current.map((t) => (t.resposta === resposta ? {...t, resposta: {...resposta, partes: [{...resposta.partes![0], resposta: fala, dia: {...plano, fala, falaIa: true}}]}} : t)));
  }, [aoResponder, mudar]);

  useEffect(() => {
    ponte.perguntar = (t) => { void perguntar(t); };
    const {fila} = ponte;
    ponte.fila = null;
    if (fila) void perguntar(fila);
  }, [perguntar]);
  return {turnos, pendente, perguntar, recomecar: () => { limparOrigemNavegacaoChat(); mudar([]); }};
}

/** Abre um lugar do mapa ("#uac/T-043"): a conversa sai da frente, porque a ficha da sala abre no mesmo canto
    (no computador também), e volta pelo Milton com tudo o que foi dito. */
function abrirLugar(alvo: string): void {
  // Primeiro sai do ?tela=ia, depois põe o #: fechando só pela conversa, o "voltar" dela chegava depois do # e
  // reabria o chat por cima do lugar (no celular, precisava tocar duas vezes).
  fechar();
  abrirNoMapa(alvo);
}

/** A resposta aponta um lugar só: o card de lugar com um item, ou uma única ação "Ver … no mapa". */
function lugarUnico(r: Resposta): string | null {
  const partes = r.partes || [];
  if (partes.length !== 1) return null;
  const p = partes[0];
  const lugares = p.componentes?.blocos.flatMap((b) => (b.tipo === 'lugares' ? b.itens : [])) || [];
  if (lugares.length) return lugares.length === 1 ? lugares[0].href.replace(/^\//, '') : null;
  const ver = (p.acoes || []).filter((a) => /^\/#[a-z0-9-]+\/[^/|=]+$/i.test(a.url));
  return ver.length === 1 ? ver[0].url.replace(/^\//, '') : null;
}

export function Painel() {
  const {aberto, focar, humor: humorAtual} = useLoja(estado);
  const g = useGuia();
  const corpo = useRef<HTMLDivElement>(null);
  const [texto, setTexto] = useState('');

  // resposta longa (o dia) mostra o começo dela; as outras, o fim da conversa
  const rolar = useCallback((longa: boolean) => {
    requestAnimationFrame(() => {
      const c = corpo.current, ultima = c && [...c.querySelectorAll('.chat-resposta')].at(-1);
      if (!c) return;
      const top = !ultima ? 0 : longa ? c.scrollTop + ultima.getBoundingClientRect().top - c.getBoundingClientRect().top - 56 : c.scrollHeight;
      c.scrollTo({top, behavior: 'smooth'});
    });
  }, []);
  const {turnos, pendente, perguntar, recomecar} = useConversa(rolar);

  useEffect(() => {
    if (!aberto) return;
    rolar(false);
    // no celular não abre o teclado sozinho: ele cobre metade da tela e esconde os atalhos
    if (focar && !matchMedia('(pointer: coarse)').matches) document.getElementById('mensagem')?.focus({preventScroll: true});
  }, [aberto, focar, rolar]);

  const enviar = () => { setTexto(''); void perguntar(texto); };
  const aoClicar = (e: MouseEvent) => {
    const alvo = (e.target as Element).closest('a[href^="/#"]')?.getAttribute('href')?.slice(1);
    if (!alvo) return;
    e.preventDefault();
    abrirLugar(alvo);
  };
  const conversando = turnos.length > 0 || pendente !== null;
  return (
    <section id="assistente" className="chat" data-aba="milton" role="dialog" aria-label={`Conversa ${g.com}`} hidden={!aberto}
      onKeyDown={(e) => { if (e.key === 'Escape') fechar(); }} onClick={aoClicar}>
      <Topo titulo={g.nome} subtitulo={STATUS[humorAtual] || 'Seu amigo no campus'} direita={<>
        {conversando && <Botao tipo="discreto" onClick={recomecar}>Começar de novo</Botao>}
        <BotaoIcone icone="acoes/fechar" rotulo={`Fechar a conversa ${g.com}`} onClick={fechar} />
      </>} />
      <div className="chat-corpo" ref={corpo}>
        {!conversando && <Abertura />}
        <div id="conversa" className="chat-mensagens" role="log" aria-live="polite" aria-label={`Conversa ${g.com}`}>
          {turnos.map((t, i) => <Fragment key={i}><Pergunta texto={t.pergunta} /><RespostaDoGuia resposta={t.resposta || {erro: 'Resposta perdida.'}} pergunta={t.pergunta} /></Fragment>)}
          {pendente !== null && <><Pergunta texto={pendente} /><Pensando pergunta={pendente} /></>}
        </div>
      </div>
      <form className="chat-pe" autoComplete="off" onSubmit={(e) => { e.preventDefault(); enviar(); }}>
        <div className="chat-caixa">
          <AreaDeTexto id="mensagem" valor={texto} aoMudar={setTexto} maxLength={1000} maxLinhas={5} placeholder={`Pergunte ${g.pro}…`} aria-label={`Sua pergunta ${g.pro}`} enterKeyHint="send"
            onFocus={() => setTimeout(() => rolar(false), 250)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); enviar(); } }} />
          <BotaoIcone icone="acoes/enviar" rotulo="Enviar" tipo="principal" tamanho={48} type="submit" disabled={pendente !== null || !texto.trim()} />
        </div>
      </form>
    </section>
  );
}
