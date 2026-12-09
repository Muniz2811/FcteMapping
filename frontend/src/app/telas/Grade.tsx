/* 02 · Grade (Figma 38:998): Qual seu curso? · Como trago sua grade? · Sua semana.
   A grade é digitada ou lida do comprovante do SIGAA (print ou PDF): o backend do Coleta repassa
   o arquivo ao RAG do Grupo 09, que devolve as turmas em JSON (app/grade.ts). O arquivo não fica
   guardado; a grade fica no aparelho e, com conta, na tabela `grades`. */
import {useEffect, useRef, useState} from 'react';
import {Botao, BotaoRedondo, Chip, Contador, Folha, Interruptor, Milton, Opcao, Progresso} from '../../ui/componentes.tsx';
import {Icone} from '../../ui/Icone.tsx';
import {CURSOS} from '../dados.ts';
import {irDepoisDaIntro, irPara, voltar} from '../navegacao.ts';
import {CHAVES, gravar, ler, useGuardado} from '../armazem.ts';
import {CHAVE_GRADE, CHAVE_ORIGEM_GRADE, CHAVE_SEMESTRE_GRADE, DIAS, aulasDoComprovante, atualizarDoSigaa, estadoImportacaoSigaa, importarDoSigaa, type ImportacaoSigaa, juntarGrade, lerComprovante, lerGrade, gravarGrade, turmasSemHorario, type AulaGrade} from '../grade.ts';
import {CHAVE_FLUXO} from './Fluxo.tsx';
import {procurarSalas, type SalaIndice} from '../../shared/salas.ts';
import {rumoPost} from '../../shared/rumo.ts';
import {turmasDoPerfil} from '../proativo.ts';
import {CHAVE_FALTAS, juntarFrequenciaSigaa, situacao, textoSituacao, type RegistroFaltas} from '../faltas.ts';
import {carregarOferta} from '../salas_livres.ts';
import {deduzirCurso} from '../curso_do_documento.ts';

/* Alertas da semana pelo RUmo (Grupo 04, #64, POST /minha-semana): feriado e recesso do calendário
   oficial, intervalo apertado entre aulas e janela para o RU. Vai só código e turma de cada
   disciplina; o RUmo não guarda nada nem manda a um LLM. */
interface InsightSemana {tipo: string; severidade?: string; mensagem?: string; dados?: {mensagem?: string}}
interface DiaSemana {dia: string; data_br: string; tem_aula: boolean; dia_sem_aula: boolean; mensagem_dia_sem_aula: string | null; insights: InsightSemana[];
  calendario?: {feriado?: {nome?: string} | null; status?: string}}
const NUM_DIA_RUMO: Record<string, number> = {'segunda-feira': 1, 'terça-feira': 2, 'quarta-feira': 3, 'quinta-feira': 4, 'sexta-feira': 5, 'sábado': 6};

function useAlertasSemana(grade: AulaGrade[]): {porDia: Map<number, {data: string; textos: string[]}>; fonte: string} {
  const [res, setRes] = useState<{porDia: Map<number, {data: string; textos: string[]}>; fonte: string}>({porDia: new Map(), fonte: ''});
  const chave = grade.map((a) => `${a.codigo}:${a.turma}`).sort().join('|');
  useEffect(() => {
    const turmas = turmasDoPerfil();
    if (!turmas.length) { setRes({porDia: new Map(), fonte: ''}); return; }
    const controle = new AbortController();
    rumoPost<{dias: DiaSemana[]; fonte_ru?: {titulo?: string}}>('minha-semana', {perfil: {turmas}, data: new Date().toLocaleDateString('sv-SE', {timeZone: 'America/Sao_Paulo'})}, controle.signal)
      .then((d) => {
        const porDia = new Map<number, {data: string; textos: string[]}>();
        for (const dia of d.dias || []) {
          const n = NUM_DIA_RUMO[dia.dia];
          if (!n) continue;
          const textos = (dia.insights || []).map((i) => i.mensagem || i.dados?.mensagem || '').filter(Boolean).map((t) => t.replace(/\s*\[\d+\]/g, ''));
          if (dia.dia_sem_aula && dia.mensagem_dia_sem_aula && grade.some((a) => a.dias.includes(n))) textos.unshift(dia.mensagem_dia_sem_aula);
          if (textos.length) porDia.set(n, {data: dia.data_br, textos: [...new Set(textos)]});
        }
        setRes({porDia, fonte: d.fonte_ru?.titulo || ''});
      })
      .catch(() => { /* sem RUmo, a semana continua sem os alertas */ });
    return () => controle.abort();
  }, [chave]);   // eslint-disable-line react-hooks/exhaustive-deps
  return res;
}


