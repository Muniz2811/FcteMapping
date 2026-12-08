# Blueprint do produto — Milton / Campus UnB

**Versão 2 (revisada em 27/11/2026).** Substitui o "UNB — Product & Experience Blueprint" v1. Mantém a visão (AI First, Mobile First, Anime 2.5D) e ajusta o plano ao código real, ao prazo da residência e às decisões tomadas em entrevista.

---

## 1. Decisões fechadas

| Tema | Decisão |
|---|---|
| Escopo | **A UnB inteira é o "mundo"**, como num jogo: a FCTE/Gama é o primeiro campus desbloqueado e os outros aparecem no mapa, enevoados, até serem liberados. Nenhuma parte da arquitetura pode supor um campus só. |
| Contexto | Residência **de IA**, com escopo FCTE e entrega em **até 4 semanas**. Depois, o projeto continua de forma individual. |
| Critério de prioridade | **AI First e Mobile First são inegociáveis e precisam ser excelentes**, medidos pelas barras da seção 4.5. Anime 2.5D é a identidade, mas cede sempre que conflitar com eles. A comunidade existe para alimentar a IA e a experiência mobile. |
| Orçamento de IA | Até ~US$20/mês. Modelo pago barato com tool-calling e visão (escolher por eval entre Claude Haiku e Gemini Flash pago). O fallback por regras continua quando a LLM falhar. |
| Fontes dos outros grupos | **Ferramentas plugáveis**: RUmo (G04) e FCTE-Campus (G09) viram ferramentas com contrato único. Hoje apontam para as APIs deles e, depois, podem apontar para um RAG próprio sem mudar a interface. A atribuição por fonte (selo do grupo e citações `[n]`) continua visível, conforme o acordo com o mentor. |
| Mapa | **MapLibre como mundo + Three.js como campus.** O MapLibre continua com a geografia, a UnB inteira, os campi bloqueados e a georreferência. O campus desbloqueado é renderizado inteiro em Three (custom layer): terreno com relevo, prédios com volume real, vegetação orgânica, caminhos e rotas assentados no terreno. O MapLibre puro (extrusões) foi descartado como visual final porque só gera caixas de topo reto e não acompanha a altitude. |
| Comunidade | O produto vira um **hub do campus**: avaliar locais, publicar eventos e editais. |
| Login | **Opcional, com conta Google** (Supabase Auth, que já está no projeto). Sem login dá para conversar, usar o mapa e ler avaliações e eventos. Com login dá para avaliar, publicar e denunciar. |
| Moderação | **IA pré-filtra na publicação** (ofensa, dado pessoal, spam, evento implausível) e os usuários **denunciam**. A fila de revisão fica na área da equipe. |
| Personagem | **Milton anime original.** A arte v1 é **vetorial (SVG) feita em código**, com expressões montadas por partes. Assets de terceiros só com licença CC0/CC-BY registrada. Nada de personagens ou imagens da Ghibli. Pode ser trocada por arte humana depois sem mudar componentes. |
| Ferramentas internas | `/coleta`, `/planta/editar` e o monitor do Milton vão para uma **área "equipe"**, fora da navegação do aluno. Recebem só os tokens visuais novos. |
| Documentação | **Completa, como no v1**, com acréscimos (seção 7), escrita em ondas junto com as entregas. |

## 2. O que já existe (ponto de partida real)

- **Orquestrador do Milton** ([backend/assistente.py](../backend/assistente.py)): roteia entre o mapa, o G09, o RUmo e o ônibus. Divide perguntas compostas, mantém o histórico e devolve `acoes` estruturadas ("Me leva lá", "Ver no prato"). Já é o embrião das respostas visuais, mas ainda é **roteamento com LLM e regras, não tool-calling**.
- **Mapa** ([frontend/src/campus/campus.ts](../frontend/src/campus/campus.ts)): MapLibre GL com `fill-extrusion`, névoa fora do campus ([nevoa.ts](../frontend/src/campus/nevoa.ts)), sol e clima, rotas a pé num Web Worker e GPS compartilhado com o chat. Three.js só aparece no prato do RU.
- **Dados**: plantas internas auditadas (UED, UAC), malha de caminhos com andares, cardápio do RU estruturado e inventário de ambientes.
- **Infra**: FastAPI + Vite/React/TS, PWA offline, Supabase (armazenamento), Render Free e testes pytest extensos (incluindo fuzz da API e rotas).
- **Sem login** em todo o app (removido de propósito). O login novo é opcional e não pode quebrar isso.

