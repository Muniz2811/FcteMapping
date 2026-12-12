/* Ficha da sala na folha do mapa: a nota da galera com "Avaliar" e "Foto", o resumo da IA e as fotos da
   coleta (/api/records/gallery), logo abaixo do nome e sem precisar tocar em nada. Tocar nas estrelas ou
   numa foto abre todas. Entra em #detalhe-extra (MapaExtras.tsx). */
import {useEffect, useState} from 'react';
import {fotosDaSala} from '../../shared/api.ts';
import {idDaSala, lembrarSala, type SalaAberta} from '../../shared/sala-aberta.ts';
import {Botao, CartaoDeNota, FaixaDeFotos} from '../../ui/index.ts';
import {irPara} from '../navegacao.ts';
import {textoAvaliacoes, useNota} from '../useNota.ts';
import {tipoDoLugar} from './avaliacoes/tiposDeLugar.ts';

export function DetalheSala({sala}: {sala: SalaAberta}) {
  const id = idDaSala(sala);
  const {alvo} = tipoDoLugar(sala);
  const nota = useNota(alvo, id);
  const [fotos, setFotos] = useState<string[]>([]);
  useEffect(() => {
    let vivo = true;
    setFotos([]);
    void fotosDaSala(sala.predioNome, sala.codigo).then((f) => { if (vivo) setFotos(f); });
    return () => { vivo = false; };
  }, [id]);   // eslint-disable-line react-hooks/exhaustive-deps
  const ir = (tela: string) => { lembrarSala(sala); irPara(tela); };
  const todas = () => ir(alvo === 'sala' ? `sala/${id}` : `local/${id}`);
  return (
    <>
      <CartaoDeNota titulo="Avaliações" nota={nota.resumo?.nota ?? null} resumo={nota.ia} carregando={nota.carregando} aoAbrir={todas}
        legenda={nota.resumo ? textoAvaliacoes(nota.resumo.total) : nota.carregando ? 'Carregando…' : 'Sem avaliações ainda'}
        acoes={<>
          <Botao tipo="fantasma" tamanho="sm" onClick={() => ir(`avaliar/lugar/${id}`)}>Avaliar</Botao>
          <Botao tipo="fantasma" tamanho="sm" onClick={() => ir(`avaliar/foto-sala/${id}`)}>Foto</Botao>
        </>} />
      <FaixaDeFotos fotos={fotos} aoAbrir={todas} />
    </>
  );
}
