# Plano de componentes: uma peça para cada coisa, do menor ao maior

Levantamento feito em 12/12/2026 sobre a `main` (`cff93b2`), cobrindo todo o `frontend/src` (telas React,
chat, ilha, `index.html` e as partes montadas por texto: `navegar.ts`, `config.ts`, `ru_cartao.ts`).
Detalha a **fase 2** da [proposta de arquitetura](proposta-arquitetura-frontend.md) e vai além dela: aqui a meta não é
só ter um `Topo` e um `Cartao`, e sim que **cada pedaço repetido, do estilo de texto até a tela inteira, exista
uma vez só** e seja montado a partir dos pedaços menores. Exemplo: o botão dentro de um cartão é o mesmo `Botao`
da tela, e a linha dentro de uma lista é a mesma `Linha` do Perfil, do RU e do mapa.

---

## 1. A regra

1. **Cada coisa tem um componente e um só.** Se dois pedaços têm o mesmo papel (título de tela, botão principal,
   linha de lista, selo, campo), eles são o mesmo componente com variantes por prop, nunca duas classes.
2. **Cada nível é feito do nível de baixo.** Fundamentos → átomos → moléculas → organismos → moldes de tela → telas.
   Um cartão não desenha botão, texto ou etiqueta: ele usa `Botao`, `Texto` e `Etiqueta`.
3. **Tela não tem estilo de componente.** O CSS de uma tela só posiciona (grade, ordem, largura). Fonte, cor, raio,
   sombra, espaço interno e altura de toque vêm do componente.
4. **O que não é React usa a mesma peça.** O `index.html` e os painéis montados por texto usam as mesmas classes
   e os mesmos montadores de HTML que o componente React gera (seção 6), até virarem React.

---

## 2. O retrato de hoje

| Medida | Hoje | Meta |
|---|---|---|
| Combinações de fonte diferentes (`font:` no CSS) | **100** | 8 estilos de texto |
| Classes de texto nas telas | 6 classes `t-*`, mais `nota-sutil`, `esc-legenda`, `fi-rotulo`, `publicado-texto`… e **289** `<p>/<small>/<span>/<strong>/<b>` sem classe, com estilo herdado da tela | `Texto` e `Titulo` em todo texto |
| Jeitos de fazer título | 12 (`t-h1`, `t-h1 grande`, `t-h2`, `titulo-perfil`, `esc-titulo`, `fluxo-titulo`, `fluxo-fim-titulo`, `publicado-titulo`, `equipe-titulo`, `ag-titulo`, `ru-nota-titulo`, `rotulo-secao`) e 10 `<h1-3>` sem classe | 1 `Titulo` com 3 níveis |
| Estilos de botão | 2 sistemas paralelos (`.botao` no React, `.u-btn` no HTML e no chat) e mais 14 botões próprios (`link-acao`, `ag-botao`, `ilha-btn`, `fi-botao`, `faltas-btn`, `botao-escuro`, `botao-google`, `fechar-x`, `subtitulo-botao`, `cp-back`, `cp-close`, `as-icone`, `ouvindo-fechar`, `milton-cartao-fechar`…) | 1 `Botao` e 1 `BotaoIcone` |
| `<button>` cru | **196** (133 nas telas, 43 no `index.html`) | 0 fora do `ui/` |
| Interruptor liga/desliga | 5 implementações (`Interruptor` do kit, `Chave` do Começo, `ChaveAvancado` do Perfil, `.chave` no Perfil, Faltas e RU, `cf-chave` nas configurações) | 1 |
| Campos de formulário | 44 `<input>`, 2 `<select>`, 1 `<textarea>` com 6 estilos (`campo`, `chega-campo`, `as-escolher-busca`, a busca do mapa, a busca do Começo, o campo sem classe do RU) e 5 rótulos (`campo-rotulo`, `chega-rotulo`, `form-rotulo`, `fi-rotulo`, sem rótulo) | `Campo` + `CampoRotulado` |
| Cabeçalho de tela | 24 `header.topo` à mão + 12 próprios (`esc-topo`, `disc-cab`, `fluxo-topo`, `pacotinho-cab`, `sala-cab`, `ag-nav`/`ag-topo`, `ru-nota-topo`, `perfil-cab`, `faltas-cab`, `cf-topo`, `as-topo`, `ilha-topo`). O `Topo` do kit tem **0 usos** | 1 `Topo` |
| Cartões | cerca de **15 famílias**: `cartao`, `cartao--grande`, `cartao-foto`, `nota-card`, `milton-cartao`, `ru-cartao`, `avaliacao-cartao`, `evento-cartao`, `hoje-cartao`, `ilha-cartao`, `ag-cartao`, `card-agora`, `cardapio-item`, `cl-bloco`, `esc-bloco`, `cp-mira-card`, `carta` | 1 `Cartao` com variantes |
| Linhas de lista | cerca de **20 jeitos** (seção 3.2, `Linha`). A `Linha` do kit tem 1 uso | 1 `Linha` |
| Selos e etiquetas | cerca de **20** (`etiqueta`, `u-tag`, `aviso-tag`, `ru-tag`, `selo-sigaa`, `loja-selo`, `lugar-ia-selo`, `faltas-selo`, `ru-espera-selo`, `r3d-selo`, `as-selo`, `mi-fab-selo`, `data-badge`, `hora-badge`, `nota-chip`…) | `Etiqueta` + `DataHora` |
| Espaço entre itens (`gap`) | 31 valores, a maioria em px solto (8, 10, 6, 12, 2, 4, 14, 5…) | 7 passos da escala `--e-*` |
| Espaço interno (`padding`) | **210** valores diferentes | Dentro dos componentes e por escala |
| Sombras (`box-shadow`) | **113** valores diferentes (os tokens `--sombra-1/2/3` existem) | 3 sombras e 1 de foco |
| Altura de toque (`min-height`) | 36, 40, 44, 48, 52, 54, 56, 58 px | 3 alturas (`--toque-sm/md/lg`) |
| Componentes locais dentro de telas | **~120** funções-componente nas telas. Muitas duplicam o kit ou umas às outras (seção 3.5) | Só composição específica da tela |