## 3. Experiência

### 3.1 Modelo: Perguntar → Executar → Explorar

O fluxo continua como no v1. A diferença é que "Executar" passa a significar **tool-calling de verdade**: o Milton chama ferramentas, e o frontend reage a payloads tipados, nunca a texto livre.

### 3.2 Navegação mobile

| Aba | Conteúdo |
|---|---|
| **Início** | Milton protagonista: saudação contextual (hora, RU aberto, evento próximo), campo de conversa, microfone, sugestões. As respostas aparecem em cards que abrem o mapa. **O mapa não carrega no primeiro paint**, o que ganha desempenho. |
| **Mapa** | Mundo UnB com a FCTE desbloqueada. Busca, rotas, pins de eventos e avaliações. |
| **Descobrir** | Eventos, editais, locais bem avaliados, RU, serviços. |
| **Perfil** | Sem login: preferências locais (curso, semestre, favoritos), que o Milton usa como contexto. Com login: minhas avaliações, meus eventos. |

O botão do Milton fica visível em todas as abas. No desktop, a conversa fica numa coluna, o mapa na área principal e os painéis em contexto. Os componentes e tokens são os mesmos.

### 3.3 Momentos de IA da demo (os quatro entram)

1. **O Milton controla o mapa.** "Me leva ao banheiro mais perto e depois ao RU" faz o Milton chamar ferramentas que movem a câmera, traçam a rota encadeada e abrem os cards.
2. **Foto do cartaz vira evento.** O aluno fotografa um cartaz ou edital, o modelo de visão extrai título, data, hora, local e link, e um `AIActionCard` pede confirmação. O evento é publicado (com login) com pin no mapa. A pré-moderação roda antes.
3. **Resumo de avaliações.** "Como tá o RU hoje?" junta o cardápio (RUmo), as avaliações recentes e os relatos de lotação num card, com fontes separadas.
4. **Voz andando no campus.** Web Speech API (reconhecimento e síntese) como melhoria progressiva. O microfone some onde não há suporte. As respostas faladas são curtas, e o detalhe fica no card.

## 4. Arquitetura alvo

### 4.1 Milton (backend)

- **Registro de ferramentas** com schema JSON por ferramenta. Cada ferramenta declara se é **consulta** (executa direto) ou **ação** (exige confirmação e, se cria registro, login).
- Ferramentas iniciais, todas mapeadas para código existente ou novo e explícito:
  - Mapa: `buscar_locais`, `detalhes_predio`, `detalhes_ambiente`, `mostrar_no_mapa`, `calcular_rota`, `local_mais_proximo`
  - Fontes plugáveis: `consultar_rumo` (RU, disciplinas), `consultar_servicos_fcte` (G09), `planejar_onibus`
  - Comunidade: `buscar_eventos`, `buscar_editais`, `resumir_avaliacoes`, `rascunhar_evento_de_imagem`, `publicar_evento`*, `avaliar_local`*
  - (*) significa ação: confirmação mais login.
- **Resposta tipada**: `{blocos: [{fonte, texto, citacoes, componente: {tipo, dados}}], acoes_mapa: [...], confirmacoes: [...]}`. O frontend tem um componente por `tipo` (local, rota, cardápio, evento, resumo de avaliações, formulário de confirmação).
- **Fallback**: sem LLM ou com erro, o roteamento por regras atual continua respondendo consultas de mapa.
- **Eval**: 40 cenários reais com intenção, ferramenta esperada, argumentos e componente. Roda em CI e serve para escolher o modelo.

### 4.2 Mapa

- **MapLibre (mundo)**: base geográfica, a UnB inteira, rótulos de cidade e vias. Os campi bloqueados ficam com névoa e silhueta pintada e mostram "em breve".
- **Three (campus desbloqueado)**, como custom layer com a câmera compartilhada:
  - terreno com relevo a partir de DEM, com textura pintada e variação de cor;
  - prédios como malhas geradas das plantas e footprints, com telhados e chanfros, toon shading e contorno;
  - vegetação instanciada (copas orgânicas, sem cones), água estilizada, céu ilustrado;
  - rotas e marcadores **assentados no terreno**, com áreas de toque de 44–48 px.
