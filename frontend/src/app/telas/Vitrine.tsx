/* Vitrine do kit (?tela=dev/componentes, só com ?prototipo=1): cada peça de src/ui em todas as
   variantes, para conferir nos temas claro, escuro e alto contraste. Nome igual ao do Figma.
   Toda peça nova do kit entra aqui no mesmo commit. */
import {useState, type ReactNode} from 'react';
import {
  BotaoDeLoja, CartaoDeAgenda, SeletorDeDia, Toque, Acoes, AreaDeTexto, Avaliar, Avatar, Aviso, AvisoFlutuante, Balao, BarraDeProgresso, Botao, BotaoDeFoto, BotaoGoogle, BotaoIcone, GrupoDeBotoes, Busca, CabecalhoDeCartao, Camera,
  CaixaMilton, Campo, CampoRotulado, CamposLadoALado, Cartao, CartaoDeLugar, CartaoDeNota, Chip, Chips, Citacao, Colunas, Contador, DataHora, Esqueleto, Estado,
  Estrelas, Etiqueta, Expansivel, Faixa, FaixaDeFotos, Folha, Formulario, Icone, Imagem, Indicador, Interruptor, Linha, Lista, Marcador, Metrica, Metricas,
  Milton, Movimento, Opcao, Passos, Pontos, Rosto, Secao, Segmentado, Seletor, Separador, Tela, TelaDeConclusao, TelaDeDetalhe, TelaDeLista,
  TelaDePassos, Texto, Titulo, Topo,
  type Nota3,
} from '../../ui/index.ts';
import './vitrine.css';

type Tema = 'claro' | 'escuro' | 'contraste';
type Aba = 'mapa' | 'ru' | 'eventos' | 'milton' | 'perfil';

function mudarTema(t: Tema) {
  const raiz = document.documentElement;
  raiz.dataset.theme = t === 'escuro' ? 'dark' : 'light';
  raiz.toggleAttribute('data-contraste', t === 'contraste');
}

/** origem: de onde a peça veio no app de hoje. novas: variantes que ainda não existem em tela nenhuma (proposta). */
function Peca({nome, nivel, origem, novas, children}: {nome: string; nivel: string; origem: string; novas?: string; children: ReactNode}) {
  return (
    <section className="vt-peca" id={nome}>
      <div className="vt-peca-nome"><Titulo nivel={3} como="h3">{nome}</Titulo><Etiqueta tom="contorno" tamanho="p">{nivel}</Etiqueta></div>
      <Texto tipo="legenda">Hoje: {origem}</Texto>
      {novas && <Texto tipo="legenda" tom="alerta">Proposta, não existe em tela: {novas}</Texto>}
      <div className="vt-peca-corpo">{children}</div>
    </section>
  );
}

const Fila = ({children}: {children: ReactNode}) => <div className="vt-fila">{children}</div>;

const SUGESTOES = [
  {id: 'uac', titulo: 'UAC', texto: 'Unidade Acadêmica', icone: 'predios/ensino'},
  {id: 'ued', titulo: 'UED', texto: 'Unidade de Ensino e Docência', icone: 'predios/laboratorio'},
  {id: 'ru', titulo: 'RU', texto: 'Restaurante Universitário', icone: 'ru/almoco'},
];

const FALAS = {frase: 'A galera gosta do silêncio, mas reclama do ar-condicionado.', pontos: [
  {texto: 'Silenciosa', sinal: '+'}, {texto: 'Ar-condicionado fraco', sinal: '-'}, {texto: 'Tomadas só na parede', sinal: '~'}]} as const;
const DIA = [0, 120, 340, 310, 280, 90, 60, 300, 330, 290, 210, 60, 140, 150, 80, 0];
const horaDoDia = (i: number) => ({
  frase: <span>{i === 3 ? 'Agora (10h)' : `Às ${7 + i}h`}: {DIA[i] ? <><strong>cerca de {DIA[i]} alunos</strong> em aula.</> : 'nenhuma aula prevista.'}</span>,
  fonte: 'Estimativa pelas matrículas no SIGAA.',
  turmas: i === 3 ? [{titulo: 'Estruturas de Dados 2', texto: 'I2 · Maria Silva · até 11:50', valor: 58}, {titulo: 'Cálculo 1', texto: 'S3 · João Souza · até 11:50', valor: 45}] : [],
  mais: i === 3 ? 'e mais 4 turmas' : undefined,
});

