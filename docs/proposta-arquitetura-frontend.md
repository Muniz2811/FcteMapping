# Proposta: padrão, reuso e limpeza do frontend do Kampi

Análise feita em 12/12/2026 sobre `main` (`faf51d5`). Escopo: `frontend/` (42 mil linhas, 6 páginas HTML,
22 arquivos CSS, 24 telas React) e o que nele aponta para fora (testes, scripts).
Este documento é o **histórico** (diagnóstico e motivos). O plano vivo, com o que já foi feito e tudo o que falta,
é o [plano do frontend](plano-frontend.md).

---

## 1. Diagnóstico em números

| O que medi | Resultado | Por que importa |
|---|---|---|
| Arquivos de código que nenhuma página carrega | 5 (≈141 kB), sendo `campus/campus.ts` 2.428 linhas | Peso morto que ainda é lido, testado e "mantido" |
| Cores hex escritas direto no CSS (fora de `tokens.css`) | **341 cores distintas** (`app.css` sozinho tem 171 usos) | Cada tela tem sua paleta; o tema escuro não pega nelas |
| `font-size` com número solto x com token | ~190 literais x 101 com `var()`; 17 tamanhos diferentes (8, 10.5, 11, 11.5, 12, 12.5, 13, 14, 14.5…) | A "escala única" do `tokens.css` não é seguida |
| `border-radius` com número solto x com token | ~370 literais x 80 com token | Cartões de cada tela arredondam diferente |
| Sistemas de token em paralelo | 2 de espaço (`--espaco-*` e `--e-*`), 2 de raio (`--raio-*` e `--r-*`), 2 sombras iguais (`--sombra-flutuante` = `--sombra-2`), ~30 aliases antigos (`--azul-700`, `--tinta`, `--superficie`…) | Ninguém sabe qual usar; cada tela escolheu um |
| Tokens de texto x classes de texto | `--t-*` (12/14/15/16/18/22) não batem com `.t-h1/.t-h2/...` (24/18/16/15/13/12), que escrevem px direto | A escala existe em dois lugares e diverge |
| Componentes da biblioteca `ui/componentes.tsx` | 20 componentes; **`Topo`, `Linha`, `CardResposta` com 0 usos**; `DicaMilton`, `Opcao`, `Interruptor`, `Contador`, `Estrelas` com 1 uso | Existe kit, mas as telas não usam |
| Cabeçalho de tela escrito à mão | `<header className="topo">` repetido em 13 telas, mais 7 cabeçalhos próprios (`esc-topo`, `disc-cab`, `fluxo-topo`, `pacotinho-cab`, `sala-cab`, `ag-nav`, `ru-nota-topo`) | É o principal motivo de "cada tela é de um jeito" |
| Título de tela | 6 classes diferentes (`t-h1`, `titulo-perfil`, `esc-titulo`, `fluxo-titulo`, `equipe-titulo`, `ag-titulo`…) + `.t-h1.grande` que muda o tamanho | Mesmo papel, visual diferente |
| `<button>` cru x `<Botao>` | `AgendaDia` 12 x 0, `chat.tsx` 12 x 0, `Ilha` 9 x 0, `MapaExtras` 13 x 10, `Perfil` 9 x 3 | Botões com estilos e alvos de toque diferentes |
| Classes CSS sem uso aparente | ~240 de ~1.900 (`app.css` 73, `mapa.css` 57, `campus.css` 26, `chat.css` 20) | Lixo que pesa no `campus.css` (≈40 kB) e confunde |
| Funções utilitárias copiadas | `semAcento` em 7 arquivos, `hora` em 7, `hhmm` em 4, `metros` em 4, `esc` em 5, `minDoDia` 3, `diaDaSemana` 3, `nomeAndar` 4 | Bug corrigido num lugar continua nos outros |
| Comunicação entre módulos | 22 tipos de `CustomEvent` com nome em string, 5 globais em `window` (`milton`, `configFcte`, `climaFcte`, `modoLeveFcte`, e `window.fetch` sobrescrito no `demo.ts`) | Acoplamento invisível; o TypeScript não ajuda |
| `localStorage` direto | 15 arquivos acessam sem passar pelo `armazem.ts`, que já existe pra isso | Chaves espalhadas, try/catch repetido |
| Mistura React x DOM imperativo | `navegar.ts` (1.567 linhas, 71 funções, 11 `innerHTML`) monta painéis do `index.html` à mão; `MapaExtras.tsx` faz 9 `getElementById` dentro de React | Duas formas de fazer UI convivendo |

