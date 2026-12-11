/* 01 · Primeira abertura (Figma 38:878). (11/12) Antes do mapa (Comeco.tsx): abertura, baixar o
   app, do seu jeito, Google, localização, universidade e campus; depois o pacotinho (escolher o
   pet) com o mapa carregando por trás. Aqui, já com o mapa: o pet se apresenta e quem é você; no
   fim, a grade só para aluno e professor (visitante vai direto pro mapa). */
import {Fragment, useEffect, useState, type CSSProperties} from 'react';
import {Botao, Milton} from '../../ui/componentes.tsx';
import {Icone} from '../../ui/Icone.tsx';
import {Carregando} from '../../ui/Carregando.tsx';
import {Comeco} from './Comeco.tsx';
import {irDepoisDaIntro, irPara} from '../navegacao.ts';
import {CHAVES, gravar, ler, useGuardado} from '../armazem.ts';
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

/* Progresso da parte com o mapa: o pet se apresenta e quem é você (o resto vem antes, Comeco.tsx). */
const TOTAL_PASSOS = 2;
function Passos({atual}: {atual: number}) {
  return (
    <div className="ab-passos" role="progressbar" aria-valuemin={1} aria-valuemax={TOTAL_PASSOS} aria-valuenow={atual + 1} aria-label={`Passo ${atual + 1} de ${TOTAL_PASSOS}`}>
      {Array.from({length: TOTAL_PASSOS}, (_, i) => <i key={i} className={i < atual ? 'feito' : i === atual ? 'agora' : ''} />)}
    </div>
  );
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
          <Botao bloco disabled={!publico} onClick={fimDaIntro}>Continuar</Botao>
        </div>
      </div>
    </div>
  );
}

/* (08/12) Primeira tela interativa: cada atalho é um botão; tocar faz o bichinho reagir, falar
   o que aquilo faz (balão) e o mapa lá em cima mostrar (a câmera vai até o prédio). Tocar no
   bichinho também responde. */
function BoasVindas() {
  const tiles = [
    {icone: 'glifos/aula', texto: 'Salas', humor: 'apontando', alvo: 'uac'},
    {icone: 'glifos/ru', texto: 'RU', humor: 'feliz', alvo: 'ru'},
    {icone: 'glifos/evento', texto: 'Eventos', humor: 'comemorando', alvo: 'ldtea'},
  ];
  const g = useGuia();
  const [humor, setHumor] = useState('feliz');
  const [escolhido, setEscolhido] = useState(-1);
  const [toques, setToques] = useState(0);
  const tocar = (i: number) => {
    const t = tiles[i];
    setEscolhido(i); setHumor(t.humor);
    try { navigator.vibrate?.(12); } catch { /* ok */ }
    dispatchEvent(new CustomEvent('mapa-mostrar', {detail: t.alvo}));   // o mapa voa até o prédio (cena.ts)
  };
  const cutucar = () => { setToques((n) => n + 1); setHumor(toques % 2 ? 'feliz' : 'comemorando'); setEscolhido(-1); try { navigator.vibrate?.(8); } catch { /* ok */ } };
  return (
    <div className="abertura bv-intro bv-intro--primeira">
      <CabecaMapa />
      <div className="abertura-corpo">
        <Passos atual={0} />
        <button type="button" className="ab-pet-toque" onClick={cutucar} aria-label={`Cutucar ${g.o}`}>
          <Estrela key={toques} tamanho={76} humor={humor} pet="bia" />
        </button>
        <Titulo texto={`Oi, eu sou ${g.o}`} />
        {/* (11/12) primeira tela enxuta: uma frase, três atalhos discretos (tocar mostra o
            prédio no mapa lá em cima) e um botão só */}
        <p className="bv-sub">Seu guia no campus da FCTE: salas, RU e eventos num mapa 3D.</p>
        <ul className="bv-recursos" aria-label="Ver no mapa">
          {tiles.map((t, i) => (
            <li key={t.texto} style={{'--i': i} as CSSProperties}>
              <button type="button" className={`bv-recurso ${escolhido === i ? 'bv-recurso--ativo' : ''}`} aria-pressed={escolhido === i} onClick={() => tocar(i)}>
                <Icone nome={t.icone} tamanho={18} />{t.texto}
              </button>
            </li>
          ))}
        </ul>
        <div className="abertura-rodape">
          <Botao bloco className="ab-brilha" onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            estourarConfete(r.left + r.width / 2, r.top + r.height / 2);
            irPara('boas-vindas/quem', {substituir: true});
          }}>Começar</Botao>
          <div className="bv-links">
            <button type="button" onClick={() => terminar()}>Já conheço</button>
            <span aria-hidden="true" className="sep-solo"> </span>
            <button type="button" onClick={() => ligarDemo('/')}>Ver demonstração</button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* (08/12) Na primeira abertura o cartão esperava nada: aparecia com a parte de cima ainda em
   branco e o mapa chegava depois. Agora a tela só entra quando o mapa 3D já desenhou (main.ts:
   evento "mapa-pronto"); se o mapa não vier em 10 s, entra assim mesmo. */
function useMapaPronto(): boolean {
  // (11/12) monta já no primeiro desenho do mapa, ainda por baixo da logo (mapa3d/main.ts)
  const [pronto, setPronto] = useState(() => ['mapa-pronto', 'mapa-desenhou'].some((c) => document.documentElement.classList.contains(c)));
  useEffect(() => {
    if (pronto) return;
    const ok = () => setPronto(true);
    addEventListener('mapa-pronto', ok);
    addEventListener('mapa-desenhou', ok);
    const t = setTimeout(ok, 10000);
    return () => { removeEventListener('mapa-pronto', ok); removeEventListener('mapa-desenhou', ok); clearTimeout(t); };
  }, [pronto]);
  return pronto;
}

export function Abertura({tela}: {tela: string}) {
  const pronto = useMapaPronto();
  // a escolha do campus vem antes do mapa: não espera o mapa ficar pronto
  if (tela === 'boas-vindas/campus') return <Comeco />;
  if (!pronto) return <Carregando texto="Arrumando o campus…" />;
  if (tela === 'boas-vindas/quem') return <Publico />;
  return <BoasVindas />;
}
