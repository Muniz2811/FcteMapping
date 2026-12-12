/* 07 · Avaliações de um lugar do mapa (Figma 41:1609): a nota com o resumo da IA, as marcas mais citadas e os
   comentários recentes. Tudo público sai das views sem autor. Rota: local/<prédio>/<sala>. */
import {useEffect, useState} from 'react';
import {irPara, voltar} from '../../navegacao.ts';
import {contaDisponivel, detalhesDe, type Recente} from '../../conta.ts';
import {MODO_DEMO} from '../../demo.ts';
import {textoAvaliacoes, useNota} from '../../useNota.ts';
import {idDaSala, type SalaAberta} from '../../../shared/sala-aberta.ts';
import {Acoes, Aviso, Botao, CartaoDeNota, Chips, Etiqueta, Icone, Linha, Lista, Rosto, Secao, Tela, Texto, Topo, notaParaRosto} from '../../../ui/index.ts';
import {tipoDoLugar} from './tiposDeLugar.ts';

const NOME_DA_NOTA = {ruim: 'Ruim', ok: 'Ok', bom: 'Bom'} as const;
function quandoFoi(iso: string): string {
  const dias = Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
  return dias <= 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`;
}

export function ResumoDoLugar({lugar}: {lugar: SalaAberta}) {
  const tipo = tipoDoLugar(lugar);
  const id = idDaSala(lugar);
  const nota = useNota(tipo.alvo, id);
  const [marcas, setMarcas] = useState<{marca: string; vezes: number}[]>([]);
  const [recentes, setRecentes] = useState<Recente[]>([]);
  useEffect(() => {
    let vivo = true;
    void detalhesDe(tipo.alvo, id).then((d) => { if (vivo) { setMarcas(d.marcas); setRecentes(d.recentes); } }).catch(() => {});
    return () => { vivo = false; };
  }, [tipo.alvo, id]);
  const r = nota.resumo;
  const legenda = nota.carregando ? 'Vendo as avaliações…' : !r ? 'Ninguém avaliou ainda. Seja a primeira pessoa: leva 5 segundos.'
    : [textoAvaliacoes(r.total), r.ultima && `última ${quandoFoi(r.ultima)}`].filter(Boolean).join(' · ');
  return (
    <Tela topo={<Topo titulo={lugar.nome} subtitulo={[lugar.predioNome, lugar.andar].filter(Boolean).join(', ') || lugar.categoria} aoVoltar={() => voltar('')} inicio={<Icone nome={tipo.icone} tamanho={40} />} />}
      rodape={<Acoes bloco fixa><Botao bloco onClick={() => irPara(`avaliar/lugar/${id}`)}>Avaliar</Botao></Acoes>}>
      {!contaDisponivel && !MODO_DEMO && <Aviso compacto>O resumo de todo mundo ainda não está ligado neste site. Sua avaliação fica guardada no seu celular.</Aviso>}
      <CartaoDeNota variante="galera" titulo="O que a galera diz" nota={r?.nota ?? null} legenda={legenda} resumo={nota.ia} maxPontos={6} carregando={nota.carregando}>
        {marcas.length > 0 && (
          <Chips rotulo="Mais citado">{marcas.map(({marca}) => {
            const boa = tipo.positivas.includes(marca);
            return <Etiqueta key={marca} tom={boa ? 'sucesso' : 'alerta'}>{boa ? '+' : '−'} {marca.toLowerCase()}</Etiqueta>;
          })}</Chips>
        )}
        {nota.ia && <Texto tipo="legenda">Resumo feito por IA a partir de {nota.ia.base.comentarios} comentários publicados; pode errar.</Texto>}
      </CartaoDeNota>
      {recentes.length > 0 && (
        <Secao rotulo="Recentes">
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
