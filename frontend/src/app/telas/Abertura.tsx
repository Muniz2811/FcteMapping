/* 01 · Primeira abertura (Figma 38:878). (08/12) Ordem: boas-vindas, quem é você (aluno,
   professor ou visitante), entrar com o Google (ou pular), localização, tema, modo leve e baixar
   o app; no fim, a grade só para aluno e professor (visitante vai direto pro mapa). A permissão
   de localização é real (o mapa usa o GPS). */
import {Fragment, useEffect, useState, type CSSProperties} from 'react';
import {flushSync} from 'react-dom';
import {MODO_LEVE, definirModoLeve} from '../../shared/modo.ts';
import {Botao, Milton} from '../../ui/componentes.tsx';
import {Icone} from '../../ui/Icone.tsx';
import {irDepoisDaIntro, irPara} from '../navegacao.ts';
import {CHAVES, CHAVE_PACOTINHO_DEPOIS, gravar, ler, useGuardado} from '../armazem.ts';
import {contaDisponivel, entrarComGoogle, useConta} from '../conta.ts';
import {comoInstalar, ehIos, instalado, instalarPeloNavegador, usePodeInstalar, LOJA_APPLE, LOJA_PLAY} from '../instalar.ts';
import {estourarConfete} from '../confete.ts';
import {useGuia} from '../../pets/usarGuia.ts';
import {ligarDemo} from '../demo.ts';

/* O topo mostra o mapa 3D de verdade (a tela é transparente em cima, main.tsx: sobreOMapa) e a
   câmera passeia devagar em volta do campus enquanto a pessoa lê (cena.ts: "mapa-passeio"). */
function CabecaMapa({radar = false}: {radar?: boolean}) {
  useEffect(() => {
    dispatchEvent(new CustomEvent('mapa-passeio', {detail: true}));
    return () => { dispatchEvent(new CustomEvent('mapa-passeio', {detail: false})); };
  }, []);
  return (
    <div className="abertura-mapa abertura-mapa--vivo" aria-hidden="true">
      {radar && <span className="ab-radar"><i /><i /><i /><b /></span>}
    </div>
  );
}

/* Entrada da introdução (08/12): cada tela entra em cascata (--i em app.css, .ab-*), o título
   sobe palavra por palavra e o bichinho chega com brilhos. Só transform e opacity, e
   nada disso roda com prefers-reduced-motion. */
function Titulo({texto}: {texto: string}) {
  const palavras = texto.split(' ');
  return (
    <h1 className="t-h1 abertura-titulo ab-titulo" aria-label={texto}>
      {palavras.map((p, i) => <Fragment key={i}>{i ? " " : ""}<span className="ab-palavra" aria-hidden="true" style={{"--p": i} as CSSProperties}>{p}</span></Fragment>)}
    </h1>
  );
}

function Estrela({tamanho, humor, pet}: {tamanho: number; humor: string; pet: Parameters<typeof Milton>[0]['petAntes']}) {
  return (
    <span className="ab-estrela" style={{'--t': `${tamanho}px`} as CSSProperties}>
      <Milton tamanho={tamanho} humor={humor} petAntes={pet} />
      <span className="ab-brilhos" aria-hidden="true"><i /><i /><i /><i /></span>
    </span>
  );
}

/* Progresso da introdução: boas-vindas, quem é você, conta, local, tema, leve e o app. */
const TOTAL_PASSOS = 7;
function Passos({atual}: {atual: number}) {
  return (
    <div className="ab-passos" role="progressbar" aria-valuemin={1} aria-valuemax={TOTAL_PASSOS} aria-valuenow={atual + 1} aria-label={`Passo ${atual + 1} de ${TOTAL_PASSOS}`}>
      {Array.from({length: TOTAL_PASSOS}, (_, i) => <i key={i} className={i < atual ? 'feito' : i === atual ? 'agora' : ''} />)}
    </div>
  );
}