function Passo({passo, titulo, subtitulo, children, rodape}: {passo: number; titulo: string; subtitulo?: React.ReactNode; children: React.ReactNode; rodape: React.ReactNode}) {
  return (
    <div className="fluxo">
      <div className="fluxo-topo">
        <BotaoRedondo icone="acoes/voltar" rotulo="Voltar" tamanho={40} onClick={() => voltar('perfil')} />
        <Progresso total={3} atual={passo} />
        <span style={{width: 40}} />
      </div>
      <h1 className="t-h1 fluxo-titulo">{titulo}</h1>
      {subtitulo && <div className="fluxo-intro">{typeof subtitulo === 'string' ? <p className="t-pequeno">{subtitulo}</p> : subtitulo}</div>}
      <div className="fluxo-corpo">{children}</div>
      <div className="fluxo-rodape">{rodape}</div>
    </div>
  );
}

/* (08/12) Ordem nova: primeiro o documento (histórico ou comprovante), que já diz curso e
   semestre; esta tela vem depois, preenchida com o que foi lido, só para conferir. Quem prefere
   digitar chega aqui vazio. Semestre vai até o 20º (quem está mais à frente no curso). */
let lidoDoDocumento: {nome: string; semestre: number; disciplinas: number} | null = null;

function Curso() {
  const [curso, setCurso] = useGuardado<{nome: string; semestre: number} | null>(CHAVES.curso, null);
  const atual = curso || {nome: '', semestre: 1};
  const lido = lidoDoDocumento && curso?.nome === lidoDoDocumento.nome ? lidoDoDocumento : null;
  return (
    <Passo passo={1} titulo={lido ? 'Confere seu curso?' : 'Qual seu curso?'}
      subtitulo={lido ? `Li ${lido.disciplinas} disciplinas do seu documento. Se algo estiver errado, é só trocar.` : 'Pra eu achar suas salas e os eventos do seu curso.'}
      rodape={<><Botao bloco disabled={!atual.nome} onClick={() => irPara('grade/semana')}>Continuar</Botao><Botao tipo="texto" onClick={() => irPara('grade/semana')}>Pular</Botao></>}>
      {lido && <p className="nota-sutil nota-lida" role="status">{`Pelo documento: ${lido.nome}, ${lido.semestre}º semestre.`}</p>}
      <div className="lista-opcoes" role="radiogroup" aria-label="Curso">
        {CURSOS.map((c) => (
          <button key={c} type="button" role="radio" aria-checked={atual.nome === c} className={`opcao opcao--simples ${atual.nome === c ? 'opcao--ativa' : ''}`}
                  onClick={() => setCurso({...atual, nome: c})}>
            <span className="opcao-texto"><strong>{c}</strong></span>
          </button>
        ))}
      </div>
      <Contador rotulo="Semestre" valor={atual.semestre} min={1} max={20} sufixo="º" aoMudar={(v) => setCurso({...atual, semestre: v})} />
    </Passo>
  );
}

// Avisos da última leitura do comprovante, mostrados em "Sua semana".
let avisosDaLeitura: string[] = [];

/** Fotos que não são PNG/JPEG (HEIC do iPhone, WebP) viram JPEG no próprio navegador. */
async function emJpegSePreciso(f: File): Promise<File> {
  if (f.type === 'application/pdf' || f.type === 'image/png' || f.type === 'image/jpeg') return f;
  if (!f.type.startsWith('image/')) return f;
  try {
    const img = await createImageBitmap(f);
    const escala = Math.min(1, 3000 / Math.max(img.width, img.height));
    const tela = document.createElement('canvas');
    tela.width = Math.round(img.width * escala); tela.height = Math.round(img.height * escala);
    tela.getContext('2d')!.drawImage(img, 0, 0, tela.width, tela.height);
    const blob = await new Promise<Blob | null>((ok) => tela.toBlob(ok, 'image/jpeg', .92));
    return blob ? new File([blob], 'grade.jpg', {type: 'image/jpeg'}) : f;
  } catch { return f; }
}

