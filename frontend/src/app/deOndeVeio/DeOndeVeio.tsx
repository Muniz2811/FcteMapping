/* "De onde veio" em todo o app: toda resposta ou recomendação de IA explica de onde saiu.
   - ComOrigem: embrulha o conteúdo de IA; botão direito ou tocar e segurar abre o menu "Ver de onde veio".
   - LinhaDeOndeVeio: a linha "De onde veio" embaixo do conteúdo (no chat, a gaveta de campus/Origem.tsx).
   - FolhaDeOndeVeio: a meia tela com quem fez, como, em que se baseou e as fontes. Montada uma vez no app.
   O ajuste em Configurações (CHAVES.deOndeVeio) liga e desliga os três juntos. */
import {useEffect, useRef, useState, type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {DentroDaOrigem, FolhaDeOrigem} from '../../campus/Origem.tsx';
import {CHAVES} from '../../shared/armazem.ts';
import {ouvir} from '../../shared/eventos.ts';
import {fecharConversa} from '../../shared/milton.ts';
import {Avatar, Aviso, Botao, Folha, Icone, Linha, Lista, Toque} from '../../ui/index.ts';
import {irPara} from '../navegacao.ts';
import {useGuardado} from '../useGuardado.ts';
import {pedirDeOndeVeio, type ExplicacaoDaIa, type PedidoDeOrigem} from './explicacao.ts';
import '../origem.css';
import './deOndeVeio.css';

export const useDeOndeVeio = (): boolean => useGuardado<boolean>(CHAVES.deOndeVeio, true)[0];

const SEGURAR_MS = 550, MEXEU_PX = 10;

/** Botão direito ou tocar e segurar no conteúdo oferece "Ver de onde veio". Não muda o layout (display: contents). */
export function ComOrigem({explicacao, children}: {explicacao: ExplicacaoDaIa; children: ReactNode}) {
  const ligado = useDeOndeVeio();
  const relogio = useRef(0), inicio = useRef<{x: number; y: number} | null>(null), engolir = useRef(false);
  if (!ligado) return <>{children}</>;
  const parar = () => { clearTimeout(relogio.current); inicio.current = null; };
  return (
    <div className="dov"
      onContextMenu={(e) => { e.preventDefault(); parar(); pedirDeOndeVeio({explicacao, x: e.clientX, y: e.clientY}); }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        const {clientX: x, clientY: y} = e;
        inicio.current = {x, y}; clearTimeout(relogio.current);
        relogio.current = setTimeout(() => { engolir.current = true; pedirDeOndeVeio({explicacao, x, y}); }, SEGURAR_MS);
      }}
      onPointerMove={(e) => { const i = inicio.current; if (i && Math.hypot(e.clientX - i.x, e.clientY - i.y) > MEXEU_PX) parar(); }}
      onPointerUp={parar} onPointerCancel={parar}
      // o soltar depois de segurar não vale como toque no que estava embaixo
      onClickCapture={(e) => { if (engolir.current) { engolir.current = false; e.preventDefault(); e.stopPropagation(); } }}>
      {children}
    </div>
  );
}

/** A linha "De onde veio" embaixo de um conteúdo de IA: toque abre a folha. */
export function LinhaDeOndeVeio({explicacao}: {explicacao: ExplicacaoDaIa}) {
  const ligado = useDeOndeVeio();
  if (!ligado) return null;
  return (
    <div className="origem dov-fora">
      <Toque className="or-chave" onClick={() => pedirDeOndeVeio({explicacao})}>
        <FolhaDeOrigem achou={Boolean(explicacao.fontes?.length || explicacao.base || explicacao.parte?.fontes?.length)} />
        <div className="or-resumo"><strong>De onde veio</strong><small>{explicacao.quem}</small></div>
        <Icone nome="acoes/avancar" tamanho="m" className="or-seta dov-seta" />
      </Toque>
    </div>
  );
}

