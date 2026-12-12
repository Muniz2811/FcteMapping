/* 11 · Avaliação em tudo (Figma 59:6473): uma folha por cima do mapa, com um toque nas caras do guia, marcas
   e comentário opcionais e "Pular" sempre. Serve para o lugar tocado no mapa e para os pedidos na hora certa
   (app/gatilhos.ts). O "Valeu!" aparece na própria folha e ela fecha sozinha: a pessoa não sai do mapa. */
import {useEffect, useState} from 'react';
import {voltar} from '../../navegacao.ts';
import {registrarPulo} from '../../gatilhos.ts';
import {NOTA_DO_ROSTO, useEnviarAvaliacao, type UltimaAvaliacao} from '../../useEnviarAvaliacao.tsx';
import {Acoes, Aviso, Avaliar, Botao, BotaoDeFoto, Campo, Cartao, Chip, Chips, Estado, Etiqueta, Folha, Milton, Texto, type Nota3} from '../../../ui/index.ts';
import {useBandeja} from './bandeja.ts';
import {desfechoDe} from './desfecho.ts';
import {pedidoDe, type Pedido} from './pedidos.ts';

const fechar = () => voltar('');

function Valeu({feito}: {feito: UltimaAvaliacao}) {
  const d = desfechoDe(feito);
  useEffect(() => {
    if (d.comemora) void import('../../confete.ts').then((m) => m.estourarConfete(innerWidth / 2, innerHeight * .62));
    const t = setTimeout(fechar, feito.resultado === 'em_analise' || feito.resultado === 'aprovada_ia' ? 5200 : 2600);
    return () => clearTimeout(t);
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div role="status">
      <Estado figura={<Milton tamanho={110} humor={d.tom === 'alerta' ? 'neutro' : 'feliz'} corpo gesto={d.comemora ? 'comemorar' : undefined} />} titulo={d.titulo} texto={d.texto} />
      {d.selo && <Acoes alinhar="centro"><Etiqueta tom={d.tom}>{d.selo}</Etiqueta></Acoes>}
    </div>
  );
}

function Perguntar({pedido, aoConcluir}: {pedido: Pedido; aoConcluir: (u: UltimaAvaliacao) => void}) {
  const [nota, setNota] = useState<Nota3 | null>(null);
  const [marcas, setMarcas] = useState<string[]>([]);
  const [comentario, setComentario] = useState('');
  const {enviar, enviando, erro, folhaLogin} = useEnviarAvaliacao({aoConcluir});
  const bandeja = useBandeja(Boolean(pedido.bandeja), (novas) => setMarcas((m) => [...new Set([...m, ...novas])]));
  const alternar = (m: string) => setMarcas(marcas.includes(m) ? marcas.filter((x) => x !== m) : [...marcas, m]);
  return (
    <>
      <Avaliar tipo="rostos" valor={nota} aoMudar={setNota} />
      {(nota || marcas.length > 0) && (
        <>
          <Texto tipo="apoio">Quer contar mais? (opcional)</Texto>
          <Chips>{pedido.marcas.map((m) => <Chip key={m} contorno ativo={marcas.includes(m)} onClick={() => alternar(m)}>{m}</Chip>)}</Chips>
          <Campo valor={comentario} aoMudar={setComentario} placeholder="Comentário (opcional)" aria-label="Comentário" maxLength={280} />
        </>
      )}
      {pedido.bandeja && (
        <Cartao>
          <Texto tipo="apoio">Tira uma foto da bandeja e eu confiro com o cardápio de hoje. Vai ao Gemini com rostos borrados e não fica guardada.</Texto>
          <BotaoDeFoto bloco carregando={bandeja.lendo} aoEscolher={(f) => void bandeja.ler(f)}>Foto da bandeja</BotaoDeFoto>
          {bandeja.texto && <div role="status"><Texto tipo="apoio">{bandeja.texto}</Texto></div>}
        </Cartao>
      )}
      {erro && <Aviso tom="perigo" compacto>{erro}</Aviso>}
      <Acoes bloco>
        <Botao bloco disabled={!nota} carregando={enviando}
          onClick={() => nota && void enviar({alvo_tipo: pedido.alvo, alvo_id: pedido.id, nota: NOTA_DO_ROSTO[nota], marcas, comentario: comentario.trim() || undefined})}>
          {nota ? 'Enviar' : 'Toque numa cara'}</Botao>
        <Botao tipo="discreto" bloco onClick={() => { registrarPulo(pedido.chavePulo); fechar(); }}>Pular</Botao>
      </Acoes>
      <Texto tipo="legenda" alinhar="centro">{pedido.nota}</Texto>
      {folhaLogin}
    </>
  );
}

export function AvaliarAgora({tela}: {tela: string}) {
  const pedido = pedidoDe(tela);
  const [feito, setFeito] = useState<UltimaAvaliacao | null>(null);
  useEffect(() => { if (!pedido) fechar(); }, [pedido]);
  if (!pedido) return null;
  return (
    <Folha aberta semVeu aoFechar={fechar} rotulo={pedido.titulo} titulo={feito ? undefined : pedido.titulo} texto={feito ? undefined : pedido.sub}>
      {feito ? <Valeu feito={feito} /> : <Perguntar pedido={pedido} aoConcluir={setFeito} />}
    </Folha>
  );
}
