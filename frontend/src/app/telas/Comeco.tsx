/* (11/12) Começo da introdução, antes do mapa (rota boas-vindas/campus; o mapa 3D não carrega
   aqui, campus/main.ts). Ordem: abertura (logo animada e "Começar"), baixar o app, do seu jeito
   (tema e acessibilidade), entrar com o Google, onde você está, universidade e campus. Escolhido o
   campus, segue (sem recarregar) pro pacotinho (escolher o pet, ainda sem mapa); depois o mapa daquele
   campus carrega e segue "quem é você" (Abertura.tsx), já com o pet escolhido em cima. O passo atual fica na sessão para
   a volta do Google cair no mesmo lugar. */
import {useEffect, useState, type CSSProperties} from 'react';
import {createPortal, flushSync} from 'react-dom';
import {MODO_LEVE, altoContraste, definirAltoContraste, definirModoLeve, definirTextoMaior, textoMaior} from '../../shared/modo.ts';
import {Botao} from '../../ui/componentes.tsx';
import {Icone} from '../../ui/Icone.tsx';
import {CHAVES, gravar} from '../armazem.ts';
import {irPara} from '../navegacao.ts';
import {trocarTemaDe} from '../tema-transicao.ts';
import {Pacotinho} from './preguica.ts';
import {contaDisponivel, entrarComGoogle, useConta} from '../conta.ts';
import {comoInstalar, ehIos, instalado, instalarPeloNavegador, usePodeInstalar, LOJA_APPLE, LOJA_PLAY} from '../instalar.ts';

/* Por enquanto só o Campus Gama da UnB tem mapa; os outros aparecem como "em breve".
   Coordenadas aproximadas do centro de cada campus, só para achar o mais perto. */
export const UNIVERSIDADES = [
  {id: 'unb', nome: 'UnB', completo: 'Universidade de Brasília', campi: [
    {id: 'gama', nome: 'Campus Gama', sigla: 'FCTE', extenso: 'Faculdade de Ciências e Tecnologias em Engenharia', pronto: true, lat: -15.9897, lon: -48.0446},
    {id: 'darcy', nome: 'Campus Darcy Ribeiro', sigla: '', extenso: 'Asa Norte, campus principal', pronto: false, lat: -15.7631, lon: -47.8706},
    {id: 'ceilandia', nome: 'Campus Ceilândia', sigla: 'FCE', extenso: 'Faculdade de Ceilândia', pronto: false, lat: -15.8446, lon: -48.1006},
    {id: 'planaltina', nome: 'Campus Planaltina', sigla: 'FUP', extenso: 'Faculdade UnB Planaltina', pronto: false, lat: -15.6006, lon: -47.6567},
  ]},
];

const PASSOS = ['inicio', 'app', 'jeito', 'conta', 'local', 'uni', 'campus'] as const;
type Passo = typeof PASSOS[number];
const CHAVE_PASSO = 'kampi-comeco-passo';
const pulado = (p: Passo) => (p === 'app' && instalado()) || (p === 'conta' && !contaDisponivel);

