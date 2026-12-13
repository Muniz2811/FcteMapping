---
name: kampi-tokens
description: Use ao escrever ou mudar CSS no Kampi, ou qualquer cor, contraste, borda, tamanho/peso/altura de texto, espaço, raio, sombra, tamanho de peça, camada (z-index), opacidade, duração ou tema (claro/escuro/alto contraste/abas). Regra absoluta - todo valor de desenho vem de um token. Diz qual usar, como criar um novo e como medir o contraste (AAA).
---

# Tokens do Kampi

## A regra (sem exceção)

**Todo valor de desenho vem de um token.** Cor, contraste, espessura e cor de borda, tamanho, peso,
altura de linha e espaçamento de letra do texto, padding, margin e gap, raio, sombra, altura e largura de
peça, tamanho de ícone, alvo de toque, z-index, opacidade, duração e curva de animação. Não existe
`padding:10px`, `font-weight:600`, `border:1px solid`, `z-index:60`, `opacity:.45` nem `#hex` fora de
`frontend/src/styles/tokens/`.

- Não achou o token? **Crie o token** (seção "Criar um token novo") e use. Nunca o número solto "só desta vez".
- Valor que não cabe em nenhuma escala quase sempre é desenho fora do padrão: ajuste o desenho à escala.
- Permitidos sem token: `0`, `100%`, `50%` (círculo), `auto`, `1fr`/`fr` de grade, `em` relativos dentro de
  um token composto, e as exceções de propósito no fim desta página.
- A trava `scripts/padrao_frontend.mjs` reprova cor, fonte, raio, espaço, borda, peso, sombra, z-index,
  opacidade, tamanho e duração soltos (regras na skill `kampi-padrao`). As pastas do kit estão em zero; as
  telas antigas têm exceção que só diminui. Medida própria de uma peça vira token em `componentes.css`.

## Onde mora cada coisa

```
tokens/
  fontes.css       Nunito (texto) e "Kampi Titulo" (DynaPuff travada em 500)
  paleta.css       --pal-*   cores cruas com nome (família + luminosidade). ÚNICO lugar com #hex.
  semanticos.css   --cor-*   o PAPEL da cor; muda no tema escuro, no alto contraste e por aba
                   --aba-*, --acao-*, --link-*  cor, botão e link de cada aba (todos AAA)
                   --p-*     paleta das ilustrações do Figma
  escala.css       --t-*/--a-* texto · --peso-* · --entreletra-* · --e-* espaço · --borda-* espessura
                   --r-* raio · --sombra-* · --z-* camadas · --opacidade-* · --toque* · --icone-*
                   --rapido/--medio/--curva/--mola · --fonte, --fonte-titulo
  componentes.css  --texto-* (estilos de texto compostos), --raio-* (papéis), --sombra-foco,
                   --botao-*, --chip-*, --campo-*, --cartao-*, --linha-*, --folha-*, --topo-*, --tela-*
  ilustracoes.css  medidas e tempos dos desenhos (começo, pacotinho)
  mapa.css         medidas próprias das partes do mapa e da casca do app (--mapa-*, --campus-*, --app-*, --maquete-*…)
  index.css        importa na ordem acima
styles/base.css    elementos HTML, foco, rolagem, alto contraste, classes u-* das páginas sem React
```

## Qual token usar

