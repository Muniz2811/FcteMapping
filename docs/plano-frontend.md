# Plano do frontend do Kampi: padrão, reuso e limpeza

**Concluído no código em 12/12/2026.** Ficaram de fora, com motivo: as páginas do Figma (5.4) e o CSS da apresentação,
que sai com ela depois da entrega (decisão 6). Junta a [proposta de arquitetura](historico/proposta-arquitetura-frontend.md) (diagnóstico e motivos,
de 12/12/2026) com o levantamento de componentes feito no mesmo dia sobre a `main` (`cff93b2`), que cobriu todo o
`frontend/src`: telas React, chat, ilha, `index.html` e as partes montadas por texto (`navegar.ts`, `config.ts`,
`ru_cartao.ts`). Cada fase, ao terminar, marca aqui o que ficou pronto.

| Fase | O que | Situação |
|---|---|---|
| 0 | Travas, skills e limpeza | ✅ `335d873` |
| 1 | Tokens em camadas | ✅ `9b339d5` |
| 1b | Retirada das páginas `/ru`, `/planta`, `/coleta`, `/entrar` | ✅ `cff93b2` |
| 2 | Fundações: kit de componentes, vitrine, serviços e travas novas (sem mudar telas) | ✅ (2.1 a 2.8; a `FonteDeDados` veio com a tela 3) |
| 3 | Passada por tela: cada tela passa a usar o kit e os serviços e é dividida em arquivos pequenos | **feita** (15 de 15 telas, 12/12) ✅ |
| 4 | Mapa e motor: `index.html`, painéis montados por texto e os arquivos gigantes do 3D | ✅ (4.1 a 4.6) |
| 5 | Fechamento: CSS morto, exceções zeradas, skills e Figma | ✅ no código (5.1, 5.2, 5.3 e 5.5); 5.4 (Figma) pendente |

---

## 1. Objetivo

**Cada coisa existe uma vez só, e tudo é montado com as peças menores.** Do estilo de texto até a tela inteira:
o botão dentro de um cartão é o mesmo `Botao` da tela; a linha dentro de uma lista é a mesma `Linha` no Perfil, no
RU e no mapa; o dado vem sempre pela mesma `api`; a preferência é guardada sempre pelo mesmo `armazem`.

Regras:
1. **Um componente por papel.** Dois pedaços com o mesmo papel (título de tela, botão principal, linha de lista,
   selo, campo) são o mesmo componente com variantes por prop, nunca duas classes.
2. **Cada nível é feito do nível de baixo.** Fundamentos → átomos → moléculas → organismos → moldes de tela → telas.
3. **Tela não tem estilo de componente.** O CSS de uma tela só posiciona (grade, ordem, largura). Fonte, cor, raio,
   sombra, espaço interno e altura de toque vêm do componente.
4. **Tela não fala direto com o navegador.** Dados por `api.ts`, preferências por `armazem.ts`, avisos entre
   módulos por `eventos.ts`, utilidades de `shared/`. Nada de `fetch`, `localStorage`, `CustomEvent` com texto
   ou `window.algo` numa tela.
5. **Arquivo pequeno.** Componente até ~300 linhas, módulo até ~600. Tela grande vira pasta com uma seção por arquivo.
6. **O que não é React usa as mesmas peças** (seção 6), até virar React.

**Pronto quando:**
- a lista de exceções de `scripts/padrao_frontend.excecoes.json` está vazia, com as regras novas da seção 7 ligadas;
- toda tela abre com `Tela` + `Topo` e só usa componentes do kit para texto, título, botão, campo, cartão, lista e estados;
- os 100 estilos de fonte viraram 8 e nenhuma classe de papel do kit existe fora de `src/ui/`;
- nenhum arquivo de `src/` passa de ~600 linhas, salvo dados gerados;
- o grafo de imports não tem órfão nem export sem uso;
- a vitrine `?tela=dev/componentes` e a página Componentes do Figma mostram as mesmas peças;
- as 7 skills `kampi-*` descrevem o código como ele está.

---

## 2. O que já foi feito

**Fase 0 (`335d873`).**
- **Instruções e skills:** `CLAUDE.md` e as skills `kampi-padrao`, `kampi-revisao` e `kampi-limpeza`.
- **Trava de padrão:** `scripts/padrao_frontend.mjs`, com lista de exceções que só diminui.
- **Grafo de imports:** `scripts/grafo_imports.mjs`.
- **Onde as travas rodam:** no `pytest` (`tests/test_padrao_frontend.py`) e num hook a cada arquivo editado.
- **Removido:**
  - o motor 2D antigo (`campus.ts`, 2.400 linhas), `nevoa.ts`, `detalhe-destino.ts` e `motor-mapa.ts`;
  - os protótipos;
  - 19 exports sem uso e 6 modelos 3D sem uso;
  - cerca de 350 regras de CSS mortas.

**Fase 1 (`9b339d5`).**
- **Camadas de tokens:** `styles/tokens/` com paleta → semânticos (claro, escuro, alto contraste, cor por aba) → escala → componentes.
- **Cores:** 310 cores soltas viraram cerca de 120 cores com nome; nenhuma cor, tamanho de fonte ou raio escrito direto.
- **Skill:** `kampi-tokens`.
- **Exceções da trava:** caíram de 2.397 para 326.

**Fase 1b (`cff93b2`).**
- **Páginas:** `/ru`, `/planta`, `/coleta` e `/entrar` saíram. O backend redireciona para o app (`/ru?refeicao=x` → `/?tela=ru/x`).
- **Service worker:** passou a ser registrado no app principal.
- **Dependências:** sai o leaflet; o maplibre-gl fica só como tipo.
- **Exceções da trava:** caíram para 292.

**Fase 2, pronta** (passos na seção 8).
- **2.1 a 2.3 (`1fdd3c9`, `9ccb2fd`):** átomos e moléculas do kit, cada um em `src/ui/<Nome>/`, com entrada única em `src/ui/index.ts`.
- **2.5 (`1d9410e`):** vitrine em `/?prototipo=1&tela=dev/componentes`.
- **Contraste (`41f6f39`, `738a0c0`):** kit no nível AAA nos 3 temas e 5 abas, medido por `scripts/contraste_kit.mjs`.
- **2.4 (`8693a9c`, `32c995a`):** organismos e moldes de tela, mais `CartaoDeNota` (eram 4 cópias), `CartaoDeLugar`,
  `Movimento` e `FaixaDeFotos`. O mapa publica os dados da ficha do prédio e o React desenha, sem montador de HTML (seção 6).
- **2.6 (`e20b253`):** serviços usados no app inteiro, inclusive nas telas:
  - backend só por `shared/api.ts`, uma função por endpoint (`talvez(...)` devolve null no erro);
  - guardar no aparelho por `shared/armazem.ts` e, no React, `app/useGuardado.ts`;
  - avisos entre módulos por `emitir`/`ouvir` de `shared/eventos.ts`;
  - conversa por `shared/milton.ts`, tema por `shared/tema.ts`, clima por `shared/clima-controle.ts`;
  - tela nova é uma linha em `app/telas.ts`;
  - datas, texto, distância, andar e pontos fixos em `shared/tempo|texto|geo|andares|lugares.ts`;
  - `FonteDeDados` (`app/FonteDeDados.ts`): Perfil e Eventos já usam; cada tela seguinte entra na sua passada.
- **2.7 (`d2b08ad` e o commit das travas da seção 7):** valores soltos (espaço, borda, peso, sombra, camada, opacidade,
  tamanho e duração) e as regras `elemento-cru` (122), `texto-solto` (349), `classe-do-kit` (770), `svg-inline` (18),
  `html-de-componente` (4), `funcao-copiada` (3) e `prototipo-espalhado` (19), com as exceções de hoje. A trava conta
  4.534 exceções em 17 regras.
- **2.8:** skills `kampi-componentes` e `kampi-servicos`.
- **Exceções da trava:** 4.534 ao ligar as 17 regras.

**Fase 3, feita** (15 de 15 telas; detalhe de cada uma na tabela da fase 3).