---

## 2. Lixo para remover (fase 0, risco baixo)

Achado com um grafo de imports a partir das 6 entradas do `vite.config.ts` + service worker, e com busca de
referências por nome.

### 2.1 Código que não carrega em lugar nenhum
| Arquivo | Tamanho | Observação |
|---|---|---|
| `src/campus/campus.ts` | 2.428 linhas / 130 kB | Motor 2D MapLibre, retirado em 10/12 (o próprio `motor-mapa.ts` diz isso) |
| `src/campus/nevoa.ts` | 9 kB | Só o `campus.ts` usava |
| `src/shared/detalhe-destino.ts` | 1 kB | Só o `campus.ts` usava |
| `src/shared/motor-mapa.ts` | constante `'three'` que ninguém importa | |
| `src/pets/estudio.ts` + `frontend/novomascotes.html` | página de bancada, fora do build | Mover para `prototipos/` ou apagar |
| `frontend/prototipos/` (`folha-mapa.html` + 2 PNGs) | rascunho antigo | Apagar ou mover para `docs/` |

Antes de apagar `campus.ts`: `tests/test_rotavista.py:176` e `tests/test_clima.py:213` leem o **texto** desse arquivo.
Esses dois asserts precisam passar a olhar `mapa3d/navegar.ts` (ou sair, se a garantia já não faz sentido).

### 2.2 Exports sem nenhum uso
`alturaNoLngLat`, `relevarInstancias`, `relevarPosicoes`, `temRelevo` (relevo.ts) · `areaAnel` (geoplanta.ts) ·
`dicaDoPredio` (destino.ts) · `contarAcao` (missoes_uso.ts) · `COR_MILTON` (milton.ts) · `ehAndroid` (instalar.ts) ·
`GRADE_QUINTA`, `SALA_EXEMPLO` (dados.ts) · `horaDe` (grade.ts) · `horaDeVolta` (casa.ts) · `movimentoDaSala` (movimento.ts) ·
`LOGO`, `ADESIVOS` (Carregando.tsx) · componentes `Topo`, `Linha`, `CardResposta` (estes três **não** apagar: viram a base da fase 2).

### 2.3 Assets sem uso
- `public/assets/comida/`: `cup-saucer`, `lemon-half`, `loaf`, `loaf-round`, `pancakes`, `sausage-half`, `waffle` (.glb) não aparecem no mapa de pratos do `comida3d.ts`.
- `public/assets/marca/adesivos/arco-iris.png`, `marca/kampi-horizontal-negativo.svg`, `src/ui/figma/cena/{noite,tarde}.svg`: sem referência no código (confirmar com você se ficam para o Figma/marca).

### 2.4 CSS morto
~240 classes sem uso no código vivo. Lista por arquivo gerada pela análise; o grosso está em `app.css`, `mapa.css`,
`campus.css` (regras da UI do motor 2D) e `chat.css`. Remoção feita arquivo por arquivo, conferindo cada tela por `?tela=`,
porque algumas classes são montadas por string (`cartao--${tipo}`) e escapam da busca.

---

## 3. Tokens: uma fonte só, em três camadas

Hoje `tokens.css` mistura o Figma, a paleta antiga e aliases de compatibilidade. Proposta:

```
styles/tokens/
  primitivos.css   cores cruas (--ipe-300, --terracota-500…), escala de espaço 4/8/12/16/20/24/32,
                   raios 10/16/20/28/pill, sombras 1/2/3, duração, curvas
  semanticos.css   o que a tela usa: --cor-fundo-*, --cor-texto-*, --cor-borda-*, --cor-acao-*,
                   --cor-status-*, tipografia por papel (--texto-titulo-pagina, --texto-corpo…)
                   + bloco [data-theme=dark] que troca SÓ esta camada
  componentes.css  decisões de componente: --cartao-raio, --cartao-padding, --topo-altura,
                   --botao-altura, --chip-raio…
```

