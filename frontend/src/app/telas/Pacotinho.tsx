/* Pacotinho do Cerrado: na primeira abertura a pessoa rasga o pacotinho puxando a fita de cima; os
   adesivos da marca saem voando lá de dentro, depois as cinco cartas, e ela escolhe o pet que a
   acompanha no app.
   A escolha é para sempre (não tem troca). Fica em CHAVES.pet (este aparelho) e, com conta, sobe para `preferencias` (conta.ts).
   Um toque ou Enter no pacote rasga sozinho; com movimento reduzido tudo acontece sem animação. */
import {useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as EventoPonteiro} from 'react';
import {Botao} from '../../ui/componentes.tsx';
import {irPara} from '../navegacao.ts';
import {CHAVES, CHAVE_PACOTINHO_DEPOIS, gravar, ler, useGuardado} from '../armazem.ts';
import {PETS, carregarPet, carregarPlayer, petPorId, type PetId} from '../../pets/index.ts';
import {PetVivo} from '../../pets/PetVivo.tsx';
import {COPA, FAISCA, TABUA} from '../../pets/capelo.js';
import {Adesivos, Motivo} from './PacotinhoAdesivos.tsx';
import '../pacotinho.css';

type Fase = 'fechado' | 'abrindo' | 'cartas' | 'escolhido';

const reduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const destino = (tela: string) => (tela === 'pacotinho/perfil' ? 'perfil' : ler(CHAVES.boasVindas, false) ? '' : 'boas-vindas/quem');

const AZUL = {base: '#3089dc', sombra: '#2878c8', selo: '#2371bd', luz: '#5aa4e6', escuro: '#1f63a8'};
const Y_PICOTE = 44, X0 = 16, X1 = 204;
const CORPO = `M ${X0} ${Y_PICOTE} C 9 110 9 210 ${X0} 274 L ${X1} 274 C 211 210 211 110 ${X1} ${Y_PICOTE} Z`;

/** As cores da carta. Carta é papel: no escuro ela só baixa a luz, não inverte (antenas e patas escuras continuam legíveis). */
const corDaCarta = (id: PetId) => {
  const {carta} = petPorId(id)!, c = document.documentElement.dataset.theme === 'dark' ? carta.noite : carta;
  return {'--fundo': c.fundo, '--fundo2': c.fundo2, '--tinta': c.tinta} as CSSProperties;
};

/** Borda ondulada das pontas (o picote, com a forma arredondada do app). */
function ondinha(x0: number, x1: number, y: number, n: number, altura: number): string {
  const p = (x1 - x0) / n;
  return Array.from({length: n}, (_, i) => ` Q ${(x0 + (i + 0.5) * p).toFixed(2)} ${y + altura} ${(x0 + (i + 1) * p).toFixed(2)} ${y}`).join('');
}

const Fita = () => (
  <>
    <path d={`M ${X0} 20${ondinha(X0, X1, 20, 16, -9)} L ${X1} ${Y_PICOTE} L ${X0} ${Y_PICOTE} Z`} fill={AZUL.selo} />
    <g className="pacote-puxe">
      <rect x="26" y="22" width="62" height="17" rx="8.5" fill="#fdc53a" />
      <text x="57" y="34.6" textAnchor="middle">puxe →</text>
    </g>
  </>
);

/** O símbolo da marca em negativo (capelo branco, faísca amarela). */
const Simbolo = () => <><path d={TABUA} fill="#fff" /><path d={COPA} fill="#fff" /><path d={FAISCA} fill="#fdc53a" className="pacote-faisca" /></>;

const Verso = () => (
  <svg viewBox="880 260 2320 1740" aria-hidden="true"><Simbolo /></svg>
);

/** Cinco sombras espiando de dentro: dá pra adivinhar quem é, mas não dá pra ver. */
const SOMBRAS: [x: number, y: number, extra: string][] = [
  [48, 258, 'M 31 246 a 7 7 0 1 1 11 -8 M 54 238 a 7 7 0 1 1 11 8'],
  [79, 251, 'M 72 236 C 70 225 66 221 60 220 M 86 236 C 88 225 92 221 98 220'],
  [110, 257, 'M 93 250 L 93 227 L 106 240 Z M 127 250 L 127 227 L 114 240 Z'],
  [141, 252, 'M 126 243 a 5 5 0 1 1 8 -6 M 148 237 a 5 5 0 1 1 8 6'],
  [172, 259, 'M 157 250 L 159 238 L 167 244 Z M 187 250 L 185 238 L 177 244 Z'],
];