**Fase 4, feita** (12/12; tabela da fase 4). **Fase 5, feita no código** (12/12; tabela da fase 5).

- **1 · Perfil, Faltas, Equipe e Ajustes do mapa (`07ce432`, `0db9cb6`):** pasta `telas/perfil/`, peças `Faixa` e `Linha` com valor.
- **2 · RU (`acd92b4`):** pasta `telas/ru/`. O cartão do RU no mapa saiu na 5.2 (estava escondido).
- **3 · Eventos (`f951e64`):** pasta `telas/eventos/`, uma tela só para dado real e de exemplo, peça `Camera`.
- **4 · Avaliações:** pasta `telas/avaliacoes/`, um jeito só de dar nota (a folha por cima do mapa), peças `BotaoGoogle` e `BotaoDeFoto`.
- **5 · Agenda do dia:** pasta `telas/agenda/`, peças `CartaoDeAgenda` e `SeletorDeDia`; a ficha da sala no mapa (aulas e movimento) deixou de ser HTML montado à mão e usa as mesmas peças.
- **6 · Grade:** pasta `telas/grade/` (5 arquivos de tela + `leitura.ts`), tudo no molde `TelaDePassos`.
- **7 · Disciplina e Fluxo:** pastas `telas/disciplina/` e `telas/fluxo/`; a disciplina fora da grade não mostra mais conteúdo inventado.
- **8 · Sala e Como você chega:** pastas `telas/sala/` e `telas/perfil/casa/`; a página da sala e a de avaliações do lugar viraram uma só.
- **9 · Milton:** pasta `telas/milton/` (início, escuta por voz, atalhos de agora).
- **10 · Abertura, Começo e Pacotinho:** pastas `telas/comeco/` (um arquivo por passo) e `telas/pacotinho/`; medidas de ilustração em `styles/tokens/ilustracoes.css`.
- **11 · Folha inicial, avisos e barra de abas:** pasta `telas/mapa/`, sem nenhuma peça nova; o `CartaoDeAgenda` passou a ser montado com `Cartao`, `Etiqueta`, `Titulo`, `Texto` e `Acoes`.
- **12 · Extras do mapa:** o `MapaExtras` (550 linhas) virou a pasta `telas/mapa/`, um arquivo por parte, sem peça nova.
- **13 · Ilha:** pasta `app/ilha/` dividida; os blocos do dia usam o `CartaoDeAgenda`, sem peça nova.
- **14 · Chat:** pasta `campus/chat/` (um arquivo por papel) toda no kit; `chat.css`, `conversa.css` e `milton-amigavel.css` saíram.
- **15 · Casca do app:** `main.tsx` enxuto, todas as chaves do aparelho em `CHAVES` e o modo de exemplo só na `FonteDeDados`.
- **Conferido no código (12/12):** as telas feitas têm zero exceções, zero `<button>` e `header.topo` à mão e zero `PROTOTIPO`.
- **Exceções da trava:** 242 (240 da apresentação e os 2 arquivos grandes do motor). `fetch-direto`, `storage-direto`, `evento-string` e `global-window` em zero: caso novo reprova.

---

## 3. Onde estamos

### 3.1 Retrato do começo (12/12, antes da fase 2): 292 exceções

| Regra | Total | Onde mais |
|---|---|---|
| `botao-cru` | 128 | AgendaDia 12, chat 12, MapaExtras 11, Eventos 10, Ilha 9, Perfil 9, RU 9, Começo 8, Estados 6, Abertura 5, EventosReais 5, Pacotinho 5 |
| `storage-direto` | 67 | demo 12, clima 9, MapaExtras 8, conta 6, prototipo 4, Começo 4, chat 4, Perfil 3, modo 3 |
| `fetch-direto` | 48 | grade 4, ruEspera 3, Equipe 3, MapaExtras 3, chat 3, dia_chat 3, mais 22 arquivos com 1 ou 2 |
| `evento-string` | 33 | interiores 6, chat 4, navegar 4, Abertura 3, destino 3 |
| `arquivo-grande` | 11 | `rotas.ts` 1.619, `cena.ts` 1.610, `navegar.ts` 1.566, `chat.tsx` 887, `apresentacao/cenas.ts` 798, `prato3d.ts` 795, `prato.ts` 747, `clima.ts` 672, `Ru.tsx` 654, `MapaExtras.tsx` 630, `construir.worker.ts` 604 |
| `global-window` | 5 | `mapa3d/main.ts` 2, demo, chat, config |

Fora da trava (ainda sem regra):
- **Funções copiadas:** `semAcento` está em 5 arquivos, `texto` em 4, `hhmm` em 4, `metros` em 3, e `nomeAndar`, `minDoDia` e `diaDaSemana` em 2 cada.
- **Dados de exemplo:** o `demo.ts` sobrescreve `window.fetch`, e 9 arquivos têm `if (PROTOTIPO)`.
- **Telas novas:** adicionar uma mexe em 3 arquivos (`navegacao.ts`, `main.tsx`, `telas/preguica.ts`).

### 3.2 Componentes

| Medida | Hoje | Meta |
|---|---|---|
| Combinações de fonte diferentes (`font:` no CSS) | **100** | 8 estilos de texto |
| Classes de texto nas telas | 6 classes `t-*`, mais `nota-sutil`, `esc-legenda`, `fi-rotulo`, `publicado-texto`… e **289** `<p>/<small>/<span>/<strong>/<b>` sem classe, com estilo herdado da tela | `Texto` e `Titulo` em todo texto |
| Jeitos de fazer título | 12 (`t-h1`, `t-h1 grande`, `t-h2`, `titulo-perfil`, `esc-titulo`, `fluxo-titulo`, `fluxo-fim-titulo`, `publicado-titulo`, `equipe-titulo`, `ag-titulo`, `ru-nota-titulo`, `rotulo-secao`) e 10 `<h1-3>` sem classe | 1 `Titulo` com 3 níveis |
| Estilos de botão | 2 sistemas paralelos (`.botao` no React, `.u-btn` no HTML e no chat) e mais 14 botões próprios (`link-acao`, `ag-botao`, `ilha-btn`, `fi-botao`, `faltas-btn`, `botao-escuro`, `botao-google`, `fechar-x`, `subtitulo-botao`, `cp-back`, `cp-close`, `as-icone`, `ouvindo-fechar`, `milton-cartao-fechar`…) | 1 `Botao` e 1 `BotaoIcone` |
| `<button>` cru | **196** (128 nas exceções da trava, os demais no `index.html`, no kit e nos painéis montados por texto) | 0 fora do `ui/` |
| Interruptor liga/desliga | 5 implementações (`Interruptor` do kit, `Chave` do Começo, `ChaveAvancado` do Perfil, `.chave` no Perfil, Faltas e RU, `cf-chave` nas configurações) | 1 |
| Campos de formulário | 44 `<input>`, 2 `<select>`, 1 `<textarea>` com 6 estilos (`campo`, `chega-campo`, `as-escolher-busca`, a busca do mapa, a busca do Começo, o campo sem classe do RU) e 5 rótulos (`campo-rotulo`, `chega-rotulo`, `form-rotulo`, `fi-rotulo`, sem rótulo) | `Campo` + `CampoRotulado` |
| Cabeçalho de tela | 24 `header.topo` à mão + 12 próprios (`esc-topo`, `disc-cab`, `fluxo-topo`, `pacotinho-cab`, `sala-cab`, `ag-nav`/`ag-topo`, `ru-nota-topo`, `perfil-cab`, `faltas-cab`, `cf-topo`, `as-topo`, `ilha-topo`). O `Topo` do kit tem **0 usos** | 1 `Topo` |
| Cartões | cerca de **15 famílias**: `cartao`, `cartao--grande`, `cartao-foto`, `nota-card`, `milton-cartao`, `ru-cartao`, `avaliacao-cartao`, `evento-cartao`, `hoje-cartao`, `ilha-cartao`, `ag-cartao`, `card-agora`, `cardapio-item`, `cl-bloco`, `esc-bloco`, `cp-mira-card`, `carta` | 1 `Cartao` com variantes |
| Linhas de lista | cerca de **20 jeitos** (seção 4.2, `Linha`). A `Linha` do kit tem 1 uso | 1 `Linha` |
| Selos e etiquetas | cerca de **20** (`etiqueta`, `u-tag`, `aviso-tag`, `ru-tag`, `selo-sigaa`, `loja-selo`, `lugar-ia-selo`, `faltas-selo`, `ru-espera-selo`, `r3d-selo`, `as-selo`, `mi-fab-selo`, `data-badge`, `hora-badge`, `nota-chip`…) | `Etiqueta` + `DataHora` |
| Espaço entre itens (`gap`) | 31 valores, a maioria em px solto (8, 10, 6, 12, 2, 4, 14, 5…) | 7 passos da escala `--e-*` |
| Espaço interno (`padding`) | **210** valores diferentes | Dentro dos componentes e por escala |
| Sombras (`box-shadow`) | **113** valores diferentes (os tokens `--sombra-1/2/3` existem) | 3 sombras e 1 de foco |
| Altura de toque (`min-height`) | 36, 40, 44, 48, 52, 54, 56, 58 px | 3 alturas (`--toque-sm/md/lg`) |
| Componentes locais dentro de telas | **~120** funções-componente nas telas. Muitas duplicam o kit ou umas às outras (seção 4.5) | Só composição específica da tela |

