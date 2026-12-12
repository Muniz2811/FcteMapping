/* App do Campus FCTE (Figma "Milton · Design System"): a barra de abas e as telas por cima do
   mapa. O mapa (campus.ts) continua vivo embaixo; as telas são carregadas sob demanda.
   Rotas por ?tela= (navegacao.ts). Telas com dados de exemplo só no modo protótipo. */
import {lazy, Suspense, useEffect, useState, type ComponentType} from 'react';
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
import {abaDe, irPara, pacotinhoPendente, useTela} from './navegacao.ts';
import {MapaExtras} from './telas/MapaExtras.tsx';
import {AvisoOffline, Notificacoes} from './telas/Estados.tsx';
import {CHAVES, ler} from './armazem.ts';
import {iniciarConta} from './conta.ts';
import {iniciarGatilhos} from './gatilhos.ts';
import {instalarMissoes} from './missoes_uso.ts';
import {ehAvaliarAgora} from './telas/AvaliarAgora.tsx';
import {Ilha} from './ilha/Ilha.tsx';
// (11/12) sem faixa no topo: o modo demonstração se desliga pela chave no Perfil
import {ligarDemo, atualizarDemo} from './demo.ts';
import {Carregando} from '../ui/index.ts';
import {Pacotinho} from './telas/preguica.ts';
import {PROTOTIPO} from './prototipo.ts';

type Tela = ComponentType<{tela: string}>;
const carregar = <K extends string>(f: () => Promise<Record<K, Tela>>, nome: K) => lazy(() => f().then((m) => ({default: m[nome]})));

const Ru = carregar(() => import('./telas/Ru.tsx'), 'Ru');
const MiltonTela = carregar(() => import('./telas/MiltonTela.tsx'), 'MiltonTela');
const Eventos = carregar(() => import('./telas/Eventos.tsx'), 'Eventos');
const Perfil = carregar(() => import('./telas/Perfil.tsx'), 'Perfil');
const Abertura = carregar(() => import('./telas/Abertura.tsx'), 'Abertura');
const Grade = carregar(() => import('./telas/Grade.tsx'), 'Grade');
const Avaliacoes = carregar(() => import('./telas/Avaliacoes.tsx'), 'Avaliacoes');
const Disciplina = carregar(() => import('./telas/Disciplina.tsx'), 'Disciplina');
const Sala = carregar(() => import('./telas/Sala.tsx'), 'Sala');
const AvaliarAgora = carregar(() => import('./telas/AvaliarAgora.tsx'), 'AvaliarAgora');
const Fluxo = carregar(() => import('./telas/Fluxo.tsx'), 'Fluxo');
const Equipe = carregar(() => import('./telas/Equipe.tsx'), 'Equipe');
const Vitrine = carregar(() => import('./telas/Vitrine.tsx'), 'Vitrine');

function telaDe(tela: string): Tela | null {
  const raiz = tela.split('/')[0];
  if (ehAvaliarAgora(tela)) return AvaliarAgora;
  switch (raiz) {
    case 'ru': return Ru;
    case 'milton': return MiltonTela;
    case 'eventos': return Eventos;
    case 'perfil': return Perfil;
    case 'boas-vindas': return Abertura;
    case 'grade': return Grade;
    case 'local': case 'avaliar': return Avaliacoes;
    case 'disciplina': return Disciplina;
    case 'sala': return Sala;
    case 'avisos': return Notificacoes;
    case 'pacotinho': return Pacotinho;
    case 'fluxo': return Fluxo;
    case 'equipe': return Equipe;
    case 'dev': return PROTOTIPO ? Vitrine : null;
    default: return null;
  }
}

// Telas de fluxo (entrevista, câmera, ouvindo, abertura) ocupam a tela toda, sem a barra.
const SEM_BARRA = /^(pacotinho|boas-vindas|grade|ru\/entrevista|milton\/ouvindo|eventos\/(interesses|cartaz|confere)|local|avaliar|avisos|disciplina|dev)/;

const primeiraVisita = () => !ler(CHAVES.boasVindas, false);

