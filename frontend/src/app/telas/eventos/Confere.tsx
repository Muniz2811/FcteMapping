/* Confere e publica (Figma 40:1744): a foto (se tiver), a leitura com IA, os campos que a pessoa confere
   e publicar. Publicar pede o login Google na hora; sem conta (demonstração ou exemplo), passa só pela
   triagem de exemplo e nada vai ao ar. */
import {LinhaDeOndeVeio} from '../../deOndeVeio/DeOndeVeio.tsx';
import {explicacaoDaFoto} from '../../deOndeVeio/explicacao.ts';
import {useEffect, useState} from 'react';
import {INTERESSES} from '../../dados.ts';
import {irPara, voltar} from '../../navegacao.ts';
import {CHAVES, gravar, ler} from '../../../shared/armazem.ts';
import {emitir} from '../../../shared/eventos.ts';
import {fotoLocal, lerCartaz, textoDoErro} from '../../../shared/api.ts';
import {entrarEFazer, publicarEvento, useConta, type NovoEvento} from '../../conta.ts';
import {publicarEventoDemo} from '../../demo.ts';
import {EntrarGoogle} from '../../EntrarGoogle.tsx';
import {fonte} from '../../FonteDeDados.ts';
import {Acoes, Aviso, Botao, Campo, CampoRotulado, CamposLadoALado, Chip, Chips, Formulario, Imagem, Secao, Tela, Texto, Topo} from '../../../ui/index.ts';
import {fotoDoCartaz, pedirLeituraAoAbrir} from './cartaz.ts';
import {esquecerEventos, hojeLocal} from './useEventos.ts';

interface Rascunho {titulo: string; data: string; inicio: string; fim: string; local: string; link: string; temas: string[]}
type Leitura = Partial<Omit<Rascunho, 'data'>> & {data?: string; avisos?: string[]; legivel?: boolean};

function problemasDo(r: Rascunho, inicioIso: string, fimIso: string | null): string[] {
  return [
    r.titulo.trim().length < 3 && 'Falta o título.',
    (!r.data || new Date(inicioIso).getTime() < Date.now() - 3 * 36e5) && 'A data já passou.',
    fimIso && new Date(fimIso) <= new Date(inicioIso) && 'O fim precisa ser depois do início.',
    r.local.trim().length < 2 && 'Falta o local.',
    r.link && !/^https:\/\/\S+$/i.test(r.link.trim()) && 'O link precisa começar com https://',
  ].filter(Boolean) as string[];
}

const LEITURA = explicacaoDaFoto('Campos lidos do cartaz', 'preencheu título, data, hora e local');