---

## 4. Componentes: do menor para o maior

Em cada item: **o que entra no kit**, **o que ele substitui hoje** (classes e componentes locais) e **onde aparece**.
Arquivo de destino: `src/ui/<Nome>/<Nome>.tsx` + `<Nome>.css`, lendo só tokens.

### 4.0 Fundamentos (tokens que faltam)

| Fundamento | Hoje | Vira |
|---|---|---|
| **Estilos de texto** | 100 combinações de peso/tamanho/altura/família espalhadas | 8 tokens compostos em `tokens/componentes.css`, um por papel: `--texto-titulo-1` (DynaPuff 20/26), `--texto-titulo-2` (DynaPuff 16/22), `--texto-titulo-3` (Nunito 600 15/20), `--texto-corpo` (400 15/22), `--texto-corpo-forte` (600 15/22), `--texto-apoio` (400 13/18), `--texto-legenda` (400 12/16), `--texto-rotulo` (700 12/16 caixa-alta). Valores conforme os estilos do Figma (H1 20, H2 16, corpo 15/13, legenda 12, botão 14). Usados como `font: var(--texto-corpo)` |
| **Cor de texto** | primário, secundário e cores soltas por tela | 4 tons: `primario`, `secundario`, `acao`, `perigo`, mais `sobre-acao` (texto em fundo de botão) |
| **Espaço** | `--e-1…--e-8` existe, mas 31 `gap` e 210 `padding` soltos | Só a escala `--e-*`; a trava reprova px em `gap`/`padding`/`margin` fora de `ui/` |
| **Raio** | tokens existem, já zerados | Ligados ao papel: `--raio-cartao`, `--raio-cartao-grande`, `--raio-campo`, `--raio-pilula`, `--raio-folha` |
| **Sombra** | 113 valores | `--sombra-1/2/3` + `--sombra-foco`; nada mais |
| **Toque** | 8 alturas | `--toque-sm` 36, `--toque` 44, `--toque-lg` 48 (mantido: o Figma usa 48 nos botões grandes) |
| **Tamanho de ícone** | `tamanho={14|16|18|20|22|24|26|28|32|40}` à mão | `Icone tamanho="pequeno" | "medio" | "grande" | "badge"` (16, 20, 24, 32) |
| **Movimento** | `movimento.css` + durações soltas | `--mov-rapido`, `--mov-normal`, `--curva-saida` (já parcialmente em `movimento.css`) |

### 4.1 Átomos (não contêm outro componente do kit, ou só `Icone`)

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

### 4.2 Moléculas (átomos juntos)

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
| **`Citacao`** (feita) | número clicável no meio do texto que abre a fonte | `or-cita` do chat | chat |

### 4.3 Organismos (blocos que formam a tela)

| Organismo | Feito de | Substitui | Aparece em |
|---|---|---|---|
| **`Topo`** | `BotaoIcone` voltar + `Titulo 1` + `Texto apoio` + `Avatar` opcional + ação à direita (`BotaoIcone`/`Botao`) | os 24 `header.topo` + `topo-texto`, `topo--confere`, `topo--local`, `topo-pagina`, `titulo-perfil` e os 12 cabeçalhos próprios da seção 3 | 20 telas, configurações e chat |
| **`Cartao`** | superfície + `CabecalhoDeCartao` opcional + conteúdo + `Acoes` opcional; `variante`: padrao, grande, destaque, ia, sutil, imagem; `toque` (o cartão inteiro clicável vira `<button>`/`<a>` acessível) | as ~15 famílias da seção 3; `Cartao` local da AgendaDia, `CardAgora`, `CartaoDoMilton`, `CartaoParte` (chat), `Cartaz` (Eventos) | todas |
| **`Secao`** | `Texto rotulo` ou `Titulo 2` + `Botao texto` à direita ("ver tudo") + conteúdo | `rotulo-secao` (8), `fi-secao`, `chega-secao`, `equipe-secao`, `saber-grupo`, `cf-grupo`, `grupo-demo`, `grupo-perfil`, `Grupo` do Perfil, `missoes-cab` | 10 |
| **`Lista`** | `Linha`s com divisor e cantos padrão; `variante`: agrupada (cartão), simples | `grupo-lista` (5), `lista-simples` (9), `lista-opcoes`, `lista-aulas`, `lista-eventos`, `lista-agora`, `esc-lista`, `faltas-lista`, `as-escolher-lista`, `ilha-linhas`, `cp-list` | 12 |
| **`Folha`** | já existe; ganha `Topo` interno e alça padrão | `Portal` (MapaExtras), `cp-sheet`/`cp-sheet-body` (mapa), `sala-folha`, `pagina--folha`, `AlcaFechar` (Sala), `folha-alca-botao`, `FolhaMais` | 6 |
| **`Estado`** | `Imagem`/`Avatar` + `Titulo 2` + `Texto` + `Botao`; `tipo`: vazio, erro, offline, sem-ia | `vazio`, `vazio-pequeno`, `ag-vazio`, `as-escolher-vazio`, `perfil-pet--vazio`, `cp-erro`, `as-erro`, `SemIa` e `SemSala`, `AvisoOffline`, `aviso-offline` | 10 |
| **`Carregando`** | já existe (logo) + `Esqueleto` (blocos cinza no formato do conteúdo) | `as-carregando-*` (6 classes), `prato-carregando`, `cp-esqueleto`, `cp-calculando`, `Pensando` do chat (vira variante "IA pensando") | 6 |
| **`Aviso flutuante`** (toast) | `Texto` + `Botao texto` | `cp-toast`, `Notificacoes`, `notificacao` | 3 |
| **`Formulario`** | `CampoRotulado`s + `Acoes` no rodapé + erro geral | `form-evento`, `fluxo-form`, `as-form`, `EditarAula`, `EntrarSigaa`, `ConfereReal` | 6 |
| **`CartaoDeNota`** | `Cartao` + `CabecalhoDeCartao` + `Metrica` + `Pontos` + `Etiqueta`s + `Acoes` | **Feito.** Eram 4 cópias: `NotaGalera`, `Ru.tsx`, a sala em `MapaExtras` e o texto em `navegar.ts`. Os dados vêm de `app/useNota.ts` | RU, eventos, disciplinas, sala, prédio |
| **`CartaoDeLugar`** | `Cartao` + `Titulo 3` + `Estrelas` + `BarraDeProgresso colunas` + `Acoes` | **Feito** (com `Movimento` e `FaixaDeFotos` à parte, porque os botões da ficha ficam entre eles). Falta o `cp-destino`, na 4.2 | mapa |
| **`Balao`** (conversa) | `Avatar` + bolha + `Texto` + `Acoes` | `as-bolha-*`, `milton-cartao-balao`, `cp-mira-balao`, `MsgResposta`, `caixa-milton` | chat, Milton, mapa |
| **`Expansivel`** (feito) | chave (`<button aria-expanded>`) + `Gaveta` com altura animada; controlado ou sozinho | `Gaveta`/`Camada`/`or-chave` do "De onde veio", "Ver mais" de listas, perguntas frequentes | chat, Origem |
| **`BarraDeAbas`** | já existe (`BarraAbas.tsx`) | — | app |