| Quero… | Use |
|---|---|
| fundo da tela / de cartão / de área destacada | `--cor-fundo-pagina` / `--cor-fundo-superficie` / `--cor-fundo-sutil` |
| item selecionado, fundo de vidro | `--cor-fundo-selecionado`, `--cor-fundo-vidro` |
| texto normal / de apoio | `--cor-texto-primario` / `--cor-texto-secundario` (os dois 7:1) |
| placeholder, ícone decorativo | `--cor-texto-suave` (**nunca** em texto que se lê: não passa no AAA) |
| link | `--cor-texto-link` (segue a aba) |
| borda decorativa (cartão, divisor) | `--cor-borda-suave`, `--cor-borda-forte` |
| borda que identifica um controle (campo, caixa, rádio, chave desligada) | `--cor-borda-controle` (3:1) |
| botão principal e destaques da aba | `--cor-acao-fundo` + `--cor-acao-texto`; fundo leve: `--cor-acao-suave` |
| azul da marca / como texto | `--cor-marca`, `--cor-marca-clara` / `--cor-marca-texto` |
| ok / atenção / erro | `--cor-status-sucesso\|alerta\|erro` (+ `-fundo`, `-texto`); borda de campo com erro: `--cor-borda-erro` |
| espessura de borda | `--borda-fina` 1 · `--borda-media` 2 · `--borda-selecao` 2,5 |
| sombra | `--sombra-1\|2\|3`, foco: `--sombra-foco`; sob medida: `rgb(var(--cor-sombra) / .2)` |
| camada | `--z-acima` 1 · `--z-flutuante` 10 · `--z-barra` 40 · `--z-folha` 60 · `--z-aviso` 80 · `--z-topo` 100 |
| desligado / apagado / carregando | `--opacidade-desligado` / `--opacidade-apagado` / `--opacidade-carregando` |
| duração | `--rapido` .15 · `--medio` .24 · `--lento` .36 · `--pulso` 1.6 (curvas `--curva`, `--mola`) |
| foco desenhado | `--foco-espessura`, `--foco-afastamento`, `--sombra-foco` |
| transparência de uma cor | `color-mix(in srgb, var(--cor-…) 40%, transparent)` |
| cor que NÃO muda com o tema (desenho, selo colorido, marca de terceiro) | `--pal-*` ou `--p-*` |

**Texto:** em React, `Texto` e `Titulo` do kit. Em CSS, o estilo composto inteiro:
`font:var(--texto-corpo)` (`--texto-titulo-1|2|3`, `--texto-corpo`, `--texto-corpo-forte`, `--texto-apoio`,
`--texto-legenda`, `--texto-rotulo`, `--texto-botao`, `--texto-campo`). Se precisar montar, sempre o trio de
tokens: `font:var(--peso-forte) var(--t-md)/var(--a-md) var(--fonte)`. Pesos: `--peso-normal` 400,
`--peso-forte` 600, `--peso-negrito` 700 (títulos na `--fonte-titulo`). Tamanhos: `--t-xs` 12 legenda ·
`--t-sm` 13 apoio · `--t-md` 14 · `--t-lg` 15 corpo e botão · `--t-xl` 16 campo · `--t-2xl` 18 seção ·
`--t-3xl` 22 título de tela. `--t-2xs` (11) só em selo; `--t-5xl/6xl` só na apresentação.

**Hierarquia:** título > corpo > apoio > legenda, por tamanho **e** peso (o secundário quase tem a cor do
primário no AAA, então a hierarquia não pode depender só de cor).

**Raio:** papéis `--raio-cartao`, `--raio-cartao-grande`, `--raio-interno`, `--raio-campo`, `--raio-pilula`,
`--raio-folha`; escala `--r-xs` 4 · `--r-sm` 10 · `--r-md` 16 · `--r-lg` 20 · `--r-xl` 24 · `--r-2xl` 28.

**Espaço:** `--e-1` 4 · `--e-2` 8 · `--e-3` 12 · `--e-4` 16 · `--e-5` 20 · `--e-6` 24 · `--e-8` 32; meios-passos
`--e-meio` 2 · `--e-1-5` 6 · `--e-2-5` 10 só dentro de peça pequena. Ritmo da tela: `--tela-padding`,
`--tela-gap`, `--secao-gap`, `--cartao-padding`, `--cartao-gap`.

## Contraste: nível AAA, medido

Texto: **7:1** (4,5:1 se grande: 24 px, ou 18,66 px em negrito). Ícone (objeto gráfico) e controle que precisa de borda para ser
achado: **3:1**. Valem nos 3 temas e nas 5 abas. Medir, não olhar:

```bash
node scripts/contraste_kit.mjs          # com o npm run dev no ar; --tudo mostra tipografia e espaço
```

Mexeu em cor, fundo, tinta de aba ou peça do kit: rode e deixe em zero, **e olhe a peça na vitrine** (`/?prototipo=1&tela=dev/componentes`): o script mede razão, não diz se o erro ainda parece erro. Cor de texto de status ≠ cor de borda de status (`--cor-status-erro` x `--cor-borda-erro`).

## Tema escuro e abas: não escreva override

Os semânticos já trocam sozinhos em `:root[data-theme=dark]`, em `[data-contraste]` e por
`[data-aba=…]`. Se você está escrevendo `:root[data-theme=dark] .minha-coisa { color:… }`, quase
sempre é porque usou `--pal-*` onde cabia um `--cor-*`. Troque pelo semântico e apague o override.
Token que aponta para uma cor e precisa seguir a aba: declare de novo em `[data-aba]` (uma variável que
aponta para outra é resolvida onde foi declarada; veja o fim de `componentes.css`).