export function Confere() {
  const {usuario} = useConta();
  const deExemplo = !usuario && fonte.eventos.publicarDeExemplo;
  const foto = fotoDoCartaz();
  const [r, setR] = useState<Rascunho>(() => ler<Rascunho | null>(CHAVES.rascunhoEvento, null) || {titulo: '', data: hojeLocal(), inicio: '18:00', fim: '', local: '', link: '', temas: []});
  const mudar = (parte: Partial<Rascunho>) => { const n = {...r, ...parte}; setR(n); gravar(CHAVES.rascunhoEvento, n); };
  const [login, setLogin] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState('');
  const [lendo, setLendo] = useState(false);
  const [avisosIA, setAvisosIA] = useState<string[]>([]);
  const [lidoPorIA, setLidoPorIA] = useState(false);

  const lerComIA = async () => {
    if (!foto || lendo) return;
    if (!usuario && !deExemplo) { setAvisosIA(['Entre com Google para a IA ler o cartaz: a leitura usa a sua conta.']); return; }
    setLendo(true); setAvisosIA([]);
    try {
      const d = await lerCartaz<Leitura>(await fotoLocal(foto));
      mudar({titulo: d.titulo ?? r.titulo, data: d.data ?? r.data, inicio: d.inicio ?? r.inicio, fim: d.fim ?? r.fim,
        local: d.local ?? r.local, link: d.link ?? r.link, temas: d.temas?.length ? d.temas : r.temas});
      setAvisosIA(d.avisos || []);
      setLidoPorIA(Boolean(d.legivel));
    } catch (e) { setAvisosIA([textoDoErro(e, 'Não consegui ler agora. Preencha à mão.')]); }
    finally { setLendo(false); }
  };
  useEffect(() => { if (pedirLeituraAoAbrir()) void lerComIA(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const inicioIso = `${r.data}T${r.inicio || '00:00'}:00-03:00`;
  const fimIso = r.fim ? `${r.data}T${r.fim}:00-03:00` : null;
  const problemas = problemasDo(r, inicioIso, fimIso);
  const evento: NovoEvento = {titulo: r.titulo.trim(), inicio: new Date(inicioIso).toISOString(), fim: fimIso ? new Date(fimIso).toISOString() : null,
    local: r.local.trim(), inscricao_url: r.link.trim() || null, temas: r.temas};

  const publicar = async () => {
    if (problemas.length) return;
    if (!usuario && !deExemplo) { setLogin(true); return; }
    setEnviando(true); setErroEnvio('');
    try {
      const id = deExemplo ? await publicarEventoDemo(evento) : await publicarEvento(evento);
      emitir('fcte-acao', 'evento');
      gravar(CHAVES.ultimoEvento, {ok: true, ...evento, id});
      gravar(CHAVES.rascunhoEvento, null);
      esquecerEventos();
      irPara('eventos/publicado', {substituir: true});
    } catch { setErroEnvio('Não consegui publicar agora. Tenta de novo em instantes.'); }
    finally { setEnviando(false); }
  };
  const alternarTema = (t: string) => mudar({temas: r.temas.includes(t) ? r.temas.filter((x) => x !== t) : [...r.temas, t].slice(0, 6)});

  return (
    <Tela topo={<Topo titulo="Confere o cartaz" subtitulo="Preenche o que está escrito nele" aoVoltar={() => voltar('eventos')} />}>
      {foto && (
        <Secao titulo="Foto do cartaz">
          <Imagem src={foto} alt="Foto do cartaz que você tirou" proporcao="4/3" cantos="cartao" />
          <Acoes><Botao tipo="secundario" carregando={lendo} onClick={() => void lerComIA()}>{lidoPorIA ? 'Ler de novo com IA' : 'Ler com IA'}</Botao></Acoes>
          <Texto tipo="legenda">A foto vai ao Gemini só para ler o texto, com rostos borrados antes, e não fica guardada. Confira cada campo antes de publicar.</Texto>
          {avisosIA.map((a) => <Aviso key={a} tom="alerta" compacto>{a}</Aviso>)}
          {lidoPorIA && <LinhaDeOndeVeio explicacao={LEITURA} />}
        </Secao>
      )}
      <Formulario rotulo="Dados do evento" aoEnviar={() => void publicar()} erro={erroEnvio || undefined}
        acoes={<Acoes bloco>
          <Botao bloco type="submit" disabled={problemas.length > 0} carregando={enviando}>Publicar</Botao>
          <Botao bloco tipo="secundario" onClick={() => irPara('eventos/cartaz', {substituir: true})}>Outra foto</Botao>
          <Texto tipo="legenda" alinhar="centro">{deExemplo ? 'Na demonstração, a IA faz a triagem e nada é publicado de verdade.'
            : usuario ? 'Quem vir algo errado pode denunciar.' : 'Para publicar, entre com Google. Seu e-mail não aparece.'}</Texto>
        </Acoes>}>
        <CampoRotulado rotulo="Título"><Campo valor={r.titulo} maxLength={120} placeholder="Hackathon FCTE" aoMudar={(v) => mudar({titulo: v})} /></CampoRotulado>
        <CampoRotulado rotulo="Data"><Campo tipo="data" valor={r.data} min={hojeLocal()} aoMudar={(v) => mudar({data: v})} /></CampoRotulado>
        <CamposLadoALado>
          <CampoRotulado rotulo="Começa"><Campo tipo="hora" valor={r.inicio} aoMudar={(v) => mudar({inicio: v})} /></CampoRotulado>
          <CampoRotulado rotulo="Termina"><Campo tipo="hora" valor={r.fim} aoMudar={(v) => mudar({fim: v})} /></CampoRotulado>
        </CamposLadoALado>
        <CampoRotulado rotulo="Local"><Campo valor={r.local} maxLength={120} placeholder="UED, auditório" aoMudar={(v) => mudar({local: v})} /></CampoRotulado>
        <CampoRotulado rotulo="Link de inscrição (opcional)"><Campo tipo="url" valor={r.link} maxLength={300} placeholder="https://…" aoMudar={(v) => mudar({link: v})} /></CampoRotulado>
        <Secao titulo="Temas">
          <Chips>{INTERESSES.map((t) => <Chip key={t} contorno ativo={r.temas.includes(t)} onClick={() => alternarTema(t)}>{t}</Chip>)}</Chips>
        </Secao>
        <Aviso tom={problemas.length ? 'alerta' : 'sucesso'} compacto>{problemas[0] || 'Data no futuro e local preenchido.'}</Aviso>
      </Formulario>
      <EntrarGoogle aberta={login} aoFechar={() => setLogin(false)} aoEntrar={() => void entrarEFazer({tipo: 'evento', evento, depois: 'eventos/publicado'})} />
    </Tela>
  );
}