### 4.4 Moldes de tela

| Molde | Feito de | Substitui | Telas |
|---|---|---|---|
| **`Tela`** | fundo da aba, rolagem, área segura, largura máxima no PC, espaço entre seções; `Topo` no alto | `pagina` (28), `pagina--perfil`, `pagina--folha`, `esc`, `ag`, `fi`, `equipe`, `disc`, `faltas`, contêineres próprios de cada tela | todas |
| **`TelaDePassos`** (fluxo/entrevista) | `Tela` + `Passos` + `Titulo 1` + conteúdo + `Acoes` fixas no rodapé (continuar/pular) | `Fluxo.tsx`, `Entrevista` do RU, `Abertura` (Passos), `Comeco` (PassoApp/Conta/Jeito), `Grade` (Passo, ComoTrazer, EntrarSigaa), `Pacotinho` | 6 |
| **`TelaDeLista`** | `Tela` + `Topo` + `Chips` (filtro) + `Lista`/`Cartao`s + `Estado` vazio | `ListaReal`/`Lista` (Eventos), `Avaliacoes`, `Equipe`, `Faltas`, `Contribuicoes`, `MissoesDaSemana` | 6 |
| **`TelaDeDetalhe`** | `Tela` + `Topo` + `Imagem` capa + `Secao`s + `Acoes` fixas | `DetalheReal`/`Detalhe` (Eventos), `DetalheSigaa`, `Disciplina`/`DetalheDisciplina`, `Sala` (Real/Exemplo), `ComoChega` | 6 |
| **`TelaDeConclusao`** | `Tela` + ilustração + `Titulo 1` + `Texto` + `Acoes` | `PublicadoReal`/`Publicado`, `Obrigado`, `fluxo-fim-*` | 3 |

### 4.5 Duplicações inteiras (não são só classe: é o mesmo bloco escrito duas vezes)

| O quê | Cópias | Proposta |
|---|---|---|
| Eventos de protótipo x reais | `Eventos.tsx` e `EventosReais.tsx` têm 7 pares: `Lista`/`ListaReal`, `Detalhe`/`DetalheReal`, `Interesses`/`InteressesReal`, `Confere`/`ConfereReal`, `FotoCartaz`/`FotoCartazReal`, `Publicado`/`PublicadoReal`, `DataBadge` x2 | Uma tela só, com a fonte de dados trocada (`FonteDeDados`, seção 5.1). Decisão 2 |
| Dois sistemas de botão | `.botao` (React) e `.u-btn` (HTML e chat) | Um `Botao`; o HTML usa o montador (seção 6) |
| Nota da galera | `NotaGalera.tsx` e `nota-card` em `navegar.ts` | `CartaoDeNota` usado pelos dois |
| Cartão do RU no mapa | `ru_cartao.ts` (texto no `index.html`) e o cartão da tela RU | `CartaoRu` em React, usado na folha inicial e na tela |
| Configurações | `config.ts` (painel por texto com `cf-chave`) e as preferências do Perfil (`Item` + `.chave`) | O painel vira uma `Folha` em React com `Lista` + `Linha` + `Interruptor` |
| Interruptor | 5 versões | `Interruptor` |
| Passo a passo | 5 versões | `TelaDePassos` + `Passos` |
| Data em selo | 2 `DataBadge` + 8 classes de hora | `DataHora` |
| Cartão do Milton | `CardAgora`, `CartaoDoMilton`, `milton-cartao-*`, `CartaoParte`, `MiltonRecados` | `Cartao variante="ia"` + `Balao` |

---

### 4.6 Como cada componente é escrito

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

## 5. Serviços e estrutura de arquivos

### 5.1 Serviços (`src/shared/` e `src/app/`)

| Serviço | O que é | Substitui |
|---|---|---|
| **`shared/api.ts`** | Uma função tipada por endpoint (`api.cardapio({refeicao})`, `api.turmas()`, `api.eventos()`, `api.chat(...)`…), com erro único (`ErroDeApi` com `offline`, `status`, mensagem para a tela) e `credentials` padrão | os 48 `fetch(` espalhados. O `fetch` do mapa 3D para arquivos estáticos (`relevo.ts`) usa `api.arquivo()` |
| **`app/armazem.ts`** | Já existe. Passa a ter **todas** as chaves em `CHAVES` (com tipo do valor) e `ler`/`gravar`/`apagar`/`ouvir` | os 67 usos diretos de `localStorage` |
| **`shared/eventos.ts`** | `emitir('mapa-foco', {predio})` / `ouvir('mapa-foco', fn)` com um mapa nome → formato do dado | os 33 `CustomEvent` com nome em texto |
| **Módulos no lugar de `window.*`** | `milton.abrir()`, `config.abrir()`, `clima.controle`, `modo.leve` exportados de módulo (ou por evento) | os 5 `window.milton`, `window.configFcte`, `window.climaFcte`, `window.modoLeveFcte` |
| **`FonteDeDados`** | Interface (grade, eventos, avaliações, RU, agenda) com duas implementações, `real` e `exemplo`, escolhida uma vez no início | o `window.fetch` sobrescrito em `demo.ts` e os `if (PROTOTIPO)` em 9 arquivos; resolve também os 7 pares de `Eventos.tsx`/`EventosReais.tsx` |
| **`shared/texto.ts`** | `semAcento`, `esc`, `nomeCurto`, `plural` | 5 cópias de `semAcento`, 4 de `texto`/`esc` |
| **`shared/tempo.ts`** | `hhmm`, `hora`, `minDoDia`, `diaDaSemana`, `hoje()` na zona de Brasília | 4 cópias de `hhmm`, `ZONA = 'America/Sao_Paulo'` repetida |
| **`shared/geo.ts`** | `metros`, `rad`, distância | 3 cópias de `metros` |
| **`shared/andares.ts`** | `nomeAndar` | 2 cópias |
| **`shared/lugares.ts`** | Coordenadas fixas (centro do RU etc.) | constantes em `gatilhos.ts` e `ruEspera.ts` |
| **`app/telas.ts`** | Registro único: cada tela exporta `{rota, aba, carregar: () => import(...)}` | rotas espalhadas em `navegacao.ts`, `main.tsx` e `telas/preguica.ts` |

### 5.2 Onde cada coisa mora

```
src/
  ui/<Nome>/<Nome>.tsx + .css     kit (seção 4), lendo só tokens
  styles/tokens/                  fundamentos
  shared/                         api, eventos, texto, tempo, geo, andares, lugares, tipos (sem React, sem DOM de tela)
  app/                            casca do app: main, telas.ts, navegação, armazem, conta, FonteDeDados
  app/telas/<tela>/               uma pasta por tela grande:
      index.tsx                   só compõe as seções
      <Secao>.tsx                 uma seção por arquivo (até ~300 linhas)
      use<Dados>.ts               estado e busca de dados da tela
      <tela>.css                  só posicionamento
  campus/, mapa3d/                mapa (fase 4)
```

Telas que viram pasta na fase 3:
- **Perfil:** `PerfilInicio`, `SeusDados`, `ConexaoSigaa`, `Acessibilidade`, `Privacidade`, `Contribuicoes`, `Missoes`, `Demonstracao`, `OQueSei`, `SeuPet`.
- **RU:** `RuHoje`, `CardapioCompleto`, `MontarPrato`, `Entrevista`, `useCardapio`.
- **MapaExtras:** `MiltonRecados`, `DetalheExtra`, `NavegacaoAtiva`, `CameraBusca`, `InicioDia`.
- **Eventos:** uma pasta só depois de juntar protótipo e real.
- **Grade:** `Semana`, `EditarAula`, `EntrarSigaa`, `ComoTrazer`.
- **Chat:** `estado.ts`, `markdown.tsx` (`Blocos`, `inline`), `Mensagem.tsx`, `PratoNoChat`, `DiaNoChat`, `Painel.tsx`.

