/* Obrigado (Figma 41:1876): fim da avaliação quando a pessoa volta do login do Google. */
import {irPara} from '../../navegacao.ts';
import {CHAVES, ler} from '../../../shared/armazem.ts';
import {textoAvaliacoes, useNota} from '../../useNota.ts';
import type {UltimaAvaliacao} from '../../useEnviarAvaliacao.tsx';
import {Botao, Etiqueta, Milton, TelaDeConclusao} from '../../../ui/index.ts';
import {desfechoDe} from './desfecho.ts';

export function Obrigado() {
  const ultima = ler<UltimaAvaliacao | null>(CHAVES.ultimaAvaliacao, null);
  const d = desfechoDe(ultima);
  const {resumo} = useNota(ultima?.alvo_tipo || 'local', ultima?.alvo_id || '');
  return (
    <TelaDeConclusao figura={<Milton tamanho={120} humor={d.tom === 'alerta' ? 'neutro' : 'feliz'} />} titulo={d.titulo} texto={d.texto}
      selo={d.selo && <Etiqueta tom={d.tom}>{d.selo}{d.comemora && resumo ? `, ${textoAvaliacoes(resumo.total)}` : ''}</Etiqueta>}
      acoes={<Botao bloco onClick={() => irPara('', {substituir: true})}>Voltar ao mapa</Botao>} />
  );
}
