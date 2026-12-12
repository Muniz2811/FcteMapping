/* Recados do guia na folha do mapa, um de cada vez: os convites (grade, conta, instalar,
   prato, eventos) e, por último, a recomendação, que fica até fechar. Os convites saem sozinhos em 9 s (o dedo em
   cima segura), e visto uma vez não volta na mesma sessão. */
import {useEffect, useState, type CSSProperties} from 'react';
import {useGuia} from '../../../pets/usarGuia.ts';
import {CHAVES, ler, sessao} from '../../../shared/armazem.ts';
import {abrirConversa} from '../../../shared/milton.ts';
import {Acoes, Botao, BotaoIcone, Milton, Pontos, Texto, Titulo, Toque} from '../../../ui/index.ts';
import {contaDisponivel, entrarComGoogle, useConta} from '../../conta.ts';
import {comoInstalar, ehIos, instalado, instalarPeloNavegador, LOJA_APPLE, LOJA_PLAY, usePodeInstalar} from '../../instalar.ts';
import {CHAVE_GRADE, type AulaGrade} from '../../grade.ts';
import {abrirNoMapa, irPara} from '../../navegacao.ts';
import {dispensarCartao} from '../../proativo.ts';
import {useGuardado} from '../../useGuardado.ts';
import {useRecomendacao} from './recomendacoes.ts';

const DURA = 9000, SAI = 420;
interface Recado {id: string; titulo: string; texto: string; acao?: {rotulo: string; fazer: () => void}; fixo?: boolean; aoFechar?: () => void}

const visto = (id: string) => sessao.ler(`fcte-recado-${id}`, false);

function useRecados(): Recado[] {
  const g = useGuia();
  const [grade] = useGuardado<AulaGrade[]>(CHAVE_GRADE, []);
  const [interesses] = useGuardado<string[]>(CHAVES.interesses, []);
  const podeInstalar = usePodeInstalar();
  const {usuario, carregando} = useConta();
  const rec = useRecomendacao();
  const recados: Recado[] = [];
  if (!grade.length && ler<string>(CHAVES.publico, '') !== 'externo') {
    recados.push({id: 'grade', titulo: 'Me conta sua grade?', texto: `Sou ${g.o}. Eu mostro a próxima aula aqui, com a rota pronta.`, acao: {rotulo: 'Contar a grade', fazer: () => irPara('grade')}});
  }
  if (contaDisponivel && !usuario && !carregando) {
    recados.push({id: 'conta', titulo: 'Entra com o Google?', texto: 'Salva sua grade e avaliações em qualquer aparelho.', acao: {rotulo: 'Entrar com o Google', fazer: () => { void entrarComGoogle().catch(() => {}); }}});
  }
  if (!instalado()) {
    const loja = ehIos() ? LOJA_APPLE : LOJA_PLAY;
    recados.push({id: 'instalar', titulo: 'Baixa o app?', texto: loja || podeInstalar ? 'Abre direto no mapa e funciona sem internet.' : comoInstalar(),
      acao: loja ? {rotulo: ehIos() ? 'Abrir na App Store' : 'Abrir na Play Store', fazer: () => { location.href = loja; }}
        : podeInstalar ? {rotulo: 'Instalar o app', fazer: () => { void instalarPeloNavegador(); }} : undefined});
  }
  if (!ler<{feito?: boolean} | null>(CHAVES.ru, null)?.feito) {
    recados.push({id: 'ru-perfil', titulo: 'Monte seu prato do RU', texto: 'Aviso quando o cardápio for a sua cara.', acao: {rotulo: 'Montar meu prato', fazer: () => irPara('ru/entrevista')}});
  }
  if (!interesses.length) {
    recados.push({id: 'eventos-interesses', titulo: 'Que eventos você curte?', texto: 'Escolha os temas e eu separo pra você.', acao: {rotulo: 'Escolher temas', fazer: () => irPara('eventos/interesses')}});
  }
  const {ir} = rec;
  recados.push({id: 'recomenda', fixo: true, titulo: rec.titulo, texto: rec.texto, aoFechar: () => { if (rec.chave) dispensarCartao(rec.chave); },
    acao: ir && {rotulo: ir.rotulo, fazer: () => (ir.mapa ? abrirNoMapa(ir.mapa) : ir.tela === 'milton' ? abrirConversa() : irPara(ir.tela))}});
  return recados;
}

export function RecadosDoGuia({aoMudar}: {aoMudar: () => void}) {
  const g = useGuia();
  const recados = useRecados();
  const [saiu, setSaiu] = useState<string[]>([]);
  const [saindo, setSaindo] = useState(false);
  const [segurando, setSegurando] = useState(false);
  const fila = recados.filter((r) => !saiu.includes(r.id) && !visto(r.id));
  const atual = fila[0] as Recado | undefined;

  const tirar = (r: Recado) => {
    setSaindo(true);
    r.aoFechar?.();
    setTimeout(() => { sessao.gravar(`fcte-recado-${r.id}`, true); setSaiu((s) => [...s, r.id]); setSaindo(false); }, SAI);
  };
  // a folha acompanha: entra um recado, sai um recado
  useEffect(() => { aoMudar(); }, [atual?.id]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!atual || atual.fixo || segurando || saindo) return;
    const t = setTimeout(() => tirar(atual), DURA);
    return () => clearTimeout(t);
  }, [atual?.id, segurando, saindo]);   // eslint-disable-line react-hooks/exhaustive-deps

  if (!atual) return null;
  return (
    <section key={atual.id + atual.titulo} className={`recado-do-guia ${saindo ? 'saindo' : ''}`} aria-label={`Recado ${g.do}`} aria-live="polite"
      onPointerEnter={() => setSegurando(true)} onPointerLeave={() => setSegurando(false)} onFocus={() => setSegurando(true)} onBlur={() => setSegurando(false)}>
      <Toque rotulo={`Conversar ${g.com}`} onClick={abrirConversa}><Milton tamanho={80} humor="feliz" gesto="acenar" global /></Toque>
      <div className="recado-fala">
        <Titulo nivel={3} como="strong" linhas={2}>{atual.titulo}</Titulo>
        <Texto tipo="apoio" tom="secundario" linhas={3}>{atual.texto}</Texto>
        <Acoes>
          {atual.acao && <Botao tamanho="sm" onClick={atual.acao.fazer}>{atual.acao.rotulo}</Botao>}
          {!atual.fixo && <Botao tipo="texto" onClick={abrirConversa}>Perguntar</Botao>}
        </Acoes>
        {fila.length > 1 && <Pontos total={fila.length} atual={0} rotulo={`${fila.length} recados`} />}
      </div>
      <BotaoIcone icone="acoes/fechar" rotulo="Fechar recado" tipo="limpo" tamanho={32} onClick={() => tirar(atual)} />
      {!atual.fixo && <i className="recado-tempo" style={{'--dura': `${DURA}ms`, animationPlayState: segurando ? 'paused' : 'running'} as CSSProperties} aria-hidden="true" />}
    </section>
  );
}