---

## 6. Mapa e partes fora do React

O mapa tem 43 botões e os painéis de busca, destino, rota, andares e filtros escritos no `index.html` e preenchidos
por `navegar.ts` com `innerHTML` (11 vezes). Para não haver um segundo visual:

1. **Fase 2 (decidido em 12/12):** os cartões do mapa não têm montador de HTML. O React já está na página quando a
   ficha abre, então o `navegar.ts` só **publica dados** (`shared/ficha-predio.ts`) e o React desenha com o kit em
   portais (`app/telas/DetalhePredio.tsx`, ao lado do `DetalheSala.tsx`). Um desenho só, nada para divergir. Montador
   (`botaoHtml`, `etiquetaHtml`, `linhaHtml`, com as mesmas funções `classesDo...` do React) só se um pedaço do mapa
   precisar de HTML por texto na 4.1.
2. **Fase 3, junto com a tela que os usa:** `config.ts` (painel de configurações) vira `Folha` em React com `Lista`,
   `Linha` e `Interruptor`. `ru_cartao.ts` vira o `CartaoRu`, o mesmo da tela RU. O `nota-card` já
   é o `CartaoDeNota` em todo lugar.
3. **Fase 4:** o `index.html` troca `u-btn`, `cp-back` etc. pelos montadores. Depois o `navegar.ts` é dividido
   (`busca`, `detalhe`, `rota`, `gps`, `hash`, `controles` e um `index.ts` que liga as peças), e os painéis viram
   componentes React em portais, como o `MapaExtras` já faz. Aí os montadores de HTML saem.

O chat (`chat.tsx`, prefixo `as-`, 68 classes) já é React: entra na fase 3 como uma tela.

---

## 7. Travas

As que já existem continuam: `botao-cru`, `fetch-direto`, `storage-direto`, `evento-string`, `global-window`,
`arquivo-grande` (no `padrao_frontend.mjs`) e o grafo de imports. **Todas as da tabela abaixo estão ligadas (2.7,
12/12)**, com as exceções de hoje (a lista só pode diminuir). Ajustes ao ligar: `classe-do-kit` olha só o seletor e
ignora as classes `k-*`; `html-de-componente` também pega `className="u-btn"` no JSX; o `hhmm` do `clima.ts` (corta
hora de ISO) e o `nomeAndar` do `rotas.ts` ficam como exceção até a fase 4.

| Regra nova | Reprova |
|---|---|
| `elemento-cru` | `<input>`, `<select>`, `<textarea>`, `<h1-3>` em `.tsx` fora de `src/ui/` (o `<button>` já é `botao-cru`) |
| `texto-solto` | `<p>`, `<small>`, `<strong>`, `<span>` com `className` de texto em `.tsx` fora de `src/ui/` |
| `classe-do-kit` | classe com nome de papel do kit (`topo`, `cartao`, `card`, `chip`, `campo`, `titulo`, `botao`, `btn`, `etiqueta`, `selo`, `badge`, `linha`, `lista`, `vazio`, `erro`, `aviso`, `dica`) criada em CSS de tela |
| `fonte-solta` | `font:`/`font-size`/`font-weight` fora de `tokens/` e `ui/` |
| `espaco-solto` | px em `gap`, `padding` e `margin` fora de `tokens/` e `ui/` |
| `sombra-solta` | `box-shadow` que não seja `var(--sombra-*)` |
| `svg-inline` | `<svg>` em `.tsx` fora de `ui/` e das ilustrações declaradas (Pacotinho, mapa desenhado) |
| `html-de-componente` | `class="u-btn` / `class="k-` escrito à mão em template de texto (usa o montador) |
| `funcao-copiada` | `function semAcento|hhmm|metros|nomeAndar|minDoDia|diaDaSemana` fora de `shared/` |
| `prototipo-espalhado` | `PROTOTIPO`/`prototipo()` fora de `app/FonteDeDados` e `app/prototipo.ts` |

---

## 8. Ordem de execução

**Por que uma passada por tela.** Kit, serviços e divisão de arquivos mexem nas mesmas telas. Fazer em três rodadas
(primeiro componentes em tudo, depois serviços em tudo, depois dividir) abriria cada tela três vezes. Por isso, a fase 2
só **cria** as peças (sem mexer nas telas), e a fase 3 visita cada tela **uma vez** e resolve tudo dela de uma vez.

Cada passo é um ou mais commits na `main`, com `npx tsc -b`, `python -m pytest -q`, as duas travas, e a tela
conferida no Chrome (`?tela=…`) nos temas claro, escuro e alto contraste. Ver seção 9.

### Fase 2: Fundações (o visual das telas não muda)

| Passo | O que | Pronto quando |
|---|---|---|
| 2.1 Fundamentos | Tokens de texto, papéis de raio, toque, sombra de foco, tamanhos de ícone, movimento (4.0) | Tokens nos temas claro, escuro e alto contraste |
| 2.2 Átomos | Os átomos da 4.1, cada um em `ui/<Nome>/`; `componentes.tsx` desmontado (os que já existem mudam de pasta, mantendo o visual) | `tsc` e grafo verdes |
| 2.3 Moléculas | As 15 da 4.2 (`Citacao` já feita) | idem |
| 2.4 Organismos e moldes | Os 13 da 4.3, os 5 da 4.4 e os montadores de HTML (seção 6). **Feito (12/12):** Topo, Folha, CaixaMilton e Carregando em pastas (DicaMilton virou Aviso), Cartao, Secao, Lista, Estado, Esqueleto, AvisoFlutuante, Formulario, Balao, os 5 moldes, CartaoDeNota, CartaoDeLugar, Movimento e FaixaDeFotos, na vitrine; o CSS do kit carrega antes do das telas. Os montadores de HTML saíram do plano (seção 6) | idem |
| 2.5 Vitrine | `?tela=dev/componentes` (com `?prototipo=1`), todas as variantes | Conferida no Chrome nos 3 temas, sem erro no console |
| 2.6 Serviços | **Feito (12/12), inclusive dentro das telas:** `api.ts` (uma função por endpoint; o `demo.ts` não sobrescreve mais o `window.fetch`), `armazem.ts` em `shared/`, `eventos.ts` com nome e dado tipados, `milton.ts`, `tema.ts`, `clima-controle.ts`, `texto|tempo|geo|andares|lugares.ts` e o registro `app/telas.ts`. **Falta:** `FonteDeDados`, junto com a tela 3 (Eventos) | `fetch`/`storage`/`evento`/`window` em zero |
| 2.7 Travas novas | Regras da seção 7 ligadas, com as exceções de hoje. **Feito (12/12):** valores soltos e as 7 regras de componente, utilitário e protótipo; kit em zero, 4.534 exceções nas telas | `pytest` verde; a lista mostra o trabalho por tela |
| 2.8 Skills | `kampi-componentes` (como criar e estender peça do kit) e `kampi-servicos` (api, armazem, eventos, shared). **Feito (12/12).** A `kampi-nova-tela` sai depois da tela 2 (RU), como diz a fase 3 | CLAUDE.md já aponta para elas |

Tamanho: 3 a 4 dias.

### Fase 3: Passada por tela (o visual muda de propósito: telas que divergem ficam iguais)

Em cada tela, numa visita só:
1. `Tela` + `Topo` + componentes do kit para todo texto, título, botão, campo, cartão, lista e estado;
2. dados por `api`/`FonteDeDados`, preferências por `armazem`, avisos por `eventos`, utilidades de `shared/`;
3. dividida em pasta se passar dos limites; registrada em `telas.ts`;
4. CSS da tela reduzido a posicionamento, e o CSS que ela deixou sem uso apagado;
5. exceções da tela zeradas em todas as regras.