/** O menu do toque longo e a folha. Uma só no app: ouve 'de-onde-veio'. */
export function FolhaDeOndeVeio() {
  const ligado = useDeOndeVeio();
  const [e, setE] = useState<ExplicacaoDaIa | null>(null);
  const [aberta, setAberta] = useState(false);
  const [menu, setMenu] = useState<{x: number; y: number} | null>(null);
  useEffect(() => ouvir('de-onde-veio', (p: PedidoDeOrigem) => {
    setE(p.explicacao);
    if (p.x === undefined || p.y === undefined) { setMenu(null); setAberta(true); } else setMenu({x: p.x, y: p.y});
  }), []);
  useEffect(() => {
    if (!menu) return;
    const fechar = () => setMenu(null);
    const fora = (ev: PointerEvent) => { if (!(ev.target as Element | null)?.closest?.('.dov-menu')) fechar(); };
    const tecla = (ev: KeyboardEvent) => { if (ev.key === 'Escape') fechar(); };
    addEventListener('pointerdown', fora, true); addEventListener('keydown', tecla); addEventListener('scroll', fechar, true); addEventListener('resize', fechar);
    return () => { removeEventListener('pointerdown', fora, true); removeEventListener('keydown', tecla); removeEventListener('scroll', fechar, true); removeEventListener('resize', fechar); };
  }, [menu]);
  if (!ligado) return null;
  return (
    <>
      {menu && createPortal(
        <div className="dov-menu" role="menu" style={{left: Math.min(menu.x, innerWidth - 220), top: Math.min(menu.y, innerHeight - 72)}}>
          <Botao tipo="secundario" tamanho="sm" icone="acoes/passo-a-passo" role="menuitem" autoFocus onClick={() => { setMenu(null); setAberta(true); }}>Ver de onde veio</Botao>
        </div>, document.body)}
      <Folha aberta={aberta} aoFechar={() => setAberta(false)} rotulo="De onde veio" titulo="De onde veio" texto={e?.oQue}>
        {e && <ConteudoDaOrigem e={e} aoAjustar={() => { setAberta(false); fecharConversa(); irPara('perfil/ajustes'); }} />}
      </Folha>
    </>
  );
}

function ConteudoDaOrigem({e, aoAjustar}: {e: ExplicacaoDaIa; aoAjustar: () => void}) {
  return (
    <div className="dov-folha">
      <Lista variante="agrupada" rotulo="Quem fez">
        <Linha milton titulo="Quem fez" texto={e.quem} />
        <Linha icone="sistema/avancado" titulo="Como" texto={e.como} />
        {e.base && <Linha icone="acoes/passo-a-passo" titulo="A partir de" texto={e.base} />}
      </Lista>
      {e.etapas && e.etapas.length > 0 && (
        <Lista variante="trilha" rotulo="Como foi feito">
          {e.etapas.map((x, i) => <Linha key={i} inicio={<Avatar iniciais={String(i + 1)} tom={x.ia ? 'acao' : 'sutil'} />} titulo={x.etapa} texto={[x.como, x.detalhe].filter((d) => d && d !== 'Sem IA nesta etapa').join('. ')}
            selo={x.ia ? 'IA' : 'Sem IA'} tomSelo={x.ia ? 'ia' : 'sutil'} />)}
        </Lista>
      )}
      {e.fontes && e.fontes.length > 0 && (
        <Lista variante="agrupada" rotulo="Fontes">
          {e.fontes.map((f) => <Linha key={f.titulo + (f.url || '')} titulo={f.titulo} texto={f.detalhe} href={f.url} novaAba={Boolean(f.url && !f.url.startsWith('/'))} seta={Boolean(f.url)} />)}
        </Lista>
      )}
      {e.parte && <div className="origem dov-parte"><DentroDaOrigem p={e.parte} pergunta={e.pergunta} roteamento={e.roteamento} foco={null} semCaminho={Boolean(e.etapas?.length)} /></div>}
      {!/sem IA/i.test(e.quem) && <Aviso tom="ia" compacto>Feito com IA: pode errar. Na dúvida, confira na fonte.</Aviso>}
      <Botao tipo="texto" tamanho="sm" onClick={aoAjustar}>Desligar o “De onde veio”</Botao>
    </div>
  );
}