function ComoTrazer() {
  // Quem volta com grade já lida quer reenviar o comprovante: já começa em "Foto ou print".
  const jaLida = lerGrade().some((a) => a.codigo);
  const [sigaaAtivo, setSigaaAtivo] = useState(false);
  const [modo, setModo] = useState<'digitar' | 'foto' | 'doc' | 'sigaa'>('doc');
  useEffect(() => {
    let vivo = true;
    void estadoImportacaoSigaa().then((e) => { if (vivo && e.ativo) { setSigaaAtivo(true); setModo((m) => (m === 'doc' ? 'sigaa' : m)); } });
    return () => { vivo = false; };
  }, []);
  const [lendo, setLendo] = useState(false);
  const [erro, setErro] = useState('');
  const entrada = useRef<HTMLInputElement>(null);
  const cancelar = useRef<AbortController | null>(null);
  useEffect(() => () => cancelar.current?.abort(), []);

  async function enviar(arquivo: File | undefined) {
    if (!arquivo) return;
    setErro('');
    if (arquivo.size > 8 * 1024 * 1024) { setErro('O arquivo passa de 8 MB. Mande um print ou o PDF do SIGAA.'); return; }
    setLendo(true);
    cancelar.current = new AbortController();
    try {
      const grade = await lerComprovante(await emJpegSePreciso(arquivo), cancelar.current.signal);
      const codigos = grade.turmas.map((t) => t.codigoComponente).filter(Boolean);
      if (!codigos.length) { setErro('Não achei nenhuma disciplina nesse arquivo. Confira se é o histórico ou o comprovante de matrícula do SIGAA, ou preencha à mão.'); return; }
      const aulas = await aulasDoComprovante(grade);
      // Do histórico, as turmas de agora são as "matriculado"; do comprovante, todas.
      const agora = grade.turmas.filter((t) => t.encontros.length || /matric|cursando/i.test(t.situacaoOriginal || '')).map((t) => t.codigoComponente);
      const deduzido = await deduzirCurso(codigos, agora).catch(() => null);
      lidoDoDocumento = deduzido;
      if (deduzido) gravar(CHAVES.curso, {nome: deduzido.nome, semestre: deduzido.semestre});
      if (grade.semestre) gravar(CHAVE_SEMESTRE_GRADE, grade.semestre);
      if (aulas.length) gravarGrade(juntarGrade(lerGrade(), aulas));
      const semHora = turmasSemHorario(grade);
      const semSala = aulas.filter((a) => !a.sala).map((a) => a.nome);
      avisosDaLeitura = aulas.length ? [
        `Li ${aulas.length === 1 ? '1 aula' : `${aulas.length} aulas`} do documento${grade.semestre ? ` de ${grade.semestre}` : ''}. Confira os horários e as salas.`,
        ...(semHora.length && semHora.length < 12 ? [`Sem horário no documento: ${semHora.join(', ')}.`] : []),
        ...(semSala.length ? [`Não achei no mapa a sala de ${[...new Set(semSala)].join(', ')}. Toque na aula para escolher.`] : []),
      ] : ['O documento não traz os horários das aulas (o histórico não tem). Adicione as aulas deste semestre aqui, ou mande também o comprovante de matrícula.'];
      // Quem só reenviou o comprovante pela "Sua semana" volta direto para ela.
      irPara(jaLida && !deduzido ? 'grade/semana' : 'grade/curso');
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setErro((e as Error).message);
    } finally {
      setLendo(false);
      if (entrada.current) entrada.current.value = '';
    }
  }

  const continuar = () => {
    if (modo === 'digitar') { avisosDaLeitura = []; lidoDoDocumento = null; irPara('grade/curso'); return; }
    if (modo === 'sigaa') { irPara('grade/sigaa'); return; }
    entrada.current?.click();
  };
  return (
    <Passo passo={0} titulo={sigaaAtivo ? 'Como trago seus dados?' : 'Manda seu histórico?'}
           subtitulo={sigaaAtivo ? 'Pelo SIGAA eu preencho curso, semestre, aulas, faltas e o fluxo sozinho. Você só confere. Se preferir, mande o documento ou preencha à mão.' : 'O histórico (ou o comprovante de matrícula) do SIGAA já me diz seu curso, seu semestre e suas aulas. Você só confere.'}
           rodape={<><Botao bloco disabled={lendo} onClick={continuar}>{lendo ? 'Lendo o documento…' : modo === 'digitar' ? 'Preencher à mão' : modo === 'sigaa' ? 'Entrar com o SIGAA' : modo === 'foto' ? 'Escolher imagem' : 'Escolher PDF'}</Botao>
             <Botao tipo="texto" onClick={() => { cancelar.current?.abort(); if (jaLida) voltar('grade/semana'); else irDepoisDaIntro(); }}>{jaLida ? 'Voltar' : 'Agora não'}</Botao></>}>
      {/* LGPD: o que acontece com o arquivo aparece antes de escolher, não depois (#132). */}
      {jaLida && modo !== 'digitar' && <p className="nota-sutil" role="note">As aulas do comprovante anterior serão trocadas pelas do novo. As que você digitou ficam.</p>}
      {(modo === 'doc' || modo === 'foto') && <p className="nota-sutil aviso-privacidade" role="note"><strong>Antes de escolher o arquivo: </strong>ele é lido e descartado na hora, sem ficar guardado no servidor. Fico só com os códigos das disciplinas, turma, horário e sala; nome, matrícula, CPF e notas são ignorados.</p>}
      <div className="lista-opcoes">
        {sigaaAtivo && <Opcao figura="sistema/grade" titulo="Entrar com o SIGAA" texto="Com sua matrícula e senha: curso, semestre, aulas, salas, faltas e disciplinas cursadas. A senha não fica guardada." ativo={modo === 'sigaa'} onClick={() => setModo('sigaa')} />}
        <Opcao figura="grade/documento" titulo="Histórico ou comprovante (PDF)" texto="Baixado do SIGAA. Curso, semestre e aulas de uma vez." ativo={modo === 'doc'} onClick={() => setModo('doc')} />
        <Opcao figura="grade/foto" titulo="Foto ou print" texto="Print do histórico ou do comprovante de matrícula." ativo={modo === 'foto'} onClick={() => setModo('foto')} />
        <Opcao figura="grade/digitar" titulo="Prefiro preencher à mão" texto="Curso, semestre (até o 20º) e as aulas." ativo={modo === 'digitar'} onClick={() => setModo('digitar')} />
      </div>
      <input ref={entrada} type="file" hidden accept={modo === 'doc' ? 'application/pdf,.pdf' : 'image/*'}
             onChange={(e) => { void enviar(e.target.files?.[0]); }} />
      {lendo && <p className="nota-sutil" role="status">Lendo as tabelas do comprovante. Pode levar até um minuto.</p>}
      {erro && <p className="t-legenda erro-envio" role="alert">{erro}</p>}
      {modo === 'digitar' && <p className="nota-sutil">A grade fica neste celular e, se você entrar com a conta, na sua conta. Dá pra ver e apagar no Perfil.</p>}
    </Passo>
  );
}