| # | Tela (e o que vai junto) | Exceções hoje (botão / fetch / storage / evento) | Notas |
|---|---|---|---|
| 1 ✅ | **Perfil** + Faltas + Equipe + `config.ts` | 12 / 4 / 5 / 0 | **Feita (12/12).** Perfil virou pasta (`telas/perfil/`, 10 arquivos, todos em zero na trava); Faltas e Equipe no kit; `config.ts` virou `AjustesDoMapa.tsx` (Folha React) + `SimularTempo.tsx`. Peças melhoradas: `Linha` (`valor`, `marcado`, `novaAba`, `desligado`), `Lista escolha`, `Avatar tom="acao"`, `BarraDeProgresso tom="herdado"`; peça nova `Faixa`. `FonteDeDados` começou (parte do Perfil). ~115 linhas de CSS morto saíram. Exceções: 4.534 → 4.268. **Depois (12/12), a pedido:** o início do Perfil virou só entradas que abrem subtelas, como nos ajustes do celular (`perfil/sobre`, `perfil/ajustes`, `perfil/acessibilidade`, `perfil/dados`, `perfil/missoes`), cada uma com o resumo do que vale; Missões num cartão só (placar, 2 próximas com barra, "Ver todas"); cartão do pet no tom da aba (antes pegava a carta do pet: o Milton deixava o Perfil laranja). Peças: `Linha progresso`, `Lista variante="embutida"`; `plural` foi para `shared/texto.ts` (a trava barra cópia) |
| 2 ✅ | **RU** + `NotaGalera` + `ruEspera.ts` | 9 / 5 / 2 / 0 | **Feita (12/12).** Pasta `telas/ru/`; `ru_cartao.ts` (painel do mapa) ficou para a fase 4. Skill `kampi-nova-tela` escrita |
| 3 ✅ | **Eventos** + EventosReais + `eventos-sigaa.ts` | 15 / 3 / 0 / 1 | **Feita (12/12).** Pasta `telas/eventos/` (index, ListaDeEventos, Detalhe, Interesses, FotoDoCartaz, Confere, Publicado, useEventos, cartaz): uma tela só, real ou de exemplo pela `FonteDeDados` (decisão 2). `Eventos.tsx`, `EventosReais.tsx` e o CSS deles saíram. Peça nova `Camera`. Kit corrigido: `Acoes fixa` no `rodape` da `Tela` agora prende acima da barra de abas. "Tentar de novo" não apaga mais o que a pessoa preencheu |
| 4 ✅ | **Avaliações** + AvaliarAgora + AvaliarLugar + `avaliar.tsx` | 8 / 1 / 0 / 2 | **Feita (12/12).** Pasta `telas/avaliacoes/`; toda nota passa pela mesma folha (`AvaliarAgora`, com a lista do que se avalia em `pedidos.ts`). O login virou `app/EntrarGoogle.tsx` e o envio, `app/useEnviarAvaliacao.tsx`. Peças novas: `BotaoGoogle`, `BotaoDeFoto`; `Folha semVeu` (o mapa atrás continua tocável); `TelaDeConclusao selo`. A foto da bandeja voltou a ser lida pela IA (`/api/ru/bandeja`), também quando vem da câmera do mapa: antes era descartada sem avisar. A foto da sala, que nunca era enviada, saiu (botão, tela e CSS), por decisão de 12/12 |
| 5 ✅ | **AgendaDia** + `dia.ts`/`agenda.ts` | 12 / 1 / 0 / 0 | **Feita (12/12).** Pasta `telas/agenda/` (AgendaDia, ItemDaAgenda, useAgendaDoDia, refeicoes). Peças novas: `CartaoDeAgenda` (uma cor por tipo, `estado`: sugerido, agora, recusado) e `SeletorDeDia`. `campus/aula_na_sala.ts` virou `telas/AulaNaSala.tsx` (React, as mesmas peças). Dias da semana, `somarDias` e `maiuscula` foram para `shared/` |
| 6 ✅ | **Grade** + `grade.ts` | 2 / 4 / 0 / 0 | **Feita (12/12).** Pasta `telas/grade/`: ComoTrazer, Curso, EntrarSigaa, Semana, EditarAula, `leitura.ts` (do documento ou do SIGAA para a grade) e `useTurnstile.ts`. Molde `TelaDePassos`. `BotaoDeFoto` ganhou `aceita`, `camera` e `icone`; `Formulario` ganhou `id` (botão de enviar no pé da tela). A chave do fluxo agora é só `CHAVES.fluxo` |
| 7 ✅ | **Disciplina** + **Fluxo** | 3 / 0 / 0 / 0 | **Feita (12/12).** Pastas `telas/disciplina/` (o conteúdo de exemplo vem de `fonte.disciplina`) e `telas/fluxo/` (`useFluxo.ts` com os dados do RUmo). Disciplina real mostra só o que existe: nota da turma e pergunta ao Milton. Fluxograma que falha ao abrir ganhou "Tentar de novo" |
| 8 ✅ | **Sala** + **ComoChega** + `salas_livres.ts` | 4 / 3 / 0 / 0 | **Feita (12/12).** Pasta `telas/sala/`: uma página só para `sala/…` e `local/…` (nota, marcas, aulas da semana, recentes, pergunta ao Milton), mais `AulaNaSala` e `DetalheSala` do mapa. A sala de exemplo I-9 saiu. `ComoChega` foi para `telas/perfil/casa/` (`useEndereco`, `useTempos`) com a `Busca` do kit, com e sem Google. `salas_livres.ts` já estava no padrão. Corrigido: marca elogiosa aparecia com sinal de menos |
| 9 ✅ | **MiltonTela** | 2 / 1 / 0 / 0 | **Feita (12/12).** Pasta `telas/milton/`: `InicioDoMilton`, `Ouvindo`, `useParaVoceAgora` e `useVoz`. O ônibus de exemplo vem de `fonte.atalhosDoMilton`; o "notei que você almoça às 12h" inventado saiu. Classes antigas `.cartao`, `.chips`, `.campo`, `.segmentado`, `.pagina` e `.barra` não têm mais dono e foram apagadas do CSS |
| 10 ✅ | **Abertura** + **Começo** + **Pacotinho** | 18 / 0 / 4 / 3 | **Feita (12/12).** Pastas `telas/comeco/` (Comeco, um arquivo por passo, BoasVindas sobre o mapa) e `telas/pacotinho/` (Pacote, Fileira, Carta, ArtePacote, Adesivos). Todos os passos no molde `TelaDePassos`. Peças novas: `BotaoDeLoja` e `Toque` (o desenho é o botão); `Opcao desligado`. Tokens novos em `ilustracoes.css`. O tema do app virou `app/useTema.ts`, o mesmo no começo e no Perfil. O título que subia palavra por palavra e os brilhos em volta do pet saíram |
| 11 ✅ | **FolhaInicial** + **Estados** + **BarraAbas** | 11 / 1 / 0 / 0 | **Feita (12/12).** Pasta `telas/mapa/` (FolhaInicial, `dadosDaFolha.ts`, SemInternet). Nenhuma peça nova: `Aviso`, `DataHora`, `CabecalhoDeCartao`, `SeletorDeDia`, `Secao`, `Lista`. A tela `avisos` saiu: nada levava a ela e só mostrava notificações inventadas. `CartaoDeAgenda` refeito com as peças que o kit já tinha |
| 12 ✅ | **MapaExtras** | 11 / 3 / 8 / 2 | **Feita (12/12).** Tudo em `telas/mapa/`: `RecadosDoGuia`, `recomendacoes.ts`, `RotaAndando`, `FotoDaBusca`, `Topo` (tempo e menu da busca) e `DetalhePredio`. Nenhuma peça nova. O CSS próprio (`mapa.css` da pasta) só posiciona |
| 13 ✅ | **Ilha** | 9 / 0 / 0 / 3 | **Feita (12/12).** `app/ilha/` em arquivos pequenos: `Ilha`, `Regua`, `Blocos`, `usarIlha.ts`. Aulas e tempos livres são os mesmos `CartaoDeAgenda` da Sua semana; "Fui/Faltei" e lugares são `Chip`; o anel virou CSS (sem SVG). Nenhuma peça nova. As chaves de faltas foram para `CHAVES` |
| 14 ✅ | **Chat** + `dia_chat.ts` | 12 / 6 / 5 / 4 | **Feita (12/12).** Pasta `campus/chat/`: `Painel`, `Mensagens`, `ParteDaResposta`, `Texto`, `Prato`, `Dia`, `Abertura`, `consultar.ts`, `conversa.ts`. Nenhuma peça nova: `Balao`, `Cartao`, `Botao`, `Chip`, `Lista`, `AreaDeTexto`. Saíram três CSS (quase 900 linhas) e o botão flutuante, o balão e o cartão antigo do Milton, que estavam escondidos. O desenho do prato tem um CSS só (`ru/prato.css`) |
| 15 ✅ | **Casca do app**: `main.tsx`, `demo.ts`, `conta.ts`, `prototipo.ts`, `missoes_uso.ts` | 0 / 3 / 23 / 3 | **Feita (12/12).** `main.tsx` com um hook só para o mapa encoberto; as 26 chaves soltas (`CHAVE_*`) foram para `CHAVES` em `shared/armazem.ts`; `PROTOTIPO` só existe em `prototipo.ts` e na `FonteDeDados`; `Origem` no kit; filtros de busca que não faziam nada saíram do mapa; dados de exemplo sem uso apagados. O `fetch` sobrescrito já tinha saído na 2.6 |

