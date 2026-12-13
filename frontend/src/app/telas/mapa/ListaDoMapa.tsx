/* Resultados da busca do mapa (#resultados), desenhados com o kit.
   O motor (mapa3d/navegar/busca.ts) publica em shared/lista-mapa.ts. */
import {useSyncExternalStore} from 'react';
import {Linha, Texto} from '../../../ui/index.ts';
import {listaDoMapa} from '../../../shared/lista-mapa.ts';

export function ResultadosDoMapa() {
  const {itens, dica, vazio} = useSyncExternalStore(listaDoMapa.ouvir, listaDoMapa.ler);
  return (
    <>
      {dica && <li className="cp-achado-legenda"><Texto tipo="apoio" tom="secundario">{dica}</Texto></li>}
      {itens.map((it, i) => (
        <li key={`${i}-${it.titulo}`} className="cp-achado">
          <Linha titulo={it.titulo} texto={it.texto} icone={it.icone} milton={it.milton} seta onClick={it.ir}
            className={it.milton ? 'cp-achado-milton' : ''} />
        </li>
      ))}
      {!itens.length && vazio && <li className="cp-achado-legenda"><Texto tipo="corpo" tom="secundario">{vazio}</Texto></li>}
    </>
  );
}

