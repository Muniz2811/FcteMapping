/* Entrar com o SIGAA: aceite próprio (desmarcado), matrícula + senha e a verificação de robô. A senha fica só no
   campo até o envio: não vai para estado do React, localStorage nem log, e o campo é limpo logo após enviar.
   Volta: curso e semestre, grade, faltas e aprovadas do fluxo (leitura.ts). */
import {useEffect, useRef, useState} from 'react';
import {irPara, voltar} from '../../navegacao.ts';
import {estadoImportacaoSigaa, importarDoSigaa} from '../../grade.ts';
import {Aviso, Botao, Campo, CampoRotulado, Esqueleto, Expansivel, Formulario, Interruptor, Linha, Lista, Marcador, TelaDePassos, Texto} from '../../../ui/index.ts';
import {aplicarImportacao} from './leitura.ts';
import {useTurnstile} from './useTurnstile.ts';

const CUIDADOS = [
  'Uso a senha só para entrar no SIGAA por você. Não pego nome, notas, IRA nem CPF.',
  'Com “Manter conectado”, ela fica criptografada num cookie deste navegador até você fechá-lo (no máximo 24 h). Sem isso, é descartada na hora. Nunca vai para o banco.',
  'O que veio do SIGAA fica no aparelho e, com conta, na sua conta. Dá pra apagar no Perfil.',
  `Menor de 18 anos: use o comprovante ou peça ao responsável. Só peço a senha em ${location.host}.`,
];

export function EntrarSigaa() {
  const [estado, setEstado] = useState<{ativo: boolean; turnstile: string | null} | null>(null);
  const [aceite, setAceite] = useState(false);
  const [matricula, setMatricula] = useState('');
  const [lembrar, setLembrar] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const senha = useRef<HTMLInputElement>(null);
  const cancelar = useRef<AbortController | null>(null);
  useEffect(() => { void estadoImportacaoSigaa().then(setEstado); return () => cancelar.current?.abort(); }, []);
  const robo = useTurnstile(aceite ? estado?.turnstile || null : null);
  const precisaRobo = Boolean(estado?.turnstile);
  const pronto = aceite && /^\d{9}$/.test(matricula) && (!precisaRobo || robo.token) && !enviando;

  async function enviar() {
    const campo = senha.current;
    if (!pronto || !campo) return;
    const valor = campo.value;
    campo.value = '';                         // a senha sai do campo antes da resposta
    if (valor.length < 6) { setErro('A senha do SIGAA tem pelo menos 6 caracteres.'); return; }
    setErro(''); setEnviando(true);
    cancelar.current = new AbortController();
    try {
      // faltas sempre: é o que mais ajuda no dia a dia
      const r = await importarDoSigaa({matricula, senha: valor, faltas: true, lembrar, turnstile: robo.token}, cancelar.current.signal);
      irPara(await aplicarImportacao(r) ? 'grade/semana' : 'grade/curso', {substituir: true});
    } catch (e) {
      if ((e as Error).name !== 'AbortError') { setErro((e as Error).message); robo.refazer(); }
    } finally { setEnviando(false); }
  }

  if (!estado) return <Esqueleto forma="tela" rotulo="Abrindo o SIGAA" />;
  if (!estado.ativo) {
    return (
      <TelaDePassos passo={0} total={3} aoVoltar={() => voltar('grade/como')} titulo="Entrar com o SIGAA" subtitulo="A importação pelo SIGAA não está ligada neste servidor."
        acoes={<Botao bloco onClick={() => irPara('grade/como')}>Mandar o comprovante</Botao>}>{null}</TelaDePassos>
    );
  }
  return (
    <TelaDePassos passo={0} total={3} aoVoltar={() => voltar('grade/como')} titulo="Entrar com o SIGAA" subtitulo="Curso, semestre, aulas, faltas e o que você já cursou, sem digitar nada."
      acoes={<>
        <Botao bloco type="submit" form="form-sigaa" disabled={!pronto} carregando={enviando}>{enviando ? 'Lendo seu SIGAA…' : 'Entrar e importar'}</Botao>
        <Botao tipo="discreto" bloco onClick={() => { cancelar.current?.abort(); voltar('grade/como'); }}>Prefiro mandar o comprovante</Botao>
      </>}>
      <Formulario id="form-sigaa" aoEnviar={() => void enviar()} erro={erro} acoes={null}>
        <CampoRotulado rotulo="Matrícula">
          <Campo name="username" autoComplete="username" inputMode="numeric" maxLength={9} placeholder="9 números" disabled={enviando}
            valor={matricula} aoMudar={(v) => setMatricula(v.replace(/\D/g, '').slice(0, 9))} />
        </CampoRotulado>
        <CampoRotulado rotulo="Senha do SIGAA">
          <Campo ref={senha} tipo="senha" name="password" autoComplete="current-password" minLength={6} maxLength={64} disabled={enviando} />
        </CampoRotulado>
        <Linha rotulo titulo="Manter conectado" texto="Até fechar o navegador, para atualizar as faltas depois." direita={<Interruptor ligado={lembrar} aoMudar={setLembrar} />} />
        {/* LGPD: aceite próprio, desmarcado, com o detalhe a um toque. */}
        <Marcador marcado={aceite} aoMudar={setAceite} rotulo="Concordo em usar minha senha do SIGAA para esta importação." />
        <Expansivel variante="link" chave="Como cuido da sua senha">
          <Lista>{CUIDADOS.map((t) => <Texto key={t} tipo="apoio">{t}</Texto>)}</Lista>
        </Expansivel>
        {aceite && precisaRobo && <div ref={robo.ref} className="grade-robo" />}
        {enviando && <Aviso compacto anunciar>Entrando no SIGAA… leva uns segundos.</Aviso>}
      </Formulario>
    </TelaDePassos>
  );
}
