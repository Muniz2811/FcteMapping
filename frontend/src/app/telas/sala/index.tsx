/* A página de uma sala ou lugar do mapa (07 · Figma 41:1609 e 12 · 73:7863): pergunta ao Milton, a nota com o
   resumo da IA, as marcas mais citadas, as aulas da semana e os comentários recentes. Tudo público sai das views
   sem autor. Rotas: sala/<prédio>/<sala> e local/<prédio>/<sala> (a mesma página). */
import {useEffect, useState} from 'react';
import {irPara, voltar} from '../../navegacao.ts';
import {contaDisponivel, detalhesDe, type Recente} from '../../conta.ts';
import {MODO_DEMO} from '../../demo.ts';
import {textoAvaliacoes, useNota} from '../../useNota.ts';
import {perguntarNaConversa} from '../../../shared/milton.ts';
import {idDaSala, salaDaRota, type SalaAberta} from '../../../shared/sala-aberta.ts';
import {Acoes, Aviso, Botao, CaixaMilton, CartaoDeNota, Chips, Esqueleto, Etiqueta, Icone, Linha, Lista, notaParaRosto, Rosto, Secao, Tela, Texto, Topo} from '../../../ui/index.ts';
import {tipoDoLugar} from '../avaliacoes/tiposDeLugar.ts';
import {AulaNaSala} from './AulaNaSala.tsx';

const NOME_DA_NOTA = {ruim: 'Ruim', ok: 'Ok', bom: 'Bom'} as const;
function quandoFoi(iso: string): string {
  const dias = Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
  return dias <= 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`;
}

function Lugar({lugar}: {lugar: SalaAberta}) {
  const tipo = tipoDoLugar(lugar);
  const id = idDaSala(lugar);
  const nota = useNota(tipo.alvo, id);
  const [marcas, setMarcas] = useState<{marca: string; vezes: number}[]>([]);
  const [recentes, setRecentes] = useState<Recente[] | null>(null);   // null: buscando
  useEffect(() => {
    let vivo = true;
    void detalhesDe(tipo.alvo, id).then((d) => { if (vivo) { setMarcas(d.marcas); setRecentes(d.recentes); } }).catch(() => { if (vivo) setRecentes([]); });
    return () => { vivo = false; };
  }, [tipo.alvo, id]);
  const r = nota.resumo;
  const legenda = nota.carregando ? '' : !r ? 'Ninguém avaliou ainda. Seja a primeira pessoa: leva 5 segundos.'
    : [textoAvaliacoes(r.total), r.ultima && `última ${quandoFoi(r.ultima)}`].filter(Boolean).join(' · ');
  return (
    <Tela topo={<>
        <CaixaMilton topo placeholder="Pergunte sobre este lugar…" aoEnviar={(t) => perguntarNaConversa(`Sobre ${lugar.nome} da ${lugar.predioNome}: ${t}`)} aoFalar={() => irPara('milton/ouvindo')} />
        <Topo titulo={lugar.nome} subtitulo={[lugar.predioNome, lugar.andar, lugar.area ? `${lugar.area} m²` : ''].filter(Boolean).join(', ') || lugar.categoria}
          aoVoltar={() => voltar('')} inicio={<Icone nome={tipo.icone} tamanho={40} />} />
      </>}
      rodape={<Acoes bloco fixa><Botao bloco onClick={() => irPara(`avaliar/lugar/${id}`)}>Avaliar</Botao></Acoes>}>
      {!contaDisponivel && !MODO_DEMO && <Aviso compacto>O resumo de todo mundo ainda não está ligado neste site. Sua avaliação fica guardada no seu celular.</Aviso>}
      <CartaoDeNota variante="galera" titulo="O que a galera diz" nota={r?.nota ?? null} legenda={legenda} resumo={nota.ia} maxPontos={6} carregando={nota.carregando}>
        {marcas.length > 0 && (
          <Chips rotulo="Mais citado">{marcas.map(({marca}) => {
            // marca de outro tipo de lugar (ou antiga): sem sinal, para não virar crítica sem querer
            const sinal = tipo.positivas.includes(marca) ? '+' : tipo.negativas.includes(marca) ? '−' : '';
            return <Etiqueta key={marca} tom={sinal === '+' ? 'sucesso' : sinal ? 'alerta' : 'sutil'}>{`${sinal} ${marca.toLowerCase()}`.trim()}</Etiqueta>;
          })}</Chips>
        )}
        {nota.ia && <Texto tipo="legenda">Resumo feito por IA a partir de {nota.ia.base.comentarios} comentários publicados; pode errar.</Texto>}
      </CartaoDeNota>
      <AulaNaSala sala={lugar} />
      {recentes === null && <Secao titulo="Recentes"><Esqueleto forma="lista" quantos={2} rotulo="Carregando os comentários" /></Secao>}
      {recentes && recentes.length > 0 && (
        <Secao titulo="Recentes">
          <Lista variante="agrupada">
            {recentes.map((c) => {
              const rosto = notaParaRosto(c.nota);
              return <Linha key={c.id} inicio={<Rosto nota={rosto} tamanho={32} />} titulo={c.comentario} texto={`${NOME_DA_NOTA[rosto]} · ${quandoFoi(c.criado_em)}`} />;
            })}
          </Lista>
        </Secao>
      )}
    </Tela>
  );
}

export function Sala({tela}: {tela: string}) {
  const [, predio, ...resto] = tela.split('/');
  const lugar = salaDaRota(predio, resto.join('/'));
  // ?tela=sala sem sala nenhuma não tem o que mostrar: volta ao mapa
  useEffect(() => { if (!lugar) irPara('', {substituir: true}); }, [lugar]);
  return lugar && <Lugar key={tela} lugar={lugar} />;
}
