/* Vitrine do kit (?tela=dev/componentes, só com ?prototipo=1): cada peça de src/ui em todas as
   variantes, para conferir nos temas claro, escuro e alto contraste. Nome igual ao do Figma.
   Toda peça nova do kit entra aqui no mesmo commit. */
import {useState, type ReactNode} from 'react';
import {
  Acoes, AreaDeTexto, Avaliar, Avatar, Aviso, BarraDeProgresso, Botao, BotaoIcone, Busca, CabecalhoDeCartao, Campo, CampoRotulado,
  CamposLadoALado, Chip, Chips, Citacao, Colunas, Contador, DataHora, Estrelas, Etiqueta, Expansivel, Icone, Imagem, Indicador,
  Interruptor, Linha, Marcador, Metrica, Metricas, Milton, Opcao, Passos, Pontos, Rosto, Segmentado, Seletor, Separador, Texto, Titulo,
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

export function Vitrine() {
  const [tema, setTema] = useState<Tema>(document.documentElement.dataset.theme === 'dark' ? 'escuro' : 'claro');
  const [aba, setAba] = useState<Aba>('ru');
  const [lig, setLig] = useState(true);
  const [caixa, setCaixa] = useState(true);
  const [radio, setRadio] = useState('a');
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
        <Fila>{(['acao', 'sucesso', 'alerta', 'perigo', 'suave'] as const).map((t) => <Texto key={t} como="span" tom={t}>tom {t}</Texto>)}</Fila>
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
          <BotaoIcone icone="acoes/estrela" rotulo="Pressionado" pressionado /><BotaoIcone icone="acoes/fechar" rotulo="Pequeno" tamanho={32} /></Fila>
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
        <Fila><Avatar iniciais="MS" /><Avatar iniciais="AB" tamanho={44} /><Avatar icone="acoes/camera" /><Avatar pet tamanho={44} /><Milton tamanho={56} /></Fila>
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
        {(['acao', 'sucesso', 'alerta', 'perigo'] as const).map((t, i) => <BarraDeProgresso key={t} tom={t} valor={(i + 1) / 5} rotulo={t} espessura={i % 2 ? 'grossa' : 'fina'} />)}
        <Colunas valores={[.2, .4, .7, 1, .8, .5, .3, .2]} destaque={3} rotulo="Movimento por hora" />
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
      </Peca>
      <Peca nome="Opcao" nivel="molécula" origem={"a Opcao da Grade"}>
        <Opcao figura="grade/documento" titulo="PDF do SIGAA" texto="Histórico ou comprovante." ativo={opcao === 'doc'} onClick={() => setOpcao('doc')} />
        <Opcao figura="grade/foto" titulo="Foto ou print" texto="Do mesmo documento." ativo={opcao === 'foto'} onClick={() => setOpcao('foto')} />
        <Opcao icone="acoes/editar" titulo="Preencher à mão" ativo={opcao === 'mao'} onClick={() => setOpcao('mao')} />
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
      <Peca nome="CabecalhoDeCartao" nivel="molécula" origem={"o topo dos cartões (ru-cartao-cab, nota-card-topo…)"}>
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
    </div>
  );
}