function ArtePacote({progresso}: {progresso: number}) {
  const corte = X0 - 4 + progresso * (X1 - X0 + 12);
  return (
    <svg className="pacote-arte" viewBox="0 0 220 304" aria-hidden="true">
      <defs>
        <clipPath id="pac-corpo"><path d={CORPO} /></clipPath>
        <clipPath id="pac-preso"><rect x={corte} y="0" width="240" height={Y_PICOTE + 2} /></clipPath>
        <clipPath id="pac-solto"><rect x="-20" y="0" width={corte + 20} height={Y_PICOTE + 2} /></clipPath>
      </defs>
      <path d={`M ${X0} 271 L ${X1} 271 L ${X1} 293${ondinha(X1, X0, 293, 16, 9)} Z`} fill={AZUL.selo} />
      <g clipPath="url(#pac-corpo)">
        <rect x="0" y={Y_PICOTE} width="220" height="232" fill={AZUL.base} />
        <path d={`M 178 ${Y_PICOTE} L 220 ${Y_PICOTE} L 220 274 L 178 274 C 186 210 186 110 178 ${Y_PICOTE} Z`} fill={AZUL.sombra} />
        <path d="M 25 62 C 21 120 21 180 24 222" fill="none" stroke={AZUL.luz} strokeWidth="7" strokeLinecap="round" />
        <g className="pacote-camada" style={{'--d': 2} as CSSProperties}>
          {SOMBRAS.map(([x, y, extra], i) => (
            <g key={x} className="pacote-sombra" style={{'--i': i} as CSSProperties}>
              <path d={extra} fill={i === 1 ? 'none' : AZUL.escuro} stroke={AZUL.escuro} strokeWidth={i === 1 ? 3.4 : 2} strokeLinecap="round" strokeLinejoin="round" />
              <circle cx={x} cy={y + 6} r="19" fill={AZUL.escuro} />
              <g className="pacote-olhos"><circle cx={x - 6.5} cy={y + 2} r="2.7" fill="#fff" /><circle cx={x + 6.5} cy={y + 2} r="2.7" fill="#fff" /></g>
            </g>
          ))}
        </g>
      </g>
      <g className="pacote-camada" style={{'--d': 1} as CSSProperties}>
        <g transform="translate(56 68) scale(.0525) translate(-928 -309)"><Simbolo /></g>
        <text x="110" y="178" textAnchor="middle" className="pacote-titulo">Pacotinho</text>
        <text x="110" y="197" textAnchor="middle" className="pacote-sub">5 pets, escolha 1</text>
      </g>
      <line x1={X0 + 4} y1={Y_PICOTE} x2={X1 - 4} y2={Y_PICOTE} stroke="#fff" strokeOpacity=".75" strokeWidth="2" strokeLinecap="round" strokeDasharray="1 6" />
      <g clipPath="url(#pac-preso)"><Fita /></g>
      <g className="pacote-fita-voa">
        <g transform={`rotate(${(progresso * 24).toFixed(2)} ${corte} ${Y_PICOTE}) translate(0 ${(-progresso * 5).toFixed(2)})`}>
          <g clipPath="url(#pac-solto)"><Fita /></g>
        </g>
      </g>
    </svg>
  );
}

