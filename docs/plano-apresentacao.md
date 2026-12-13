# Plano: apresentação do Grupo 04 atualizada (13/12/2026)

A apresentação (`/apresentacao.html`, código em `frontend/src/apresentacao/`) foi feita em 10–11/12, antes de o app
ganhar o kit, a marca Kampi, o Milton novo e o mapa 2.5D. Este plano a refaz para o estado de hoje.

## 1. Decisões

1. **Só o Grupo 04.** Sai todo o capítulo "Grupo 09, RAG do campus" (21 slides) e o selo `g09`. A apresentação
   explica o app, **a API do RUmo** e **o RAG do RUmo**.
2. **Grupo 09 vira crédito.** Uma frase, no slide de arquitetura (e repetida no "Obrigado"): *"O Grupo 09 cedeu a
   API do RAG do campus, que o Milton usa para perguntas sobre serviços da UnB e da FCTE."* Nenhum número,
   modelo, custo ou métrica deles.
3. **Visual do app de hoje.** Cartões, selos, títulos e cores saem do kit e dos tokens (`kampi-tokens`): cor do
   módulo, um azul no mapa (`--acao-mapa`), IA em amarelo, sem bordas, mesmas margens. A paleta pastel "do Coleta"
   (`COR` em `palco.ts`) sai.
4. **3D igual ao mapa: anime 2.5D.** Material toon em faixas, contorno marrom, céu em degradê com nuvens, chão com
   pinceladas e árvores de copa redonda: as peças que já existem em `mapa3d/cena/pincel.ts`, `mapa3d/cena/pecas.ts`
   e `mapa3d/contorno.ts`. Sai o `MeshStandardMaterial` com bisel, o chão creme com pontinhos e a névoa creme.
5. **A demonstração mostra o app de hoje:** Milton com respostas em componentes, "De onde veio", Sua semana,
   rota 3D pela escada, RU e eventos.

## 2. Roteiro novo

| Cap. | Slides | Conteúdo |
|---|---|---|
| Capa | 1 | Kampi · Grupo 04 (sai "Grupos 09 e 04" do topo, do `<title>` e da capa) |
| 1. Problema e proposta | 2 | A vida no campus espalhada; um app e um guia. "Dois RAGs" vira "o RUmo responde RU e curso" |
| 2. O app hoje | 3–4 | Mapa 2.5D com rota até a sala; Sua semana; RU; eventos; Milton com respostas em componentes |
| 3. IA no app | 3 | Conversa, visão e cuidado, com a contagem de funções refeita; entra o "De onde veio" (toque longo em qualquer conteúdo de IA) e o LLM principal que redige preso às fontes |
| 4. Arquitetura do app | 2 | App → backend → API do RUmo; crédito ao Grupo 09 pela API do RAG do campus; "Quem responde o quê" sem a coluna do Grupo 09 por extenso |
| 5. Demonstração | 1 (tour) | Tour revisado (seção 4) |
| 6. RUmo: problema e metas | 3 | O que comer e o que cursar; por que LLM com RAG; critério de sucesso |
| 7. API e RAG do RUmo | 6–7 | API (rotas `/perguntar`, `/saude`, trace), orquestrador e agentes, ferramentas, busca híbrida, modelos, decisões |
| 8. Produção | 3 | Deploy e containers; CI/CD e custos; logs, drift e atualização |
| 9. Resultados | 3 | Recuperação (32 perguntas-ouro); resultados × metas; erros e limitações |
| Fim | 1 | Obrigado! Grupo 04, com o agradecimento ao Grupo 09 |

Cerca de 30 slides, contra 48 hoje. As estações 3D seguem as mesmas ideias (campus, papéis espalhados, órbita da
IA, camadas da arquitetura, celular, RUmo), redesenhadas no estilo 2.5D. Saem as estações só do Grupo 09
(`cenaProducao`, `cenaMonitoramento` e `cenaResultados` hoje desenham VM Azure B2als, Databricks do G09 e o
experimento do reranker); o que servir ao RUmo é reaproveitado, o resto é apagado (`kampi-limpeza`).

`docs/apresentacao-falas-grupo04.md` é refeito junto: sai o aviso "pule o capítulo Grupo 09" e as falas seguem os
slides novos.

## 3. Visual