- **Tiers de qualidade** detectados no aparelho: alto (contorno, sombra, vegetação densa), médio (sem contorno e sombra, menos instâncias) e baixo (fallback 2D/MapLibre simples). Sem WebGL, lista e cards.
- **Manifesto de campus** (`config/campi/<id>.json`): estado (bloqueado/desbloqueado), bbox, fontes de dados, assets. Desbloquear um campus é adicionar dados, não código.
- O motor de rotas (worker), o GPS, as plantas e o inventário **não mudam**. Só muda quem desenha.

### 4.3 Comunidade

- Supabase Auth (Google) e tabelas `avaliacoes`, `eventos`, `editais`, `denuncias`, com row-level security.
- Pipeline de publicação: validação, depois **moderação por LLM** (aprovado / revisar / bloqueado, com motivo), depois publicação. Conteúdo com N denúncias fica oculto até revisão.
- Editais exigem **link da fonte oficial** (sugestão para reduzir edital falso, a confirmar).
- Limite de publicações por conta e por IP. Selo "publicado por usuário" visível.
- LGPD: termo de uso no primeiro login, exclusão de conta e conteúdo, sem expor e-mail.

### 4.4 Design

- Tokens novos: paleta pintada natural, papel, tipografia arredondada legível. Substituem o azul/verde corporativo atual de [tokens.css](../frontend/src/styles/tokens.css), mantendo contraste AA.
- Componentes da seção 7 do v1, em React, com uma página de demonstração isolada (Storybook se o build permitir; senão, uma rota `/equipe/componentes`).
- O Milton em SVG tem expressões neutro, feliz, pensando, apontando, erro e ouvindo (para a voz). O registro de licenças fica em `assets/LICENSES.md`.

### 4.5 Barras de qualidade (portão de toda entrega)

Nenhuma funcionalidade é considerada pronta sem passar nas duas barras. Os valores são metas iniciais, a calibrar na semana 1 com o baseline.

**AI First: o Milton precisa acertar, agir e ser honesto**

| Métrica | Meta |
|---|---|
| Ferramenta certa com argumentos certos (eval de 40+ cenários) | ≥ 90% |
| Locais, horários ou cardápio inventados | **0** (todo dado factual vem de uma ferramenta, com fonte) |
| Pedido de ação sem confirmação explícita | **0** |
| Pergunta fora do alcance respondida com "não sei / onde achar" em vez de chute | ≥ 95% |
| Primeiro feedback visível (estado "pensando" ou primeiro token em streaming) | < 1 s |
| Resposta de consulta completa (p50 / p95) | < 3 s / < 8 s |
| Respostas que viram componente (card, rota, ação) quando cabe | ≥ 80% |
| Conversa útil com a LLM fora do ar (fallback por regras) | as consultas de mapa continuam funcionando |
| Eval roda em CI, e regressão > 3 pontos bloqueia o merge | sim |

**Mobile First: excelente num Android intermediário, andando, com 4G ruim**

Aparelho de referência: Android intermediário (classe Moto G / Galaxy A) em Chrome, largura de 360 px e 4G limitado. O iPhone é validado em seguida.

| Métrica | Meta |
|---|---|
| JS da home do Milton (sem mapa) | ≤ 150 KB gzip |
| LCP da home em 4G | < 2,5 s |
| INP (resposta ao toque) | < 200 ms |
| Mapa interativo depois do toque em "Mapa" (tier médio) | < 3 s |
| FPS do mapa com pan e zoom (tier médio / alto) | ≥ 30 / ≥ 50 |
| Memória da aba com o campus Three carregado | < 300 MB |
| Geometria + texturas do campus FCTE | ≤ 3 MB comprimidos (malhas compactadas, texturas KTX2, árvores instanciadas) |
| Alvos de toque | ≥ 44 px, ações principais ao alcance do polegar (metade inferior) |
| Tarefa "onde fica X e como chego" | ≤ 2 toques depois da pergunta, sem digitação se houver voz |
| Teclado aberto | nunca cobre o campo nem a última resposta |
| Offline | mapa e últimas respostas abrem, com estado de conexão claro |
| Contraste e movimento reduzido | WCAG 2.2 AA, `prefers-reduced-motion` desliga animações e efeitos |

