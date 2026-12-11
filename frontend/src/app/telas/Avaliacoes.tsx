/* 07 · Avaliações (Figma 41:1608): Resumo do local · Avaliar · Entrar com Google · Obrigado;
   e 11 · Avaliação em tudo (59:6473): Depois do almoço · Depois da aula · Foto da sala.
   O envio é real quando o Supabase está configurado (conta.ts, avaliar.tsx): pede o login
   Google só na hora de enviar. Os lugares e textos de exemplo seguem no modo protótipo. */
import {useEffect, useRef, useState} from 'react';
import {Botao, BotaoRedondo, Chip, Estrelas, Etiqueta, Folha, Milton, Rostos, type Nota3} from '../../ui/componentes.tsx';
import {Icone} from '../../ui/Icone.tsx';
import {LOCAL_EXEMPLO as L} from '../dados.ts';
import {irPara, voltar} from '../navegacao.ts';
import {PROTOTIPO} from '../prototipo.ts';
import {CHAVE_ULTIMA, NOTA_DO_ROSTO, useEnviarAvaliacao} from '../avaliar.tsx';
import {comConta, resumoDe, useConta, type AlvoTipo} from '../conta.ts';
import {MODO_DEMO} from '../demo.ts';
import {ler} from '../armazem.ts';
import {idDaSala, salaDaRota, type SalaAberta} from '../../shared/sala-aberta.ts';
import {Ru} from './Ru.tsx';
import {AvaliarLugar} from './AvaliarLugar.tsx';

function Marcas({opcoes, sel, setSel}: {opcoes: string[]; sel: string[]; setSel: (v: string[]) => void}) {
  return (
    <div className="chips">
      {opcoes.map((o) => <Chip key={o} className="chip-contorno" ativo={sel.includes(o)} onClick={() => setSel(sel.includes(o) ? sel.filter((x) => x !== o) : [...sel, o])}>{o}</Chip>)}
    </div>
  );
}

function Resumo() {
  const [etapa, setEtapa] = useState<'' | 'avaliar'>('');
  const [estrelas, setEstrelas] = useState(4);
  const [marcas, setMarcas] = useState<string[]>(['Limpo', 'Tinha papel']);
  const comentario = useRef<HTMLInputElement>(null);
  const {enviar, enviando, erro, folhaLogin} = useEnviarAvaliacao();
  return (
    <div className="pagina">
      <header className="topo topo--local">
        <BotaoRedondo icone="acoes/voltar" rotulo="Voltar" tamanho={36} onClick={() => voltar('')} />
        <Icone nome={L.icone} tamanho={40} />
        <div className="topo-texto"><h1>{L.nome}</h1><p>{L.linha}</p></div>
      </header>
      <section className="cartao cartao--grande resumo-local">
        <header className="topo"><Milton tamanho={32} seguir={false} ia /><div className="topo-texto"><h2 className="t-h2">Resumo de {L.total} avaliações</h2><p className="t-legenda">{L.periodo}</p></div></header>
        <div className="nota-linha"><Estrelas valor={L.nota} /><strong>{L.nota.toLocaleString('pt-BR')}</strong></div>
        <p className="t-corpo">{L.resumo}</p>
        <div className="chips">{L.pros.map((p) => <Etiqueta key={p} tom="sucesso">+ {p}</Etiqueta>)}{L.contras.map((c) => <Etiqueta key={c} tom="alerta">− {c}</Etiqueta>)}</div>
        <p className="fonte">Fonte: avaliações de alunos no app</p>
      </section>
      <h2 className="t-h2">Recentes</h2>
      <ul className="lista-simples">
        {L.recentes.map((r) => <li key={r.quando} className="cartao"><p className="t-legenda">{'★'.repeat(r.nota)}{'☆'.repeat(5 - r.nota)} &nbsp;{r.quando}</p><p className="t-pequeno forte">{r.texto}</p></li>)}
      </ul>
      <div className="rodape-fixo"><Botao bloco onClick={() => setEtapa('avaliar')}>Avaliar</Botao></div>

      <Folha aberta={etapa === 'avaliar'} aoFechar={() => setEtapa('')} rotulo="Como estava agora?">
        <h2 className="t-h1 centro">Como estava agora?</h2>
        <div className="centro-flex"><Estrelas valor={estrelas} aoMudar={setEstrelas} tamanho={40} /></div>
        <Marcas opcoes={L.marcas} sel={marcas} setSel={setMarcas} />
        <input ref={comentario} className="campo" placeholder="Comentário (opcional)" maxLength={280} />
        {erro && <p className="t-legenda erro-envio" role="alert">{erro}</p>}
        <Botao bloco disabled={enviando} onClick={() => { setEtapa(''); void enviar({alvo_tipo: 'local', alvo_id: L.id, nota: estrelas, marcas, comentario: comentario.current?.value}); }}>{enviando ? 'Enviando…' : 'Enviar'}</Botao>
      </Folha>
      {folhaLogin}
    </div>
  );
}

