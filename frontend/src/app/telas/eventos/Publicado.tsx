/* Publicado (Figma 52:2660): o evento entra pendente e passa pela triagem (backend/moderacao.py); a tela
   confere como ficou. Na demonstração/exemplo, mostra o resultado da triagem e avisa que nada foi ao ar. */
import {useEffect, useState} from 'react';
import {irPara} from '../../navegacao.ts';
import {CHAVES, gravar, ler} from '../../../shared/armazem.ts';
import {CHAVE_ULTIMO_EVENTO, situacaoDoEvento, type NovoEvento} from '../../conta.ts';
import {situacaoDemo} from '../../demo.ts';
import {Botao, Milton, TelaDeConclusao} from '../../../ui/index.ts';

type Ultimo = NovoEvento & {ok: boolean; id?: string};
type Situacao = {moderacao: string; motivo: string | null} | null;

/** A situação do último evento publicado: undefined enquanto confere (até 5 vezes, de 2,5 em 2,5 s). */
function useSituacao(ultimo: Ultimo | null): Situacao | undefined {
  const [situacao, setSituacao] = useState<Situacao | undefined>(undefined);
  useEffect(() => {
    if (!ultimo?.ok || !ultimo.id) { setSituacao(null); return; }
    if (ultimo.id.startsWith('demo-')) { setSituacao(situacaoDemo(ultimo.id)); return; }
    let vivo = true, tentativas = 0;
    const ver = () => void situacaoDoEvento(ultimo.id!).then((s) => {
      if (!vivo) return;
      setSituacao(s);
      if (s?.moderacao === 'pendente' && !s.motivo && ++tentativas < 5) setTimeout(ver, 2500);
    }).catch(() => vivo && setSituacao(null));
    ver();
    return () => { vivo = false; };
  }, [ultimo?.id, ultimo?.ok]);
  return situacao;
}

function compartilhar(ultimo: Ultimo | null) {
  void navigator.share?.({title: ultimo?.titulo || 'Evento no campus', url: `${location.origin}/?tela=eventos/${ultimo?.id || ''}`}).catch(() => {});
}

export function Publicado() {
  const ultimo = ler<Ultimo | null>(CHAVE_ULTIMO_EVENTO, null);
  const situacao = useSituacao(ultimo);
  const irEventos = () => irPara('eventos', {substituir: true});

  if (ultimo && !ultimo.ok) {
    return (
      <TelaDeConclusao figura={<Milton tamanho={120} humor="erro" />} titulo="Não deu pra publicar"
        texto="Você entrou, mas o envio falhou. Os dados ficaram salvos: tenta de novo."
        acoes={<Botao bloco onClick={() => { gravar(CHAVES.rascunhoEvento, null); irPara('eventos/confere', {substituir: true}); }}>Tentar de novo</Botao>} />
    );
  }
  const pendente = situacao?.moderacao === 'pendente';
  const tema = ultimo?.temas[0]?.toLowerCase();
  if (ultimo?.id?.startsWith('demo-') && situacao !== undefined) {
    return (
      <TelaDeConclusao figura={<Milton tamanho={120} humor={pendente ? 'neutro' : 'feliz'} />}
        titulo={pendente ? 'A IA segurou para revisão' : 'A IA aprovou'}
        texto={`${pendente
          ? `A triagem automática achou algo para alguém da equipe conferir${situacao?.motivo ? ` (${situacao.motivo})` : ''}. Num app com conta, o evento só aparece depois disso.`
          : `${ultimo.titulo || 'O evento'} passou na triagem automática (regras e IA). Num app com conta, ele já apareceria em Eventos${tema ? ` e eu avisaria quem curte ${tema}` : ''}.`} Demonstração: nada foi publicado de verdade.`}
        acoes={<>
          <Botao bloco onClick={irEventos}>Voltar a Eventos</Botao>
          <Botao bloco tipo="secundario" onClick={() => irPara('eventos/cartaz', {substituir: true})}>Ler outro cartaz</Botao>
        </>} />
    );
  }
  const texto = situacao === undefined ? 'Uma checagem automática confere o evento antes de ele aparecer.'
    : pendente ? (situacao.motivo
      ? `A checagem automática pediu para alguém da equipe conferir (${situacao.motivo}). Assim que aprovarem, ele aparece em Eventos.`
      : 'A checagem automática ainda está conferindo. Em até 1 minuto ele aparece em Eventos.')
    : ultimo ? `${ultimo.titulo} já aparece em Eventos pra todo mundo.${tema ? ` Aviso quem curte ${tema}.` : ''}` : 'Seu evento já aparece em Eventos.';
  return (
    <TelaDeConclusao figura={<Milton tamanho={120} humor={situacao === undefined ? 'pensando' : pendente ? 'neutro' : 'feliz'} />}
      titulo={situacao === undefined ? 'Conferindo…' : pendente ? 'Quase lá' : 'Publicado!'} texto={texto}
      acoes={<>
        <Botao bloco onClick={() => irPara(ultimo?.id ? `eventos/${ultimo.id}` : 'eventos', {substituir: true})}>Ver evento</Botao>
        <Botao bloco tipo="secundario" onClick={() => compartilhar(ultimo)}>Compartilhar</Botao>
      </>} />
  );
}