---

## 3. Inventário, do menor para o maior

Em cada item: **o que entra no kit**, **o que ele substitui hoje** (classes e componentes locais) e **onde aparece**.
Arquivo de destino: `src/ui/<Nome>/<Nome>.tsx` + `<Nome>.css`, lendo só tokens.

### 3.0 Fundamentos (tokens que faltam)

| Fundamento | Hoje | Vira |
|---|---|---|
| **Estilos de texto** | 100 combinações de peso/tamanho/altura/família espalhadas | 8 tokens compostos em `tokens/componentes.css`, um por papel: `--texto-titulo-1` (DynaPuff 20/26), `--texto-titulo-2` (DynaPuff 16/22), `--texto-titulo-3` (Nunito 600 15/20), `--texto-corpo` (400 15/22), `--texto-corpo-forte` (600 15/22), `--texto-apoio` (400 13/18), `--texto-legenda` (400 12/16), `--texto-rotulo` (700 12/16 caixa-alta). Valores conforme os estilos do Figma (H1 20, H2 16, corpo 15/13, legenda 12, botão 14). Usados como `font: var(--texto-corpo)` |
| **Cor de texto** | primário, secundário e cores soltas por tela | 4 tons: `primario`, `secundario`, `acao`, `perigo`, mais `sobre-acao` (texto em fundo de botão) |
| **Espaço** | `--e-1…--e-8` existe, mas 31 `gap` e 210 `padding` soltos | Só a escala `--e-*`; a trava reprova px em `gap`/`padding`/`margin` fora de `ui/` |
| **Raio** | tokens existem, já zerados | Ligados ao papel: `--raio-cartao`, `--raio-cartao-grande`, `--raio-campo`, `--raio-pilula`, `--raio-folha` |
| **Sombra** | 113 valores | `--sombra-1/2/3` + `--sombra-foco`; nada mais |
| **Toque** | 8 alturas | `--toque-sm` 36, `--toque` 44, `--toque-lg` 52 |
| **Tamanho de ícone** | `tamanho={14|16|18|20|22|24|26|28|32|40}` à mão | `Icone tamanho="pequeno" | "medio" | "grande" | "badge"` (16, 20, 24, 32) |
| **Movimento** | `movimento.css` + durações soltas | `--mov-rapido`, `--mov-normal`, `--curva-saida` (já parcialmente em `movimento.css`) |

### 3.1 Átomos (não contêm outro componente do kit, ou só `Icone`)