/* Clareia ou escurece em círculo a partir do toque (View Transitions); sem suporte, troca direto. */
function trocarTemaDe(el: HTMLElement | null, aplicar: () => void) {
  const doc = document as Document & {startViewTransition?: (f: () => void) => {ready: Promise<void>; finished: Promise<void>}};
  if (!el || !doc.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) { aplicar(); return; }
  const r = el.getBoundingClientRect();
  const x = r.left + 30, y = r.top + r.height / 2;
  const raio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const raiz = document.documentElement;
  raiz.dataset.vt = 'tema';
  raiz.style.setProperty('--vt-x', `${x}px`); raiz.style.setProperty('--vt-y', `${y}px`); raiz.style.setProperty('--vt-r', `${raio}px`);
  const limpar = () => { delete raiz.dataset.vt; };
  try {
    const t = doc.startViewTransition(aplicar);
    t.ready.catch(() => {});
    t.finished.then(limpar, limpar);
  } catch { limpar(); aplicar(); }
}

// Sair da introdução direto pro mapa ainda passa pelo pacotinho (o fim do cadastro).
const terminar = () => { gravar(CHAVES.boasVindas, true); irDepoisDaIntro(); };

/* Fim da introdução: aluno e professor contam a grade; visitante vai direto pro mapa. */
function fimDaIntro() {
  gravar(CHAVES.boasVindas, true);
  if (ler<string>(CHAVES.publico, '') === 'externo') irDepoisDaIntro();
  else irPara('grade', {substituir: true});
}

/* Quem é você (08/12): muda o que o app pede depois (visitante não precisa da grade). */
function Publico() {
  const [publico, setPublico] = useGuardado<string>(CHAVES.publico, '');
  const OPCOES: [string, string, string, string][] = [
    ['aluno', 'Sou aluno(a)', 'Grade, salas, RU e eventos', 'badges/aula'],
    ['professor', 'Sou professor(a)', 'Suas turmas, salas e avisos', 'badges/evento'],
    ['externo', 'Estou visitando', 'Só o mapa, o RU e os eventos', 'badges/ru'],
  ];
  return (
    <div className="abertura bv-intro">
      <CabecaMapa />
      <div className="abertura-corpo">
        <Passos atual={1} />
        <Estrela tamanho={64} humor="feliz" pet="guara" />
        <Titulo texto="Quem é você no campus?" />
        <div className="lista-opcoes abertura-opcoes" role="radiogroup" aria-label="Quem é você">
          {OPCOES.map(([id, titulo, texto, icone], i) => (
            <button key={id} type="button" role="radio" aria-checked={publico === id} style={{'--i': i} as CSSProperties} className={`opcao ${publico === id ? 'opcao--ativa' : ''}`} onClick={() => setPublico(id)}>
              <span className="ab-tile-icone" aria-hidden="true"><Icone nome={icone} tamanho={30} /></span>
              <span className="opcao-texto"><strong>{titulo}</strong><small>{texto}</small></span>
            </button>
          ))}
        </div>
        <div className="abertura-rodape">
          <Botao bloco disabled={!publico} onClick={() => irPara('boas-vindas/conta', {substituir: true})}>Continuar</Botao>
        </div>
      </div>
    </div>
  );
}