Tamanho: cerca de meio dia por tela grande, 7 a 9 dias no total.

### Fase 4: Mapa e motor

| Passo | O que |
|---|---|
| 4.1 ✅ | `index.html`: botões, busca, destino, filtros e andares com as classes do kit e os montadores. **Feita (12/12):** controles da direita em React (`telas/mapa/Controles.tsx`, peça nova `GrupoDeBotoes`, ações em `shared/controle-mapa.ts`), no azul do mapa, zoom só no computador. Botões da ficha e da rota em `k-botao`, voltar/fechar/microfone/limpar/sair do prédio em `k-botao-icone`, tipo do lugar em `k-etiqueta`, opções da partida e "Rota sem escadas" em `k-linha` (+ `k-interruptor`), o "Calculando a rota" com o esqueleto do kit. Busca e cartão do tempo sem a borda do antigo estilo gibi (tokens `--gibi-*` saíram). Saiu o CSS de `u-btn`, `cp-back`, `u-tag`, `cp-esqueleto` e do interruptor antigo. Ficam para a 4.2 os itens montados no `navegar.ts` (`cp-item`, `u-chip`). Exceções: 1.465 → 1.338
| 4.2 ✅ | `navegar.ts` (1.566) dividido em `busca`, `detalhe`, `rota`, `gps`, `hash`, `controles`, e os painéis em React (portais) com `CartaoDeLugar`, `Lista`, `Segmentado`; os montadores de HTML saem. **Feita (12/12):** virou a pasta `mapa3d/navegar/` (folha, dados, busca, detalhe, gps, trajeto, rota, seguir, controles + `comum.ts`, `estado.ts` com o contexto `Nav` e `index.ts`), conferida linha a linha contra o original. Os dois montadores de HTML que sobravam viraram React: resultados e atalhos da busca (`ListaDoMapa.tsx`, `Linha` e `Chip`) e o passo a passo (`PassosDaRota.tsx`, `Lista variante="trilha"` e `Linha atual`, peças melhoradas). O motor publica em lojas (`shared/loja.ts`, que a ficha do prédio também passou a usar; `lista-mapa.ts`, `passos-rota.ts`). Saíram `#lista-predios` e `#compartilhar-local` (escondidos, nada os mostrava) e o CSS de `u-chip`, `cp-item`, `cp-step`. `distTexto` foi para `shared/geo.ts`. Exceções: 1.338 → 1.258
| 4.3 ✅ | `cena.ts` (1.610) nas três seções que já tem: pincel, peças, montagem. **Feita (12/12):** `mapa3d/cena/pincel.ts` (textura, tinta, toon) e `mapa3d/cena/pecas.ts` (céu, nuvens, árvores, carros, postes, luzes); a montagem (`criarMapa`, 1.305 linhas) fica no `cena.ts`, que segue na exceção de arquivo grande: é uma closure só com o estado da câmera e do WebGL, e dividir sem poder rodar o 3D aqui é arriscado demais (ver 5.2). A chave "Nomes dos prédios" agora esconde os nomes (`body.sem-rotulos`, menos o prédio em foco). `test_chao.py` e os testes de rota verdes
| 4.4 ✅ | `rotas.ts` (1.619), `construir.worker.ts` (604), `interiores.ts` (6 eventos por texto). **Feita (12/12):** tipos internos, constantes e utilidades do motor de rotas em `campus/rotas/` (`tipos.ts`, `constantes.ts`, `utilidades.ts`); o `criarMotor` (1.360 linhas, uma closure com a grade e o A*) fica no `rotas.ts`, na exceção de arquivo grande (ver 5.2); testes de rota e força bruta verdes. `construir.worker.ts` 604 → 495 (árvores a mais em `construir/arvores.ts`, tipos em `construir/comum.ts`). `interiores.ts` já não tinha evento por texto. `obstaculosNaRota`/`textoDoObstaculo` ligados: a rota calculada avisa obstáculo fotografado perto do caminho
| 4.5 ✅ | `clima.ts` (672, 9 `localStorage`), `ru/prato.ts` (747) e `ru/prato3d.ts` (795) | **Clima feito (12/12):** o painel do tempo era HTML montado em string dentro do `clima.ts`; virou `telas/mapa/PainelDoTempo.tsx` com o kit (Folha, Metricas, Secao, Cartao, Aviso, Linha + Interruptor) e reusa o `SimularTempo` dos Ajustes. O motor só publica em `shared/tempo-agora.ts`; o cartão do topo lê a mesma loja (antes lia o DOM do chip escondido). `clima.ts` 674 → 463, `localStorage` já via `armazem`. Junto: os atalhos em chip do topo (Banheiros, Lanche e copa…) saíram do app a pedido. Pratos (12/12): `ru/prato.ts` 742 → 445 (`ru/prato/base.ts` com item, sorteio e montinho; `ru/prato/comidas.ts` com cada comida) e `ru/prato3d.ts` 796 → 308 (`ru/prato3d/base.ts` com materiais e formas; `ru/prato3d/comidas.ts` com cada porção). 4.5 ✅ |
| 4.6 ✅ | `apresentacao/cenas.ts` (798), ou a apresentação sai (decisão 6) | **Feita (12/12):** a apresentação fica até a entrega (decisão 6); `cenas.ts` 798 → 552, com as peças em `cenas/comum.ts` e IA no app + RUmo em `cenas/ia.ts`. |

Tudo conferido no Chrome do Windows (o WebGL derruba o WSL; nunca print do 3D pelo WSL). Rotas: rodar os testes de rota
e de conectividade (`tests/test_chao.py`, testes de rotas) a cada passo. Tamanho: 3 a 4 dias.

### Fase 5: Fechamento

