/* 06 · Eventos com dados reais (Supabase): lista pública (view eventos_publicos), detalhe,
   publicar cartaz (foto opcional + dados conferidos pela pessoa) e denunciar.
   Publicar e denunciar pedem o login Google na hora (Fluxos 36:2); ver a lista não pede.
   Telas do Figma 40:1257: Para você 40:1317 · Detalhe 40:1514 · Foto do cartaz 40:1692 ·
   Milton confirma 40:1744 · Publicado 52:2660. A foto fica só no aparelho (não sobe). */
import {useEffect, useMemo, useRef, useState} from 'react';
import {Botao, BotaoRedondo, CaixaMilton, Chip, Folha, Milton} from '../../ui/componentes.tsx';
import {Icone} from '../../ui/Icone.tsx';
import {INTERESSES} from '../dados.ts';
import {abrirNoMapa, irPara, voltar} from '../navegacao.ts';
import {perguntarAoMilton} from './MiltonTela.tsx';
import {CHAVES, gravar, ler, useGuardado} from '../armazem.ts';
import {NotaGalera} from './NotaGalera.tsx';
import {CHAVE_ULTIMO_EVENTO, comConta, contaDisponivel, denunciarEvento, entrarEFazer, listarEventos, publicarEvento, situacaoDoEvento, useConta, type EventoPublico, type NovoEvento} from '../conta.ts';
import {MODO_DEMO, publicarEventoDemo, situacaoDemo} from '../demo.ts';
import type {EventoComSigaa} from '../eventos-sigaa.ts';
import {EntrarGoogle} from '../avaliar.tsx';
import {Cartaz} from './Eventos.tsx';

const ZONA = 'America/Sao_Paulo';
const dataLocal = (iso: string) => new Date(iso).toLocaleDateString('sv-SE', {timeZone: ZONA});
const hojeLocal = () => new Date().toLocaleDateString('sv-SE', {timeZone: ZONA});
const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
/** Selo dos eventos do SIGAA na lista: prazo da inscrição e vagas que sobram. */
const seloSigaa = (e: EventoComSigaa) => {
  const s = e.sigaa!;
  return ['SIGAA', s.inscricao_fim ? `inscrição até ${ddmm(s.inscricao_fim)}` : '', s.vagas_restantes != null ? `${s.vagas_restantes} vagas` : ''].filter(Boolean).join(', ');
};
const hora = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', {timeZone: ZONA, hour: '2-digit', minute: '2-digit'}).replace(':00', 'h').replace(':', 'h');

function quando(e: {inicio: string; fim: string | null} & Partial<EventoComSigaa>): string {
  const d = dataLocal(e.inicio);
  const amanha = new Date(Date.now() + 864e5).toLocaleDateString('sv-SE', {timeZone: ZONA});
  const dia = d === hojeLocal() ? 'Hoje' : d === amanha ? 'Amanhã'
    : new Date(e.inicio).toLocaleDateString('pt-BR', {timeZone: ZONA, weekday: 'long', day: 'numeric', month: 'short'}).replace(/^./, (c) => c.toUpperCase());
  if (e.sigaa?.semHora) return e.sigaa.turno ? `${dia}, ${e.sigaa.turno.toLowerCase()}` : dia;
  return `${dia}, ${hora(e.inicio)}${e.fim ? ` às ${hora(e.fim)}` : ''}`;
}

function DataBadge({iso}: {iso: string}) {
  const d = new Date(iso);
  const hoje = dataLocal(iso) === hojeLocal();
  return (
    <span className="data-badge">
      <strong>{hoje ? 'hoje' : d.toLocaleDateString('pt-BR', {timeZone: ZONA, day: '2-digit'})}</strong>
      {!hoje && <small>{d.toLocaleDateString('pt-BR', {timeZone: ZONA, month: 'short'}).replace('.', '').toUpperCase()}</small>}
    </span>
  );
}

/* Lista guardada entre as telas (lista -> detalhe) sem buscar de novo. */
let cache: EventoComSigaa[] | null = null;
function useEventos(): {eventos: EventoComSigaa[] | null; erro: boolean} {
  const [eventos, setEventos] = useState<EventoComSigaa[] | null>(cache);
  const [erro, setErro] = useState(false);
  useEffect(() => {
    let vivo = true;
    listarEventos().then((l) => { cache = l; if (vivo) setEventos(l); }).catch(() => { if (vivo) setErro(true); });
    return () => { vivo = false; };
  }, []);
  return {eventos, erro};
}