**Regra do mapa**: o Three só fica ligado por padrão num tier se bater as metas de FPS, memória e carregamento acima. Se não bater, o tier cai, e o visual nunca degrada a navegação.

## 5. Plano de 4 semanas (residência)

O escopo total não cabe em 4 semanas com qualidade. Como a residência é de IA, o corte protege a IA e deixa o visual do mapa como prova de conceito.

| Semana | Entregas |
|---|---|
| **1. Base** | Auditoria (Fase 0, sem código). `AGENTS.md`. Docs onda 1 (Charter, Brief, Princípios, AI-First, Tool Contracts, Current/Target Architecture, Design Tokens). **Eval de 40 cenários com baseline do Milton atual.** **Baseline mobile no aparelho de referência** (LCP, INP, FPS, memória). Escolha do modelo pago. Barras da seção 4.5 calibradas e ligadas no CI. |
| **2. Milton age** | Registro de ferramentas e resposta tipada. Ferramentas de mapa (câmera, rota encadeada, mais próximo). Home mobile do Milton. Componentes base e cards de resposta. Milton SVG com expressões. |
| **3. Comunidade + IA** | Login Google opcional. Avaliações e eventos com pins no mapa. Moderação por LLM e denúncia. **Cartaz → evento.** **Resumo de avaliações.** Área equipe. Docs onda 2. |
| **4. Polimento + demo** | **Voz.** Novos tokens em todas as telas do aluno. **Prova de conceito Three**: terreno com relevo + UAC/pátio estilizados atrás de flag, com medição de FPS no celular. Testes mobile, de acessibilidade e eval final (comparado com o baseline). Roteiro da demo. Docs onda 3. |

**Critério de corte**: se uma semana atrasar, a prova de conceito Three é o primeiro item a encolher (fica só o terreno). Os quatro momentos de IA e a eval não são cortados.

## 6. Depois da residência (trilha individual)

1. Campus FCTE completo em Three, com os três tiers.
2. RAG próprio substituindo ou complementando as ferramentas G04/G09 (mesmo contrato).
3. Desbloqueio do segundo campus via manifesto.
4. Arte humana do Milton e das ilustrações, se houver artista.
5. Refinamento do desktop e notificações de eventos.

## 7. Documentação

Mantém a árvore `docs/` do v1 inteira, com estes acréscimos:

- `docs/community/COMMUNITY-AND-UGC.md`: avaliações, eventos, editais, regras.
- `docs/community/MODERATION.md`: prompt de moderação, categorias, fila, denúncias.
- `docs/community/PRIVACY-LGPD.md`: dados coletados, guarda, exclusão.
- `docs/map/CAMPUS-UNLOCK-MODEL.md`: manifesto de campus, mundo vs. campus desbloqueado.
- `docs/map/MAPLIBRE-THREE-HYBRID.md`: câmera compartilhada, tiers, fallback.
- `docs/design/ASSET-LICENSES.md`: origem e licença de cada asset.
- `docs/ai/MODEL-SELECTION.md`: resultado da eval por modelo, custo por mês.

Correções no texto do v1:

- "Three.js" como motor do mapa passa a ser "MapLibre (mundo) + Three (campus)".
- "UnB" passa a "UnB como mundo, FCTE desbloqueada".
- Os nomes de ferramentas da seção 9 passam a ser os da seção 4.1 deste documento.
- `create_complaint` foi removida: sem fluxo oficial de ouvidoria por trás, seria uma funcionalidade fictícia (regra 4 do `AGENTS.md`).

## 8. Riscos

| Risco | Mitigação |
|---|---|
| 4 semanas para tudo | Corte definido na seção 5. A IA é protegida. |
| Qualquer conta Google pode publicar | Pré-moderação por IA, limite de publicações, denúncia com ocultação automática, selo de origem. |
| Render Free (cold start) na demo | Ping já existe. Aquecer antes da demo. |
| Web Speech com suporte irregular | Melhoria progressiva. Testar no aparelho da demo. |
| Desempenho do Three no celular | Tiers, a flag e a medição de FPS antes de ligar por padrão. |
| APIs G04/G09 fora do ar depois da residência | Ferramentas plugáveis. O card mostra "fonte indisponível" sem derrubar o resto. |
| Arte vetorial aquém do "Ghibli" | O style guide define o traço possível em vetor. A troca por arte humana fica prevista. |