export function Pacotinho({tela}: {tela: string}) {
  const [pet] = useGuardado<PetId | null>(CHAVES.pet, null);
  // Do Perfil só chega quem ainda não escolheu ("Agora não"): volta pra lá no fim.
  const doPerfil = tela === 'pacotinho/perfil';
  const [fase, setFase] = useState<Fase>('fechado');
  const [progresso, setProgresso] = useState(0);
  const [escolha, setEscolha] = useState<PetId | null>(null);
  const [toques, setToques] = useState(0);
  // Enquanto as cartas voam para fora do pacote, a fileira não corta nada (sem rolagem).
  const [voando, setVoando] = useState(true);
  const pacote = useRef<HTMLButtonElement>(null);
  const lista = useRef<HTMLUListElement>(null);
  const [solta, setSolta] = useState<{x: number; y: number} | null>(null);
  const centro = useRef({x: 0, y: 0});
  const arraste = useRef<{x0: number; largura: number; moveu: boolean} | null>(null);
  // (11/12) Fileira de cartas: com o mouse dá pra arrastar pro lado (no toque a rolagem já é
  // nativa); arrastar não conta como toque na carta. Pontinhos e setas mostram que tem mais pets.
  const [atual, setAtual] = useState(0);
  const puxando = useRef<{x: number; inicio: number; moveu: boolean} | null>(null);
  const [puxandoAgora, setPuxandoAgora] = useState(false);
  const irParaCarta = (i: number) => {
    const ul = lista.current, li = ul?.children[Math.max(0, Math.min(PETS.length - 1, i))] as HTMLElement | undefined;
    if (!ul || !li) return;
    ul.scrollTo({left: li.offsetLeft + li.offsetWidth / 2 - ul.clientWidth / 2, behavior: reduzido() ? 'auto' : 'smooth'});
  };
  const aoRolar = () => {
    const ul = lista.current; if (!ul) return;
    const meio = ul.scrollLeft + ul.clientWidth / 2;
    let melhor = 0, dist = Infinity;
    Array.from(ul.children).forEach((li, i) => {
      const el = li as HTMLElement, d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - meio);
      if (d < dist) { dist = d; melhor = i; }
    });
    setAtual(melhor);
  };
  const comecarPuxar = (e: EventoPonteiro<HTMLUListElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || !lista.current) return;
    puxando.current = {x: e.clientX, inicio: lista.current.scrollLeft, moveu: false};
  };
  const puxar = (e: EventoPonteiro<HTMLUListElement>) => {
    const p = puxando.current, ul = lista.current; if (!p || !ul) return;
    const dx = e.clientX - p.x;
    if (!p.moveu && Math.abs(dx) < 6) return;
    // a classe entra na hora (sem esperar o React): com o encaixe ligado a rolagem voltaria pro lugar
    if (!p.moveu) { p.moveu = true; ul.classList.add('cartas--puxando'); setPuxandoAgora(true); ul.setPointerCapture(e.pointerId); }
    ul.scrollLeft = p.inicio - dx;
  };
  const soltar = () => {
    const p = puxando.current; if (!p) return;
    // guarda o "moveu" até o clique que vem logo depois do soltar (ele não deve escolher a carta)
    setTimeout(() => { puxando.current = null; }, 0);
    if (!p.moveu) return;
    const ul = lista.current;
    if (ul) { const i = atualDe(ul); ul.classList.remove('cartas--puxando'); irParaCarta(i); }
    setPuxandoAgora(false);
  };
  const atualDe = (ul: HTMLUListElement) => {
    const meio = ul.scrollLeft + ul.clientWidth / 2;
    let melhor = 0, dist = Infinity;
    Array.from(ul.children).forEach((li, i) => { const el = li as HTMLElement, d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - meio); if (d < dist) { dist = d; melhor = i; } });
    return melhor;
  };
  // um "empurrãozinho" quando as cartas assentam: a fileira anda um pouco e volta, mostrando que rola
  useEffect(() => {
    if (fase !== 'cartas' || voando || reduzido()) return;
    const ul = lista.current; if (!ul || ul.scrollWidth <= ul.clientWidth + 4) return;
    const ida = setTimeout(() => ul.scrollBy({left: 70, behavior: 'smooth'}), 250);
    const volta = setTimeout(() => ul.scrollBy({left: -70, behavior: 'smooth'}), 750);
    return () => { clearTimeout(ida); clearTimeout(volta); };
  }, [fase, voando]);

  // Baixa os bichos enquanto a pessoa olha o pacote fechado.
  useEffect(() => { void carregarPlayer(); for (const p of PETS) void carregarPet(p.id); }, []);

  // Já tem pet (escolheu antes, ou a conta trouxe de outro aparelho): não tem pacotinho de novo.
  useEffect(() => {
    if (pet && fase === 'fechado') irPara(destino(tela), {substituir: true});
  }, [pet, fase, tela]);

  const abrir = () => {
    if (fase !== 'fechado') return;
    const r = pacote.current?.getBoundingClientRect();
    if (r) centro.current = {x: r.left + r.width / 2, y: r.top + r.height * 0.45};
    setProgresso(1);
    setFase('abrindo');
    // 1) a fita sai e os adesivos sobem devagar pela boca do pacote; 2) só então vêm as cartas
    if (r) setSolta({x: r.left + r.width / 2, y: r.top + r.height * 0.2});
    setTimeout(() => {
      setFase('cartas');
      setTimeout(() => setVoando(false), reduzido() ? 0 : 2500);
    }, reduzido() ? 0 : 2700);
  };

  // Toque, clique ou Enter: a fita se rasga sozinha da esquerda pra direita.
  const rasgarSozinho = () => {
    if (fase !== 'fechado' || reduzido()) { abrir(); return; }
    const t0 = performance.now();
    const passo = (agora: number) => {
      const p = Math.min(1, (agora - t0) / 950), suave = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
      setProgresso(suave);
      if (p < 1) requestAnimationFrame(passo); else abrir();
    };
    requestAnimationFrame(passo);
  };

  const pegarFita = (e: EventoPonteiro<HTMLButtonElement>) => {
    if (fase !== 'fechado') return;
    const r = e.currentTarget.getBoundingClientRect();
    // só a faixa de cima do pacote é a fita
    if (e.clientY - r.top > r.height * 0.2) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    arraste.current = {x0: e.clientX, largura: r.width, moveu: false};
    endireitarPacote();
  };
  const puxarFita = (e: EventoPonteiro<HTMLButtonElement>) => {
    const a = arraste.current;
    if (!a) return;
    if (Math.abs(e.clientX - a.x0) > 6) a.moveu = true;
    const p = Math.max(0, Math.min(1, (e.clientX - a.x0) / (a.largura * 0.72)));
    setProgresso(p);
    if (p >= 1) { arraste.current = null; abrir(); }
  };
  const soltarFita = () => {
    const a = arraste.current;
    if (!a) return;
    arraste.current = null;
    if (progresso >= 0.75) { abrir(); return; }
    // soltou cedo: a fita volta pro lugar
    setProgresso(0);
  };
  // 2.5D: com o mouse, o pacote vira um pouco na direção dele e as camadas da frente andam mais.
  const virarPacote = (e: EventoPonteiro<HTMLDivElement>) => {
    const el = pacote.current;
    if (e.pointerType !== 'mouse' || !el || fase !== 'fechado' || arraste.current || reduzido()) return;
    const r = el.getBoundingClientRect();
    const px = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (innerWidth / 2)));
    const py = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (innerHeight / 2)));
    el.style.setProperty('--px', px.toFixed(3));
    el.style.setProperty('--py', py.toFixed(3));
  };
  function endireitarPacote() { pacote.current?.style.removeProperty('--px'); pacote.current?.style.removeProperty('--py'); }
  // Clique sem arrastar (inclusive Enter/Espaço) rasga sozinho.
  const clicarPacote = () => { if (!arraste.current?.moveu && progresso === 0) rasgarSozinho(); };

  // As cartas nascem do meio do pacote: cada uma guarda o caminho até a posição final.
  useLayoutEffect(() => {
    if (fase !== 'cartas' || !lista.current) return;
    for (const li of Array.from(lista.current.children) as HTMLElement[]) {
      const r = li.getBoundingClientRect();
      li.style.setProperty('--dx', `${centro.current.x - (r.left + r.width / 2)}px`);
      li.style.setProperty('--dy', `${centro.current.y - (r.top + r.height / 2)}px`);
    }
  }, [fase]);

  const inclinar = (e: EventoPonteiro<HTMLButtonElement>) => {
    if (e.pointerType !== 'mouse') return;
    const el = e.currentTarget, r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
    el.style.setProperty('--rx', `${((0.5 - y) * 14).toFixed(2)}deg`);
    el.style.setProperty('--ry', `${((x - 0.5) * 18).toFixed(2)}deg`);
  };
  const endireitar = (e: EventoPonteiro<HTMLButtonElement>) => { for (const v of ['--mx', '--my', '--rx', '--ry']) e.currentTarget.style.removeProperty(v); };

  const confirmar = () => {
    if (!escolha) return;
    gravar(CHAVES.pet, escolha);
    setFase('escolhido');
  };
  const depois = () => {
    if (doPerfil) { irPara('perfil', {substituir: true}); return; }
    gravar(CHAVE_PACOTINHO_DEPOIS, true);
    irPara(destino(tela), {substituir: true});
  };

  const escolhido = petPorId(escolha);
  return (
    <div className={`pacotinho pacotinho--${fase}`} onPointerMove={virarPacote} onPointerLeave={endireitarPacote}>
      {fase !== 'escolhido' && (
        <header className="pacotinho-cab">
          <h1 className="t-h1">{fase === 'cartas' ? 'Escolha seu pet' : 'Chegou um pacotinho!'}</h1>
          <p>{fase === 'cartas' ? 'Ele te acompanha no app. Escolha com carinho: não dá pra trocar depois.' : 'Puxe a fita de cima pra abrir.'}</p>
        </header>
      )}

      <Adesivos origem={solta} />

      <div className="pacotinho-palco">
        {fase !== 'escolhido' && (
          <div className="pacote-lugar">
            <button ref={pacote} type="button" className="pacote" aria-label="Abrir o pacotinho" disabled={fase !== 'fechado'}
              onPointerDown={pegarFita} onPointerMove={puxarFita} onPointerUp={soltarFita} onPointerCancel={soltarFita} onClick={clicarPacote}>
              <ArtePacote progresso={progresso} />
            </button>
            <span className="pacote-chao" aria-hidden="true" />
          </div>
        )}

        {fase === 'cartas' && (
          <div className="cartas-area">
          <ul ref={lista} className={`cartas ${voando ? 'cartas--voando' : ''} ${puxandoAgora ? 'cartas--puxando' : ''}`} aria-label="Pets do pacotinho"
            onScroll={aoRolar} onPointerDown={comecarPuxar} onPointerMove={puxar} onPointerUp={soltar} onPointerCancel={soltar}
            onClickCapture={(e) => { if (puxando.current?.moveu) { e.preventDefault(); e.stopPropagation(); } }}
            onDragStart={(e) => e.preventDefault()}>
            {PETS.map((p, i) => (
              <li key={p.id} style={{'--i': i, ...corDaCarta(p.id)} as CSSProperties}>
                <button type="button" className="carta" aria-pressed={escolha === p.id} aria-label={`${p.nome}, ${p.especie}. ${p.frase}`}
                  onClick={() => { setEscolha(p.id); setToques((t) => t + 1); }} onPointerMove={inclinar} onPointerLeave={endireitar}>
                  <span className="carta-giro">
                    <span className="carta-face carta-frente">
                      <Motivo tipo={p.carta.motivo} />
                      <span className="carta-arte"><PetVivo id={p.id} gesto="emote-happy" vez={escolha === p.id ? toques : 0} salto={escolha === p.id ? toques : 0} /></span>
                      <span className="carta-rotulo">
                        <span className="carta-linha"><span className="carta-nome">{p.nome}</span><span className="carta-num">{i + 1}/5</span></span>
                        <span className="carta-especie">{p.especie}</span>
                        <span className="carta-frase">{p.frase}</span>
                      </span>
                      <span className="carta-holo" aria-hidden="true" />
                    </span>
                    <span className="carta-face carta-verso" aria-hidden="true"><Verso /></span>
                  </span>
                  {escolha === p.id && (
                    <span className="carta-check" aria-hidden="true"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M3.5 8.4 6.6 11.4 12.6 4.8" /></svg></span>
                  )}
                </button>
              </li>
            ))}
          </ul>
          {!voando && <>
            <button type="button" className="cartas-seta cartas-seta--esq" aria-label="Pet anterior" disabled={atual === 0} onClick={() => irParaCarta(atual - 1)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5 8 12l7 7" /></svg>
            </button>
            <button type="button" className="cartas-seta cartas-seta--dir" aria-label="Próximo pet" disabled={atual === PETS.length - 1} onClick={() => irParaCarta(atual + 1)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="m9 5 7 7-7 7" /></svg>
            </button>
            <div className="cartas-pontos" aria-hidden="true">
              {PETS.map((p, i) => <button key={p.id} type="button" tabIndex={-1} className={i === atual ? 'agora' : ''} onClick={() => irParaCarta(i)} />)}
            </div>
          </>}
          </div>
        )}

        {fase === 'escolhido' && escolhido && (
          <div className="pacotinho-final" style={corDaCarta(escolhido.id)}>
            <div className="pacotinho-final-pet"><Motivo tipo={escolhido.carta.motivo} /><PetVivo id={escolhido.id} gesto="emote-happy" vez={1} salto={1} formatura /></div>
            <h1 className="t-h1">{escolhido.nome} vai com você!</h1>
            <p>{escolhido.frase}</p>
          </div>
        )}
      </div>

      <footer className="pacotinho-rodape">
        {fase === 'cartas' && <Botao bloco disabled={!escolha} onClick={confirmar}>{escolhido ? `Escolher ${escolhido.nome}` : 'Toque numa carta'}</Botao>}
        {fase === 'escolhido' && <Botao bloco onClick={() => irPara(destino(tela), {substituir: true})}>{doPerfil ? 'Voltar pro perfil' : 'Bora'}</Botao>}
        {fase !== 'escolhido' && <Botao tipo="texto" onClick={depois}>{doPerfil ? 'Cancelar' : 'Agora não'}</Botao>}
      </footer>
      <p className="pacotinho-aviso" aria-live="polite">{fase === 'cartas' ? 'Pacotinho aberto: cinco pets para escolher.' : fase === 'escolhido' && escolhido ? `${escolhido.nome} é seu pet.` : ''}</p>
    </div>
  );
}