/* ---------- Interesses (40:1258) ---------- */

export function InteressesReal() {
  const [escolhidos, setEscolhidos] = useGuardado<string[]>(CHAVES.interesses, []);
  const alternar = (i: string) => setEscolhidos(escolhidos.includes(i) ? escolhidos.filter((x) => x !== i) : [...escolhidos, i]);
  return (
    <div className="fluxo fluxo--interesses">
      <Milton tamanho={48} />
      <h1 className="t-h1 fluxo-titulo">Do que você curte?</h1>
      <div className="fluxo-intro">
        <p className="t-pequeno">Assim eu te mostro primeiro o que importa. Marque quantos quiser; dá pra mudar no Perfil.</p>
      </div>
      <div className="chips chips-grandes fluxo-corpo">
        {INTERESSES.map((i) => <Chip key={i} className="chip-contorno" ativo={escolhidos.includes(i)} onClick={() => alternar(i)}>{i}</Chip>)}
      </div>
      <div className="fluxo-rodape">
        <Botao bloco onClick={() => irPara('eventos', {substituir: true})}>Ver eventos</Botao>
        <Botao tipo="texto" onClick={() => irPara('eventos', {substituir: true})}>Pular</Botao>
      </div>
    </div>
  );
}

/* ---------- Para você (40:1317) ---------- */

const FILTROS = ['Para você', 'Hoje', 'Semana', 'Editais'] as const;

export function ListaReal() {
  const {eventos, erro} = useEventos();
  const [interesses] = useGuardado<string[]>(CHAVES.interesses, []);
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]>('Para você');
  // Fluxos (36:2): os interesses são perguntados na 1ª vez em Eventos, uma vez só.
  useEffect(() => {
    if (interesses.length || ler(CHAVES.eventosPerguntado, false)) return;
    gravar(CHAVES.eventosPerguntado, true);
    irPara('eventos/interesses');
  }, [interesses.length]);

  const lista = useMemo(() => {
    const l = eventos || [];
    const hoje = hojeLocal();
    const semana = new Date(Date.now() + 7 * 864e5).toISOString();
    if (filtro === 'Hoje') return l.filter((e) => dataLocal(e.inicio) === hoje);
    if (filtro === 'Semana') return l.filter((e) => e.inicio <= semana);
    if (filtro === 'Editais') return l.filter((e) => e.temas.includes('Bolsas e editais'));
    // Para você: primeiro o que bate com os interesses, depois o resto.
    const nota = (e: EventoPublico) => (e.temas.some((t) => interesses.includes(t)) ? 0 : 1);
    return [...l].sort((a, b) => nota(a) - nota(b) || a.inicio.localeCompare(b.inicio));
  }, [eventos, filtro, interesses]);
  const destaque = filtro === 'Para você' && lista[0]?.temas.some((t) => interesses.includes(t)) ? lista[0] : null;
  const resto = destaque ? lista.slice(1) : lista;

  return (
    <div className="pagina">
      <CaixaMilton topo placeholder="Pergunte dos eventos {ao}…" aoEnviar={perguntarAoMilton} aoFalar={() => irPara('milton/ouvindo')} />
      <header className="topo-pagina">
        <h1 className="t-h1 grande">Eventos</h1>
        <button type="button" className="subtitulo-botao" onClick={() => irPara('eventos/interesses')} aria-label="Mudar meus interesses">
          {interesses.length ? `Para você, ${interesses.map((i) => i.toLowerCase()).join(', ')}` : 'Do campus, toque pra escolher seus interesses'}</button>
      </header>
      <div className="chips chips--rolar">
        {FILTROS.map((f) => <Chip key={f} className="chip-contorno chip-filtro" ativo={filtro === f} onClick={() => setFiltro(f)}>{f}</Chip>)}
      </div>

      {erro && <div className="dica"><Milton tamanho={32} humor="erro" seguir={false} /><p>Não consegui carregar os eventos agora. Tenta de novo daqui a pouco.</p></div>}
      {!erro && eventos === null && <div className="dica"><Milton tamanho={32} humor="pensando" seguir={false} /><p>Vendo o que tem no campus…</p></div>}

      {destaque && (
        <button type="button" className="evento-destaque" onClick={() => irPara(`eventos/${destaque.id}`)}>
          <Milton tamanho={44} seguir={false} humor="feliz" ia />
          <span><small>Esse é a sua cara</small><strong>{destaque.titulo}</strong><span>{quando(destaque)}<span className="sep"> </span>{destaque.local}</span></span>
        </button>
      )}
      <ul className="lista-eventos">
        {resto.map((e) => (
          <li key={e.id}>
            <button type="button" className="evento-linha" onClick={() => irPara(`eventos/${e.id}`)}>
              <DataBadge iso={e.inicio} />
              <span className="linha-texto"><strong>{e.titulo}</strong><small>{e.sigaa?.periodo || (e.sigaa?.semHora ? e.sigaa.turno || 'Dia todo' : hora(e.inicio))}<span className="sep"> </span>{e.local}</small>
                {e.sigaa ? <em className="selo-sigaa">{seloSigaa(e)}</em> : e.temas[0] && <em>{e.temas.join(', ')}</em>}</span>
            </button>
          </li>
        ))}
      </ul>

      {eventos !== null && !lista.length && (
        <div className="vazio">
          <Milton tamanho={72} humor="pensando" />
          <h2 className="t-h2">{eventos.length ? 'Nada nesse filtro' : 'Ainda não tem evento publicado'}</h2>
          <p className="t-pequeno centro">Viu um cartaz no campus? Tira uma foto, confere os dados e publica. Aparece aqui e no mapa pra todo mundo.</p>
        </div>
      )}
      {/* Publicar precisa de conta (Supabase); sem ela a lista mostra só os eventos do SIGAA. */}
      {(contaDisponivel || MODO_DEMO) && <button type="button" className="fab-publicar" onClick={() => irPara('eventos/cartaz')}><Icone nome="acoes/camera" tamanho={20} />Publicar cartaz</button>}
    </div>
  );
}

