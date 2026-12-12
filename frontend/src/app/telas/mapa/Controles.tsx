/* Os botões à direita do mapa: zoom, vista (bússola e 3D), configurações (só no modo de desenvolvimento) e
   onde estou. Eram HTML escrito no index.html e ligado por id no navegar.ts; agora o mapa só publica as ações
   (shared/controle-mapa.ts) e o desenho é do kit. As classes cp-* só posicionam (some na busca e na rota). */
import {useEffect, useState, type CSSProperties} from 'react';
import {controleDoMapa, type ControleMapa} from '../../../shared/controle-mapa.ts';
import {emitir, ouvir} from '../../../shared/eventos.ts';
import {MODO_DEV} from '../../../shared/modo.ts';
import {BotaoIcone, GrupoDeBotoes} from '../../../ui/index.ts';

const TAMANHO = 48;
/* Os ícones estufados ocupam mais o quadro que o + e o −: 26 e 22 px, como eram. */
const ESTUFADO = 26, TRACO = 22;

function useControle(): ControleMapa | null {
  const [c, setC] = useState(controleDoMapa);
  useEffect(() => ouvir('mapa-controle-pronto', () => setC(controleDoMapa())), []);
  return c;
}

/** O rumo da câmera, relido 4 vezes por segundo só com o mapa à vista. */
function useRumo(c: ControleMapa | null): number {
  const [rumo, setRumo] = useState(0);
  useEffect(() => {
    if (!c) return;
    const id = setInterval(() => {
      if (document.hidden || document.body.hasAttribute('data-mapa-encoberto')) return;
      setRumo(Math.round(c.rumo() * 2) / 2);
    }, 250);
    return () => clearInterval(id);
  }, [c]);
  return rumo;
}

export function Controles() {
  const c = useControle();
  const rumo = useRumo(c);
  const [tresD, setTresD] = useState(true);
  const [gps, setGps] = useState(false);
  useEffect(() => ouvir('mapa-gps', setGps), []);
  if (!c) return null;
  // todos no azul do mapa (o grupo fica em data-aba="mapa" no index.html)
  const botao = {tipo: 'limpo', tamanho: TAMANHO, tamanhoIcone: TRACO, destaque: true} as const;
  const estufado = {...botao, tamanhoIcone: ESTUFADO} as const;
  return (
    <>
      <GrupoDeBotoes rotulo="Zoom" className="cp-ferramentas cp-zoom">
        <BotaoIcone {...botao} icone="acoes/aproximar" rotulo="Aproximar" onClick={() => c.zoom(1)} />
        <BotaoIcone {...botao} icone="acoes/afastar" rotulo="Afastar" onClick={() => c.zoom(-1)} />
      </GrupoDeBotoes>
      <GrupoDeBotoes rotulo="Vista" className="cp-ferramentas">
        <BotaoIcone {...estufado} icone="acoes/mapa-agulha" rotulo="Ver o campus inteiro, com o norte para cima"
          className="cp-bussola" style={{'--giro': `${-rumo}deg`} as CSSProperties} onClick={() => c.vistaInicial()} />
        <BotaoIcone {...estufado} icone={tresD ? 'acoes/mapa-cubo' : 'acoes/mapa-de-cima'} rotulo={tresD ? 'Ver de cima' : 'Ver em 3D'}
          onClick={() => setTresD(c.alternarTresD())} />
      </GrupoDeBotoes>
      {MODO_DEV && (
        <GrupoDeBotoes rotulo="Configurações" className="cp-ferramentas cp-so-largo">
          <BotaoIcone {...botao} icone="acoes/configuracoes" rotulo="Configurações" aria-haspopup="dialog"
            onClick={() => emitir('mapa-ajustes')} />
        </GrupoDeBotoes>
      )}
      <GrupoDeBotoes rotulo="Localização" className="cp-ferramentas">
        <BotaoIcone {...estufado} icone="acoes/mapa-onde-estou" rotulo="Mostrar onde estou" pressionado={gps} onClick={() => c.localizar()} />
      </GrupoDeBotoes>
    </>
  );
}