- **Palco (`palco.ts`):** fundo vira o céu do mapa (`ceu()` e `nuvens()`), luz de fim de tarde do mapa, chão
  com o pincel; `COR` passa a ler os tokens (`--aba-*`, `--acao-*`, `--cor-ia-*`) em vez de hexadecimais soltos.
- **Peças (`cenas/comum.ts`):** `bloco`, `no`, `base` e `esteira` com `toon()` e `contornar()`; cantos retos
  (blocos como o mapa, sem bisel).
- **Capa:** o campus de verdade, com a mesma geometria do mapa (saída do `construir.worker.ts`) em vez dos
  prédios pastel extrudados do geojson. Prédios subindo do chão, como na entrada do app.
- **Interface por cima:** `ap-cartao`, selos, contador, capítulos e setas com as peças do kit; tema claro e escuro.
  O CSS da apresentação deixa as 240 exceções da trava (`padrao_frontend.excecoes.json` só diminui).

## 4. Bugs de visualização encontrados (Chrome, 1440×900)

| # | Onde | O que acontece |
|---|---|---|
| 1 | Navegação | Mudar o `#n` da URL não troca de slide; só vale ao abrir a página |
| 2 | "A vida no campus está espalhada" | Etiquetas dos papéis se sobrepõem e caem em cima do boneco ("RU", "DASU" no corpo dele); papéis passam rente à câmera |
| 3 | "Conversa" (IA) | Os blocos cobrem as etiquetas; um bloco sai pela borda direita, por baixo das setas ← → |
| 4 | "Arquitetura geral" | Etiquetas de App Kampi, Supabase e Backend se atropelam; a camada do Grupo 09 cobre a do Grupo 04 |
| 5 | "Por dentro do RAG/RUmo" | "Databricks" cortado na borda; etiquetas da outra camada aparecem por cima |
| 6 | Demonstração | O celular mostra o app no tema escuro, num palco claro |
| 7 | Demonstração | O entalhe do celular cobre o campo "Pergunte algo ao Milton" e o título do chat |
| 8 | Demonstração, passo 1 | O holofote marca o chip do tempo, não o cartão do dia (`#hoje-cartao` mudou de lugar) |
| 9 | Demonstração | O contador de cima fica parado em "12/48" durante os 18 passos |
| 10 | Tour | Seletores que não existem mais (`#d-fechar`, `.cp-sheet-fechar`, `#fechar-assistente`, `.lista-opcoes`): os passos de foto e cartaz são pulados em silêncio |

Sem erros no console.

## 5. Ordem de trabalho (cada etapa visível no Chrome antes da próxima)

1. **Roteiro:** `roteiro.ts` com o roteiro novo, sem o Grupo 09; topo, título e capa só do Grupo 04.
2. **Palco 2.5D:** céu, luz, chão, toon e contorno vindos do mapa; `COR` dos tokens.
3. **Capa:** campus com a geometria do mapa.
4. **Estações:** refazer as que ficam no estilo novo, com etiquetas que não se sobrepõem (bugs 2–5); apagar as do
   Grupo 09.
5. **Demonstração:** tour com os seletores de hoje e os passos novos (Milton em componentes, "De onde veio", Sua
   semana, rota pela escada); iframe no tema da apresentação; tela do celular abaixo do entalhe; contador do tour
   (bugs 6–10).
6. **Navegação:** `hashchange` (bug 1).
7. **CSS e tokens:** `apresentacao.css` nos tokens e no kit; baixar as exceções.
8. **Falas:** refazer `docs/apresentacao-falas-grupo04.md`.
9. **Conferir:** cada slide em 1280×720 e 1920×1080, claro e escuro; tour inteiro rodando com o backend;
   `npx tsc -b`, `node scripts/padrao_frontend.mjs`, `node scripts/grafo_imports.mjs` e `python -m pytest -q`.

## 6. Em aberto

- **Números do RUmo:** os slides de hoje citam 415 testes, 22/22 no smoke test, 2.001 trechos, 56 fontes, custos
  da VM B2s_v2 e as métricas de 32 perguntas-ouro. Conferir com o repositório do RUmo antes de reaproveitar.
- **Pergunta do Grupo 09 na demonstração:** o tour hoje pergunta "Onde fica a DASU?", que vai para a API do Grupo 09.
  Manter (com o crédito na legenda) ou trocar por pergunta de RU e curso.