function Obrigado() {
  const ultima = ler<{resultado: string; alvo_tipo: AlvoTipo; alvo_id: string; motivo?: string | null} | null>(CHAVE_ULTIMA, null);
  const [total, setTotal] = useState<number | null>(null);
  useEffect(() => {
    if (!ultima || ultima.resultado === 'prototipo') return;
    void resumoDe(ultima.alvo_tipo, ultima.alvo_id).then((r) => setTotal(r?.total ?? null));
  }, [ultima?.alvo_tipo, ultima?.alvo_id, ultima?.resultado]);
  const repetida = ultima?.resultado === 'repetida';
  const falhou = ultima?.resultado === 'erro';
  const emAnalise = ultima?.resultado === 'em_analise';
  const aprovada = ultima?.resultado === 'aprovada_ia';
  const segurada = emAnalise && Boolean(ultima?.motivo);
  return (
    <div className="fluxo fluxo-fim">
      <div className="fluxo-fim-miolo">
        <Milton tamanho={110} humor={segurada ? 'neutro' : 'feliz'} />
        <h1 className="fluxo-fim-titulo">{falhou ? 'Quase!' : repetida ? 'Já anotei' : segurada ? 'Segurei o comentário' : 'Valeu!'}</h1>
        <p className="publicado-texto">{falhou ? 'Entrei na sua conta, mas não consegui enviar a avaliação. Tenta de novo daqui a pouco.'
          : repetida ? 'Você já avaliou aqui hoje. Amanhã dá pra contar de novo.'
          : segurada ? `A checagem automática achou ${ultima!.motivo} no texto. A nota conta, mas o comentário só aparece depois que alguém da equipe conferir.`
          : aprovada ? 'A checagem automática leu o comentário: sem dado pessoal, sem ofensa e sem nome de ninguém. Ele já entra no resumo.'
          : emAnalise ? 'Uma checagem automática confere o comentário (sem dado pessoal, sem ofensa, sem nome de ninguém). Em instantes ele entra no resumo.'
          : 'Sua avaliação entra no resumo e ajuda quem passa por lá hoje.'}</p>
        {!falhou && !repetida && !emAnalise && <span className="etiqueta etiqueta--sucesso etiqueta--grande">{total !== null ? `+1 no resumo, ${total} ${total === 1 ? 'avaliação' : 'avaliações'}` : '+1 no resumo'}</span>}
      </div>
      <div className="fluxo-rodape"><Botao bloco onClick={() => irPara('', {substituir: true})}>Voltar ao mapa</Botao></div>
    </div>
  );
}