/* ---------- Entrar com o SIGAA (plano login sigaa.md) ----------
   Aceite próprio (desmarcado), matrícula + senha e o Turnstile. A senha fica só no campo até o
   envio: não vai para estado do React, localStorage nem log, e o campo é limpo logo após enviar.
   Volta: curso e semestre (perfis), grade (grades), faltas e aprovadas do fluxo (preferencias). */

declare global {
  interface Window {turnstile?: {render: (el: HTMLElement, o: Record<string, unknown>) => string; reset: (id?: string) => void; remove: (id?: string) => void}}
}

let turnstilePronto: Promise<void> | null = null;
function carregarTurnstile(): Promise<void> {
  turnstilePronto ||= new Promise((ok, erro) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true; s.onload = () => ok(); s.onerror = () => { turnstilePronto = null; erro(new Error('turnstile')); };
    document.head.appendChild(s);
  });
  return turnstilePronto;
}

function useTurnstile(chave: string | null): {ref: React.RefObject<HTMLDivElement | null>; token: string; refazer: () => void} {
  const ref = useRef<HTMLDivElement>(null);
  const id = useRef<string | undefined>(undefined);
  const [token, setToken] = useState('');
  useEffect(() => {
    if (!chave) return;
    let vivo = true;
    void carregarTurnstile().then(() => {
      if (!vivo || !ref.current || !window.turnstile) return;
      id.current = window.turnstile.render(ref.current, {
        sitekey: chave, language: 'pt-br', theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
        callback: (t: string) => setToken(t), 'expired-callback': () => setToken(''), 'error-callback': () => setToken(''),
      });
    }).catch(() => { /* sem Turnstile o servidor recusa e a tela mostra o erro */ });
    return () => { vivo = false; if (id.current) window.turnstile?.remove(id.current); };
  }, [chave]);
  return {ref, token, refazer: () => { setToken(''); if (id.current) window.turnstile?.reset(id.current); }};
}