Regras:
1. **Tela e componente só usam tokens semânticos ou de componente.** Nunca primitivo, nunca hex.
2. **Um nome por coisa.** Fica `--e-*`, `--r-*`, `--sombra-*` (curtos, já os mais usados); somem `--espaco-*`, `--raio-*`, `--sombra-flutuante`.
3. **Aliases antigos saem** (`--azul-*`, `--verde-*`, `--tinta`, `--superficie`, `--linha`…): troca automática (sed) para o semântico equivalente, depois apagar.
4. **Tipografia em um lugar.** Tokens de papel (`--texto-pagina: 600 24px/30px var(--fonte-titulo)` etc.) e as classes `.t-*` passam a ler deles. Os 17 tamanhos viram os 8 da escala já combinada no comentário do `tokens.css` (24, 18, 16, 15, 14, 13, 12 + campo 16). `.t-h1.grande` sai.
5. **Cores das ilustrações 3D** (`prato.ts` com 448 hex, `prato3d.ts`, `chao3d.ts`, `cena.ts`…) vão para um `paleta3d.ts` que lê os primitivos — não é CSS, mas é a mesma paleta.
6. **Trava no CI**: um teste (no estilo dos que já existem em `tests/test_frontend.py`) que falha se aparecer hex, `font-size: Npx` ou `border-radius: Npx` fora de `styles/tokens/`. Começa com uma lista de exceções que só pode diminuir.
7. Sincronizar com as variáveis do arquivo Figma "Milton · Design System" (mesmos nomes dos dois lados).

---

## 4. Componentes: toda tela é montada com as mesmas peças

### 4.1 Kit proposto (`src/ui/`)
Cada componente com seu `.css` ao lado (`ui/Topo/Topo.tsx` + `Topo.css`), lendo só tokens.

| Camada | Componentes | Hoje |
|---|---|---|
| Layout | `Tela` (fundo, rolagem, área segura, cor da aba), `Topo` (voltar, título, subtítulo, ação à direita), `Secao` (rótulo + conteúdo), `Pilha`/`Grade` (espaçamento por token) | `pagina`, `pagina--perfil`, `pagina--folha`, `fluxo`, `esc`, `ag`, `fi`… cada um com padding próprio |
| Superfície | `Cartao` (variantes: padrão, grande, destaque, IA), `Folha` (já existe), `Balao` (Milton) | `cartao`, `nota-card`, `milton-cartao`, `avaliacao-cartao`, `ilha-cartao`, `cardapio-item`… |
| Lista | `Lista` + `Linha` (ícone, título, texto, direita, toque) | `grupo-lista` do Perfil, listas do RU, eventos e agenda, cada uma à mão |
| Ação | `Botao` (primário, secundário, fantasma, perigo; tamanhos), `BotaoRedondo`, `Chip`/`Chips`, `Segmentado`, `Interruptor` | `segmentado` e `chips` existem só como classe CSS |
| Texto | `Titulo` (página/seção/cartão), `Texto` (corpo/apoio/legenda/rótulo) | 6 classes de título |
| Estado | `Vazio`, `Erro`, `Carregando`, `Esqueleto` | `Estados.tsx` + soluções por tela |
| Dado | `Etiqueta`, `Estrelas`, `Rostos`, `Progresso`, `Contador` | já existem |

