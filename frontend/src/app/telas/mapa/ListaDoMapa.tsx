/* Resultados da busca do mapa (#resultados) e atalhos do topo (#atalhos), desenhados com o kit.
   O motor (mapa3d/navegar/busca.ts) publica em shared/lista-mapa.ts. */
import {useSyncExternalStore} from 'react';
import {Chip, Chips, Linha, Texto} from '../../../ui/index.ts';
import {atalhosDoMapa, listaDoMapa} from '../../../shared/lista-mapa.ts';

export function ResultadosDoMapa() {
  const {itens, dica, vazio} = useSyncExternalStore(listaDoMapa.ouvir, listaDoMapa.ler);
  return (
    <>
      {dica && <li className="cp-achado-dica"><Texto tipo="apoio" tom="secundario">{dica}</Texto></li>}
      {itens.map((it, i) => (
        <li key={`${i}-${it.titulo}`} className="cp-achado">
          <Linha titulo={it.titulo} texto={it.texto} icone={it.icone} milton={it.milton} seta onClick={it.ir}
            className={it.milton ? 'cp-achado-milton' : ''} />
        </li>
      ))}
      {!itens.length && vazio && <li className="cp-achado-dica"><Texto tipo="corpo" tom="secundario">{vazio}</Texto></li>}
    </>
  );
}

export function AtalhosDoMapa() {
  const atalhos = useSyncExternalStore(atalhosDoMapa.ouvir, atalhosDoMapa.ler);
  return (
    <Chips rolar>
      {atalhos.map((a) => <Chip key={a.nome} icone={a.icone} ativo={a.ativo} onClick={a.ir} contorno>{a.nome}</Chip>)}
    </Chips>
  );
}