/** Distância em km entre dois pontos (haversine). */
function km(a: {lat: number; lon: number}, b: {lat: number; lon: number}): number {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
const textoKm = (d: number) => (d < 1 ? `a ${Math.round(d * 1000)} m` : `a ${d.toLocaleString('pt-BR', {maximumFractionDigits: d < 10 ? 1 : 0})} km`);

/* Mapinha desenhado nas cores da interface (tokens), atrás do radar do passo "Onde você está?".
   Ilustração genérica de bairro: quadras, ruas, praça com árvores, lago e um caminho até você. */
function MapaDesenhado() {
  const quadras: [number, number, number, number][] = [
    [8, 8, 92, 70], [116, 8, 88, 70], [220, 8, 132, 52],
    [8, 94, 92, 92], [220, 76, 60, 110], [296, 76, 56, 110],
    [8, 202, 60, 150], [84, 202, 120, 66], [220, 202, 132, 66],
    [84, 284, 120, 68], [220, 284, 132, 68],
  ];
  const predios: [number, number, number, number][] = [
    [18, 18, 30, 22], [56, 18, 34, 34], [126, 18, 40, 24], [174, 18, 22, 46], [232, 18, 44, 30], [286, 18, 54, 26],
    [18, 104, 36, 28], [230, 86, 40, 36], [306, 86, 36, 52], [306, 146, 36, 30], [230, 140, 40, 36],
    [18, 212, 40, 40], [18, 262, 40, 34], [94, 212, 44, 30], [148, 212, 46, 46], [232, 212, 52, 44], [296, 212, 46, 26],
    [94, 294, 34, 48], [138, 294, 56, 26], [232, 294, 40, 48], [282, 294, 60, 36],
  ];
  const arvores: [number, number, number][] = [[132, 112, 9], [150, 128, 7], [190, 110, 8], [128, 168, 8], [196, 172, 9], [176, 150, 6]];
  return (
    <svg className="esc-mapa" viewBox="0 0 360 360" preserveAspectRatio="xMidYMid slice">
      <rect className="esc-mapa-rua" width="360" height="360" />
      {quadras.map(([x, y, w, h], i) => <rect key={`q${i}`} className="esc-mapa-quadra" x={x} y={y} width={w} height={h} rx="10" />)}
      <rect className="esc-mapa-praca" x="116" y="94" width="88" height="92" rx="14" />
      <path className="esc-mapa-lago" d="M20 120c14-12 46-10 56 4 10 16 2 38-16 46-18 8-42 0-46-16-3-12-2-26 6-34z" />
      {predios.map(([x, y, w, h], i) => <rect key={`p${i}`} className="esc-mapa-predio" x={x} y={y} width={w} height={h} rx="5" />)}
      <path className="esc-mapa-trilha" d="M126 140c20-14 50-14 68 0" />
      {arvores.map(([x, y, r], i) => <circle key={`a${i}`} className="esc-mapa-arvore" cx={x} cy={y} r={r} />)}
      <path className="esc-mapa-avenida" d="M-10 194C80 186 140 196 212 192S320 180 370 186" />
      <path className="esc-mapa-caminho" d="M180 180C200 230 250 238 268 276" />
      <g className="esc-mapa-marca esc-mapa-marca--ru" transform="translate(268 276)"><circle r="9" /><circle className="esc-mapa-marca-miolo" r="3.5" /></g>
      <g className="esc-mapa-marca esc-mapa-marca--eventos" transform="translate(70 230)"><circle r="7" /><circle className="esc-mapa-marca-miolo" r="2.8" /></g>
      <g className="esc-mapa-marca esc-mapa-marca--perfil" transform="translate(300 40)"><circle r="7" /><circle className="esc-mapa-marca-miolo" r="2.8" /></g>
    </svg>
  );
}

/* Selos das lojas no desenho oficial. */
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

function Chave({titulo, ligado, aoMudar}: {titulo: string; ligado: boolean; aoMudar: (v: boolean) => void}) {
  return (
    <button type="button" role="switch" aria-checked={ligado} className="esc-chave" onClick={() => aoMudar(!ligado)}>
      <span>{titulo}</span><i aria-hidden="true" />
    </button>
  );
}

export function Comeco() {
  const [passo, setPassoBruto] = useState<Passo>(() => {
    try { const p = sessionStorage.getItem(CHAVE_PASSO) as Passo | null; if (p && PASSOS.includes(p)) return p; } catch { /* ok */ }
    return 'inicio';
  });
  const setPasso = (p: Passo) => { try { sessionStorage.setItem(CHAVE_PASSO, p); } catch { /* ok */ } setPassoBruto(p); };
  const andar = (dir: 1 | -1) => {
    let i = PASSOS.indexOf(passo) + dir;
    while (i > 0 && i < PASSOS.length - 1 && pulado(PASSOS[i])) i += dir;
    setPasso(PASSOS[Math.max(0, Math.min(PASSOS.length - 1, i))]);
  };
  const seguir = () => andar(1);

  // (11/12) A tela de carregamento (#abertura, index.html) É a primeira tela: a logo e os adesivos
  // ficam onde estão e o "Começar" aparece por cima quando o app está pronto. Ao seguir, ela some
  // e revela o próximo passo; voltando ao início, ela volta.
  useEffect(() => {
    document.getElementById('abertura')?.classList.toggle('saindo', passo !== 'inicio');
  }, [passo]);
  // com a logo montada e o último adesivo assentado (~2 s desde a abertura da página), os adesivos se afastam e o botão entra
  const [atraso] = useState(() => Math.max(500, 2000 - performance.now()));
  useEffect(() => {
    const ab = document.getElementById('abertura');
    // um caminho de flutuar diferente para cada adesivo, sorteado a cada abertura
    const s = (n: number) => `${Math.round((Math.random() * 2 - 1) * n)}px`;
    ab?.querySelectorAll<HTMLElement>('.ab-ad').forEach((el) => {
      for (const k of ['f1', 'f2', 'f3']) { el.style.setProperty(`--${k}x`, s(26)); el.style.setProperty(`--${k}y`, s(30)); }
      el.style.setProperty('--fr', `${Math.round(4 + Math.random() * 12)}deg`);
      el.style.setProperty('--fd', `${(7 + Math.random() * 6).toFixed(1)}s`);
      el.style.setProperty('--fa', `${(-Math.random() * 2).toFixed(1)}s`);
    });
    const t = setTimeout(() => ab?.classList.add('ab--pronta'), atraso);
    return () => clearTimeout(t);
  }, [atraso]);

  // escolhas
  const [uni, setUni] = useState(UNIVERSIDADES[0].id);
  const [campus, setCampus] = useState('gama');
  const [busca, setBusca] = useState('');
  const [onde, setOnde] = useState<{lat: number; lon: number} | null>(null);
  const [pedindo, setPedindo] = useState(false);
  const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const distUni = (u: typeof UNIVERSIDADES[number]) => (onde ? Math.min(...u.campi.map((c) => km(onde, c))) : Infinity);
  const achadas = UNIVERSIDADES.filter((u) => !busca || norm(`${u.nome} ${u.completo}`).includes(norm(busca)))
    .sort((a, b) => distUni(a) - distUni(b));
  const universidade = UNIVERSIDADES.find((u) => u.id === uni)!;

  const usarLocalizacao = () => {
    if (!('geolocation' in navigator)) { seguir(); return; }
    setPedindo(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = {lat: pos.coords.latitude, lon: pos.coords.longitude};
        gravar(CHAVES.localizacao, true);
        setOnde(p);
        // a universidade e o campus (com mapa) mais perto já vêm marcados
        const perto = [...UNIVERSIDADES].sort((a, b) => Math.min(...a.campi.map((c) => km(p, c))) - Math.min(...b.campi.map((c) => km(p, c))))[0];
        setUni(perto.id);
        const prontos = perto.campi.filter((c) => c.pronto).sort((a, b) => km(p, a) - km(p, b));
        if (prontos[0]) setCampus(prontos[0].id);
        setPedindo(false); seguir();
      },
      () => { gravar(CHAVES.localizacao, false); setPedindo(false); seguir(); },
      {enableHighAccuracy: false, timeout: 15000, maximumAge: 300000},
    );
  };

  // o pacotinho (próxima tela) já vai baixando enquanto a pessoa escolhe universidade e campus
  useEffect(() => { if (passo === 'uni' || passo === 'campus') Pacotinho.preCarregar(); }, [passo]);

  const carregar = () => {
    gravar(CHAVES.campus, `${uni}/${campus}`);
    try { sessionStorage.removeItem(CHAVE_PASSO); } catch { /* ok */ }
    // (11/12) segue pro pacotinho sem recarregar, com a mesma transição das outras telas; o mapa
    // do campus escolhido só carrega depois do pet. A logo de abertura volta ao estado de
    // carregando (adesivos perto da logo) para cobrir o mapa carregando em "quem é você".
    const ab = document.getElementById('abertura');
    ab?.classList.remove('ab--pronta', 'saindo');
    irPara('pacotinho', {substituir: true});
  };

  if (passo === 'inicio') {
    return (
      // portal no body: dentro da .app-tela (z 30) o botão ficaria por baixo da abertura (z 100)
      createPortal(<div className="esc-comecar" style={{animationDelay: `${atraso + 900}ms`}}>
        <Botao bloco onClick={seguir}>Começar</Botao>
      </div>, document.body)
    );
  }

  const visiveis = PASSOS.slice(1).filter((p) => !pulado(p));
  const atual = visiveis.indexOf(passo);
  return (
    <div className="esc" key={passo}>
      <header className="esc-topo">
        <button type="button" className="esc-voltar" onClick={() => andar(-1)} aria-label="Voltar"><Icone nome="acoes/voltar" tamanho={22} /></button>
        <div className="esc-pontos" role="progressbar" aria-valuemin={1} aria-valuemax={visiveis.length} aria-valuenow={atual + 1} aria-label={`Passo ${atual + 1} de ${visiveis.length}`}>
          {visiveis.map((p, i) => <i key={p} className={i < atual ? 'feito' : i === atual ? 'agora' : ''} />)}
        </div>
        <span className="esc-topo-lado" aria-hidden="true" />
      </header>
      {passo === 'app' && <PassoApp seguir={seguir} />}
      {passo === 'jeito' && <PassoJeito seguir={seguir} />}
      {passo === 'conta' && <PassoConta seguir={seguir} />}
      {passo === 'local' && (
        <>
          <h1 className="esc-titulo">Onde você está?</h1>
          <p className="esc-legenda">Pra achar a universidade e o campus mais perto de você.</p>
          <div className="esc-ilustra esc-ilustra--mapa" aria-hidden="true"><MapaDesenhado /><span className="ab-radar"><i /><i /><i /><b /></span></div>
          <p className="nota-sutil aviso-privacidade aviso-privacidade--curto" role="note"><Icone nome="sistema/privacidade" tamanho={18} />Fica só no seu celular. Dá pra desligar no Perfil.</p>
          <div className="esc-rodape">
            <Botao bloco onClick={usarLocalizacao} disabled={pedindo}>{pedindo ? 'Esperando o celular…' : 'Usar minha localização'}</Botao>
            <Botao tipo="texto" onClick={seguir}>Escolher na mão</Botao>
          </div>
        </>
      )}
      {passo === 'uni' && (
        <>
          <h1 className="esc-titulo">Sua universidade</h1>
          <p className="esc-legenda">{onde ? 'A mais perto de você já está marcada.' : 'Escolha onde você estuda para ver o mapa do seu campus.'}</p>
          <div className="esc-bloco">
            <label className="esc-busca">
              <Icone nome="acoes/buscar" tamanho={20} />
              <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar universidade" aria-label="Buscar universidade" />
            </label>
            <div className="esc-lista" role="radiogroup" aria-label="Universidade">
              {achadas.map((u) => (
                <button key={u.id} type="button" role="radio" aria-checked={uni === u.id}
                  className={`esc-uni ${uni === u.id ? 'esc-ativo' : ''}`} onClick={() => setUni(u.id)}>
                  <img src={`/assets/marca/${u.id}-simbolo.svg`} alt="" />
                  <strong>{u.completo}</strong>
                  {onde && <small className="esc-dist">{textoKm(distUni(u))}</small>}
                </button>
              ))}
            </div>
          </div>
          <p className="esc-nota">{achadas.length ? 'Outras universidades em breve' : 'Ainda não chegamos nessa. Por enquanto, só a UnB.'}</p>
          <div className="esc-rodape"><Botao bloco disabled={!achadas.some((u) => u.id === uni)} onClick={seguir}>Avançar</Botao></div>
        </>
      )}
      {passo === 'campus' && (
        <>
          <h1 className="esc-titulo">Seu campus</h1>
          <p className="esc-legenda">Onde você passa a maior parte do tempo.</p>
          <div className="esc-grade" role="radiogroup" aria-label={`Campi da ${universidade.nome}`}>
            {universidade.campi.map((c, i) => (
              <button key={c.id} type="button" role="radio" aria-checked={campus === c.id} disabled={!c.pronto}
                aria-label={c.pronto ? c.nome : `${c.nome}, em breve`} style={{'--i': i} as CSSProperties}
                className={`esc-campus ${campus === c.id ? 'esc-ativo' : ''}`} onClick={() => setCampus(c.id)}>
                <Icone nome={c.pronto ? 'predios/predio-azul' : 'predios/predio'} tamanho={28} />
                <strong>{c.nome.replace('Campus ', '')}</strong>
                {c.sigla && <small>{c.sigla}</small>}
                <span className="esc-campus-extenso">{c.extenso}</span>
                {onde && <small className="esc-dist">{textoKm(km(onde, c))}</small>}
              </button>
            ))}
          </div>
          <p className="esc-nota">Os outros campi chegam em breve</p>
          <div className="esc-rodape"><Botao bloco disabled={!campus} onClick={carregar}>Avançar</Botao></div>
        </>
      )}
    </div>
  );
}