| Átomo | Variantes/props | Substitui | Aparece em |
|---|---|---|---|
| **`Texto`** | `tipo`: corpo, corpo-forte, apoio, legenda, rotulo; `tom`: primario, secundario, acao, perigo, sucesso; `como`: p, span, small, strong | `t-corpo`, `t-pequeno` (33), `t-legenda` (45), `t-rotulo`, `nota-sutil` (como texto), `esc-legenda`, `fi-rotulo`, `publicado-texto`, `dica--legenda`, `sala-rotulo`, `chega-ajuda`, `camera-pilula`, `ru-nota-frase/base`, os 289 `<p>/<small>/<strong>` sem classe | todas as telas |
| **`Titulo`** | `nivel`: 1 (tela), 2 (seção/folha), 3 (cartão); `alinhar` | os 12 jeitos de título e os `<h1-3>` sem classe; `.t-h1.grande` vira `nivel={1}` (sem tamanho extra) ou some | todas |
| **`Icone`** | já existe; ganha tamanhos nomeados | os 7 arquivos com `<svg>` inline (Pacotinho 5, Comeco 4, chat 4, Ilha 3, AgendaDia 2, MapaExtras, avaliar) e o `svg()` de `navegar.ts` | — |
| **`Botao`** | `tipo`: principal, secundario, fantasma, texto (vira link), perigo; `tamanho`: sm, md, lg; `bloco`; `icone` e `iconeDepois`; `carregando`; `href` (vira `<a>` com o mesmo visual) | `.botao`, `.u-btn` (chat e `index.html`), `link-acao` (19), `ag-botao` (7), `ag-botao--leve`, `ilha-btn`, `fi-botao`, `botao-escuro`, `botao-google` (vira `Botao` com ícone), `subtitulo-botao`, `as-prato-btn`, `prato-montar`, `ru-espera-rota/ligar`, `convite-grade`, `fab-publicar` | 31 arquivos |
| **`BotaoIcone`** | `icone`, `rotulo` (obrigatório), `tamanho`, `tipo`: neutro, contorno, limpo, principal | `BotaoRedondo`, `.redondo`, `.redondo--limpo`, `fechar-x`, `cp-back`, `cp-close`, `cp-inside-back`, `cp-busca-voltar`, `as-icone`, `ouvindo-fechar`, `milton-cartao-fechar`, `ilha-fechar`, `ilha-play`, `faltas-btn` (+/−), `cartas-seta`, `ag-seta`, `esc-voltar`, `esc-tema`, `nav-falar`, `nav-centralizar`, `obturador` (tamanho grande) | ~25 lugares |
| **`Etiqueta`** | `tom`: sutil, acao, sucesso, alerta, perigo, ia; `icone`; `tamanho` | `etiqueta`, `etiqueta--grande`, `u-tag`, `aviso-tag`, `ru-tag`, `selo-sigaa`, `loja-selo`, `lugar-ia-selo`, `faltas-selo`, `ru-espera-selo`, `r3d-selo`, `as-selo`, `mi-fab-selo`, `ag-etiqueta`, `nota-card-tags`, `ru-cartao-status` | ~16 |
| **`Separador`** | `ponto` (·) ou `linha` | `span.sep` (39), `hoje-cartao-div`, divisores de lista | 39+ |
| **`Avatar`** | `pet`, `foto`, `iniciais`, `icone`; tamanhos | `Milton` (quando só mostra o rosto), `Avatar` do chat, `mi-avatar`, `cp-destino-avatar`, `avatar` | chat, mapa, Milton, Perfil |
| **`Imagem`** | `proporcao`, `cantos`, `vazio` (placeholder) | `cartao-foto`, `evento-capa`, `cartaz-foto`, `foto-previa`, `sobre-capa`, `capa-tema`, `prato-imagem--vazio`, `camera-sem-foto` | Eventos, Sala, RU, Avaliações |
| **`Interruptor`** (só a chave) | `ligado`, `aoMudar`, `rotulo` | `Chave` (Comeco), `ChaveAvancado` (Perfil), `.chave` (Perfil, Faltas, RU), `cf-chave` (config), `cp-interruptor` (`index.html`) | 6 lugares |
| **`Marcador`** | `tipo`: caixa, radio; `marcado` | checkbox do RU, Grade e avaliar; `span.radio` do RU | 5 |
| **`Campo`** | `tipo`: texto, busca, numero, data, hora, senha, url; `icone`; `limpar`; `estado`: normal, erro | `campo` (15), `chega-campo`, `as-escolher-busca`, busca do Começo, campo do RU, busca do mapa (`index.html`), `chip-campo input` | 17 arquivos |
| **`Seletor`** | o `<select>` com o mesmo visual do `Campo` | `select.campo` (Fluxo), select do chat | 2 |
| **`AreaDeTexto`** | cresce com o texto | textarea do chat (a `CaixaMilton` passa a usar) | 1 |
| **`BarraDeProgresso`** | `valor`, `max`, `tom`, `espessura` | `barra`, `barra--grossa`, `faltas-barra`, `progresso-disc`, `cl-barra`, `as-carregando-barra`, `mov-barras`/`ru-espera-barras`/`lugar-mov-barras` (barras de movimento: variante `colunas`) | 8 |
| **`Pontos`** (passos) | `total`, `atual` | `Progresso` do kit (pontinhos), `nota-card-pontos` | 3 |
| **`Estrelas`**, **`Rosto`/`Rostos`**, **`Contador`** | já existem | `lugar-estrelas`/`lugar-estrela` em `navegar.ts`, `faltas-btn` +/− (vira `Contador`) | — |
| **`Indicador`** | ponto colorido de estado | `bola`, `mov-ponto`, `ru-leg`, `COR_PONTO` do RU, `i.canto` | 5 |