const normalCurso = (t: string) => (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const cursoDoApp = (nome: string | null) => nome ? CURSOS.find((c) => normalCurso(c) === normalCurso(nome)) || null : null;

/** Grava o que veio do SIGAA: curso (perfis), grade (grades), faltas e fluxo (preferencias). */
async function aplicarImportacao(r: ImportacaoSigaa): Promise<string | null> {
  const aulas = await aulasDoComprovante(r.grade);
  const curso = cursoDoApp(r.perfil.curso);
  const anterior = ler<{semestre?: number} | null>(CHAVES.curso, null)?.semestre;
  const formado = Boolean(r.perfil.formado);
  // Sem semestre do SIGAA (e sem um já escolhido), a tela de curso pergunta: nada de "1º" inventado.
  const semestre = r.perfil.semestre || anterior || 0;
  const pct = r.perfil.integralizacao;
  if (curso) gravar(CHAVES.curso, {nome: curso, semestre: semestre || 1, ...(typeof pct === 'number' ? {integralizacao: pct} : {}), ...(formado ? {formado} : {})});
  lidoDoDocumento = curso ? {nome: curso, semestre, disciplinas: r.grade.turmas.length} : null;
  if (r.grade.semestre) gravar(CHAVE_SEMESTRE_GRADE, r.grade.semestre);
  gravar(CHAVE_ORIGEM_GRADE, 'sigaa');
  if (aulas.length) gravarGrade(juntarGrade(lerGrade(), aulas));
  const freq = r.grade.turmas.filter((t) => t.frequencia).map((t) => ({codigo: t.codigoComponente, faltas: t.frequencia!.faltas, presencas: t.frequencia!.presencas}));
  if (freq.length) gravar(CHAVE_FALTAS, juntarFrequenciaSigaa(ler<RegistroFaltas>(CHAVE_FALTAS, {}), freq));
  if (r.fluxo?.aprovadas.length) {
    const atual = ler<{curriculo_id?: string; aprovadas?: string[]} | null>(CHAVE_FLUXO, null);
    gravar(CHAVE_FLUXO, {curriculo_id: atual?.curriculo_id || '', aprovadas: [...new Set([...(atual?.aprovadas || []), ...r.fluxo.aprovadas])].sort()});
  }
  const semSala = aulas.filter((a) => !a.sala).map((a) => a.nome);
  avisosDaLeitura = [
    ...(curso ? [formado ? `${curso}: curso concluído, pelo SIGAA.` : `${curso}, ${semestre ? `${semestre}º semestre` : 'semestre a confirmar'}${typeof pct === 'number' ? `, ${pct}% do curso concluído` : ''}, pelo SIGAA. Dá pra corrigir no Perfil.`] : []),
    `Trouxe do SIGAA ${aulas.length === 1 ? '1 aula' : `${aulas.length} aulas`}${r.grade.semestre ? ` de ${r.grade.semestre}` : ''}${r.fluxo?.aprovadas.length ? `, ${r.fluxo.aprovadas.length} disciplinas cursadas para o Fluxo` : ''}${freq.length ? ' e as faltas lançadas' : ''}.${r.conectado ? ' Fica conectado até você fechar o navegador (no máximo 24 h).' : ' Já saí do SIGAA e sua senha não ficou guardada.'}`,
    ...r.grade.pendencias.map((p) => p.mensagem),
    ...(semSala.length ? [`Não achei no mapa a sala de ${[...new Set(semSala)].join(', ')}. Toque na aula para escolher.`] : []),
  ];
  return curso && (formado || semestre) ? curso : null;
}

function EntrarSigaa() {
  const [estado, setEstado] = useState<{ativo: boolean; turnstile: string | null} | null>(null);
  const [aceite, setAceite] = useState(false);
  const [matricula, setMatricula] = useState('');
  const comFaltas = true;   // faltas sempre: é o que mais ajuda no dia a dia
  const [lembrar, setLembrar] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const senha = useRef<HTMLInputElement>(null);
  const cancelar = useRef<AbortController | null>(null);
  useEffect(() => { void estadoImportacaoSigaa().then(setEstado); return () => cancelar.current?.abort(); }, []);
  const robo = useTurnstile(aceite ? estado?.turnstile || null : null);
  const precisaRobo = Boolean(estado?.turnstile);
  const pronto = aceite && /^\d{9}$/.test(matricula) && (!precisaRobo || robo.token) && !enviando;

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    const campo = senha.current;
    if (!pronto || !campo) return;
    const valor = campo.value;
    campo.value = '';                         // a senha sai do campo antes da resposta
    if (valor.length < 6) { setErro('A senha do SIGAA tem pelo menos 6 caracteres.'); return; }
    setErro(''); setEnviando(true);
    cancelar.current = new AbortController();
    try {
      const r = await importarDoSigaa({matricula, senha: valor, faltas: comFaltas, lembrar, turnstile: robo.token}, cancelar.current.signal);
      const curso = await aplicarImportacao(r);
      irPara(curso ? 'grade/semana' : 'grade/curso', {substituir: true});
    } catch (e) {
      if ((e as Error).name !== 'AbortError') { setErro((e as Error).message); robo.refazer(); }
    } finally {
      setEnviando(false);
    }
  }

  if (estado && !estado.ativo) {
    return (
      <Passo passo={0} titulo="Entrar com o SIGAA" subtitulo="A importação pelo SIGAA não está ligada neste servidor."
             rodape={<Botao bloco onClick={() => irPara('grade/como')}>Mandar o comprovante</Botao>}>{null}</Passo>
    );
  }
  return (
    <form className="fluxo-form" onSubmit={enviar} autoComplete="on">
      <Passo passo={0} titulo="Entrar com o SIGAA" subtitulo="Curso, semestre, aulas, faltas e o que você já cursou, sem digitar nada."
             rodape={<><Botao bloco disabled={!pronto} type="submit">{enviando ? 'Lendo seu SIGAA…' : 'Entrar e importar'}</Botao>
               <Botao tipo="texto" onClick={() => { cancelar.current?.abort(); voltar('grade/como'); }}>Prefiro mandar o comprovante</Botao></>}>
        <fieldset className="campos-sigaa" disabled={enviando}>
          <label className="campo-rotulo">Matrícula
            <input className="campo" name="username" autoComplete="username" inputMode="numeric" pattern="\d{9}" maxLength={9} placeholder="9 números"
                   value={matricula} onChange={(e) => setMatricula(e.target.value.replace(/\D/g, '').slice(0, 9))} />
          </label>
          <label className="campo-rotulo">Senha do SIGAA
            <input ref={senha} className="campo" name="password" type="password" autoComplete="current-password" minLength={6} maxLength={64} />
          </label>
          <Interruptor titulo="Manter conectado" texto="Até fechar o navegador, para atualizar as faltas depois." ligado={lembrar} aoMudar={setLembrar} />
        </fieldset>
        {/* LGPD: aceite próprio, desmarcado, com o detalhe a um toque (plano, seção 4). */}
        <label className="aceite"><input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} /> Concordo em usar minha senha do SIGAA para esta importação.</label>
        <details className="aviso-sigaa">
          <summary>Como cuido da sua senha</summary>
          <ul>
            <li>Uso a senha só para entrar no SIGAA por você. Não pego nome, notas, IRA nem CPF.</li>
            <li>Com “Manter conectado”, ela fica criptografada num cookie deste navegador até você fechá-lo (no máximo 24 h). Sem isso, é descartada na hora. Nunca vai para o banco.</li>
            <li>O que veio do SIGAA fica no aparelho e, com conta, na sua conta. Dá pra apagar no Perfil.</li>
            <li>Menor de 18 anos: use o comprovante ou peça ao responsável. Só peço a senha em <strong>{location.host}</strong>.</li>
          </ul>
        </details>
        {aceite && precisaRobo && <div ref={robo.ref} className="turnstile" />}
        {enviando && <p className="nota-sutil" role="status">Entrando no SIGAA… leva uns segundos.</p>}
        {erro && <p className="t-legenda erro-envio" role="alert">{erro}</p>}
      </Passo>
    </form>
  );
}