function App() {
  const tela = useTela();
  const aba = abaDe(tela);
  const Componente = telaDe(tela);
  const [humor, setHumor] = useState('neutro');
  const [chat, setChat] = useState(false);

  useEffect(() => {
    document.body.dataset.aba = aba;
    document.body.classList.toggle('app-tela-aberta', Boolean(Componente));
    const painelLateral = matchMedia('(min-width:900px)');
    const three = true;   // motor único: Three.js
    const atualizar = () => {
      // Folhas por cima do mapa (Figma 59:5900 Depois da aula, 73:7863 Sala).
      const sobreOMapa = /^(avaliar\/(aula|lugar|almoco|evento)|sala|boas-vindas)(\/|$)/.test(tela);
      const cobreMapa = Boolean(Componente) && !sobreOMapa && !(three && painelLateral.matches);
      document.body.toggleAttribute('data-mapa-encoberto', cobreMapa);
      dispatchEvent(new Event('mapa-visibilidade'));
    };
    atualizar();
    painelLateral.addEventListener('change', atualizar);
    return () => painelLateral.removeEventListener('change', atualizar);
  }, [aba, Componente, tela]);

  // O Milton da barra acompanha o humor do chat (pensando, feliz...); com a conversa aberta,
  // a aba ativa é a do Milton.
  useEffect(() => {
    const f = (e: Event) => setHumor((e as CustomEvent<string>).detail || 'neutro');
    const g = (e: Event) => setChat(Boolean((e as CustomEvent<boolean>).detail));
    addEventListener('milton-humor', f);
    addEventListener('milton-chat', g);
    return () => { removeEventListener('milton-humor', f); removeEventListener('milton-chat', g); };
  }, []);

  return (
    <>
      <MapaExtras />
      {Componente && (
        <main className={`app-tela ${SEM_BARRA.test(tela) ? 'sem-barra' : ''}`} data-aba={aba} data-tela={tela}>
          <Suspense fallback={<Carregando />}>
            <Componente tela={tela} />
          </Suspense>
        </main>
      )}
      {!SEM_BARRA.test(tela) && <Ilha />}
      {!SEM_BARRA.test(tela) && <BarraAbas aba={chat ? 'milton' : aba} humor={humor} conversa={chat} />}
      <AvisoOffline />
    </>
  );
}

const raiz = document.getElementById('app-raiz');
if (raiz) {
  iniciarConta();
  iniciarGatilhos();
  instalarMissoes();
  // conta.ts pede para abrir uma tela depois de voltar do Google (ex.: "Valeu!").
  addEventListener('fcte-ir', (e) => irPara((e as CustomEvent<string>).detail, {substituir: true}));
  const parametros = new URLSearchParams(location.search);
  // ?demo=1 (link para avaliadores): liga a demonstração direto, sem a introdução.
  if (parametros.get('demo') === '1' && localStorage.getItem('fcte-demo') !== '1') ligarDemo('/');
  else atualizarDemo();
  if (!parametros.get('tela') && !location.hash && !parametros.has('pergunta') && !parametros.has('code')) {
    // Primeira vez: a introdução inteira. (11/12) O pacotinho aparece uma vez só, logo depois do
    // campus; quem disse "agora não" abre pelo Perfil.
    if (primeiraVisita()) {
      // (11/12) baixa a introdução já, junto com o mapa: antes ela só começava a baixar quando a
      // logo saía, e no primeiro acesso sobrava uma folha vazia até o arquivo chegar
      void import('./telas/Abertura.tsx');
      // (11/12) primeiro o começo sem mapa (app, jeito, conta, local, universidade e campus,
      // Comeco.tsx); com o campus escolhido, o pacotinho e depois "quem é você" com o pet escolhido
      irPara(!ler<string>(CHAVES.campus, '') ? 'boas-vindas/campus' : pacotinhoPendente() ? 'pacotinho' : 'boas-vindas/quem', {substituir: true});
    }
  }
  createRoot(raiz).render(<App />);
}