function DepoisDoAlmoco() {
  const [nota, setNota] = useState<Nota3 | null>('bom');
  const [marcas, setMarcas] = useState<string[]>([]);
  const {enviar, enviando, erro, folhaLogin} = useEnviarAvaliacao();
  const hoje = new Date().toLocaleDateString('sv-SE', {timeZone: 'America/Sao_Paulo'});
  const fechar = () => voltar('ru');
  // Foto da bandeja: o Gemini diz quais itens do cardápio de hoje vieram; vira sugestão de marcas.
  const {usuario} = useConta();
  const entradaFoto = useRef<HTMLInputElement>(null);
  const [bandeja, setBandeja] = useState<{texto: string; carregando?: boolean} | null>(null);
  const olharBandeja = async (f: File) => {
    if (!usuario && !MODO_DEMO) { setBandeja({texto: 'Entre com Google para eu olhar a foto.'}); return; }
    setBandeja({texto: 'Olhando a bandeja…', carregando: true});
    try {
      const corpo = new FormData();
      corpo.append('imagem', f, 'bandeja.jpg');
      corpo.append('consentimento', 'true');
      const r = await fetch('/api/ru/bandeja', await comConta({method: 'POST', body: corpo}));
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setBandeja({texto: d.detail || 'Não consegui olhar a foto agora.'}); return; }
      setMarcas((m) => [...new Set([...m, ...(d.marcas_sugeridas as string[])])]);
      setBandeja({texto: d.itens.length ? `Vi na bandeja: ${(d.itens as string[]).join(', ')}.${d.faltou.length ? ` Não vi: ${(d.faltou as string[]).join(', ')}.` : ''} (IA, pode errar)` : 'Não reconheci itens do cardápio de hoje nessa foto.'});
    } catch { setBandeja({texto: 'Não consegui olhar a foto agora.'}); }
  };
  return (
    <>
      <Ru tela="ru" />
      <Folha aberta aoFechar={fechar} rotulo="Como tava o almoço?">
        <h2 className="t-h1">Como tava o almoço?</h2>
        <Rostos valor={nota} aoMudar={setNota} />
        <p className="t-legenda">Quer contar mais? (opcional)</p>
        <Marcas opcoes={['Porção boa', 'Porção pequena', 'Comida quente', 'Fila rápida', 'Fila longa']} sel={marcas} setSel={setMarcas} />
        <input ref={entradaFoto} type="file" accept="image/*" capture="environment" hidden
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void olharBandeja(f); }} />
        <button type="button" className="linha linha--sutil" disabled={bandeja?.carregando} onClick={() => entradaFoto.current?.click()}><Icone nome="acoes/camera" tamanho={24} /><span className="linha-texto"><small>Foto da bandeja: eu confiro com o cardápio de hoje. Vai ao Gemini com rostos borrados e não fica guardada.</small></span></button>
        {bandeja && <p className="t-legenda" role="status">{bandeja.texto}</p>}
        {erro && <p className="t-legenda erro-envio" role="alert">{erro}</p>}
        <Botao bloco disabled={!nota || enviando} onClick={() => nota && void enviar({alvo_tipo: 'ru', alvo_id: `almoco-${hoje}`, nota: NOTA_DO_ROSTO[nota], marcas})}>{enviando ? 'Enviando…' : 'Enviar'}</Botao>
        <p className="t-legenda centro">Leva 5 segundos<span className="sep"> </span>entra no resumo do RU</p>
      </Folha>
      {folhaLogin}
    </>
  );
}

function DepoisDaAula({sala}: {sala: SalaAberta | null}) {
  const [nota, setNota] = useState<Nota3 | null>(sala ? null : 'ok');
  const [marcas, setMarcas] = useState<string[]>(sala ? [] : ['Ar funcionando', 'Projetor falhou']);
  const {enviar, enviando, erro, folhaLogin} = useEnviarAvaliacao();
  return (
    <>
    <Folha aberta aoFechar={() => voltar('')} rotulo={sala ? `Como tá ${sala.nome}?` : 'Como tava a sala 12?'}>
      <header className="topo"><Milton tamanho={32} seguir={false} /><div className="topo-texto">
        <h2 className="t-h1">{sala ? `Como tá ${sala.nome}?` : 'Como tava a sala 12?'}</h2>
        <p>{sala ? [sala.predioNome, sala.andar].filter(Boolean).join(', ') : 'UED, Cálculo 2 acabou agora'}</p></div></header>
      <Rostos valor={nota} aoMudar={setNota} />
      <Marcas opcoes={['Ar funcionando', 'Projetor falhou', 'Poucas tomadas', 'Cadeiras ruins', 'Barulho']} sel={marcas} setSel={setMarcas} />
      <button type="button" className="cartao-foto" onClick={() => irPara(sala ? `avaliar/foto-sala/${idDaSala(sala)}` : 'avaliar/foto-sala')}>
        <span><strong>Tira uma foto da sala?</strong><small>Atualiza o mapa e mostra se tem projetor e tomadas.</small></span>
        <em>Abrir câmera</em>
      </button>
      {erro && <p className="t-legenda erro-envio" role="alert">{erro}</p>}
      <Botao bloco disabled={!nota || enviando} onClick={() => nota && void enviar({alvo_tipo: 'sala', alvo_id: sala ? idDaSala(sala) : 'ued/sala-12', nota: NOTA_DO_ROSTO[nota], marcas})}>{enviando ? 'Enviando…' : 'Enviar'}</Botao>
      <p className="t-legenda centro">Pergunto no máximo 1 vez por dia<span className="sep"> </span><button type="button" className="link-acao" onClick={() => voltar('')}>Pular</button></p>
    </Folha>
    {folhaLogin}
    </>
  );
}