/* Entrar com o Google logo no começo (ou pular): a volta do Google cai de novo nesta tela. */
function Conta() {
  const {usuario, carregando} = useConta();
  const [indo, setIndo] = useState(false);
  const seguir = () => irPara('boas-vindas/local', {substituir: true});
  // sem conta configurada neste site (ex.: desenvolvimento sem Supabase), o passo some
  useEffect(() => { if (!contaDisponivel) seguir(); }, []);
  if (!contaDisponivel) return null;
  return (
    <div className="abertura bv-intro">
      <CabecaMapa />
      <div className="abertura-corpo">
        <Passos atual={2} />
        <Estrela tamanho={64} humor={usuario ? 'feliz' : 'apontando'} pet="tami" />
        <Titulo texto={usuario ? `Pronto, ${usuario.nome}!` : 'Entra com o Google?'} />
        <p className="t-pequeno centro">{usuario ? 'Sua grade, o perfil do RU e suas avaliações ficam salvos em qualquer aparelho.' : 'Assim sua grade, o perfil do RU e suas avaliações ficam salvos em qualquer aparelho.'}</p>
        <div className="abertura-rodape">
          {usuario ? <Botao bloco onClick={seguir}>Continuar</Botao> : (
            <>
              <button type="button" className="botao-google" disabled={indo || carregando} onClick={() => { setIndo(true); void entrarComGoogle().catch(() => setIndo(false)); }}>
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
                {indo ? 'Abrindo o Google…' : 'Entrar com o Google'}
              </button>
              <Botao tipo="texto" onClick={seguir}>Pular por agora</Botao>
              <p className="t-legenda centro ab-lgpd">Ao entrar, você concorda com os <a href="/assets/termos.html" target="_blank" rel="noopener">termos de uso e privacidade</a>. Dá pra ver e apagar seus dados no Perfil (LGPD).</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* Baixar o app (08/12, para todos): Play Store no Android, App Store no iPhone (links do
   build); sem link de loja, instala pelo navegador. Já instalado, o passo nem aparece. */
/* Selos das lojas no desenho oficial (fundo preto, logo e "Disponível no / Baixar na"). */
const LOGO_PLAY = (
  <svg aria-hidden="true" viewBox="0 0 24 26" className="loja-logo">
    <path d="M1.2.6 13.4 12.9 1.2 25.2c-.4-.2-.7-.7-.7-1.3V1.9c0-.6.3-1.1.7-1.3z" fill="#2196f3" />
    <path d="M17.6 8.7 13.4 12.9 1.2.6c.3-.2.8-.2 1.2 0l15.2 8.1z" fill="#4caf50" />
    <path d="M17.6 17.1 2.4 25.3c-.4.2-.9.2-1.2-.1l12.2-12.3 4.2 4.2z" fill="#f44336" />
    <path d="M22.4 11.5c.9.5.9 1.8 0 2.3l-4.8 2.6-4.2-4.2 4.2-4.2 4.8 2.6v.9z" fill="#ffc107" />
  </svg>
);
const LOGO_APPLE = (
  <svg aria-hidden="true" viewBox="0 0 24 28" className="loja-logo">
    <path fill="#fff" d="M19.7 14.9c0-3.4 2.8-5 2.9-5.1-1.6-2.3-4-2.6-4.9-2.6-2.1-.2-4 1.2-5.1 1.2-1 0-2.7-1.2-4.4-1.2-2.3 0-4.4 1.3-5.5 3.3-2.4 4.1-.6 10.2 1.7 13.5 1.1 1.6 2.5 3.4 4.2 3.4 1.7-.1 2.3-1.1 4.4-1.1 2 0 2.6 1.1 4.4 1.1 1.8 0 3-1.6 4.1-3.3 1.3-1.9 1.8-3.7 1.8-3.8 0 0-3.5-1.4-3.6-5.4zM16.4 4.9c.9-1.1 1.6-2.7 1.4-4.2-1.3.1-3 .9-3.9 2-.9 1-1.6 2.6-1.4 4.1 1.5.1 3-.8 3.9-1.9z" />
  </svg>
);

/* Baixar o app (08/12, para todos): Play Store no Android, App Store no iPhone (links do
   build); sem link de loja, instala pelo navegador. Já instalado, o passo nem aparece. */
function BaixeOApp() {
  const podeInstalar = usePodeInstalar();
  const g = useGuia();
  useEffect(() => { if (instalado()) fimDaIntro(); }, []);
  const vantagens: [string, string][] = [
    ['Avisos na hora', 'Próxima aula, fila do RU e eventos'],
    ['Funciona sem internet', 'Mapa, rotas e cardápio salvos'],
    ['Abre num toque', 'Direto no mapa, sem abrir o navegador'],
  ];
  const ios = ehIos(), android = !ios;
  const abrirLoja = async (loja: string) => {
    if (loja) { location.href = loja; return; }
    if (podeInstalar) { if (await instalarPeloNavegador()) fimDaIntro(); return; }
    alert(comoInstalar());
  };
  return (
    <div className="abertura bv-intro bv-app">
      <CabecaMapa />
      <div className="abertura-corpo">
        <Passos atual={6} />
        <div className="bv-app-icone" aria-hidden="true"><Estrela tamanho={60} humor="feliz" pet="bia" /></div>
        <Titulo texto={`Leve ${g.o} no bolso`} />
        <p className="t-pequeno centro">O app é grátis e ocupa pouco espaço.</p>
        <ul className="bv-app-vantagens">
          {vantagens.map(([titulo, texto], i) => (
            <li key={titulo} style={{'--i': i} as CSSProperties}><span className="bv-app-check" aria-hidden="true"><svg viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7.2 5.8 10 11 4.2" /></svg></span><span><strong>{titulo}</strong><small>{texto}</small></span></li>
          ))}
        </ul>
        <div className="abertura-rodape">
          <div className="lojas lojas--oficial">
            {(android || !LOJA_APPLE) && <button type="button" className="loja-selo" onClick={() => void abrirLoja(LOJA_PLAY)} aria-label="Disponível no Google Play">{LOGO_PLAY}<span><small>DISPONÍVEL NO</small>Google Play</span></button>}
            {(ios || !LOJA_PLAY) && <button type="button" className="loja-selo" onClick={() => void abrirLoja(LOJA_APPLE)} aria-label="Baixar na App Store">{LOGO_APPLE}<span><small>Baixar na</small>App Store</span></button>}
          </div>
          <Botao tipo="texto" onClick={fimDaIntro}>Continuar no navegador</Botao>
        </div>
      </div>
    </div>
  );
}

/* (08/12) Primeira tela interativa: cada atalho é um botão; tocar faz o bichinho reagir, falar
   o que aquilo faz (balão) e o mapa lá em cima mostrar (a câmera vai até o prédio). Tocar no
   bichinho também responde. */
const FALAS_PET = ['Oi! Toca em mim de novo 😄', 'Eu conheço cada canto da FCTE.', 'Bora achar sua próxima aula?', 'Prometo não te deixar perder o RU.'];
function BoasVindas() {
  const tiles = [
    {icone: 'badges/aula', texto: 'Acho sua\nsala', fala: 'Digita "I2" ou "lab de hardware" e eu traço o caminho até a porta.', humor: 'apontando', alvo: 'uac'},
    {icone: 'badges/ru', texto: 'Monto seu\nprato', fala: 'Vejo o cardápio do dia e monto um prato do seu jeito: vegano, sem lactose…', humor: 'feliz', alvo: 'ru'},
    {icone: 'badges/evento', texto: 'Te aviso de\neventos', fala: 'Palestra, hackathon, festa: aviso o que combina com você.', humor: 'comemorando', alvo: 'ldtea'},
  ];
  const g = useGuia();
  const [fala, setFala] = useState('');
  const [humor, setHumor] = useState('feliz');
  const [escolhido, setEscolhido] = useState(-1);
  const [toques, setToques] = useState(0);
  const tocar = (i: number) => {
    const t = tiles[i];
    setEscolhido(i); setFala(t.fala); setHumor(t.humor);
    try { navigator.vibrate?.(12); } catch { /* ok */ }
    dispatchEvent(new CustomEvent('mapa-mostrar', {detail: t.alvo}));   // o mapa voa até o prédio (cena.ts)
  };
  const cutucar = () => { setToques((n) => n + 1); setFala(FALAS_PET[toques % FALAS_PET.length]); setHumor(toques % 2 ? 'feliz' : 'comemorando'); setEscolhido(-1); try { navigator.vibrate?.(8); } catch { /* ok */ } };
  // Quem começa a introdução de novo termina escolhendo o agente (o "agora não" do pacotinho
  // vale pela sessão e escondia a escolha de quem refazia o cadastro).
  useEffect(() => { try { sessionStorage.removeItem(CHAVE_PACOTINHO_DEPOIS); } catch { /* ok */ } }, []);
  return (
    <div className="abertura bv-intro bv-intro--primeira">
      <CabecaMapa />
      <div className="abertura-corpo">
        <Passos atual={0} />
        <button type="button" className="ab-pet-toque" onClick={cutucar} aria-label={`Cutucar ${g.o}`}>
          <Estrela key={toques} tamanho={92} humor={humor} pet="bia" />
        </button>
        <Titulo texto={`Oi, eu sou ${g.o}`} />
        {fala
          ? <p key={fala} className="ab-balao" role="status">{fala}</p>
          : <p className="t-pequeno centro">Te ajudo a achar salas, comer bem no RU e não perder nada do campus. Toca num desses:</p>}
        <ul className="tiles">
          {tiles.map((t, i) => (
            <li key={t.texto} style={{'--i': i} as CSSProperties}>
              <button type="button" className={`ab-tile ${escolhido === i ? 'ab-tile--ativo' : ''}`} aria-pressed={escolhido === i} onClick={() => tocar(i)}>
                <span className="ab-tile-icone"><Icone nome={t.icone} tamanho={34} /></span><span style={{whiteSpace: 'pre-line'}}>{t.texto}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="abertura-rodape">
          <Botao bloco className="ab-brilha" onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            estourarConfete(r.left + r.width / 2, r.top + r.height / 2);
            irPara('boas-vindas/quem', {substituir: true});
          }}>Vamos lá</Botao>
          <Botao tipo="texto" onClick={() => terminar()}>Já conheço, ir pro mapa</Botao>
          <button type="button" className="link-acao ab-demo" onClick={() => ligarDemo('/')}>Só quero ver: abrir a demonstração</button>
        </div>
      </div>
    </div>
  );
}

function Localizacao() {
  const [pedindo, setPedindo] = useState(false);
  const depois = () => irPara('boas-vindas/tema', {substituir: true});
  const permitir = () => {
    if (!('geolocation' in navigator)) { depois(); return; }
    setPedindo(true);
    navigator.geolocation.getCurrentPosition(
      () => { gravar(CHAVES.localizacao, true); depois(); },
      () => { gravar(CHAVES.localizacao, false); depois(); },
      {enableHighAccuracy: true, timeout: 15000},
    );
  };
  return (
    <div className="abertura bv-intro">
      <CabecaMapa radar />
      <div className="abertura-corpo">
        <Passos atual={3} />
        <Estrela tamanho={72} humor="apontando" pet="guara" />
        <Titulo texto="Posso usar sua localização?" />
        <p className="t-pequeno centro">Pra te guiar no campus e avisar quando sua aula estiver perto.</p>
        <div className="aviso-privacidade"><Icone nome="sistema/privacidade" tamanho={26} /><p>Fica só no seu celular e não é guardada (LGPD). Dá pra desligar no Perfil.</p></div>
        <div className="abertura-rodape">
          <Botao bloco onClick={permitir} disabled={pedindo}>{pedindo ? 'Esperando o celular…' : 'Permitir'}</Botao>
          <Botao tipo="texto" onClick={depois}>Agora não</Botao>
        </div>
      </div>
    </div>
  );
}

/* Tema na primeira abertura (28/11): segue o celular por padrão, troca na hora. */
function Tema() {
  const [pref, setPref] = useState(() => window.temaFcte?.preferencia() || 'auto');
  const escolher = (p: string, el: HTMLElement | null) => {
    if (p === pref) return;
    try { localStorage.setItem('tema', p); } catch { /* ok */ }
    trocarTemaDe(el, () => { window.temaFcte?.aplicar(p); flushSync(() => setPref(p)); });
  };
  const OPCOES = [['auto', 'Igual ao celular', 'Muda sozinho com o sistema'], ['claro', 'Claro', 'Papel creme, bom no sol'], ['escuro', 'Escuro', 'Azul profundo, bom à noite']];
  return (
    <div className="abertura bv-intro">
      <CabecaMapa />
      <div className="abertura-corpo">
        <Passos atual={4} />
        <Estrela tamanho={64} humor="feliz" pet="tami" />
        <Titulo texto="Claro ou escuro?" />
        <div className="lista-opcoes abertura-opcoes" role="radiogroup" aria-label="Tema">
          {OPCOES.map(([id, titulo, texto], i) => (
            <button key={id} type="button" role="radio" aria-checked={pref === id} style={{'--i': i} as CSSProperties} className={`opcao ${pref === id ? 'opcao--ativa' : ''}`} onClick={(e) => escolher(id, e.currentTarget)}>
              <span className={`amostra-tema amostra-tema--${id}`} aria-hidden="true" />
              <span className="opcao-texto"><strong>{titulo}</strong><small>{texto}</small></span>
            </button>
          ))}
        </div>
        <p className="t-legenda centro">Dá pra trocar depois no Perfil.</p>
        <div className="abertura-rodape"><Botao bloco onClick={() => irPara('boas-vindas/leve', {substituir: true})}>Continuar</Botao></div>
      </div>
    </div>
  );
}

/* Modo leve na primeira abertura (desligado por padrão). Ligar recarrega o mapa no fim. */
function Leve() {
  const [leve, setLeve] = useState(MODO_LEVE);
  const fim = () => {
    definirModoLeve(leve);
    gravar(CHAVES.boasVindas, true);
    // Ligar ou desligar o leve recarrega o mapa: volta direto no passo do app.
    if (leve !== MODO_LEVE) { location.replace('/?tela=boas-vindas/app'); return; }
    irPara('boas-vindas/app', {substituir: true});
  };
  return (
    <div className="abertura bv-intro">
      <CabecaMapa />
      <div className="abertura-corpo">
        <Passos atual={5} />
        <Estrela tamanho={64} humor="pensando" pet="bolinha" />
        <Titulo texto="O mapa tá rodando liso?" />
        <p className="t-pequeno centro">Se o celular estiver travando, o modo leve tira sombras e detalhes do 3D.</p>
        <div className="lista-opcoes abertura-opcoes" role="radiogroup" aria-label="Modo do mapa">
          <button type="button" role="radio" aria-checked={!leve} style={{'--i': 0} as CSSProperties} className={`opcao ${!leve ? 'opcao--ativa' : ''}`} onClick={() => setLeve(false)}>
            <span className="ab-velocimetro ab-velocimetro--rapido" aria-hidden="true"><i /></span>
            <span className="opcao-texto"><strong>Tá liso, deixa completo</strong><small>Sombras, luzes e o mapa inteiro animado</small></span>
          </button>
          <button type="button" role="radio" aria-checked={leve} style={{'--i': 1} as CSSProperties} className={`opcao ${leve ? 'opcao--ativa' : ''}`} onClick={() => setLeve(true)}>
            <span className="ab-velocimetro" aria-hidden="true"><i /></span>
            <span className="opcao-texto"><strong>Tá travando, usa o leve</strong><small>Menos detalhe, mais rápido</small></span>
          </button>
        </div>
        <div className="abertura-rodape"><Botao bloco onClick={fim}>Continuar</Botao><Botao tipo="texto" onClick={() => { gravar(CHAVES.boasVindas, true); irDepoisDaIntro(); }}>Pular e ir pro mapa</Botao></div>
      </div>
    </div>
  );
}

/* (08/12) Na primeira abertura o cartão esperava nada: aparecia com a parte de cima ainda em
   branco e o mapa chegava depois. Agora a tela só entra quando o mapa 3D já desenhou (main.ts:
   evento "mapa-pronto"); se o mapa não vier em 10 s, entra assim mesmo. */
function useMapaPronto(): boolean {
  const [pronto, setPronto] = useState(() => document.documentElement.classList.contains('mapa-pronto'));
  useEffect(() => {
    if (pronto) return;
    const ok = () => setPronto(true);
    addEventListener('mapa-pronto', ok);
    const t = setTimeout(ok, 10000);
    return () => { removeEventListener('mapa-pronto', ok); clearTimeout(t); };
  }, [pronto]);
  return pronto;
}

export function Abertura({tela}: {tela: string}) {
  const pronto = useMapaPronto();
  if (!pronto) return null;
  if (tela === 'boas-vindas/local') return <Localizacao />;
  if (tela === 'boas-vindas/tema') return <Tema />;
  if (tela === 'boas-vindas/leve') return <Leve />;
  if (tela === 'boas-vindas/quem') return <Publico />;
  if (tela === 'boas-vindas/conta') return <Conta />;
  if (tela === 'boas-vindas/app') return <BaixeOApp />;
  return <BoasVindas />;
}