const novaAula = (): AulaGrade => ({id: Math.random().toString(36).slice(2, 9), nome: '', dias: [], inicio: '08:00', fim: '09:50', predio: '', sala: '', local: ''});

/** Folha de editar uma aula: nome, dias, horário e a sala (procurada nas plantas). */
function EditarAula({aula, aoSalvar, aoApagar, aoFechar}: {aula: AulaGrade; aoSalvar: (a: AulaGrade) => void; aoApagar?: () => void; aoFechar: () => void}) {
  const [a, setA] = useState(aula);
  const [busca, setBusca] = useState(aula.local);
  const [achadas, setAchadas] = useState<SalaIndice[]>([]);
  useEffect(() => {
    let vivo = true;
    if (!busca.trim() || busca === a.local) { setAchadas([]); return; }
    void procurarSalas(busca, 6).then((r) => { if (vivo) setAchadas(r); });
    return () => { vivo = false; };
  }, [busca, a.local]);
  const pronta = a.nome.trim() && a.dias.length && a.inicio;
  return (
    <Folha aberta aoFechar={aoFechar} rotulo="Aula">
      <h2 className="t-h1">{aula.nome ? 'Editar aula' : 'Nova aula'}</h2>
      <label className="campo-rotulo">Disciplina
        <input className="campo" value={a.nome} placeholder="Ex.: Estruturas de Dados" maxLength={80} autoFocus onChange={(e) => setA({...a, nome: e.target.value})} />
      </label>
      <div className="campo-rotulo" role="group" aria-label="Dias">Dias
        <div className="chips">{[1, 2, 3, 4, 5, 6].map((d) => (
          <Chip key={d} className="chip-contorno" ativo={a.dias.includes(d)} onClick={() => setA({...a, dias: a.dias.includes(d) ? a.dias.filter((x) => x !== d) : [...a.dias, d].sort()})}>{DIAS[d]}</Chip>
        ))}</div>
      </div>
      <div className="campos-dupla">
        <label className="campo-rotulo">Começa<input className="campo" type="time" value={a.inicio} onChange={(e) => setA({...a, inicio: e.target.value})} /></label>
        <label className="campo-rotulo">Termina<input className="campo" type="time" value={a.fim} onChange={(e) => setA({...a, fim: e.target.value})} /></label>
      </div>
      <label className="campo-rotulo">Sala
        <input className="campo" value={busca} placeholder="Ex.: I1, sala 12, LAB 3" onChange={(e) => { setBusca(e.target.value); setA({...a, local: e.target.value, predio: '', sala: ''}); }} />
      </label>
      {achadas.length > 0 && (
        <ul className="sugestoes-sala" role="listbox" aria-label="Salas encontradas">
          {achadas.map((s) => (
            <li key={s.predio + s.codigo}><button type="button" role="option" aria-selected={a.sala === s.codigo && a.predio === s.predio}
              onClick={() => { const local = `${s.predioNome} · ${s.nome}`; setA({...a, predio: s.predio, sala: s.codigo, local}); setBusca(local); setAchadas([]); }}>
              <strong>{s.nome}</strong><small>{s.predioNome} · {s.andar}</small></button></li>
          ))}
        </ul>
      )}
      {a.local && !a.sala && <p className="t-legenda">Não achei no mapa ainda. Fica com o nome que você escreveu.</p>}
      <Botao bloco disabled={!pronta} onClick={() => aoSalvar(a)}>Salvar</Botao>
      {aoApagar && <Botao tipo="texto" onClick={aoApagar}>Apagar esta aula</Botao>}
    </Folha>
  );
}