### 3.2 Moléculas (átomos juntos)

| Molécula | Feita de | Substitui | Aparece em |
|---|---|---|---|
| **`CampoRotulado`** | `Texto rotulo` + `Campo`/`Seletor`/`AreaDeTexto` + `Texto apoio` (ajuda) + `Texto perigo` (erro) | `campo-rotulo` (8), `chega-rotulo`, `form-rotulo`, `fi-rotulo`, `form-linha`, `campos-dupla` (vira `Grade` de 2), `erro-envio` (9), `chega-ajuda`/`--erro` | Grade, EventosReais, Fluxo, ComoChega, Avaliações |
| **`Busca`** | `Campo tipo=busca` + `BotaoIcone` limpar/voltar + lista de sugestões | busca do mapa (`index.html` + `navegar.ts`), `chega-busca`, `esc-busca`, `as-escolher-busca`, busca do Começo | 5 |
| **`Chip`** | `Texto` + `Icone` opcional | `Chip` do kit, `chip-contorno` (17 usos sem o componente), `chip-filtro`, `chip-resumo`, `fi-chip`, `nota-chip`, `as-experimente-chip`, `ilha-chip`, `cl-chip-*`, `filtro`, `u-chip` | 10 arquivos |
| **`Chips`** | grupo de `Chip`; `rolar`, `grandes`, `selecao`: uma ou várias | `.chips` (22), `chips--rolar`, `chips-grandes`, `fi-chips`, `cp-filtros`, `fluxo-filtros`, `as-experimente-chips` | 12 |
| **`Segmentado`** | `Chip` em trilho, `role=tablist` | `.segmentado` (4), `segmentado--pilula`, `Abas` do RU, `disc-abas`, os andares do mapa (`cp-floors`), `aba` da tela de Avaliações | 7 |
| **`Linha`** (item de lista) | `Icone`/`Avatar`/`Imagem` à esquerda + `Texto corpo-forte` + `Texto apoio` + direita (`Etiqueta`, valor, `Interruptor`, seta) | `Linha` do kit, `Item` do Perfil, `item-perfil`, `linha-texto` (24), `ag-item`/`ag-linha`, `evento-linha`, `faltas-item`/`faltas-linha`, `aula-linha`, `ilha-linha`, `mov-linha`, `mi-linha`, `refeicao-linha`, `nota-linha`, `ru-nota-linha`, `salvo-item`, `equipe-item`, `LinhaSaber`, `linha-pergunta`, `cp-item` (lista do mapa) | ~20 lugares |
| **`Opcao`** (escolha grande) | `Imagem`/`Icone` + `Titulo 3` + `Texto apoio` + `Marcador` | `Opcao` do kit, `opcao` (botões crus), `item-opcao`, `tile-opcao`, `fi-ladrilho`, `cp-opcao`, `lista-opcoes`, `EscolherOpcao` do chat | Abertura, Grade, MapaExtras, RU, Começo, chat |
| **`DataHora`** | `Texto` + `Etiqueta` | os dois `DataBadge` (Eventos e EventosReais), `data-badge`, `hora-badge`, `ilha-hora`, `ag-hora`, `maq-hora`, `milton-cartao-tempo`, `as-bilhete-data`, `cf-hora`, `chega-tempo` | 10 |
| **`Metrica`** | número grande + `Texto legenda` | `numero`/`numeros`, `ru-nota-num`, `nota-card-num`, `carta-num`, `item-valor`, `ru-espera-num` | 6 |
| **`Aviso`** | `Icone`/`Avatar` + `Texto` + `Botao texto` opcional; `tom`: sutil, info, alerta, perigo, ia | `DicaMilton`, `dica` (11), `dica--legenda`, `nota-sutil`, `nota-sucesso`, `cl-aviso`, `aviso-privacidade`, `aviso-sigaa`, `as-alerta`, `pacotinho-aviso`, `ilha-alerta-faltas`, `cp-dica`, `cp-dica-milton`, `DicaFaisca` | 12 |
| **`Acoes`** | fileira de `Botao`s com espaço e quebra padrão | `ag-acoes`, `as-acoes`, `ilha-acoes`, `equipe-acoes`, `cp-destino-acoes`, `cp-mira-acoes`, `milton-cartao-acoes`, `nota-card-acoes`, `cp-actions-row`, `cp-acoes-sec`, `botoes-linha`, `as-sem-ia-acoes` | 12 |
| **`CabecalhoDeCartao`** | `Icone`/`Avatar` + `Titulo 3` + `Texto legenda` + direita | `ru-cartao-cab`, `nota-card-topo`, `avaliacao-cab`, `carta-topo`, `ru-nota-topo`, `equipe-item-topo`, `ru-espera-cab`, `milton-cartao-rotulo`, `as-cab` | 9 |
| **`Passos`** | `Pontos` + `Texto legenda` ("2 de 4") | `Passo` (Grade), `Passos` (Abertura), `PassoApp`/`PassoConta`/`PassoJeito` (Começo), `Progresso` do kit | 4 |
| **`Avaliar`** | `Rostos` ou `Estrelas` + `Texto` | blocos de nota em AvaliarAgora, AvaliarLugar, `NotaPrato` (AgendaDia), `AvaliarEvento` | 4 |