## Toda cor sai da cor da aba, nada de cinza puro

Pedido do dono do app (12/12): nada pode ficar "preto" ou cinza neutro. Texto, título, texto suave,
borda de controle, texto do botão, ícone e fundo são **derivados da cor principal da aba**: a aba
misturada no preto (claro) ou no branco (escuro), com `color-mix(in srgb, var(--tema) N%, …)`.
- A cor principal de cada aba é a do ícone dela na barra de baixo (`ui/figma/abas/*.svg`); no RU é o
  laranja `--pal-terracota-350` (#ec7e45). Botão primário, segmentado ativo e chip ativo usam essa cor.
- Controle marcado (interruptor, caixa, rádio, ícone em fundo tingido) usa `--cor-controle`: um tom
  firme da mesma aba que dá 3:1 sobre o fundo tingido.
- Nunca escreva `--pal-grafite-*`, `--pal-tinta-*`, `--pal-nevoa-*` ou `--pal-preto` direto numa tela ou
  peça para pintar texto ou fundo. Se faltar um tom, crie o semântico derivado da aba em `semanticos.css`.
- A porcentagem da mistura é a menor que ainda passa no AAA: confira com `scripts/contraste_kit.mjs`.

## Cor do módulo, um azul no mapa, IA em amarelo, sem bordas (12/12)

- **Tudo deriva do módulo a que pertence.** Cartão da agenda: aula e estudo roxo (`--modulo-aula`), trajeto verde
  (`--modulo-transporte`), RU terracota, evento turquesa. Selo e ícone dentro de um cartão ou aviso saem da cor
  dele (o kit já faz: `Icone tinta`, `--aviso-icone`, `.k-agenda-topo > .k-etiqueta`).
- **Mapa: um azul só**, `--acao-mapa` (#1B4F86 no claro, que passa no contraste; azul-250 no escuro): botão,
  link (`--link-mapa`), ícone (`--aba-mapa`, `--cor-marca`), a aba da barra e a tinta dos fundos (`--tema-mapa`).
  No claro a base do mapa é neutra (azul sobre o creme dá cinza).
- **Sugestão da IA**: `--cor-ia-fundo` e `--cor-ia-icone` (o amarelo da faísca), via `Aviso tom="ia"` e `Chip ia`.
- **Sem bordas**: nem nos campos (nem no foco: o campo clareia e ganha sombra). Contorno só no erro.
  Errado: `border:var(--borda-fina) solid var(--cor-borda-controle)` num cartão ou campo novo.
- **Bordas da tela iguais em todo módulo**: `--tela-borda-v` em cima (até a busca) e embaixo (até a barra),
  `--tela-padding` dos lados, `--abas-h` (barra + `--abas-respiro`) reservado acima da barra. Pé fixo de tela,
  folha do mapa e conversa param no mesmo respiro.

## Criar um token novo

1. Procure antes: diferença pequena não justifica outro token (a paleta já tem ~130 cores).
2. Cor nova: `paleta.css`, na família certa (`--pal-<familia>-<luminosidade>`).
3. Papel novo (que muda com o tema): `semanticos.css`, com valor no `:root` **e** no
   `:root[data-theme=dark]` (e no contraste, se for texto/borda/fundo), sempre via `var(--pal-…)`. Rode o
   script de contraste.
4. Valor de escala (espaço, borda, camada, opacidade, duração): `escala.css`, com o papel no comentário.
5. Decisão de um componente (altura, padding, raio de uma peça): `componentes.css`, apontando para a escala.
6. Mesmo nome no Figma ("Milton · Design System", variáveis).

## Exceções de propósito

- Desenho em `.ts` (cenas 3D, `ru/prato*.ts`, `campus/chao3d.ts`) e arte de SVG/canvas
  (`fill=`, `fillStyle`, como `app/telas/pacotinho/arte.ts`): `var()` não vale ali; cor literal
  é permitida e a trava ignora.
- `styles/abertura.css` vai embutido no `<head>` antes dos tokens (vite.config.ts embute
  `paleta.css` junto): use só `--pal-*` nele, com o semântico na frente quando houver.