/* ---------- Detalhe (40:1514) ---------- */

/** "Quero ir": guarda quando o evento termina, para o Milton perguntar como foi (app/gatilhos.ts). */
function lembrarIda(e: EventoPublico, vou: boolean) {
  const lista = ler<{id: string; fim: string; titulo: string}[]>('fcte-eventos-vou-lista', []).filter((x) => x.id !== e.id);
  if (vou) lista.push({id: e.id, fim: e.fim || new Date(new Date(e.inicio).getTime() + 3 * 3600e3).toISOString(), titulo: e.titulo});
  gravar('fcte-eventos-vou-lista', lista);
  gravar('fcte-eventos-nomes', {...ler<Record<string, string>>('fcte-eventos-nomes', {}), [e.id]: e.titulo});
}

/** Capa quando o evento não tem foto do cartaz: o tema do evento, com o badge do Figma (no lugar do esqueleto de cartaz). */
export function CapaTema({temas}: {temas: string[]}) {
  const t = (temas[0] || '').toLowerCase();
  const icone = /esport/.test(t) ? 'predios/esporte' : /bolsa|edital/.test(t) ? 'sistema/grade' : /cultur|festa/.test(t) ? 'badges/evento' : /tecno|rob/.test(t) ? 'predios/inovacao' : 'badges/evento';
  return <div className="capa-tema"><Icone nome={icone} tamanho={72} /><span>{temas[0] || 'Evento'}</span></div>;
}

/** Evento do SIGAA: datas, vagas, o resumo do projeto e os links para ver e se inscrever lá. */
function DetalheSigaa({e}: {e: EventoComSigaa}) {
  const s = e.sigaa!;
  return (
    <>
      <dl className="tabela-info">
        <div><dt>Quando</dt><dd>{s.periodo ? `${s.periodo}${s.turno ? `, ${s.turno.toLowerCase()}` : ''}` : quando(e)}</dd></div>
        <div><dt>Onde</dt><dd>{e.local}</dd></div>
        {s.tipo && <div><dt>Tipo</dt><dd>{s.tipo}{s.carga_horaria ? `, ${s.carga_horaria}h` : ''}</dd></div>}
        {s.inscricao_fim && <div><dt>Inscrição</dt><dd>até {ddmm(s.inscricao_fim)}</dd></div>}
        {s.vagas_restantes != null && <div><dt>Vagas</dt><dd>{s.vagas_restantes} de {s.vagas ?? '?'} restantes</dd></div>}
      </dl>
      {s.resumo && <p className="t-pequeno resumo-sigaa">{s.resumo}</p>}
      <div className="botoes-dupla">
        <a className="botao botao--primario" href={s.url_inscricao} target="_blank" rel="noopener noreferrer nofollow">Inscrever-se no SIGAA</a>
        <a className="botao botao--secundario" href={s.url} target="_blank" rel="noopener noreferrer nofollow">Ver no SIGAA</a>
      </div>
    </>
  );
}

