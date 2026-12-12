/* "Do seu jeito": tema, texto maior, alto contraste e mapa leve. Os mesmos ajustes do Perfil. */
import {useState} from 'react';
import {MODO_LEVE, altoContraste, definirAltoContraste, definirModoLeve, definirTextoMaior, textoMaior} from '../../../shared/modo.ts';
import {Botao, Interruptor, Linha, Lista} from '../../../ui/index.ts';
import {TEMAS, useTema} from '../../useTema.ts';
import type {PassoProps} from './Molde.ts';

function Chave({titulo, inicial, definir}: {titulo: string; inicial: () => boolean; definir: (v: boolean) => void}) {
  const [ligado, setLigado] = useState(inicial);
  return <Linha rotulo titulo={titulo} direita={<Interruptor ligado={ligado} aoMudar={(v) => { definir(v); setLigado(v); }} />} />;
}

export function PassoJeito({Molde, seguir}: PassoProps) {
  const [tema, mudarTema] = useTema();
  return (
    <Molde titulo="Do seu jeito" subtitulo="Dá pra mudar depois no Perfil." acoes={<Botao bloco onClick={seguir}>Avançar</Botao>}>
      <Lista escolha rotulo="Tema">
        {TEMAS.map((t) => <Linha key={t.id} inicio={<i className={`amostra-tema amostra-tema--${t.id}`} />} titulo={t.nome} texto={t.texto} marcado={tema === t.id}
          onClick={(e) => { if (t.id !== tema) mudarTema(t.id, e.currentTarget); }} />)}
      </Lista>
      <Lista variante="agrupada">
        <Chave titulo="Texto maior" inicial={textoMaior} definir={definirTextoMaior} />
        <Chave titulo="Alto contraste" inicial={altoContraste} definir={definirAltoContraste} />
        <Chave titulo="Mapa leve, para celular mais simples" inicial={() => MODO_LEVE} definir={definirModoLeve} />
      </Lista>
    </Molde>
  );
}