### 4.2 O que muda em cada tela
- As 13 telas com `<header className="topo">` e as 7 com cabeçalho próprio passam a usar `<Topo>`.
- `AgendaDia`, `chat.tsx`, `Ilha.tsx`, `FolhaInicial`, `Estados` trocam `<button>` cru por `Botao`/`BotaoRedondo`/`Chip`.
- Telas grandes viram composição de seções com arquivo próprio:
  - `Perfil.tsx` (561 linhas, 27 imports) → `perfil/PerfilInicio`, `perfil/SeusDados`, `perfil/Contribuicoes`, `perfil/Missoes`, `perfil/Demonstracao`.
  - `Ru.tsx` (655) → `ru/Cardapio`, `ru/MontarPrato`, `ru/Entrevista`, com os dados em `ru/useCardapio.ts`.
  - `MapaExtras.tsx` (630) → `mapa/ProximaAula`, `mapa/RecadosMilton`, `mapa/DetalheSala`, `mapa/RotaEmAndamento`, `mapa/CameraBusca`, `mapa/LinhaDoDia`.
- O CSS de cada tela cai para só o que é **realmente** dela (layout específico). Meta: `app.css` (1.473 linhas) e `mapa.css` (1.073) encolherem para menos da metade.

### 4.3 Vitrine
Uma tela `?tela=dev/componentes` (só com `?prototipo=1`) que mostra todos os componentes nos dois temas. Serve para
conferir no Chrome sem WebGL e comparar com o Figma.

---

## 5. Arquitetura (SOLID aplicado ao que existe)

### S — Responsabilidade única
| Arquivo | Hoje faz | Proposta |
|---|---|---|
| `mapa3d/navegar.ts` (1.567 linhas, 24 imports) | busca, lista, detalhe do prédio/sala, rota, GPS, botões laterais, hash da URL, tema, movimento das aulas | `navegar/busca.ts`, `navegar/detalhe.ts`, `navegar/rota.ts`, `navegar/gps.ts`, `navegar/hash.ts`, `navegar/controles.ts`, e um `navegar/index.ts` que só liga as peças |
| `mapa3d/cena.ts` (1.610) | pincel, peças, montagem do mapa | já tem as três seções marcadas: virar 3 arquivos |
| `campus/chat.tsx` (887) | estado, formatação de texto, mensagens, carregamento, envio, painel, Milton animado, abrir/fechar | `chat/estado.ts`, `chat/markdown.tsx`, `chat/Mensagem.tsx`, `chat/api.ts`, `chat/Painel.tsx` |
| `coleta/app.ts` (1.468) | página de coleta inteira | separar formulário, mapa Leaflet e sincronização (o `sync.ts` já existe) |

### O — Aberto para extensão
- **Registro de telas**: hoje adicionar tela mexe em `navegacao.ts`, `main.tsx` e `preguica.ts`. Proposta: cada tela exporta `{rota, aba, carregar: () => import(...)}` e um único `telas.ts` lista; o roteador não muda.
- **Dados de protótipo**: `demo.ts` sobrescreve `window.fetch` e há `if (PROTOTIPO)` em 9 arquivos. Proposta: interface `FonteDeDados` (grade, eventos, avaliações…) com duas implementações (`real` e `exemplo`), escolhida uma vez no início. Tela não sabe qual está usando.

### L — Substituição
- Os dois "motores" de mapa acabaram; a abstração (`motor-mapa.ts`) sai. Se um dia voltar a haver dois, eles implementam a mesma interface `Mapa` (focar, mostrar rota, trocar andar) que `navegar` usa.

### I — Interfaces enxutas
- `shared/` hoje é um saco de tudo (21 arquivos). Separar por assunto: `shared/texto.ts` (`semAcento`, `esc`, `nomeCurto`), `shared/tempo.ts` (`hhmm`, `hora`, `minDoDia`, `diaDaSemana`), `shared/geo.ts` (`metros`, `rad`), `shared/andares.ts` (`nomeAndar`). As 35 cópias listadas na seção 1 passam a importar daqui.
- Constantes de lugar (o centro do RU está em `gatilhos.ts` e `ruEspera.ts`) num `shared/lugares.ts`.
- Props dos componentes com tipos nomeados e exportados (`BotaoProps` já faz; os outros têm o tipo inline na assinatura).