export function DetalheReal({id}: {id: string}) {
  const {eventos, erro} = useEventos();
  const e = eventos?.find((x) => x.id === id);
  const {usuario} = useConta();
  const [vou, setVou] = useGuardado<string[]>(CHAVES.eventosVou, []);
  const [denuncia, setDenuncia] = useState<'' | 'perguntar' | 'login' | 'feito'>('');
  const [motivo, setMotivo] = useState('');
  if (!e) {
    return (
      <div className="pagina">
        <BotaoRedondo icone="acoes/voltar" rotulo="Voltar" onClick={() => voltar('eventos')} />
        <div className="vazio"><Milton tamanho={64} humor={erro || eventos ? 'erro' : 'pensando'} /><p className="t-pequeno centro">{eventos ? 'Esse evento saiu do ar ou já passou.' : erro ? 'Não consegui carregar o evento.' : 'Carregando…'}</p></div>
      </div>
    );
  }
  const indo = vou.includes(e.id);
  const enviarDenuncia = async () => {
    if (!usuario) { setDenuncia('login'); return; }
    try { await denunciarEvento(e.id, motivo); } catch { /* ok */ }
    setDenuncia('feito');
  };
  return (
    <div className="pagina pagina--sem-margem">
      <div className="evento-capa">{e.cartaz ? <img className="evento-capa-foto" src={e.cartaz} alt={`Cartaz: ${e.titulo}`} /> : <CapaTema temas={e.sigaa?.area ? [e.sigaa.area] : e.temas} />}<BotaoRedondo icone="acoes/voltar" rotulo="Voltar" tamanho={36} className="sobre-capa" onClick={() => voltar('eventos')} /></div>
      <div className="pagina-miolo">
        <h1 className="t-h1">{e.titulo}</h1>
        {e.sigaa ? <DetalheSigaa e={e} /> : (
        <dl className="tabela-info">
          <div><dt>Quando</dt><dd>{quando(e)}</dd></div>
          <div><dt>Onde</dt><dd>{e.local}</dd></div>
          {e.temas.length > 0 && <div><dt>Temas</dt><dd>{e.temas.join(', ')}</dd></div>}
          {e.inscricao_url && <div><dt>Inscrição</dt><dd><a className="link-acao" href={e.inscricao_url} target="_blank" rel="noopener noreferrer nofollow">Abrir link</a></dd></div>}
        </dl>)}
        <div className="botoes-dupla">
          <Botao onClick={() => { setVou(indo ? vou.filter((x) => x !== e.id) : [...vou, e.id]); lembrarIda(e, !indo); }} aria-pressed={indo}>{indo ? 'Vou ✓' : 'Quero ir'}</Botao>
          <Botao tipo="secundario" onClick={() => abrirNoMapa(`#rota=|q:${encodeURIComponent(e.local)}`)}>Ver no mapa</Botao>
        </div>
        {/* (11/12) as avaliações de depois do evento (avaliar/evento/<id>) agora aparecem aqui,
            com o resumo da IA; quem marcou "Vou" pode avaliar quando o evento começou */}
        <NotaGalera alvo="evento" id={e.id} de="deste evento"
          acao={indo && new Date(e.inicio).getTime() < Date.now()
            ? {rotulo: 'Avaliar o evento', onClick: () => { gravar('fcte-eventos-nomes', {...ler<Record<string, string>>('fcte-eventos-nomes', {}), [e.id]: e.titulo}); irPara(`avaliar/evento/${e.id}`); }}
            : undefined} />
        {e.sigaa
          ? <p className="t-legenda rodape-evento"><span>Fonte: SIGAA UnB<span className="sep"> </span>Extensão (inscrições abertas no campus Gama)</span></p>
          : <p className="t-legenda rodape-evento"><span>Publicado por um aluno<span className="sep"> </span>conferido por quem publicou</span>
              <button type="button" className="link-acao" onClick={() => setDenuncia('perguntar')}>Denunciar</button></p>}
      </div>
      <Folha aberta={denuncia === 'perguntar' || denuncia === 'feito'} aoFechar={() => setDenuncia('')} rotulo="Denunciar evento">
        {denuncia === 'feito' ? (
          <><h2 className="t-h1">Obrigado</h2><p className="t-pequeno">Com 3 denúncias o evento sai do ar até alguém conferir.</p><Botao bloco onClick={() => setDenuncia('')}>Fechar</Botao></>
        ) : (
          <>
            <h2 className="t-h1">O que tem de errado?</h2>
            <div className="chips">{['Ofensivo', 'Data ou local errado', 'Não é do campus', 'Spam'].map((m) => <Chip key={m} className="chip-contorno" ativo={motivo === m} onClick={() => setMotivo(m)}>{m}</Chip>)}</div>
            <Botao bloco disabled={!motivo} onClick={() => void enviarDenuncia()}>Denunciar</Botao>
          </>
        )}
      </Folha>
      <EntrarGoogle aberta={denuncia === 'login'} aoFechar={() => setDenuncia('')}
        aoEntrar={() => void entrarEFazer({tipo: 'denuncia', evento_id: e.id, motivo, depois: `eventos/${e.id}`})} />
    </div>
  );
}