/** "Atualizar faltas do SIGAA" na Sua semana, para quem deixou "Manter conectado". */
function useAtualizarSigaa() {
  const [conectado, setConectado] = useState(false);
  const [estado, setEstado] = useState<{carregando: boolean; msg: string}>({carregando: false, msg: ''});
  useEffect(() => { void estadoImportacaoSigaa().then((e) => setConectado(Boolean(e.ativo && e.conectado))); }, []);
  const atualizar = async () => {
    setEstado({carregando: true, msg: ''});
    try {
      const r = await atualizarDoSigaa();
      await aplicarImportacao(r);
      setEstado({carregando: false, msg: 'Turmas e faltas atualizadas pelo SIGAA.'});
    } catch (e) {
      setEstado({carregando: false, msg: (e as Error).message});
      void estadoImportacaoSigaa().then((x) => setConectado(Boolean(x.ativo && x.conectado)));
    }
  };
  return {conectado, ...estado, atualizar};
}

function Semana() {
  const sigaa = useAtualizarSigaa();
  const [gradeBruta, setGrade] = useGuardado<AulaGrade[]>(CHAVE_GRADE, []);
  const grade = gradeBruta || [];
  const alertas = useAlertasSemana(grade);
  const [editando, setEditando] = useState<AulaGrade | null>(null);
  // Contador de faltas (marcadas na Ilha do Dia depois da aula): só aparece com alguma resposta.
  const [faltas] = useGuardado<RegistroFaltas>(CHAVE_FALTAS, {});
  const [periodo, setPeriodo] = useState<[string, string] | null>(null);
  useEffect(() => { void carregarOferta().then((o) => setPeriodo(o?.periodo || null)); }, []);
  const faltasDe = (a: AulaGrade) => {
    if (!periodo) return null;
    const s = situacao(faltas, a, periodo);
    return s.faltas || s.presencas ? s : null;
  };
  const salvar = (a: AulaGrade) => { setGrade(grade.some((x) => x.id === a.id) ? grade.map((x) => (x.id === a.id ? a : x)) : [...grade, a]); setEditando(null); };
  const porDia = [1, 2, 3, 4, 5, 6].map((d) => ({d, aulas: grade.filter((a) => a.dias.includes(d)).sort((x, y) => x.inicio.localeCompare(y.inicio))})).filter((x) => x.aulas.length);
  return (
    <Passo passo={2} titulo="Sua semana" subtitulo={grade.length ? 'Toque numa aula para corrigir.' : 'Adicione as disciplinas do semestre. Leva um minuto.'}
      rodape={<Botao bloco onClick={irDepoisDaIntro}>{grade.length ? 'Pronto' : 'Fazer depois'}</Botao>}>
      {avisosDaLeitura.map((t) => <p key={t} className="nota-sutil">{t}</p>)}
      {porDia.map(({d, aulas}) => (
        <section key={d} className="dia-grade">
          <h2 className="rotulo-secao">{DIAS[d]}</h2>
          {alertas.porDia.get(d)?.textos.map((t) => <p key={t} className="nota-sutil alerta-semana">{t}</p>)}
          <ul className="lista-aulas">
            {aulas.map((a) => (
              <li key={a.id + d}>
                <button type="button" className="aula-linha aula-linha--botao" onClick={() => setEditando(a)}>
                  <span className="hora-badge">{a.inicio}</span>
                  <span className="linha-texto"><strong>{a.nome}</strong><small>{a.local || 'Sala não informada'}</small>
                    {faltasDe(a) ? <small className={`faltas-linha faltas-linha--${faltasDe(a)!.nivel}`}>{textoSituacao(faltasDe(a)!)}</small> : null}</span>
                  <Icone nome="acoes/editar" tamanho={18} className="item-seta" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <Botao tipo="secundario" bloco icone="acoes/aproximar" onClick={() => setEditando(novaAula())}>Adicionar aula</Botao>
      {/* Semestre novo, troca de turma ou leitura errada: dá para mandar o comprovante de novo a qualquer hora. */}
      {sigaa.conectado && <Botao tipo="secundario" bloco icone="sistema/grade" disabled={sigaa.carregando} onClick={() => { void sigaa.atualizar(); }}>
        {sigaa.carregando ? 'Atualizando pelo SIGAA…' : 'Atualizar faltas do SIGAA'}</Botao>}
      {sigaa.msg && <p className="nota-sutil" role="status">{sigaa.msg}</p>}
      <Botao tipo="secundario" bloco icone="sistema/grade" onClick={() => irPara('grade/como')}>
        {grade.some((a) => a.codigo) ? 'Atualizar pelo SIGAA ou comprovante' : 'Trazer do SIGAA ou do comprovante'}
      </Botao>
      {alertas.porDia.size > 0 && <p className="fonte">{`Alertas do RUmo (Grupo 04) com o calendário 2026.2 e os horários do RU${alertas.fonte ? ` · ${alertas.fonte}` : ''}.`}</p>}
      {grade.some((a) => faltasDe(a)) && <p className="fonte">Faltas lançadas no SIGAA (se você importou) e as que você marcou depois das aulas, contra 25% dos encontros do semestre (sem descontar feriados). Ficam neste aparelho e, com conta, na sua conta.</p>}
      {grade.length > 0 && <div className="nota-milton"><Milton tamanho={36} seguir={false} petAntes="bia" /><p>Mostro a próxima aula no mapa, com a rota pronta.</p></div>}
      {editando && <EditarAula aula={editando} aoFechar={() => setEditando(null)} aoSalvar={salvar}
        aoApagar={grade.some((x) => x.id === editando.id) ? () => { setGrade(grade.filter((x) => x.id !== editando.id)); setEditando(null); } : undefined} />}
    </Passo>
  );
}

export function Grade({tela}: {tela: string}) {
  if (tela === 'grade/curso') return <Curso />;
  if (tela === 'grade/sigaa') return <EntrarSigaa />;
  if (tela === 'grade/semana' || tela === 'grade/confere') return <Semana />;
  // 'grade' e 'grade/como': o documento vem primeiro
  return <ComoTrazer />;
}
