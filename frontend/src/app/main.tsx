/* App do Campus FCTE (Figma "Milton · Design System"): a barra de abas e as telas por cima do
   mapa. O mapa (campus.ts) continua vivo embaixo; as telas são carregadas sob demanda.
   Rotas por ?tela= (navegacao.ts); a lista de telas é o telas.ts. */
import {Suspense, useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
/* Ordem do CSS: o kit primeiro, depois o CSS antigo e o das telas, que ajustam o kit e vencem os empates. */
import '../ui/index.ts';
import '../ui/ui.css';
import './app.css';
import './mapa.css';
import './movimento.css';
import './movimento.ts';
import './colunaPc.ts';
import './conversa.css';
import {BarraAbas} from './BarraAbas.tsx';
import {irPara, pacotinhoPendente, useTela} from './navegacao.ts';
import {MapaExtras} from './telas/mapa/index.tsx';
import {AjustesDoMapa} from './telas/AjustesDoMapa.tsx';
import {SemInternet} from './telas/mapa/SemInternet.tsx';
import {CHAVES, ler, lerTexto} from '../shared/armazem.ts';
import {iniciarConta} from './conta.ts';
import {iniciarGatilhos} from './gatilhos.ts';
import {instalarMissoes} from './missoes_uso.ts';
import {Ilha} from './ilha/Ilha.tsx';
// (11/12) sem faixa no topo: o modo demonstração se desliga pela chave no Perfil
import {ligarDemo, atualizarDemo} from './demo.ts';
import {Carregando} from '../ui/index.ts';
import {telaDe} from './telas.ts';
import {emitir, ouvir} from '../shared/eventos.ts';
import {fecharConversa, perguntarNaConversa} from '../shared/milton.ts';

const primeiraVisita = () => !ler(CHAVES.boasVindas, false);

function App() {
  const tela = useTela();
  const {aba, componente: Componente, semBarra, folha} = telaDe(tela);
  const [humor, setHumor] = useState('neutro');
  const [chat, setChat] = useState(false);

  useEffect(() => {
    document.body.dataset.aba = aba;
    document.body.classList.toggle('app-tela-aberta', Boolean(Componente));
    const painelLateral = matchMedia('(min-width:900px)');
    const three = true;   // motor único: Three.js
    const atualizar = () => {
      // Folhas por cima do mapa (Figma 59:5900 Depois da aula, 73:7863 Sala).
      const sobreOMapa = folha || /^boas-vindas(\/|$)/.test(tela);
      const cobreMapa = Boolean(Componente) && !sobreOMapa && !(three && painelLateral.matches);
      document.body.toggleAttribute('data-mapa-encoberto', cobreMapa);
      emitir('mapa-visibilidade');
    };
    atualizar();
    painelLateral.addEventListener('change', atualizar);
    return () => painelLateral.removeEventListener('change', atualizar);
  }, [aba, Componente, folha, tela]);

  // O Milton da barra acompanha o humor do chat (pensando, feliz...); com a conversa aberta,
  // a aba ativa é a do Milton.
  useEffect(() => {
    const parar = [ouvir('milton-humor', (h) => setHumor(h || 'neutro')), ouvir('milton-chat', setChat)];
    return () => { for (const p of parar) p(); };
  }, []);

  return (
    <>
      <MapaExtras />
      <AjustesDoMapa />
      {Componente && (
        <main className={`app-tela ${semBarra ? 'sem-barra' : ''} ${folha ? 'app-tela--folha' : ''}`} data-aba={aba} data-tela={tela}>
          <Suspense fallback={<Carregando />}>
            <Componente tela={tela} />
          </Suspense>
        </main>
      )}
      {!semBarra && <Ilha />}
      {!semBarra && <BarraAbas aba={chat ? 'milton' : aba} humor={humor} conversa={chat} />}
      <SemInternet />
    </>
  );
}

const raiz = document.getElementById('app-raiz');
if (raiz) {
  iniciarConta();
  iniciarGatilhos();
  instalarMissoes();
  // conta.ts pede para abrir uma tela depois de voltar do Google (ex.: "Valeu!").
  ouvir('fcte-ir', (tela) => irPara(tela, {substituir: true}));
  // a apresentação conduz o app dentro de um iframe e fala com o guia por aviso
  ouvir('milton-perguntar', perguntarNaConversa);
  ouvir('milton-fechar', fecharConversa);
  const parametros = new URLSearchParams(location.search);
  // ?demo=1 (link para avaliadores): liga a demonstração direto, sem a introdução.
  if (parametros.get('demo') === '1' && lerTexto(CHAVES.demo) !== '1') ligarDemo('/');
  else atualizarDemo();
  if (!parametros.get('tela') && !location.hash && !parametros.has('pergunta') && !parametros.has('code')) {
    // Primeira vez: a introdução inteira. (11/12) O pacotinho aparece uma vez só, logo depois do
    // campus; quem disse "agora não" abre pelo Perfil.
    if (primeiraVisita()) {
      // (11/12) baixa a introdução já, junto com o mapa: antes ela só começava a baixar quando a
      // logo saía, e no primeiro acesso sobrava uma folha vazia até o arquivo chegar
      void import('./telas/comeco/index.tsx');
      // (11/12) primeiro o começo sem mapa (app, jeito, conta, local, universidade e campus,
      // Comeco.tsx); com o campus escolhido, o pacotinho e depois "quem é você" com o pet escolhido
      irPara(!ler<string>(CHAVES.campus, '') ? 'boas-vindas/campus' : pacotinhoPendente() ? 'pacotinho' : 'boas-vindas/quem', {substituir: true});
    }
  }
  createRoot(raiz).render(<App />);
}