### 3.3 Organismos (blocos que formam a tela)

| Organismo | Feito de | Substitui | Aparece em |
|---|---|---|---|
| **`Topo`** | `BotaoIcone` voltar + `Titulo 1` + `Texto apoio` + `Avatar` opcional + ação à direita (`BotaoIcone`/`Botao`) | os 24 `header.topo` + `topo-texto`, `topo--confere`, `topo--local`, `topo-pagina`, `titulo-perfil` e os 12 cabeçalhos próprios da seção 2 | 20 telas, configurações e chat |
| **`Cartao`** | superfície + `CabecalhoDeCartao` opcional + conteúdo + `Acoes` opcional; `variante`: padrao, grande, destaque, ia, sutil, imagem; `toque` (o cartão inteiro clicável vira `<button>`/`<a>` acessível) | as ~15 famílias da seção 2; `Cartao` local da AgendaDia, `CardAgora`, `CartaoDoMilton`, `CartaoParte` (chat), `Cartaz` (Eventos) | todas |
| **`Secao`** | `Texto rotulo` ou `Titulo 2` + `Botao texto` à direita ("ver tudo") + conteúdo | `rotulo-secao` (8), `fi-secao`, `chega-secao`, `equipe-secao`, `saber-grupo`, `cf-grupo`, `grupo-demo`, `grupo-perfil`, `Grupo` do Perfil, `missoes-cab` | 10 |
| **`Lista`** | `Linha`s com divisor e cantos padrão; `variante`: agrupada (cartão), simples | `grupo-lista` (5), `lista-simples` (9), `lista-opcoes`, `lista-aulas`, `lista-eventos`, `lista-agora`, `esc-lista`, `faltas-lista`, `as-escolher-lista`, `ilha-linhas`, `cp-list` | 12 |
| **`Folha`** | já existe; ganha `Topo` interno e alça padrão | `Portal` (MapaExtras), `cp-sheet`/`cp-sheet-body` (mapa), `sala-folha`, `pagina--folha`, `AlcaFechar` (Sala), `folha-alca-botao`, `FolhaMais` | 6 |
| **`Estado`** | `Imagem`/`Avatar` + `Titulo 2` + `Texto` + `Botao`; `tipo`: vazio, erro, offline, sem-ia | `vazio`, `vazio-pequeno`, `ag-vazio`, `as-escolher-vazio`, `perfil-pet--vazio`, `cp-erro`, `as-erro`, `SemIa` e `SemSala`, `AvisoOffline`, `aviso-offline` | 10 |
| **`Carregando`** | já existe (logo) + `Esqueleto` (blocos cinza no formato do conteúdo) | `as-carregando-*` (6 classes), `prato-carregando`, `cp-esqueleto`, `cp-calculando`, `Pensando` do chat (vira variante "IA pensando") | 6 |
| **`Aviso flutuante`** (toast) | `Texto` + `Botao texto` | `cp-toast`, `Notificacoes`, `notificacao` | 3 |
| **`Formulario`** | `CampoRotulado`s + `Acoes` no rodapé + erro geral | `form-evento`, `fluxo-form`, `as-form`, `EditarAula`, `EntrarSigaa`, `ConfereReal` | 6 |
| **`CartaoDeNota`** | `Cartao` + `CabecalhoDeCartao` + `Metrica` + `Pontos` + `Etiqueta`s + `Acoes` | `NotaGalera` (React) **e** a cópia montada por texto em `navegar.ts` (`nota-card-*`) | RU, mapa |
| **`CartaoDeLugar`** | `Cartao` + `Titulo 3` + `Estrelas` + `BarraDeProgresso colunas` + `Acoes` | `lugar-*` e `mov-*` em `navegar.ts`, `DetalheExtra` (MapaExtras), `cp-destino` | mapa |
| **`Balao`** (conversa) | `Avatar` + bolha + `Texto` + `Acoes` | `as-bolha-*`, `milton-cartao-balao`, `cp-mira-balao`, `MsgResposta`, `caixa-milton` | chat, Milton, mapa |
| **`BarraDeAbas`** | já existe (`BarraAbas.tsx`) | — | app |