/* ---------- Foto do cartaz (40:1692) ---------- */

// A foto ajuda quem publica a conferir os dados e fica no aparelho. Só sai se a pessoa tocar em
// "Ler com IA": vai borrada ao backend (/api/eventos/ler-cartaz), é lida e descartada.
let fotoDoCartaz = '';
/** O cartaz de exemplo da demonstração já chega lendo (a banca vê a IA trabalhar sem mais um toque). */
let lerAoAbrir = false;
/** Foto tirada fora da tela do cartaz (câmera da busca do mapa). */
export function definirFotoDoCartaz(url: string) { if (fotoDoCartaz && fotoDoCartaz !== url) URL.revokeObjectURL(fotoDoCartaz); fotoDoCartaz = url; }

/** (11/12) Demonstração: um cartaz desenhado na hora (o mesmo evento que a leitura de exemplo
    devolve em backend/demo.py), para mostrar a IA lendo sem precisar de um cartaz de verdade. */
async function cartazDeExemplo(): Promise<string> {
  const c = document.createElement('canvas');
  c.width = 600; c.height = 840;
  const g = c.getContext('2d');
  if (!g) return '';
  g.fillStyle = '#1f3a5f'; g.fillRect(0, 0, 600, 840);
  g.fillStyle = '#f2c14e'; g.beginPath(); g.arc(560, 40, 150, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#f2c14e'; g.font = 'bold 30px sans-serif'; g.fillText('SEMANA DE', 48, 170);
  g.fillText('ENGENHARIA DE SOFTWARE', 48, 210);
  g.fillStyle = '#ffffff'; g.font = 'bold 50px sans-serif';
  ['Oficina de', 'testes', 'automatizados'].forEach((t, i) => g.fillText(t, 48, 320 + i * 62));
  const dia = new Date(Date.now() + 4 * 864e5).toLocaleDateString('pt-BR', {day: 'numeric', month: 'long'});
  g.font = '32px sans-serif'; g.fillStyle = '#dbe7f5';
  g.fillText(`${dia}, 14h às 17h`, 48, 560);
  g.fillText('UED, Lab. de Software', 48, 606);
  g.font = '24px sans-serif'; g.fillStyle = '#f2c14e';
  g.fillText('Inscrições: even3.com.br/semana-software-fcte', 48, 760);
  const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.9));
  return blob ? URL.createObjectURL(blob) : '';
}

export function FotoCartazReal() {
  const arquivo = useRef<HTMLInputElement>(null);
  const usarExemplo = async () => {
    if (fotoDoCartaz) URL.revokeObjectURL(fotoDoCartaz);
    fotoDoCartaz = await cartazDeExemplo();
    gravar('fcte-rascunho-evento', null);   // formulário limpo: o que aparecer nele veio da leitura
    lerAoAbrir = true;
    irPara('eventos/confere', {substituir: true});
  };
  return (
    <div className="camera">
      <BotaoRedondo icone="acoes/fechar" rotulo="Fechar" tamanho={36} className="camera-fechar" onClick={() => voltar('eventos')} />
      <p className="camera-pilula"><Milton tamanho={22} seguir={false} />Enquadra o cartaz</p>
      <div className="camera-quadro"><Cartaz className="cartaz--torto" /><i className="canto a" /><i className="canto b" /><i className="canto c" /><i className="canto d" /></div>
      <input ref={arquivo} type="file" accept="image/*" capture="environment" hidden
        onChange={(ev) => { const f = ev.target.files?.[0]; if (fotoDoCartaz) URL.revokeObjectURL(fotoDoCartaz); fotoDoCartaz = f ? URL.createObjectURL(f) : ''; irPara('eventos/confere', {substituir: true}); }} />
      <button type="button" className="obturador" aria-label="Tirar foto do cartaz" onClick={() => arquivo.current?.click()} />
      {MODO_DEMO && <button type="button" className="link-acao camera-exemplo" onClick={() => void usarExemplo()}>Usar um cartaz de exemplo</button>}
      <button type="button" className="link-acao camera-sem-foto" onClick={() => { fotoDoCartaz = ''; irPara('eventos/confere', {substituir: true}); }}>Preencher sem foto</button>
    </div>
  );
}