function PassoApp({seguir}: {seguir: () => void}) {
  const podeInstalar = usePodeInstalar();
  const ios = ehIos();
  const abrirLoja = async (loja: string) => {
    if (loja) { location.href = loja; return; }
    if (podeInstalar) { if (await instalarPeloNavegador()) seguir(); return; }
    alert(comoInstalar());
  };
  return (
    <>
      <div className="esc-app-heroi" aria-hidden="true">
        <img className="esc-app-ad b1" src="/assets/marca/adesivos/combo-estrela.png" alt="" />
        <img className="esc-app-ad b2" src="/assets/marca/adesivos/coracao-rosa.png" alt="" />
        <img className="esc-app-ad b3" src="/assets/marca/adesivos/faisca-amarela.png" alt="" />
        <img className="esc-app-icone" src="/assets/icons/favicon.svg" alt="" />
      </div>
      <h1 className="esc-titulo esc-titulo--centro">Leva o Kampi no bolso</h1>
      <p className="esc-legenda esc-legenda--centro">Grátis, leve e sem anúncio.</p>
      <ul className="esc-vantagens">
        {([['badges/aula', 'Avisa antes de cada aula'], ['badges/ru', 'Cardápio do RU todo dia'], ['sistema/leve', 'Funciona sem internet']] as const).map(([icone, texto]) => (
          <li key={icone}><span aria-hidden="true"><Icone nome={icone} tamanho={22} /></span>{texto}</li>
        ))}
      </ul>
      <div className="esc-rodape">
        <div className="lojas lojas--oficial">
          {(!ios || !LOJA_APPLE) && <button type="button" className="loja-selo" onClick={() => void abrirLoja(LOJA_PLAY)} aria-label="Disponível no Google Play">{LOGO_PLAY}<span><small>DISPONÍVEL NO</small>Google Play</span></button>}
          {(ios || !LOJA_PLAY) && <button type="button" className="loja-selo" onClick={() => void abrirLoja(LOJA_APPLE)} aria-label="Baixar na App Store">{LOGO_APPLE}<span><small>Baixar na</small>App Store</span></button>}
        </div>
        <Botao tipo="texto" onClick={seguir}>Agora não</Botao>
      </div>
    </>
  );
}