### 3.4 Moldes de tela

| Molde | Feito de | Substitui | Telas |
|---|---|---|---|
| **`Tela`** | fundo da aba, rolagem, área segura, largura máxima no PC, espaço entre seções; `Topo` no alto | `pagina` (28), `pagina--perfil`, `pagina--folha`, `esc`, `ag`, `fi`, `equipe`, `disc`, `faltas`, contêineres próprios de cada tela | todas |
| **`TelaDePassos`** (fluxo/entrevista) | `Tela` + `Passos` + `Titulo 1` + conteúdo + `Acoes` fixas no rodapé (continuar/pular) | `Fluxo.tsx`, `Entrevista` do RU, `Abertura` (Passos), `Comeco` (PassoApp/Conta/Jeito), `Grade` (Passo, ComoTrazer, EntrarSigaa), `Pacotinho` | 6 |
| **`TelaDeLista`** | `Tela` + `Topo` + `Chips` (filtro) + `Lista`/`Cartao`s + `Estado` vazio | `ListaReal`/`Lista` (Eventos), `Avaliacoes`, `Equipe`, `Faltas`, `Contribuicoes`, `MissoesDaSemana` | 6 |
| **`TelaDeDetalhe`** | `Tela` + `Topo` + `Imagem` capa + `Secao`s + `Acoes` fixas | `DetalheReal`/`Detalhe` (Eventos), `DetalheSigaa`, `Disciplina`/`DetalheDisciplina`, `Sala` (Real/Exemplo), `ComoChega` | 6 |
| **`TelaDeConclusao`** | `Tela` + ilustração + `Titulo 1` + `Texto` + `Acoes` | `PublicadoReal`/`Publicado`, `Obrigado`, `fluxo-fim-*` | 3 |

### 3.5 Duplicações inteiras (não são só classe: é o mesmo bloco escrito duas vezes)

| O quê | Cópias | Proposta |
|---|---|---|
| Eventos de protótipo x reais | `Eventos.tsx` e `EventosReais.tsx` têm 7 pares: `Lista`/`ListaReal`, `Detalhe`/`DetalheReal`, `Interesses`/`InteressesReal`, `Confere`/`ConfereReal`, `FotoCartaz`/`FotoCartazReal`, `Publicado`/`PublicadoReal`, `DataBadge` x2 | Uma tela só, com a fonte de dados trocada (`FonteDeDados`, fase 3 da proposta). Decisão 2 |
| Dois sistemas de botão | `.botao` (React) e `.u-btn` (HTML e chat) | Um `Botao`; o HTML usa o montador (seção 6) |
| Nota da galera | `NotaGalera.tsx` e `nota-card` em `navegar.ts` | `CartaoDeNota` usado pelos dois |
| Cartão do RU no mapa | `ru_cartao.ts` (texto no `index.html`) e o cartão da tela RU | `CartaoRu` em React, usado na folha inicial e na tela |
| Configurações | `config.ts` (painel por texto com `cf-chave`) e as preferências do Perfil (`Item` + `.chave`) | O painel vira uma `Folha` em React com `Lista` + `Linha` + `Interruptor` |
| Interruptor | 5 versões | `Interruptor` |
| Passo a passo | 5 versões | `TelaDePassos` + `Passos` |
| Data em selo | 2 `DataBadge` + 8 classes de hora | `DataHora` |
| Cartão do Milton | `CardAgora`, `CartaoDoMilton`, `milton-cartao-*`, `CartaoParte`, `MiltonRecados` | `Cartao variante="ia"` + `Balao` |