### D — Depender de abstrações
- **API**: `shared/api.ts` com funções tipadas (`api.cardapio()`, `api.turmas()`…) e tratamento de erro único; nenhum `fetch(` em tela (hoje são ~20 arquivos).
- **Armazenamento**: `armazem.ts` já é a abstração certa; os 15 arquivos que tocam `localStorage` direto passam a usá-lo, e todas as chaves ficam no `CHAVES` que ele já tem.
- **Eventos**: um `shared/eventos.ts` tipado (`emitir('mapa-foco', {predio})` / `ouvir(...)`) com o mapa de nomes → payload. Troca as 22 strings soltas. Os globais em `window` (`milton`, `configFcte`, `climaFcte`, `modoLeveFcte`) viram exports de módulo ou eventos.

---

## 6. Skills: para tudo que for criado depois seguir a mesma linha

Hoje o projeto não tem `CLAUDE.md` nem `.claude/` — nada diz a quem escreve código novo (pessoa ou Claude) qual é o padrão.
Por isso cada tela saiu de um jeito. A proposta é guardar o padrão em **skills do projeto** (`.claude/skills/`, versionadas no git),
e ter **travas automáticas** que reprovam o que fugir delas. Skill sem trava vira sugestão; trava sem skill vira erro sem explicação.

### 6.1 As skills
| Skill | Quando é usada | O que ela manda fazer |
|---|---|---|
| `kampi-padrao` (a principal) | Qualquer mudança no `frontend/` | Os princípios SOLID e de reuso deste documento em forma de regra curta; **procurar antes de criar** (em `ui/`, `shared/`, `styles/tokens/`); limite de ~300 linhas por componente e ~600 por módulo; onde cada coisa mora; aponta para as outras skills |
| `kampi-tokens` | Escrever ou mudar CSS, cor, tamanho, espaço, sombra, tema | Só token semântico ou de componente; nunca hex/px solto; como criar um token novo (primitivo → semântico, claro **e** escuro, mesmo nome no Figma); tabela "quero X → use `--Y`" |
| `kampi-componentes` | Criar ou mudar algo em `src/ui/` | Pasta `ui/Nome/Nome.tsx` + `Nome.css`; props com tipo exportado; variantes por prop, não por classe nova; acessibilidade (alvo 44px, `aria-label`, foco); adicionar na vitrine `dev/componentes`; quando estender um componente em vez de criar outro |
| `kampi-nova-tela` | Criar tela ou seção nova | Receita passo a passo: registrar em `telas.ts`, montar com `Tela` + `Topo` + `Secao` + componentes do kit, dados por `FonteDeDados`/`api.ts`, preferências por `armazem.ts`, avisos por `eventos.ts`, CSS só de layout próprio, conferir no Chrome por `?tela=` nos dois temas |
| `kampi-servicos` | Chamar backend, guardar dado, falar entre módulos | `api.ts` (nunca `fetch` em tela), `armazem.ts` (nunca `localStorage` direto), `eventos.ts` tipado (nunca `CustomEvent` com string nem `window.algo`), utilitários de `shared/texto|tempo|geo` |
| `kampi-revisao` | Antes de cada commit | Roda a checagem (6.2), lista o que fugiu do padrão com arquivo:linha e corrige; confere que nada novo ficou órfão |
| `kampi-limpeza` | Ao remover ou trocar uma funcionalidade | Rodar o grafo de imports, apagar o que ficou sem uso (código, CSS, assets, testes que liam o arquivo), não deixar "código desligado" no repositório |

Cada skill tem exemplos **do próprio Kampi** (um "certo" e um "errado" tirados das telas reais), porque é isso que faz a regra pegar.
Um `CLAUDE.md` curto na raiz só aponta para elas e para este documento.

### 6.2 As travas que sustentam as skills
| Trava | Onde roda | Reprova |
|---|---|---|
| `scripts/padrao_frontend.mjs` | `kampi-revisao`, CI e um hook do Claude Code ao editar `.css/.tsx/.ts` | hex, `font-size`/`border-radius`/`padding` com px fora de `styles/tokens/`; `<button>` cru em `app/`; `fetch(` fora de `api.ts`; `localStorage` fora de `armazem.ts`; `new CustomEvent('` fora de `eventos.ts`; `window.x =`; arquivo acima do limite |
| `scripts/grafo_imports.mjs` (o que usei nesta análise, versionado) | CI e `kampi-limpeza` | arquivo que nenhuma página carrega, export sem uso |
| `tests/test_padrao_frontend.py` | `pytest` (já roda no CI) | chama os dois scripts; tem uma lista de exceções que **só pode diminuir** — assim dá para ligar a trava já na fase 0 sem quebrar tudo, e cada fase vai zerando a lista |