| Passo | O que |
|---|---|
| 5.1 ✅ | CSS sem uso: `app.css` (1.402), `mapa.css` (995), `campus.css`, `chat.css` devem cair para menos da metade; `u-btn`, `cp-back` e afins saem | **Feita (12/12):** `app.css` 1.402 → 403, `campus.css` 429 → 274, `chat.css` 43; `mapa.css` 995 → 570 (57%, um pouco acima da meta: o resto é usado, são os remendos datados do mapa). Achador de classe sem uso (ignora comentários) zerado; `u-btn`, `cp-back`, `cp-actions`, `capa-login` e a mira de partida saíram. |
| 5.2 ✅ | Exceções zeradas em todas as regras; arquivo de exceções vazio | **Feita (12/12):** 1.449 → 803 → **242**, e nenhuma fora de dois lugares combinados. (1) Toda medida própria do CSS do mapa e da casca do app virou token com nome em `styles/tokens/mapa.css`, com o mesmo valor (conferido desfazendo a troca). (2) As classes com nome de peça do kit saíram: eram CSS antigo sem dono (`.botao`, `.chip`, `.linha`, `.etiqueta`, `.nota-chip`…) ou o cartão do RU e o dos eventos no topo do mapa, que uma regra escondia desde 08/12 mas cujo código seguia rodando (`campus/ru_cartao.ts` e `shared/hoje-rodizio.ts` apagados). O tempo no topo é um bloco só (`.cp-tempo`). **O que sobra, de propósito:** `apresentacao.css` 240 (sai depois da entrega, decisão 6) e `arquivo-grande` em `rotas.ts` e `cena.ts`, cada um uma closure só (a grade com o A*, e a câmera com o WebGL): dividir arrisca quebrar o mapa sem ganho para quem usa. |
| 5.3 ✅ | Skills revistas: as 7 `kampi-*` descrevendo o código como está, com exemplos certo/errado tirados das telas novas | **Feita (12/12):** loja (`criarLoja`, motor publica e React desenha) e `navegar/` em `kampi-servicos` e `kampi-padrao`; `Lista trilha`, `Linha atual`, `Icone tinta`, `Aviso tom ia`, `Chip ia`, `CartaoDeAgenda` por módulo em `kampi-componentes`; cor do módulo, um azul no mapa, IA amarela, sem bordas e bordas da tela iguais em `kampi-tokens`; conferência headless e contraste em `kampi-revisao`. |
| 5.4 | Figma: página Componentes espelhando o kit (mesmos nomes e variantes); página Fundamentos com os 8 estilos de texto | **Pendente:** precisa de alguém com o Figma conectado. A fonte é a vitrine (`?tela=dev/componentes`) e os `styles/tokens/`. |
| 5.5 ✅ | Proposta de arquitetura arquivada como histórico; este plano marcado como concluído | **Feita (12/12):** `docs/historico/proposta-arquitetura-frontend.md`. |

**Contraste (12/12):** 34 → 19 avisos no `contraste_kit.mjs`. No alto contraste o campo voltou a ter borda de 3:1; ícone em destaque e passo atual da rota usam a cor de leitura da aba. O que sobra é escolha de visual: campo sem borda nos temas claro e escuro (7 avisos, 1,05:1) e o azul único do mapa, que passa no AA e não no AAA (12 avisos).

---

## 9. Como cada passo é conferido

- `cd frontend && npx tsc -b`, `node scripts/padrao_frontend.mjs`, `node scripts/grafo_imports.mjs` e `python -m pytest -q`.
- Telas: `npm run dev` (5173) + backend (`python -m uvicorn backend.main:app --port 8000`), abrir `/?tela=<rota>` no
  Chrome nos temas claro, escuro e alto contraste, conferir sem erro no console e comparar com a tela do Figma.
- Vitrine: cada componente novo ou mudado aparece em `?tela=dev/componentes` antes de entrar numa tela.
- Fase 4: mapa só no Chrome do Windows.
- Antes de cada commit: skill `kampi-revisao`. Ao tirar algo: `kampi-limpeza`.

---

## 10. Decisões pendentes

| # | Pergunta | Proposta | Bloqueia |
|---|---|---|---|
| 1 | Qual visual vence quando duas versões de uma peça brigam? | O Figma (H1 20, H2 16, corpo 15/13, legenda 12, botão 14; cartões com raio 20, cartões grandes 24, folhas 28); onde o Figma não tem a peça, a versão do Perfil | 2.1 |
| 2 | Eventos de protótipo (`Eventos.tsx`) | Fica como dados de exemplo da `FonteDeDados`, numa tela só (os 7 pares viram 1) | tela 3 |
| 3 | Painéis do mapa | Só classes do kit e montadores na fase 4.1; React no `navegar.ts` na 4.2 | fase 4 |
| 4 | Chat | O chat usa o mesmo `Cartao`/`Botao`/`Texto` do app; só o `Balao` é próprio de conversa | tela 14 |
| 5 | Assets de marca sem uso (`arco-iris.png`, `kampi-horizontal-negativo.svg`, `cena/noite|tarde.svg`) | Ficam só em `docs/marca/` (fora do build). **Feito (12/12)** | 5.1 |
| 6 | Apresentação do Grupo 09 (`/palco-g09-7q2m`) | Sai depois da entrega; até lá fica fora das travas de componente | 4.6 |

---

## 11. Pendências soltas

- ~~`tests/test_ru.py::test_chat_de_cardapio_leva_ao_prato`~~ resolvido: só falhava no fim de semana (sem RU no domingo); o teste agora fixa a data.
- **Tela 3, Eventos (12/12):** o evento do SIGAA traz os links de inscrição como linhas da ficha e mantém "Quero ir" e "Ver no mapa" no pé, iguais aos de aluno; o lembrete fictício e o "Conta como foi" do protótipo saíram.
- **Estilo (12/12), aprovado:** sem bordas no app todo (`--cartao-borda` transparente; controles mantêm borda; volta no alto contraste), divisória mais suave (`--divisor`), +1 px na escala de leitura (`--t-xs` a `--t-2xl`), título da `Linha` em 700 e `--texto-titulo-3` em 17/700, seta da `Linha` no tom da aba (`--linha-seta`), sombra da barra de abas para cima (`--sombra-barra`), engrenagem colorida `sistema/configuracoes`. As molduras antigas que ainda têm borda própria (controles fora) vão sumindo conforme cada tela é migrada.
- **Tela 2, RU (12/12):** `app/telas/Ru.tsx` virou `app/telas/ru/` (index, RuHoje, CartaoDoPrato, FilaDoRu, MontarPrato, CardapioCompleto, Entrevista, Refeicoes, useCardapio) e o domínio foi para `src/ru/perfil.ts`. Kit estendido: `Colunas` (marca, marcas, legenda, alta), `Cartao` (aoTocar, ocupado), `CabecalhoDeCartao` (destaque, no peso do Titulo 2), `Lista` (colunas=2), `Opcao` (vertical), `Expansivel` (variante link, igual ao Botão texto). `itensValidos` em `ru/prato.ts` tirou 3 cópias do filtro. Só o desenho do prato ficou em `ru/ru.css`, todo em tokens. A fila do RU agora é compacta (um título só, gráfico e aviso numa gaveta que lembra o estado) e o "Pergunte ao Milton" saiu da tela. `campus/ru_cartao.ts` (painel do mapa) fica para a fase 4.
- **Estilo, rodada 2 (12/12):** `--contorno` transparente também nos controles (caixa do Milton, chips de contorno, botões redondos, seletor), voltando só no alto contraste; `--tela-gap` 20 e `--cartao-padding` 16 (blocos separados); `--tinta-sutil` 22% no claro (limite do AAA em roxo); um `Segmentado` só no app: trilha clara (`--segmentado-fundo`), escolhida na cor cheia da aba (`--segmentado-ativo`), cantos de pílula, a variante pilula é só compacta; estrela cheia amarela (`acoes/estrela-cheia`) na nota.
- **Da tela 1 (12/12):**
  - ✅ "Nomes dos prédios": ligada na 4.3 (`interiores.css`).
  - O painel do tempo (`campus/clima.ts`) tem uma cópia em HTML do teste de hora/tempo/estação: na 4.5 ele passa a usar o `SimularTempo` e a `Faixa`.
  - O cartão do pet (`SeuPet`) ainda usa o CSS próprio em `app.css`, com valores soltos: vira peça do kit (`CartaoDoPet`) quando o Pacotinho (tela 10) for migrado, se ele mostrar o mesmo cartão.
  - `ComoChega` (`perfil/casa`) fica para a tela 8, como diz a tabela.
- ✅ `obstaculos.ts`: `obstaculosNaRota` e `textoDoObstaculo` ligados no aviso da rota (4.4).