function PassoJeito({seguir}: {seguir: () => void}) {
  const [tema, setTema] = useState(() => window.temaFcte?.preferencia() || 'auto');
  const [maior, setMaior] = useState(textoMaior);
  const [contraste, setContraste] = useState(altoContraste);
  const [leve, setLeve] = useState(MODO_LEVE);
  const escolherTema = (p: string, el: HTMLElement | null) => {
    if (p === tema) return;
    try { localStorage.setItem('tema', p); } catch { /* ok */ }
    trocarTemaDe(el, () => { window.temaFcte?.aplicar(p); flushSync(() => setTema(p)); });
  };
  const TEMAS: [string, string][] = [['auto', 'Automático'], ['claro', 'Claro'], ['escuro', 'Escuro']];
  return (
    <>
      <h1 className="esc-titulo">Do seu jeito</h1>
      <p className="esc-legenda">Dá pra mudar depois no Perfil.</p>
      <div className="esc-temas" role="radiogroup" aria-label="Tema">
        {TEMAS.map(([id, nome]) => (
          <button key={id} type="button" role="radio" aria-checked={tema === id} className={`esc-tema ${tema === id ? 'esc-ativo' : ''}`} onClick={(e) => escolherTema(id, e.currentTarget)}>
            <span className={`amostra-tema amostra-tema--${id}`} aria-hidden="true" />{nome}
          </button>
        ))}
      </div>
      <div className="esc-bloco esc-chaves">
        <Chave titulo="Texto maior" ligado={maior} aoMudar={(v) => { definirTextoMaior(v); setMaior(v); }} />
        <Chave titulo="Alto contraste" ligado={contraste} aoMudar={(v) => { definirAltoContraste(v); setContraste(v); }} />
        <Chave titulo="Mapa leve, para celular mais simples" ligado={leve} aoMudar={(v) => { definirModoLeve(v); setLeve(v); }} />
      </div>
      <div className="esc-rodape"><Botao bloco onClick={seguir}>Avançar</Botao></div>
    </>
  );
}

function PassoConta({seguir}: {seguir: () => void}) {
  const {usuario, carregando} = useConta();
  const [indo, setIndo] = useState(false);
  return (
    <>
      <h1 className="esc-titulo">{usuario ? `Pronto, ${usuario.nome}!` : 'Entra com o Google?'}</h1>
      <p className="esc-legenda">Sua grade, o RU e suas avaliações ficam salvos em qualquer aparelho.</p>
      <div className="esc-rodape">
        {usuario ? <Botao bloco onClick={seguir}>Avançar</Botao> : (
          <>
            <button type="button" className="botao-google" disabled={indo || carregando} onClick={() => { setIndo(true); void entrarComGoogle().catch(() => setIndo(false)); }}>
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
              {indo ? 'Abrindo o Google…' : 'Entrar com o Google'}
            </button>
            <Botao tipo="texto" onClick={seguir}>Agora não</Botao>
            <p className="t-legenda centro ab-lgpd">Ao entrar, você concorda com os <a href="/assets/termos.html" target="_blank" rel="noopener">termos de uso e privacidade</a>.</p>
          </>
        )}
      </div>
    </>
  );
}