---

## 4. Como cada componente é escrito

- Pasta própria: `src/ui/Botao/Botao.tsx` + `Botao.css` + `index.ts`. O `componentes.tsx` atual (275 linhas,
  20 componentes) se desmonta nessas pastas.
- Props com tipo exportado (`BotaoProps`). Variante sempre por prop (`tipo`, `tamanho`, `tom`), **nunca** por
  `className` vindo de fora para mudar o visual. `className` só serve para posicionar (margem, grade).
- Acessibilidade embutida: alvo mínimo de 44 px, `aria-label` obrigatório em `BotaoIcone`, foco visível com
  `--sombra-foco`, `role` certo (`switch`, `tablist`, `radio`), rótulo ligado ao campo (`htmlFor`).
- Classes do componente com prefixo `k-` (`k-botao`, `k-botao--principal`): fica fácil para a trava saber que
  uma classe é do kit e reprovar quem tentar recriá-la numa tela.
- Cada componente na **vitrine** `?tela=dev/componentes` (com `?prototipo=1`), com todas as variantes nos temas
  claro e escuro e em alto contraste, e com o mesmo nome do componente no Figma (página Componentes, que ainda
  não foi atualizada para a marca Kampi).

---

## 5. Travas novas (para a regra não voltar a escorregar)

Acrescentar ao `scripts/padrao_frontend.mjs`, com a lista de exceções do jeito de hoje (só pode diminuir):

| Regra | Reprova |
|---|---|
| `elemento-cru` | `<button>`, `<input>`, `<select>`, `<textarea>`, `<h1-3>` em `.tsx` fora de `src/ui/` |
| `texto-solto` | `<p>`, `<small>`, `<strong>` com `className` em `.tsx` fora de `src/ui/` (texto é `Texto`) |
| `classe-do-kit` | classe com nome de papel do kit (`topo`, `cartao`, `card`, `chip`, `campo`, `titulo`, `botao`, `btn`, `etiqueta`, `selo`, `badge`, `linha`, `lista`, `vazio`, `erro`, `aviso`, `dica`) criada em CSS de tela |
| `fonte-solta` | `font:`/`font-size`/`font-weight` fora de `tokens/` e `ui/` (tela não escolhe fonte) |
| `espaco-solto` | px em `gap`, `padding` e `margin` fora de `tokens/` e `ui/` |
| `sombra-solta` | `box-shadow` que não seja `var(--sombra-*)` |
| `svg-inline` | `<svg>` em `.tsx` fora de `ui/` e das ilustrações declaradas (Pacotinho, mapa desenhado) |
| `html-de-componente` | `class="u-btn` / `class="k-` escrito à mão em template de texto (usa o montador) |

---

## 6. O que não é React (`index.html`, `navegar.ts`, `config.ts`, `ru_cartao.ts`)

O mapa tem 43 botões e os painéis de busca, destino, rota, andares e filtros escritos no `index.html` e preenchidos
por `navegar.ts` com `innerHTML`. Para não haver um segundo visual:

1. **Agora (nesta fase):** cada componente do kit exporta também um **montador de HTML** com as mesmas classes
   (`botaoHtml({tipo, icone, rotulo})`, `linhaHtml(...)`, `etiquetaHtml(...)`). O componente React usa as mesmas
   funções de classe (`classesDoBotao(props)`), então os dois não divergem. O `index.html` troca `u-btn`/`cp-back`
   etc. pelas classes `k-*`.
2. **Pequenos, já viram React:** `config.ts` (painel de configurações), `ru_cartao.ts` (cartão do RU) e
   `nota-card` de `navegar.ts`.