/* ---------- Confere e publica (40:1744) ---------- */

const RASCUNHO = 'fcte-rascunho-evento';
interface Rascunho {titulo: string; data: string; inicio: string; fim: string; local: string; link: string; temas: string[]}

export function ConfereReal() {
  const {usuario} = useConta();
  const [r, setR] = useState<Rascunho>(() => ler<Rascunho | null>(RASCUNHO, null) || {titulo: '', data: hojeLocal(), inicio: '18:00', fim: '', local: '', link: '', temas: []});
  const mudar = (parte: Partial<Rascunho>) => { const n = {...r, ...parte}; setR(n); gravar(RASCUNHO, n); };
  const [login, setLogin] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState('');
  const [lendo, setLendo] = useState(false);
  const [avisosIA, setAvisosIA] = useState<string[]>([]);
  const [lidoPorIA, setLidoPorIA] = useState(false);

  const lerComIA = async () => {
    if (!fotoDoCartaz || lendo) return;
    if (!usuario && !MODO_DEMO) { setAvisosIA(['Entre com Google para a IA ler o cartaz: a leitura usa a sua conta.']); return; }
    setLendo(true); setAvisosIA([]);
    try {
      const corpo = new FormData();
      corpo.append('imagem', await (await fetch(fotoDoCartaz)).blob(), 'cartaz.jpg');
      corpo.append('consentimento', 'true');
      const resp = await fetch('/api/eventos/ler-cartaz', await comConta({method: 'POST', body: corpo}));
      const d = await resp.json().catch(() => ({}));
      if (!resp.ok) { setAvisosIA([d.detail || 'Não consegui ler agora. Preencha à mão.']); return; }
      mudar({titulo: d.titulo ?? r.titulo, data: d.data ?? r.data, inicio: d.inicio ?? r.inicio, fim: d.fim ?? r.fim,
        local: d.local ?? r.local, link: d.link ?? r.link, temas: d.temas?.length ? d.temas : r.temas});
      setAvisosIA(d.avisos || []);
      setLidoPorIA(Boolean(d.legivel));
    } catch { setAvisosIA(['Não consegui ler agora. Preencha à mão.']); }
    finally { setLendo(false); }
  };

  useEffect(() => { if (lerAoAbrir) { lerAoAbrir = false; void lerComIA(); } }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const inicioIso = `${r.data}T${r.inicio || '00:00'}:00-03:00`;
  const fimIso = r.fim ? `${r.data}T${r.fim}:00-03:00` : null;
  const problemas = [
    r.titulo.trim().length < 3 && 'Falta o título.',
    (!r.data || new Date(inicioIso).getTime() < Date.now() - 3 * 36e5) && 'A data já passou.',
    fimIso && new Date(fimIso) <= new Date(inicioIso) && 'O fim precisa ser depois do início.',
    r.local.trim().length < 2 && 'Falta o local.',
    r.link && !/^https:\/\/\S+$/i.test(r.link.trim()) && 'O link precisa começar com https://',
  ].filter(Boolean) as string[];
  const evento: NovoEvento = {titulo: r.titulo.trim(), inicio: new Date(inicioIso).toISOString(), fim: fimIso ? new Date(fimIso).toISOString() : null,
    local: r.local.trim(), inscricao_url: r.link.trim() || null, temas: r.temas};

  const publicar = async () => {
    if (problemas.length) return;
    if (!usuario && !MODO_DEMO) { setLogin(true); return; }
    setEnviando(true); setErroEnvio('');
    try {
      // Demonstração sem conta: nada é publicado de verdade; a triagem de exemplo mostra a moderação.
      const id = !usuario && MODO_DEMO ? await publicarEventoDemo(evento) : await publicarEvento(evento);
      dispatchEvent(new CustomEvent('fcte-acao', {detail: 'evento'}));
      gravar(CHAVE_ULTIMO_EVENTO, {ok: true, ...evento, id});
      gravar(RASCUNHO, null);
      cache = null;
      irPara('eventos/publicado', {substituir: true});
    } catch { setErroEnvio('Não consegui publicar agora. Tenta de novo em instantes.'); }
    finally { setEnviando(false); }
  };

  return (
    <div className="fluxo">
      <header className="topo topo--confere"><BotaoRedondo icone="acoes/voltar" rotulo="Voltar" tamanho={40} onClick={() => voltar('eventos')} /><Milton tamanho={48} humor="feliz" /><div className="topo-texto"><h1 className="t-h1">Confere o cartaz</h1><p>Preenche o que está escrito nele</p></div>
        <BotaoRedondo icone="acoes/fechar" rotulo="Cancelar" tamanho={36} onClick={() => voltar('eventos')} /></header>
      {fotoDoCartaz ? <img className="cartaz-foto" src={fotoDoCartaz} alt="Foto do cartaz que você tirou" /> : <div className="cartaz-mini"><Cartaz /></div>}
      {fotoDoCartaz && (
        <div className="ler-ia">
          <Botao tipo="secundario" disabled={lendo} onClick={() => void lerComIA()}>{lendo ? 'Lendo o cartaz…' : lidoPorIA ? 'Ler de novo com IA' : 'Ler com IA'}</Botao>
          <p className="t-legenda">A foto vai ao Gemini só para ler o texto, com rostos borrados antes, e não fica guardada. Confira cada campo antes de publicar.</p>
          {avisosIA.map((a) => <p key={a} className="nota-sutil">{a}</p>)}
        </div>
      )}
      <div className="form-evento">
        <label><span>Título</span><input className="campo" value={r.titulo} maxLength={120} placeholder="Hackathon FCTE" onChange={(e) => mudar({titulo: e.target.value})} /></label>
        <label><span>Data</span><input className="campo" type="date" value={r.data} min={hojeLocal()} onChange={(e) => mudar({data: e.target.value})} /></label>
        <div className="form-linha">
          <label><span>Começa</span><input className="campo" type="time" value={r.inicio} onChange={(e) => mudar({inicio: e.target.value})} /></label>
          <label><span>Termina</span><input className="campo" type="time" value={r.fim} onChange={(e) => mudar({fim: e.target.value})} /></label>
        </div>
        <label><span>Local</span><input className="campo" value={r.local} maxLength={120} placeholder="UED, auditório" onChange={(e) => mudar({local: e.target.value})} /></label>
        <label><span>Link de inscrição (opcional)</span><input className="campo" type="url" inputMode="url" value={r.link} maxLength={300} placeholder="https://…" onChange={(e) => mudar({link: e.target.value})} /></label>
        <span className="form-rotulo">Temas</span>
        <div className="chips">{INTERESSES.map((t) => <Chip key={t} className="chip-contorno" ativo={r.temas.includes(t)} onClick={() => mudar({temas: r.temas.includes(t) ? r.temas.filter((x) => x !== t) : [...r.temas, t].slice(0, 6)})}>{t}</Chip>)}</div>
      </div>
      {problemas.length ? <p className="nota-sutil">{problemas[0]}</p>
        : <p className="nota-sucesso">✓ Data no futuro e local preenchido. Quem vir algo errado pode denunciar.</p>}
      {erroEnvio && <p className="t-legenda erro-envio" role="alert">{erroEnvio}</p>}
      <div className="fluxo-rodape">
        <div className="botoes-dupla"><Botao disabled={problemas.length > 0 || enviando} onClick={() => void publicar()}>{enviando ? 'Publicando…' : 'Publicar'}</Botao><Botao tipo="secundario" onClick={() => irPara('eventos/cartaz', {substituir: true})}>Outra foto</Botao></div>
        {!usuario && (MODO_DEMO
          ? <p className="t-legenda centro">Na demonstração, a IA faz a triagem e nada é publicado de verdade.</p>
          : <p className="t-legenda centro">Para publicar, entre com Google. Seu e-mail não aparece.</p>)}
      </div>
      <EntrarGoogle aberta={login} aoFechar={() => setLogin(false)} aoEntrar={() => void entrarEFazer({tipo: 'evento', evento, depois: 'eventos/publicado'})} />
    </div>
  );
}

/* ---------- Publicado (52:2660) ---------- */

export function PublicadoReal() {
  const ultimo = ler<(NovoEvento & {ok: boolean; id?: string}) | null>(CHAVE_ULTIMO_EVENTO, null);
  // O evento entra pendente e passa pela triagem (backend/moderacao.py); confere como ficou.
  const [situacao, setSituacao] = useState<{moderacao: string; motivo: string | null} | null | undefined>(undefined);
  useEffect(() => {
    if (!ultimo?.ok || !ultimo.id) { setSituacao(null); return; }
    if (ultimo.id.startsWith('demo-')) { setSituacao(situacaoDemo(ultimo.id)); return; }
    let vivo = true, tentativas = 0;
    const ver = () => void situacaoDoEvento(ultimo.id!).then((s) => {
      if (!vivo) return;
      setSituacao(s);
      if (s?.moderacao === 'pendente' && !s.motivo && ++tentativas < 5) setTimeout(ver, 2500);
    }).catch(() => vivo && setSituacao(null));
    ver();
    return () => { vivo = false; };
  }, [ultimo?.id, ultimo?.ok]);
  if (ultimo && !ultimo.ok) {
    return (
      <div className="fluxo fluxo-fim">
        <div className="fluxo-fim-miolo"><Milton tamanho={96} humor="erro" /><h1 className="fluxo-fim-titulo">Não deu pra publicar</h1>
          <p className="publicado-texto">Você entrou, mas o envio falhou. Os dados ficaram salvos: tenta de novo.</p></div>
        <div className="fluxo-rodape"><Botao bloco onClick={() => { gravar(RASCUNHO, null); irPara('eventos/confere', {substituir: true}); }}>Tentar de novo</Botao></div>
      </div>
    );
  }
  const pendente = situacao?.moderacao === 'pendente';
  const demo = Boolean(ultimo?.id?.startsWith('demo-'));
  if (demo && situacao !== undefined) {
    return (
      <div className="pagina publicado">
        <Milton tamanho={96} humor={pendente ? 'neutro' : 'feliz'} />
        <h1 className="publicado-titulo">{pendente ? 'A IA segurou para revisão' : 'A IA aprovou'}</h1>
        <p className="publicado-texto">{pendente
          ? `A triagem automática achou algo para alguém da equipe conferir${situacao?.motivo ? ` (${situacao.motivo})` : ''}. Num app com conta, o evento só aparece depois disso.`
          : `${ultimo?.titulo || 'O evento'} passou na triagem automática (regras e IA). Num app com conta, ele já apareceria em Eventos${ultimo?.temas[0] ? ` e eu avisaria quem curte ${ultimo.temas[0].toLowerCase()}` : ''}.`}</p>
        <p className="t-legenda centro">Demonstração: nada foi publicado de verdade.</p>
        <div className="espaco-flex" />
        <div className="botoes-dupla">
          <Botao onClick={() => irPara('eventos', {substituir: true})}>Voltar a Eventos</Botao>
          <Botao tipo="secundario" onClick={() => irPara('eventos/cartaz', {substituir: true})}>Ler outro cartaz</Botao>
        </div>
      </div>
    );
  }
  return (
    <div className="pagina publicado">
      <Milton tamanho={96} humor={situacao === undefined ? 'pensando' : pendente ? 'neutro' : 'feliz'} />
      <h1 className="publicado-titulo">{situacao === undefined ? 'Conferindo…' : pendente ? 'Quase lá' : 'Publicado!'}</h1>
      <p className="publicado-texto">{situacao === undefined ? 'Uma checagem automática confere o evento antes de ele aparecer.'
        : pendente ? (situacao.motivo
          ? `A checagem automática pediu para alguém da equipe conferir (${situacao.motivo}). Assim que aprovarem, ele aparece em Eventos.`
          : 'A checagem automática ainda está conferindo. Em até 1 minuto ele aparece em Eventos.')
        : ultimo ? `${ultimo.titulo} já aparece em Eventos pra todo mundo. ${ultimo.temas[0] ? `Aviso quem curte ${ultimo.temas[0].toLowerCase()}.` : ''}` : 'Seu evento já aparece em Eventos.'}</p>
      <div className="espaco-flex" />
      <div className="botoes-dupla">
        <Botao onClick={() => irPara(ultimo?.id ? `eventos/${ultimo.id}` : 'eventos', {substituir: true})}>Ver evento</Botao>
        <Botao tipo="secundario" onClick={() => { void navigator.share?.({title: ultimo?.titulo || 'Evento no campus', url: `${location.origin}/?tela=eventos/${ultimo?.id || ''}`}).catch(() => {}); }}>Compartilhar</Botao>
      </div>
    </div>
  );
}