function FotoDaSala({prato = false}: {prato?: boolean}) {
  const arquivo = useRef<HTMLInputElement>(null);
  return (
    <div className="camera">
      <BotaoRedondo icone="acoes/fechar" rotulo="Fechar" tamanho={36} className="camera-fechar" onClick={() => voltar('')} />
      <p className="camera-pilula"><Milton tamanho={22} seguir={false} />{prato ? 'Enquadra o prato de cima' : 'Enquadra a frente da sala'}</p>
      <div className="camera-quadro camera-quadro--sala" aria-hidden="true">
        <i className="sala-projetor" /><i className="sala-quadro" /><i className="sala-tela" />
        <span className="sala-carteiras"><i /><i /><i /><i /></span>
        <span className="detectado d1">Quadro ✓</span><span className="detectado d2">Projetor ✓</span><span className="detectado d3">Tomada ✓</span>
        <i className="canto a" /><i className="canto b" /><i className="canto c" /><i className="canto d" />
      </div>
      <p className="camera-nota">Só a sala. Eu borro rostos antes de salvar.</p>
      <input ref={arquivo} type="file" accept="image/*" capture="environment" hidden onChange={() => irPara('local/obrigado', {substituir: true})} />
      <button type="button" className="obturador" aria-label="Tirar foto da sala" onClick={() => arquivo.current?.click()} />
    </div>
  );
}

function Redirecionar({para}: {para: string}) {
  useEffect(() => { irPara(para, {substituir: true}); }, [para]);
  return null;
}

export function Avaliacoes({tela}: {tela: string}) {
  // Sala clicada no mapa: avaliação real (com conta), também fora do protótipo.
  const partes = tela.split('/');
  // Avaliar agora: sempre na meia-folha das caras do Milton (AvaliarAgora.tsx).
  if (partes[0] === 'local' && partes.length >= 4 && partes[3] === 'avaliar') return <Redirecionar para={`avaliar/lugar/${partes[1]}/${partes[2]}`} />;
  if (tela === 'avaliar/foto-sala') return <FotoDaSala />;
  if (tela === 'avaliar/foto-prato') return <FotoDaSala prato />;
  // Lugar clicado no mapa (banheiro, sala, cantina…): resumo das avaliações (Figma 07).
  if (partes[0] === 'local' && partes.length >= 3) return <AvaliarLugar key={tela} lugar={salaDaRota(partes[1], partes[2])!} abrirAvaliar={partes[3] === 'avaliar'} />;
  if (tela.startsWith('avaliar/aula/') && partes.length >= 4) return <DepoisDaAula sala={salaDaRota(partes[2], partes.slice(3).join('/'))} />;
  if (tela.startsWith('avaliar/foto-sala/')) return <FotoDaSala />;
  // "Valeu!" vale para toda avaliação real (lugar, sala, evento), não só para o protótipo.
  if (tela === 'local/obrigado') return <Obrigado />;
  if (!PROTOTIPO && !MODO_DEMO) {
    return (
      <div className="pagina centro-vertical">
        <Milton tamanho={72} humor="pensando" />
        <h1 className="t-h1">Avaliações chegam em breve</h1>
        <p className="t-pequeno centro">Logo dá pra contar como estava o banheiro, a sala e o almoço, e eu resumo pra todo mundo.</p>
        <Botao onClick={() => irPara('', {substituir: true})}>Voltar ao mapa</Botao>
      </div>
    );
  }
  switch (tela) {
    case 'local/obrigado': return <Obrigado />;
    case 'avaliar/almoco': return <DepoisDoAlmoco />;
    case 'avaliar/aula': return <DepoisDaAula sala={null} />;
    case 'avaliar/foto-sala': return <FotoDaSala />;
    default: return <Resumo />;
  }
}