function DiasDaVitrine() {
  const [dia, setDia] = useState(12);
  return (
    <Peca nome="SeletorDeDia" nivel="organismo" origem={".ag-nav e .ag-tira da Sua semana, .sala-dias da ficha da sala"}>
      <SeletorDeDia rotulo="Dias da semana" valor={dia} aoMudar={setDia} titulo="Hoje" texto="Sexta, 11 de dezembro" aoAnterior={() => setDia(dia - 1)} aoProximo={() => setDia(dia + 1)}
        dias={['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((curto, i) => ({id: 7 + i, curto, numero: 7 + i, hoje: i === 4, livre: i === 1}))} />
    </Peca>
  );
}

export function Vitrine() {
  const [tema, setTema] = useState<Tema>(document.documentElement.dataset.theme === 'dark' ? 'escuro' : 'claro');
  const [aba, setAba] = useState<Aba>('ru');
  const [lig, setLig] = useState(true);
  const [caixa, setCaixa] = useState(true);
  const [radio, setRadio] = useState('a');
  const [hora, setHora] = useState(13.5);
  const [texto, setTexto] = useState('');
  const [area, setArea] = useState('');
  const [sel, setSel] = useState('manha');
  const [busca, setBusca] = useState('');
  const [chips, setChips] = useState<string[]>(['Hoje']);
  const [seg, setSeg] = useState<'dia' | 'semana' | 'mes'>('dia');
  const [pil, setPil] = useState<'almoco' | 'jantar'>('almoco');
  const [opcao, setOpcao] = useState('doc');
  const [rosto, setRosto] = useState<Nota3 | null>('ok');
  const [estrelas, setEstrelas] = useState(4);
  const [cont, setCont] = useState(2);
  const [passo, setPasso] = useState(1);
  const [folha, setFolha] = useState(false);
  const [toast, setToast] = useState(false);
  const [nome, setNome] = useState('');
  const [erroForm, setErroForm] = useState('');
  const [listaCheia, setListaCheia] = useState(true);
  const alternar = (c: string) => setChips(chips.includes(c) ? chips.filter((x) => x !== c) : [...chips, c]);

  return (
    <div className="vt" data-aba={aba}>
      <header className="vt-topo">
        <Titulo nivel={1}>Vitrine do kit</Titulo>
        <Texto tipo="apoio">Cada peça de src/ui, em todas as variantes, com a cor de cada aba. Embaixo do nome: de onde veio no app de hoje e, em laranja, o que é proposta nova.</Texto>
        <Segmentado rotulo="Tema" valor={tema} aoMudar={(t) => { setTema(t); mudarTema(t); }}
          opcoes={[{id: 'claro', rotulo: 'Claro'}, {id: 'escuro', rotulo: 'Escuro'}, {id: 'contraste', rotulo: 'Alto contraste'}]} />
        <Segmentado rotulo="Cor da aba" valor={aba} aoMudar={setAba}
          opcoes={[{id: 'mapa', rotulo: 'Mapa'}, {id: 'ru', rotulo: 'RU'}, {id: 'eventos', rotulo: 'Eventos'}, {id: 'milton', rotulo: 'Milton'}, {id: 'perfil', rotulo: 'Perfil'}]} />
      </header>

      <Titulo nivel={2} como="h2">Átomos</Titulo>

      <Peca nome="Titulo" nivel="átomo" origem={"o título das telas (.topo h1) e das folhas"}>
        <Titulo nivel={1}>Título 1 · tela</Titulo><Titulo nivel={2}>Título 2 · seção</Titulo><Titulo nivel={3}>Título 3 · cartão</Titulo>
      </Peca>
      <Peca nome="Texto" nivel="átomo" origem={"os textos soltos das telas (p, small, .rotulo-secao)"}>
        <Texto>Corpo: o RU abre às 11h e fecha às 14h.</Texto>
        <Texto tipo="corpo-forte">Corpo forte</Texto>
        <Texto tipo="apoio">Apoio: texto de ajuda embaixo de algo.</Texto>
        <Texto tipo="legenda">Legenda: 12 px, secundária.</Texto>
        <Texto tipo="rotulo">Rótulo de seção</Texto>
        <Fila>{(['acao', 'sucesso', 'alerta', 'perigo'] as const).map((t) => <Texto key={t} como="span" tom={t}>tom {t}</Texto>)}</Fila>
      </Peca>
      <Peca nome="Icone" nivel="átomo" origem={"o Icone de hoje (ui/Icone)"}>
        <Fila>
          {(['p', 'm', 'g', 'badge'] as const).map((t) => <Icone key={t} nome="acoes/estrela" tamanho={t} />)}
          {['acoes/buscar', 'acoes/voltar', 'acoes/fechar', 'acoes/somar', 'acoes/subtrair', 'acoes/microfone', 'acoes/camera', 'acoes/check', 'acoes/notificacao'].map((n) => <Icone key={n} nome={n} />)}
        </Fila>
      </Peca>
      <Peca nome="Botao" nivel="átomo" origem={"o Botao (.botao): primário, secundário e \"texto\" (aqui discreto)"} novas={"fantasma, perigo, texto (link), tamanhos sm/lg, carregando"}>
        <Fila>{(['principal', 'secundario', 'fantasma', 'perigo', 'texto', 'discreto'] as const).map((t) => <Botao key={t} tipo={t}>{t}</Botao>)}</Fila>
        <Fila><Botao tamanho="sm">Pequeno</Botao><Botao>Médio</Botao><Botao tamanho="lg">Grande</Botao></Fila>
        <Fila><Botao icone="acoes/camera">Com ícone</Botao><Botao tipo="secundario" iconeDepois="acoes/avancar">Depois</Botao><Botao carregando>Enviando</Botao><Botao disabled>Desligado</Botao></Fila>
        <Botao bloco>Bloco</Botao>
      </Peca>
      <Peca nome="BotaoIcone" nivel="átomo" origem={"o BotaoRedondo (.redondo)"} novas={"contorno, limpo, principal"}>
        <Fila>{(['neutro', 'contorno', 'limpo', 'principal'] as const).map((t) => <BotaoIcone key={t} tipo={t} icone="acoes/compartilhar" rotulo={t} />)}
          <BotaoIcone icone="acoes/estrela" rotulo="Pressionado" pressionado /><BotaoIcone icone="acoes/fechar" rotulo="Pequeno" tamanho={32} />
          <BotaoIcone icone="acoes/mapa-agulha" rotulo="Destaque" tipo="limpo" destaque /></Fila>
      </Peca>
      <Peca nome="GrupoDeBotoes" nivel="molécula" origem={"os controles do mapa (.cp-ferramentas, .cp-ferr no index.html)"}>
        <Fila>
          <GrupoDeBotoes rotulo="Zoom">
            <BotaoIcone tipo="limpo" tamanho={48} tamanhoIcone={22} destaque icone="acoes/aproximar" rotulo="Aproximar" />
            <BotaoIcone tipo="limpo" tamanho={48} tamanhoIcone={22} destaque icone="acoes/afastar" rotulo="Afastar" />
          </GrupoDeBotoes>
          <GrupoDeBotoes rotulo="Vista">
            <BotaoIcone tipo="limpo" tamanho={48} tamanhoIcone={26} destaque icone="acoes/mapa-agulha" rotulo="Bússola" />
            <BotaoIcone tipo="limpo" tamanho={48} tamanhoIcone={26} destaque icone="acoes/mapa-cubo" rotulo="3D" />
          </GrupoDeBotoes>
          <GrupoDeBotoes rotulo="Localização">
            <BotaoIcone tipo="limpo" tamanho={48} tamanhoIcone={26} destaque pressionado icone="acoes/mapa-onde-estou" rotulo="Onde estou" />
          </GrupoDeBotoes>
        </Fila>
      </Peca>
      <Peca nome="Etiqueta" nivel="átomo" origem={"a Etiqueta (.etiqueta): sutil, sucesso, alerta, ação"} novas={"perigo, ia, contorno, tamanho p"}>
        <Fila>{(['sutil', 'acao', 'sucesso', 'alerta', 'perigo', 'ia', 'contorno'] as const).map((t) => <Etiqueta key={t} tom={t}>{t}</Etiqueta>)}</Fila>
        <Fila><Etiqueta tom="sucesso" icone="acoes/check">Com ícone</Etiqueta><Etiqueta tamanho="p">Pequena</Etiqueta></Fila>
      </Peca>
      <Peca nome="Separador" nivel="átomo" origem={"o ponto \"·\" entre informações (.sep)"}>
        <Fila><Texto como="span">UAC</Texto><Separador /><Texto como="span">Sala 12</Texto><Separador /><Texto como="span">14h</Texto></Fila>
        <Separador tipo="linha" />
      </Peca>
      <Peca nome="Avatar · Milton" nivel="átomo" origem={"o Milton e as iniciais do Perfil"}>
        <Fila><Avatar iniciais="MS" /><Avatar iniciais="AB" tamanho={44} /><Avatar icone="acoes/camera" /><Avatar pet tamanho={44} /><Avatar tom="acao" iniciais="M" tamanho={48} /><Milton tamanho={56} /></Fila>
      </Peca>
      <Peca nome="Imagem" nivel="átomo" origem={"fotos de prato, sala e cartaz"}>
        <div className="vt-grade2"><Imagem src="/assets/icons/icon-512.png" alt="Logo" proporcao="1/1" /><Imagem proporcao="1/1" /></div>
      </Peca>
      <Peca nome="Interruptor · Marcador" nivel="átomo" origem={"a chave do Perfil e as caixas de seleção"}>
        <Fila><Interruptor ligado={lig} aoMudar={setLig} rotulo="Exemplo" /><Interruptor ligado={false} aoMudar={() => {}} rotulo="Desligado" desligado /></Fila>
        <Fila><Marcador marcado={caixa} aoMudar={setCaixa} rotulo="Caixa" />
          <Marcador tipo="radio" nome="vt" marcado={radio === 'a'} aoMudar={() => setRadio('a')} rotulo="Rádio A" />
          <Marcador tipo="radio" nome="vt" marcado={radio === 'b'} aoMudar={() => setRadio('b')} rotulo="Rádio B" /></Fila>
      </Peca>
      <Peca nome="Campo · Seletor · AreaDeTexto" nivel="átomo" origem={"o .campo das telas de formulário"}>
        <Campo valor={texto} aoMudar={setTexto} placeholder="Texto" />
        <Campo tipo="busca" valor={texto} aoMudar={setTexto} limpar placeholder="Busca" aria-label="Busca" />
        <Campo erro placeholder="Com erro" aria-label="Com erro" />
        <Seletor valor={sel} aoMudar={setSel} aria-label="Turno" opcoes={[{valor: 'manha', rotulo: 'Manhã'}, {valor: 'tarde', rotulo: 'Tarde'}, {valor: 'noite', rotulo: 'Noite'}]} />
        <AreaDeTexto valor={area} aoMudar={setArea} placeholder="Conte mais…" aria-label="Comentário" />
      </Peca>
      <Peca nome="BarraDeProgresso · Colunas" nivel="átomo" origem={"as barras de faltas e de movimento"}>
        {(['acao', 'sucesso', 'alerta', 'perigo', 'herdado'] as const).map((t, i) => <BarraDeProgresso key={t} tom={t} valor={(i + 1) / 6} rotulo={t} espessura={i % 2 ? 'grossa' : 'fina'} />)}
        <Colunas valores={[.2, .4, .7, 1, .8, .5, .3, .2]} destaque={3} rotulo="Movimento por hora" />
        <Colunas alta valores={[.1, .3, .8, 1, .6, .3, .1, .05]} destaque={2} marca={4} rotulo="Fila por horário"
          marcas={['11h', '', '', '', '12h', '', '', '']} legenda={{destaque: 'agora', marca: 'você chega'}} />
      </Peca>
      <Peca nome="Pontos · Indicador" nivel="átomo" origem={"o Progresso (pontinhos) e a bolinha \"aberto agora\""}>
        <Pontos total={5} atual={2} />
        <Fila>{(['sucesso', 'alerta', 'perigo', 'acao', 'neutro'] as const).map((t) => <Indicador key={t} tom={t} rotulo={t} />)}<Indicador pulsar rotulo="Ao vivo" /></Fila>
      </Peca>
      <Peca nome="Estrelas · Rosto · Contador" nivel="átomo" origem={"Estrelas, Rostos e Contador do kit (iguais)"}>
        <Fila><Estrelas valor={3.5} /><Estrelas valor={estrelas} aoMudar={setEstrelas} tamanho={28} /></Fila>
        <Fila><Rosto nota="ruim" /><Rosto nota="ok" /><Rosto nota="bom" /></Fila>
        <Contador rotulo="Pessoas" valor={cont} aoMudar={setCont} min={1} max={6} />
      </Peca>
      <Peca nome="Citacao" nivel="átomo" origem={"o número de fonte no chat (.or-cita)"}>
        <Texto>O RU abre às 11h<Citacao n={1} titulo="Cardápio do RU" aoAbrir={() => {}} /> e o almoço custa R$ 5,20<Citacao n={2} titulo="Tabela de preços" aoAbrir={() => {}} />.</Texto>
      </Peca>

      <Titulo nivel={2} como="h2">Moléculas</Titulo>

      <Peca nome="Chip · Chips" nivel="molécula" origem={"o Chip, .chip-contorno, .chip-filtro e .chips-grandes"}>
        <Chips>{['Hoje', 'Semana', 'Editais'].map((c) => <Chip key={c} ativo={chips.includes(c)} onClick={() => alternar(c)}>{c}</Chip>)}</Chips>
        <Chips>{['Hoje', 'Semana', 'Editais'].map((c) => <Chip key={c} contorno tamanho="p" ativo={chips.includes(c)} onClick={() => alternar(c)}>{c}</Chip>)}</Chips>
        <Chips>{['Glúten', 'Lactose'].map((c) => <Chip key={c} contorno tamanho="g" ativo={chips.includes(c)} onClick={() => alternar(c)}>{c}</Chip>)}<Chip contorno>Só rótulo</Chip></Chips>
        <Chips rolar>{['Tecnologia', 'Robótica', 'Bolsas', 'Esporte', 'Cultura', 'Extensão', 'Pesquisa'].map((c) => <Chip key={c} icone="acoes/estrela">{c}</Chip>)}</Chips>
      </Peca>
      <Peca nome="Segmentado" nivel="molécula" origem={".segmentado e .segmentado--pilula (classes nas telas)"}>
        <Segmentado rotulo="Período" valor={seg} aoMudar={setSeg} opcoes={[{id: 'dia', rotulo: 'Dia'}, {id: 'semana', rotulo: 'Semana'}, {id: 'mes', rotulo: 'Mês'}]} />
        <Segmentado rotulo="Refeição" variante="pilula" valor={pil} aoMudar={setPil} opcoes={[{id: 'almoco', rotulo: 'Almoço'}, {id: 'jantar', rotulo: 'Jantar'}]} />
      </Peca>
      <Peca nome="CampoRotulado" nivel="molécula" origem={".campo-rotulo + .erro-envio (classes nas telas)"}>
        <CampoRotulado rotulo="Nome do evento" ajuda="Como vai aparecer no cartaz."><Campo valor={texto} aoMudar={setTexto} /></CampoRotulado>
        <CamposLadoALado>
          <CampoRotulado rotulo="Data"><Campo tipo="data" /></CampoRotulado>
          <CampoRotulado rotulo="Hora" erro="Escolha uma hora."><Campo tipo="hora" /></CampoRotulado>
        </CamposLadoALado>
      </Peca>
      <Peca nome="Busca" nivel="molécula" origem={"as buscas do mapa, do Começo e do chat (cada uma de um jeito)"} novas={"a lista de sugestões unificada"}>
        <Busca rotulo="Buscar no campus" placeholder="Sala, prédio, serviço…" valor={busca} aoMudar={setBusca} aoVoltar={() => setBusca('')}
          sugestoes={busca ? SUGESTOES.filter((s) => s.titulo.toLowerCase().includes(busca.toLowerCase()) || s.texto.toLowerCase().includes(busca.toLowerCase())) : []}
          aoEscolher={(s) => setBusca(String(s.titulo))} vazio="Nada com esse nome." />
      </Peca>
      <Peca nome="Linha" nivel="molécula" origem={"a Linha do kit (sem uso) e as ~20 linhas de lista das telas"}>
        <Linha icone="acoes/notificacao" titulo="Notificações" texto="Avisos do RU e das aulas" seta onClick={() => {}} />
        <Linha milton titulo="Falar com o Milton" texto="Guia do campus com IA" direita={<Etiqueta tom="ia" tamanho="p">IA</Etiqueta>} />
        <Linha inicio={<Avatar iniciais="MS" />} titulo="Maria Souza" texto="Eng. de Software" />
        <Linha rotulo titulo="Manter conectado" texto="Até fechar o navegador." direita={<Interruptor ligado={lig} aoMudar={setLig} />} />
        <Linha icone="sistema/tema" titulo="Tema" valor="Claro" seta onClick={() => {}} />
        <Cartao cabecalho={<CabecalhoDeCartao titulo="Lista embutida" legenda="Linhas com progresso dentro de um cartão" />}>
          <Lista variante="embutida">
            <Linha titulo="Marque fui ou faltei em 5 aulas" texto="2 de 5" progresso={0.4} direita={<Etiqueta tamanho="p">+40 XP</Etiqueta>} />
            <Linha titulo="Conte como estava o RU" direita={<Etiqueta tom="sucesso" tamanho="p" icone="acoes/check">Feita</Etiqueta>} />
          </Lista>
        </Cartao>
        <Lista escolha rotulo="Tema de exemplo">
          <Linha titulo="Automático" texto="Igual ao celular" marcado={radio === 'a'} onClick={() => setRadio('a')} />
          <Linha titulo="Claro" texto="Papel creme" marcado={radio === 'b'} onClick={() => setRadio('b')} />
        </Lista>
        <Lista variante="trilha" rotulo="Passo a passo de exemplo">
          <Linha icone="acoes/seguir-reto" titulo="Siga pela calçada" texto="40 m" />
          <Linha icone="acoes/virar-direita" titulo="Vire à direita na UED" texto="15 m" atual />
          <Linha icone="acoes/chegada" titulo="Chegou na I10" />
        </Lista>
      </Peca>
      <Peca nome="Faixa" nivel="átomo" origem={"a hora simulada dos ajustes do mapa e do painel do tempo"}>
        <Faixa rotulo="Hora" valor={hora} min={0} max={23.75} passo={0.25} aoMudar={setHora} formatar={(h) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`} />
      </Peca>
      <Peca nome="Opcao" nivel="molécula" origem={"a Opcao da Grade"}>
        <Opcao figura="grade/documento" titulo="PDF do SIGAA" texto="Histórico ou comprovante." ativo={opcao === 'doc'} onClick={() => setOpcao('doc')} />
        <Opcao figura="grade/foto" titulo="Foto ou print" texto="Do mesmo documento." ativo={opcao === 'foto'} onClick={() => setOpcao('foto')} />
        <Opcao icone="acoes/editar" titulo="Preencher à mão" ativo={opcao === 'mao'} onClick={() => setOpcao('mao')} />
        <Lista escolha colunas={2} rotulo="Objetivo de exemplo">
          <Opcao vertical radio figura="ru/mais-leve" titulo="Mais leve" ativo={opcao === 'doc'} onClick={() => setOpcao('doc')} />
          <Opcao vertical radio figura="ru/mais-massa" titulo="Mais massa" ativo={opcao === 'foto'} onClick={() => setOpcao('foto')} />
        </Lista>
      </Peca>
      <Peca nome="DataHora" nivel="molécula" origem={".data-badge dos Eventos"} novas={"o selo de hora e o tom sutil"}>
        <Fila><DataHora dia={15} mes="dez" /><DataHora dia={3} mes="jan" tom="sutil" /><DataHora hora="14:00" fim="16:00" /><DataHora hora="9h" tom="sutil" /></Fila>
      </Peca>
      <Peca nome="Metrica · Metricas" nivel="molécula" origem={".numero/.numeros (classes nas telas)"} novas={"os tons"}>
        <Metricas><Metrica valor="4,2" legenda="nota" /><Metrica valor="12 min" legenda="fila" tom="alerta" /><Metrica valor="87%" legenda="presença" tom="sucesso" /></Metricas>
        <Fila><Metrica valor="3" legenda="faltas" moldura={false} /></Fila>
      </Peca>
      <Peca nome="Aviso" nivel="molécula" origem={"a DicaMilton (.dica) e .nota-sutil"} novas={"os tons info, sucesso, alerta, perigo e a ação"}>
        {(['sutil', 'info', 'sucesso', 'alerta', 'perigo'] as const).map((t) => <Aviso key={t} tom={t} icone="acoes/notificacao">Aviso no tom {t}.</Aviso>)}
        <Aviso tom="ia">Quem é de Software costuma curtir Tecnologia e Robótica. Já sugeri.</Aviso>
        <Aviso tom="sutil" compacto acao={{rotulo: 'Desfazer', onClick: () => {}}}>Avaliação enviada.</Aviso>
      </Peca>
      <Peca nome="Acoes" nivel="molécula" origem={"as fileiras de botões de cada tela (ag-acoes, ilha-acoes…)"}>
        <Acoes><Botao>Salvar</Botao><Botao tipo="secundario">Cancelar</Botao></Acoes>
        <Acoes alinhar="fim"><Botao tipo="discreto">Agora não</Botao><Botao>Continuar</Botao></Acoes>
        <Acoes bloco><Botao>Continuar</Botao><Botao tipo="discreto">Pular</Botao></Acoes>
      </Peca>
      <Peca nome="CabecalhoDeCartao" nivel="molécula" origem={"o topo dos cartões (ru-cartao-cab, avaliacao-cab…)"}>
        <CabecalhoDeCartao destaque como="p" titulo="~12 min" legenda="de espera agora" direita={<Botao tamanho="sm" icone="acoes/a-pe">Rota</Botao>} />
        <CabecalhoDeCartao inicio="acoes/estrela" titulo="Nota da galera" legenda="32 avaliações hoje" direita={<Etiqueta tom="sucesso">Bom</Etiqueta>} />
        <CabecalhoDeCartao inicio={<DataHora dia={15} mes="dez" />} titulo="Hackathon FCTE" legenda="09h · UAC, Auditório" direita={<BotaoIcone icone="acoes/compartilhar" rotulo="Compartilhar" tipo="limpo" />} />
      </Peca>
      <Peca nome="Passos" nivel="molécula" origem={"o Progresso das entrevistas"} novas={"o texto \"2 de 4\""}>
        <Passos atual={passo} total={4} />
        <Acoes><Botao tamanho="sm" tipo="secundario" onClick={() => setPasso(Math.max(0, passo - 1))}>Voltar</Botao><Botao tamanho="sm" onClick={() => setPasso(Math.min(3, passo + 1))}>Avançar</Botao></Acoes>
      </Peca>
      <Peca nome="Avaliar" nivel="molécula" origem={"os blocos de nota de AvaliarAgora e AvaliarLugar"}>
        <Avaliar tipo="rostos" pergunta="Como estava o almoço?" valor={rosto} aoMudar={setRosto} />
        <Avaliar tipo="estrelas" pergunta="E a sala?" valor={estrelas} aoMudar={setEstrelas} />
      </Peca>

      <Titulo nivel={2} como="h2">Organismos</Titulo>

      <Peca nome="Expansivel" nivel="organismo" origem={"a gaveta do \"De onde veio\""}>
        <Expansivel chave={<Texto como="span" tipo="corpo-forte">Como cuido da sua senha</Texto>}>
          <Texto tipo="apoio">A senha vai direto para o SIGAA e não fica guardada em lugar nenhum.</Texto>
        </Expansivel>
      </Peca>

      <Peca nome="Topo" nivel="organismo" origem={"o header.topo de 13 telas (escrito à mão em cada uma)"}>
        <Topo titulo="Avaliações" subtitulo="O que a galera diz do campus" aoVoltar={() => {}} />
        <Topo titulo="Seu perfil" inicio={<Avatar iniciais="MS" />} direita={<BotaoIcone icone="acoes/configuracoes" rotulo="Configurações" tipo="limpo" />} />
      </Peca>
      <Peca nome="Cartao" nivel="organismo" origem={".cartao e .cartao--grande"} novas={"destaque, ia, sutil, imagem e o cartão tocável"}>
        <Cartao cabecalho={<CabecalhoDeCartao inicio="acoes/estrela" titulo="Nota da galera" legenda="32 avaliações hoje" />}>
          <Texto>Arroz soltinho, feijão no ponto. O suco estava aguado.</Texto>
        </Cartao>
        <Cartao variante="grande" acoes={<Acoes><Botao tamanho="sm">Ver cardápio</Botao></Acoes>}><Texto tipo="corpo-forte">Cartão grande</Texto><Texto tipo="apoio">Cantos maiores e sombra.</Texto></Cartao>
        <div className="vt-grade2">
          <Cartao variante="destaque"><Texto tipo="corpo-forte">Destaque</Texto></Cartao>
          <Cartao variante="ia"><Texto tipo="corpo-forte">IA</Texto></Cartao>
          <Cartao variante="sutil"><Texto tipo="corpo-forte">Sutil</Texto></Cartao>
          <Cartao onClick={() => {}} rotulo="Abrir a sala I-9"><Texto tipo="corpo-forte">Tocável</Texto></Cartao>
        </div>
        <Cartao variante="imagem"><Imagem proporcao="16/9" /><div className="vt-cartao-miolo"><Texto tipo="corpo-forte">Com imagem</Texto></div></Cartao>
      </Peca>
      <Peca nome="Secao" nivel="organismo" origem={".rotulo-secao e os grupos do Perfil"} novas={"o título 2 e a ação \"Ver tudo\""}>
        <Secao rotulo="Preferências"><Linha icone="acoes/notificacao" titulo="Notificações" seta onClick={() => {}} /></Secao>
        <Secao titulo="Hoje no campus" acao={{rotulo: 'Ver tudo', onClick: () => {}}}><Texto tipo="apoio">3 eventos e o RU aberto até 14h.</Texto></Secao>
      </Peca>
      <Peca nome="Lista" nivel="organismo" origem={".grupo-lista (Perfil) e .lista-simples"}>
        <Lista variante="agrupada" rotulo="Preferências">
          <Linha icone="acoes/notificacao" titulo="Notificações" texto="Avisos do RU e das aulas" seta onClick={() => {}} />
          <Linha icone="acoes/configuracoes" titulo="Tema" texto="Automático" seta onClick={() => {}} />
          <Linha rotulo titulo="Manter conectado" direita={<Interruptor ligado={lig} aoMudar={setLig} rotulo="Manter conectado" />} />
        </Lista>
        <Lista rotulo="Salas">
          <Linha titulo="I-9 · UED" texto="Livre até 16h" seta onClick={() => {}} />
          <Linha titulo="S-1 · UAC" texto="Aula às 14h" seta onClick={() => {}} />
        </Lista>
      </Peca>
      <Peca nome="Estado" nivel="organismo" origem={".vazio, SemIa, SemSala, AvisoOffline"} novas={"os tipos erro e offline com ação"}>
        <Estado titulo="Nenhum evento hoje" texto="Quando alguém publicar, aparece aqui." acao={{rotulo: 'Ver a semana', onClick: () => {}}} />
        <Estado tipo="offline" titulo="Sem conexão" texto="Mostrando o que já estava salvo." acao={{rotulo: 'Tentar de novo', onClick: () => {}}} />
      </Peca>
      <Peca nome="Esqueleto" nivel="organismo" origem={"a logo como carregamento de tela, \"Carregando…\" em texto e o .cp-esqueleto da busca"} novas={"formas linha, lista, cartão e tela; um brilho só para todos"}>
        <Esqueleto />
        <Esqueleto forma="linha" />
        <Esqueleto forma="lista" quantos={2} />
        <Esqueleto forma="cartao" bloco linhas={2} />
        <Esqueleto forma="tela" quantos={2} />
      </Peca>
      <Peca nome="Folha" nivel="organismo" origem={"a Folha de hoje"} novas={"o título da própria folha"}>
        <Acoes><Botao tipo="secundario" onClick={() => setFolha(true)}>Abrir a folha</Botao></Acoes>
        <Texto tipo="apoio">Com semVeu, o que está atrás continua à vista e tocável (avaliar por cima do mapa).</Texto>
        <Folha aberta={folha} aoFechar={() => setFolha(false)} rotulo="Tema" titulo="Tema" texto="Vale para o app todo, neste aparelho.">
          <Segmentado rotulo="Tema" valor={seg} aoMudar={setSeg} opcoes={[{id: 'dia', rotulo: 'Claro'}, {id: 'semana', rotulo: 'Escuro'}, {id: 'mes', rotulo: 'Automático'}]} />
          <Acoes bloco><Botao onClick={() => setFolha(false)}>Pronto</Botao></Acoes>
        </Folha>
      </Peca>
      <Peca nome="AvisoFlutuante" nivel="organismo" origem={".cp-toast e as Notificacoes"} novas={"a ação Desfazer e as cores invertidas pelo tema"}>
        <Acoes><Botao tipo="secundario" onClick={() => setToast(true)}>Mostrar aviso</Botao></Acoes>
        <AvisoFlutuante aberto={toast} aoFechar={() => setToast(false)} acao={{rotulo: 'Desfazer', onClick: () => {}}}>Avaliação enviada</AvisoFlutuante>
      </Peca>
      <Peca nome="Formulario" nivel="organismo" origem={"form-evento, fluxo-form, EntrarSigaa (cada um de um jeito)"}>
        <Formulario rotulo="Publicar evento" erro={erroForm} aoEnviar={() => setErroForm(nome ? '' : 'Dê um nome ao evento para publicar.')}
          acoes={<Acoes bloco><Botao type="submit">Publicar</Botao></Acoes>}>
          <CampoRotulado rotulo="Nome do evento" erro={erroForm && !nome ? 'Obrigatório' : undefined}><Campo valor={nome} aoMudar={setNome} placeholder="Hackathon FCTE" /></CampoRotulado>
          <CampoRotulado rotulo="Detalhes" ajuda="Opcional"><AreaDeTexto valor={area} aoMudar={setArea} placeholder="Conte mais…" /></CampoRotulado>
        </Formulario>
      </Peca>
      <Peca nome="CaixaMilton" nivel="organismo" origem={"a CaixaMilton de hoje (mesma barra da busca do mapa)"}>
        <CaixaMilton placeholder="Pergunte do RU {ao}…" aoEnviar={() => {}} aoFalar={() => {}} />
      </Peca>
      <Peca nome="Balao" nivel="organismo" origem={".as-bolha e .as-bolha-bot do chat"} novas={"a sua fala no tom de botão da aba (AAA)"}>
        <Balao autor="voce">Onde almoço perto da UED?</Balao>
        <Balao autor="guia" acoes={<Chips><Chip onClick={() => {}}>Como chego?</Chip><Chip onClick={() => {}}>Cardápio</Chip></Chips>}>O RU fica a 4 min a pé. Hoje tem feijoada.</Balao>
      </Peca>

      <Peca nome="CartaoDeNota" nivel="organismo" origem={"a nota da sala, do prédio, do RU, dos eventos e das disciplinas (eram 4 cópias)"}>
        <CartaoDeNota titulo="Avaliações da sala" nota={3.5} legenda="18 avaliações" resumo={{...FALAS, pontos: [...FALAS.pontos]}} aoAbrir={() => {}}
          acoes={<><Botao tipo="fantasma" tamanho="sm">Avaliar</Botao><Botao tipo="fantasma" tamanho="sm">Foto</Botao></>} />
        <CartaoDeNota titulo="Avaliações do prédio" nota={null} legenda="Sem avaliações ainda"><span>Ensino</span><strong><Icone nome="sistema/acessibilidade" tamanho={18} />Acessível</strong></CartaoDeNota>
        <CartaoDeNota variante="galera" titulo="O que a galera diz" nota={4.2} legenda="32 avaliações do almoço de hoje" resumo={{...FALAS, pontos: [...FALAS.pontos]}} acoes={<Botao bloco>Avaliar o almoço</Botao>} />
      </Peca>
      <Peca nome="FaixaDeFotos" nivel="molécula" origem={"as fotos da coleta na ficha da sala"}>
        <FaixaDeFotos fotos={['/assets/marca/kampi-horizontal-cor.svg', '/assets/marca/kampi-horizontal-cor.svg?2']} aoAbrir={() => {}} />
      </Peca>
      <Peca nome="BotaoDeLoja · Toque" nivel="átomo" origem={".loja-selo do começo; o botão sem visual do pacotinho"} novas={"Toque, para quando o desenho é o botão"}>
        <BotaoDeLoja loja="google" onClick={() => {}} /><BotaoDeLoja loja="apple" onClick={() => {}} />
        <Toque rotulo="Tocar no guia"><Milton tamanho={72} /></Toque>
      </Peca>
      <Peca nome="CartaoDeAgenda" nivel="organismo" origem={".ag-cartao da Sua semana e a cópia em HTML na ficha da sala"}>
        <CartaoDeAgenda tom="trajeto" icone="badges/onibus" quando="7:05" selo="Trajeto" titulo="Sair de casa" texto="De ônibus, 45 min até o campus" />
        <CartaoDeAgenda tom="aula" icone="badges/aula" estado="agora" quando="8:00 – 9:50" selo="Agora" titulo="Estruturas de Dados" texto="UAC, Sala I6" acoes={<><Botao tamanho="sm">Como chegar</Botao><Botao tipo="secundario" tamanho="sm">Corrigir</Botao></>} />
        <CartaoDeAgenda tom="ru" icone="ru/almoco" estado="sugerido" quando="12:00 – 12:45" selo="Sugestão" titulo="Almoçar no RU" texto="Depois das 12h a fila cresce" acoes={<><Botao tamanho="sm">Aceitar</Botao><Botao tipo="secundario" tamanho="sm">Agora não</Botao></>} />
        <CartaoDeAgenda tom="estudo" icone="grade/documento" quando="13:00 – 15:40" selo="Combinado" titulo="Estudar na Biblioteca" texto="3 h livres" />
        <CartaoDeAgenda tom="evento" icone="badges/evento" quando="18:00" selo="Evento" titulo="Feira de extensão" texto="Praça dos Containers" />
        <CartaoDeAgenda tom="ru" icone="ru/jantar" estado="recusado" quando="17:30" titulo="Jantar no RU antes de ir" acoes={<Botao tipo="texto">Desfazer</Botao>} />
      </Peca>
      <DiasDaVitrine />
      <Peca nome="CartaoDeLugar" nivel="organismo" origem={"a prévia da rota e as características do prédio no mapa"}>
        <CartaoDeLugar rota={{titulo: '3 min a pé', texto: '190 m, saindo da portaria norte'}}
          fatos={[{icone: 'acoes/local', texto: 'Campus Gama, FCTE (UnB)'}, {icone: 'acoes/camadas', texto: '2 andares, 82 ambientes'}, {icone: 'acoes/visto', texto: 'Banheiro, Elevador'}]} />
        <CartaoDeLugar rota={{titulo: 'Calculando a rota…', calculando: true}} fatos={[]} />
      </Peca>
      <Peca nome="Movimento" nivel="organismo" origem={"a linha de movimento do prédio e da fila do RU no mapa"}>
        <Movimento nivel="calmo" titulo="Calmo agora" texto="Fila curta agora." />
        <Movimento nivel="cheio" titulo="Cheio agora" texto="Cerca de 310 alunos em aula"
          dia={{valores: DIA.map((n) => n / 340), agora: 3, inicial: 3, rotulo: 'Alunos em aula por hora', rotuloDe: (i) => `${7 + i}h: ${DIA[i]} alunos`, marcas: ['7h', '12h', '17h', '22h'], detalhe: horaDoDia}} />
      </Peca>

      <Peca nome="BotaoGoogle" nivel="átomo" origem={"o login na hora de enviar e o da introdução (eram 2 desenhos)"}><BotaoGoogle /></Peca>
      <Peca nome="BotaoDeFoto" nivel="molécula" origem={"a foto da bandeja do RU"}><BotaoDeFoto aoEscolher={() => {}}>Foto da bandeja</BotaoDeFoto></Peca>
      <Peca nome="Camera" nivel="organismo" origem={"a câmera do cartaz de evento"}>
        <div className="vt-molde"><Camera dica="Enquadra o cartaz" rotuloObturador="Tirar foto" aoFechar={() => {}} aoEscolher={() => {}}
          rodape={<Botao tipo="texto">Preencher sem foto</Botao>} /></div>
      </Peca>

      <Titulo nivel={2} como="h2">Moldes de tela</Titulo>

      <Peca nome="Tela" nivel="molde" origem={".pagina (28 telas)"}>
        <div className="vt-molde"><Tela topo={<Topo titulo="Faltas" subtitulo="Semestre 2026.2" aoVoltar={() => {}} />} rodape={<Acoes bloco><Botao>Salvar</Botao></Acoes>}>
          <Aviso milton compacto>Você pode faltar mais 3 aulas de Cálculo.</Aviso>
        </Tela></div>
      </Peca>
      <Peca nome="TelaDePassos" nivel="molde" origem={"Fluxo, entrevista do RU, Começo, Grade (5 versões)"}>
        <div className="vt-molde"><TelaDePassos passo={passo} total={4} titulo="O que você come?" subtitulo="Escolha quantas quiser." aoVoltar={() => setPasso(Math.max(0, passo - 1))}
          acoes={<><Botao onClick={() => setPasso(Math.min(3, passo + 1))}>Continuar</Botao><Botao tipo="discreto">Pular</Botao></>}>
          <Opcao titulo="De tudo" texto="Carne, frango e peixe" ativo={opcao === 'doc'} onClick={() => setOpcao('doc')} />
          <Opcao titulo="Vegetariano" ativo={opcao === 'veg'} onClick={() => setOpcao('veg')} />
        </TelaDePassos></div>
      </Peca>
      <Peca nome="TelaDeLista" nivel="molde" origem={"Eventos, Avaliações, Equipe, Faltas"}>
        <Acoes><Botao tamanho="sm" tipo="secundario" onClick={() => setListaCheia(!listaCheia)}>{listaCheia ? 'Esvaziar' : 'Encher'}</Botao></Acoes>
        <div className="vt-molde"><TelaDeLista titulo="Eventos" aoVoltar={() => {}} filtros={<Chips rolar>{['Hoje', 'Semana', 'Grátis'].map((c) => <Chip key={c} ativo={chips.includes(c)} onClick={() => setChips(chips.includes(c) ? chips.filter((x) => x !== c) : [...chips, c])}>{c}</Chip>)}</Chips>}
          vazio={{titulo: 'Nenhum evento', texto: 'Tire um filtro para ver mais.'}}>
          {listaCheia ? [
            <Cartao key="a" cabecalho={<CabecalhoDeCartao inicio={<DataHora dia={15} mes="dez" />} titulo="Hackathon FCTE" legenda="09h · UAC" />} />,
            <Cartao key="b" cabecalho={<CabecalhoDeCartao inicio={<DataHora dia={16} mes="dez" />} titulo="Feira de robótica" legenda="14h · UED" />} />,
          ] : []}
        </TelaDeLista></div>
      </Peca>
      <Peca nome="TelaDeDetalhe" nivel="molde" origem={"Detalhe de evento, Disciplina, Sala, ComoChega"}>
        <div className="vt-molde"><TelaDeDetalhe titulo="Hackathon FCTE" subtitulo="15 de dez · 09h" aoVoltar={() => {}} capa={<Imagem proporcao="16/9" />}
          acoes={<><Botao>Vou</Botao><Botao tipo="secundario">Como chegar</Botao></>}>
          <Secao rotulo="Onde"><Texto>UAC, Auditório</Texto></Secao>
        </TelaDeDetalhe></div>
      </Peca>
      <Peca nome="TelaDeConclusao" nivel="molde" origem={"Publicado, Obrigado, fim do fluxo"}>
        <div className="vt-molde"><TelaDeConclusao titulo="Evento publicado!" texto="Já aparece para quem curte Tecnologia." acoes={<><Botao>Ver o evento</Botao><Botao tipo="discreto">Voltar ao início</Botao></>} /></div>
      </Peca>
    </div>
  );
}