3. **Fase 4 (quebra do `navegar.ts`):** busca, detalhe do lugar, rota e andares viram componentes React montados
   em portais, como o `MapaExtras` já faz. Aí os montadores de HTML deixam de ser usados e saem.

O chat (`chat.tsx`, prefixo `as-`, 68 classes) já é React: entra na migração como uma tela, com `Balao`,
`CaixaMilton`, `Cartao variante="ia"`, `Opcao` e `Carregando variante="ia"`.

---

## 7. Ordem de execução

Cada etapa é um ou mais commits na `main`, com `npx tsc -b`, `pytest` e as telas conferidas no Chrome
(`?tela=…`) nos temas claro e escuro. A partir da etapa 4, **o visual muda de propósito**: telas que hoje divergem
ficam iguais.

| Etapa | O que | Pronto quando |
|---|---|---|
| **A. Fundamentos** | Tokens de texto, papéis de raio, toque, sombra de foco e tamanhos de ícone (3.0) | Tokens existem nos dois temas; nada visual muda ainda |
| **B. Átomos + vitrine** | Os átomos da 3.1 (cerca de 20), em pastas; `componentes.tsx` desmontado; vitrine `dev/componentes` | Vitrine mostra tudo, nos dois temas, sem erro no console |
| **C. Moléculas** | As 14 moléculas da 3.2 na vitrine | Idem |
| **D. Organismos e moldes** | Os 13 organismos da 3.3 e os 5 moldes da 3.4; montadores de HTML (seção 6) | Idem; a skill `kampi-componentes` é escrita aqui |
| **E. Travas** | Regras da seção 5 ligadas, com as exceções de hoje | `pytest` verde; a lista mostra o tamanho do trabalho por tela |
| **F. Migrar as telas** | Uma por commit, cada uma zerando suas exceções: Perfil (+Faltas, Equipe) → RU (+`ru_cartao`, `NotaGalera`) → Eventos (protótipo + real, decisão 2) → Avaliações (+AvaliarAgora, AvaliarLugar, `avaliar.tsx`) → AgendaDia → Grade → Disciplina e Fluxo → Sala e ComoChega → Milton (MiltonTela) → Abertura, Começo e Pacotinho → FolhaInicial e Estados → MapaExtras → Ilha → chat → configurações (`config.ts` em React) | A tela usa só o kit; o CSS dela só posiciona; exceções dela zeradas |
| **G. Mapa (`index.html`)** | Botões, busca, destino, filtros e andares do `index.html` com as classes `k-*` e os montadores | `u-btn`, `cp-back` etc. saem do CSS |
| **H. Limpeza** | CSS sem uso (`app.css`, `mapa.css`, `campus.css`, `chat.css` devem cair para menos da metade), `kampi-limpeza`, skill `kampi-nova-tela` | Lista de exceções das regras da seção 5 vazia; grafo sem órfãos |
| **I. Figma** | Página Componentes do Figma espelhando o kit (mesmos nomes e variantes) | Cada componente do kit tem o par no Figma |

Tamanho estimado: A–E, 2 a 3 dias; F, cerca de meio dia por tela grande (6 a 8 dias no total); G–I, 2 dias.

**Critério de pronto do conjunto:** nenhuma tela tem `<button>`, `<input>`, título ou texto com classe própria; os 100
estilos de fonte viraram 8; nenhuma classe de papel do kit existe fora de `ui/`; o mesmo componente aparece igual no
React, no mapa e no chat; e a vitrine e o Figma mostram as mesmas peças.

---

## 8. Para você decidir antes da etapa F

1. **Qual visual vence quando duas versões brigam?** Proposta: o Figma (estilos de texto H1 20, H2 16, corpo
   15/13, legenda 12, botão 14; cartões com raio 20, cartões grandes 24, folhas 28) e, onde o Figma não tem a peça,
   a versão que já está no Perfil.
2. **Eventos de protótipo (`Eventos.tsx`):** ainda é usado (`?prototipo=1`) ou sai, ficando só o `EventosReais`?
   Se ficar, os 7 pares viram uma tela só com dados de exemplo.
3. **Mapa:** fazer só a etapa G (classes e montadores) agora e o React no `navegar.ts` na fase 4, como proposto,
   ou levar os painéis do mapa para React já nesta fase (mais trabalho e mais risco no 3D)?
4. **Chat:** o balão e o cartão de resposta do Milton seguem o mesmo `Cartao` do resto do app, ou o chat mantém
   um visual próprio de conversa (só o `Balao`)?