---

## 7. Ordem de execução

Cada fase é um conjunto de commits na `main`, com `npm run typecheck`, `pytest` e as telas conferidas pelo Chrome
(`?tela=...`) antes de seguir. Nada muda de visual nas fases 0 e 1 de propósito; a fase 2 é onde o app fica uniforme.

As skills entram **antes** da refatoração: a fase 0 já deixa as regras e as travas no lugar (com a lista de exceções
cheia), e cada fase seguinte termina atualizando a skill do seu assunto com o padrão que acabou de ficar pronto e
zerando a parte dela na lista de exceções. Assim, qualquer coisa criada no meio do caminho já nasce no padrão.

| Fase | O que | Skill que fecha a fase | Tamanho | Risco |
|---|---|---|---|---|
| **0. Base e limpeza** | `CLAUDE.md`, `kampi-padrao`, `kampi-revisao`, `kampi-limpeza`; `scripts/padrao_frontend.mjs`, `scripts/grafo_imports.mjs` e `tests/test_padrao_frontend.py` com a lista de exceções de hoje; depois a seção 2 inteira (apagar `campus.ts`, `nevoa.ts`, `detalhe-destino.ts`, `motor-mapa.ts`, bancada de mascotes, protótipos, exports e glb sem uso; ajustar os 2 testes; CSS morto) | `kampi-limpeza` | ~1–2 dias | Baixo |
| **1. Tokens** | Três camadas, um nome por coisa, aliases trocados por sed, escala de texto única, `paleta3d.ts`; zerar exceções de hex/px | `kampi-tokens` | 1–2 dias | Médio (conferir tema claro e escuro) |
| **2. Kit de componentes** | Completar `ui/` (seção 4.1), vitrine `dev/componentes`, migrar tela por tela: Perfil → RU → Eventos → Avaliações → Agenda → demais; zerar exceções de `<button>` cru | `kampi-componentes`, `kampi-nova-tela` | 3–5 dias | Médio |
| **3. Utilitários e serviços** | `shared/texto|tempo|geo`, `api.ts`, `armazem` em todo lugar, `eventos.ts` tipado, `FonteDeDados` no lugar do `window.fetch`; zerar exceções de `fetch`/`localStorage`/`CustomEvent`/`window` | `kampi-servicos` | 2–3 dias | Médio |
| **4. Quebrar os gigantes** | `navegar.ts`, `cena.ts`, `chat.tsx`, `coleta/app.ts` e as telas grandes da 4.2; zerar exceções de tamanho de arquivo | `kampi-padrao` (limites finais) | 3–4 dias | Médio/alto (mapa 3D: conferir no Chrome do Windows, nunca print de WebGL no WSL) |

Critério de pronto do conjunto:
- lista de exceções do `test_padrao_frontend.py` vazia, e as 7 skills descrevendo o código como ele está;
- zero hex / px de fonte / px de raio fora dos tokens (teste do CI verde, lista de exceções vazia);
- toda tela abre com `Tela` + `Topo` e usa só componentes do kit para botões, cartões, listas e estados;
- nenhum arquivo de `src/` acima de ~600 linhas, exceto dados gerados;
- grafo de imports sem arquivo órfão e sem export sem uso.

## 8. Pontos para você decidir
1. Os assets de marca sem uso no código (`arco-iris.png`, `kampi-horizontal-negativo.svg`, `cena/noite|tarde.svg`) ficam guardados para o Figma ou saem?
2. A página `/coleta` e a `/planta` (ferramentas internas) entram no padrão novo ou ficam como estão, só com os tokens?
3. A apresentação do Grupo 09 (`/palco-g09-7q2m`) ainda é usada ou pode sair depois da entrega?
