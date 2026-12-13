/* Início da aba do Milton: o recado que ele puxa sozinho (RUmo /proativo, com fonte), os atalhos de agora,
   perguntas prontas e a caixa de pergunta. Sem IA no servidor, diz o que ainda funciona. */
import {useEffect, useState} from 'react';
import {ComOrigem, LinhaDeOndeVeio} from '../../deOndeVeio/DeOndeVeio.tsx';
import type {ExplicacaoDaIa} from '../../deOndeVeio/explicacao.ts';
import {useGuia} from '../../../pets/usarGuia.ts';
import {estadoDaConversa, talvez} from '../../../shared/api.ts';
import {abrirConversa, perguntarNaConversa} from '../../../shared/milton.ts';
import type {CartaoProativo} from '../../../shared/rumo.ts';
import {minutoDoDia} from '../../../shared/tempo.ts';
import {Acoes, Botao, BotaoIcone, CaixaMilton, Cartao, Chip, Chips, Linha, Lista, Milton, Secao, Tela, Texto, Titulo, Topo} from '../../../ui/index.ts';
import {irPara} from '../../navegacao.ts';
import {cartaoProativo, dispensarCartao, fonteCurta, semCitacoes, telaDaAcao} from '../../proativo.ts';
import {useParaVoceAgora} from './useParaVoceAgora.ts';

// Poucas na tela: três sugestões, trocando a cada dia.
const SUGESTOES = ['Onde fica o Lab. de Hardware?', 'Banheiro no térreo da UED', 'O que tem no almoço hoje?', 'Qual ônibus pego para a FCTE?'];
const sugestoesDoDia = () => [0, 1, 2].map((i) => SUGESTOES[(new Date().getDate() + i) % SUGESTOES.length]);

/** Recado em uma frase só, sem jargão do cardápio ("na trilha padrão"). */
function recadoCurto(texto: string): string {
  const limpo = semCitacoes(texto).replace(/\s*na trilha (padr[ãa]o|ovolacto|vegana?)\b/gi, '').replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
  // A última frase costuma ser a novidade ("Hoje tem…"); a primeira repete o título.
  const ultima = (limpo.match(/[^.!?]+[.!?]?/g) || [limpo]).pop()!.trim();
  return ultima.length > 110 ? `${ultima.slice(0, 108).replace(/\s+\S*$/, '')}…` : ultima;
}

function saudacao(): string {
  const h = Math.floor(minutoDoDia() / 60);
  return h >= 5 && h < 12 ? 'Bom dia!' : h >= 12 && h < 18 ? 'Boa tarde!' : 'Boa noite!';
}

/** O cartão que o Milton puxa sozinho: um só, com fonte, dispensável até amanhã. */
function Recado() {
  const guia = useGuia();
  const [cartao, setCartao] = useState<CartaoProativo | null>(null);
  useEffect(() => { let vivo = true; void cartaoProativo().then((c) => { if (vivo) setCartao(c); }); return () => { vivo = false; }; }, []);
  if (!cartao) return null;
  const tela = telaDaAcao(cartao.acao_sugerida?.rota);
  const recado = recadoCurto(cartao.mensagem), fonte = fonteCurta(cartao);
  const explicacao: ExplicacaoDaIa = {
    oQue: 'Recado do Milton', quem: 'RUmo, Grupo 04',
    como: 'O RUmo olha o cardápio e o calendário de hoje e escolhe o que vale avisar. A frase sai dos documentos abaixo.',
    fontes: cartao.fontes.filter((f) => f.titulo).map((f) => ({titulo: f.titulo!, url: f.url, detalhe: [f.orgao, f.pagina ? `página ${f.pagina}` : ''].filter(Boolean).join(', ') || undefined})),
  };
  return (
    <ComOrigem explicacao={explicacao}>
    <Cartao como="section" variante="ia" acoes={<Acoes>
      {tela && cartao.acao_sugerida && <Botao onClick={() => irPara(tela)}>{cartao.acao_sugerida.rotulo}</Botao>}
      {cartao.dispensavel && <Botao tipo="secundario" onClick={() => { dispensarCartao(cartao.chave_dispensa); setCartao(null); }}>Agora não</Botao>}
    </Acoes>}>
      <Titulo nivel={2}>{cartao.titulo}</Titulo>
      {recado.replace(/\W/g, '') !== cartao.titulo.replace(/\W/g, '') && <Texto>{recado}</Texto>}
      {fonte && <Texto tipo="legenda">{`Recado ${guia.do}. Fonte: ${fonte}`}</Texto>}
      <LinhaDeOndeVeio explicacao={explicacao} />
    </Cartao>
    </ComOrigem>
  );
}

function SemIa() {
  const buscar = () => { irPara(''); setTimeout(() => document.getElementById('busca')?.focus(), 80); };
  return (
    <Cartao como="section">
      <Titulo nivel={2}>Minha parte de IA está fora do ar</Titulo>
      <Texto>Perguntas abertas eu não consigo responder agora. Ainda funciona: achar salas e rotas, o cardápio do RU e o mapa.</Texto>
      <Chips><Chip onClick={buscar}>Onde fica…</Chip><Chip onClick={() => irPara('ru/cardapio')}>Cardápio</Chip></Chips>
    </Cartao>
  );
}

export function InicioDoMilton() {
  const atalhos = useParaVoceAgora();
  const [semIa, setSemIa] = useState(false);
  useEffect(() => { void talvez(estadoDaConversa()).then((e) => setSemIa(Boolean(e && !e.llm))); }, []);
  return (
    <Tela topo={<Topo titulo={saudacao()} subtitulo="Separei umas coisinhas pra você" inicio={<Milton tamanho={40} humor="feliz" ia />}
      direita={<BotaoIcone icone="acoes/passo-a-passo" rotulo="Ver a conversa" onClick={abrirConversa} />} />}
      rodape={<CaixaMilton placeholder="Peça qualquer coisa…" aoEnviar={perguntarNaConversa} aoFalar={() => irPara('milton/ouvindo')} />}>
      {semIa && <SemIa />}
      <Recado />
      <Secao titulo="Para você agora">
        <Lista variante="agrupada">{atalhos.map((a) => <Linha key={a.id} icone={a.icone} titulo={a.titulo} texto={a.texto} seta onClick={a.abrir} />)}</Lista>
      </Secao>
      <Secao titulo="Pergunte, por exemplo">
        <Chips>{sugestoesDoDia().map((s) => <Chip key={s} contorno onClick={() => perguntarNaConversa(s)}>{s}</Chip>)}</Chips>
      </Secao>
    </Tela>
  );
}
