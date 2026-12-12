---
name: kampi-tokens
description: Use ao escrever ou mudar CSS no Kampi, ou qualquer cor, tamanho de texto, espaço, raio, sombra, duração ou tema (claro/escuro/alto contraste). Diz qual token usar, como criar um novo e o que a trava proíbe.
---

# Tokens do Kampi

Tudo que é número de desenho mora em `frontend/src/styles/tokens/`, em camadas:

```
tokens/
  fontes.css       Nunito (texto) e "Kampi Titulo" (DynaPuff travada em 500)
  paleta.css       --pal-*   cores cruas com nome (família + luminosidade). Iguais nos dois temas.
  semanticos.css   --cor-*   o PAPEL da cor; muda no tema escuro, no alto contraste e por aba
                   --aba-*, --acao-*  cor de cada aba e tom de botão de cada aba
                   --p-*     paleta das ilustrações do Figma (ipê, sálvia, céu, terracota, capivara…)
  escala.css       --t-* (tamanho) e --a-* (altura de linha), --e-* espaço, --r-* raio,
                   --sombra-*, --toque, --rapido/--medio/--curva/--mola, --fonte, --fonte-titulo
  componentes.css  --botao-*, --chip-*, --cartao-*, --folha-*, --topo-*, --tela-*
  index.css        importa na ordem acima
styles/base.css    elementos HTML, foco, rolagem, alto contraste, classes u-* das páginas sem React
```

Fora de `styles/tokens/` **não existe número de cor, de fonte nem de raio** (a trava
`scripts/padrao_frontend.mjs` reprova: `cor-solta`, `fonte-solta`, `raio-solto`).

## Qual token usar

| Quero… | Use |
|---|---|
| fundo da tela / de cartão / de área destacada | `--cor-fundo-pagina` / `--cor-fundo-superficie` / `--cor-fundo-sutil` |
| item selecionado, fundo de vidro | `--cor-fundo-selecionado`, `--cor-fundo-vidro` |
| texto normal / de apoio / bem apagado | `--cor-texto-primario` / `--cor-texto-secundario` / `--cor-texto-suave` |
| link | `--cor-texto-link` |
| borda | `--cor-borda-suave` (padrão), `--cor-borda-forte` |
| botão principal e destaques da aba | `--cor-acao-fundo` + `--cor-acao-texto`; fundo leve: `--cor-acao-suave` |
| azul da marca (mesmo em outra aba) | `--cor-marca`, `--cor-marca-clara` |
| ok / atenção / erro | `--cor-status-sucesso\|alerta\|erro` (+ `-fundo`, `-texto`) |
| sombra | `--sombra-1\|2\|3`; sombra sob medida: `rgb(var(--cor-sombra) / .2)` |
| transparência de uma cor | `color-mix(in srgb, var(--cor-…) 40%, transparent)` |
| cor que NÃO muda com o tema (desenho, selo colorido, marca de terceiro) | `--pal-*` ou `--p-*` |

Texto: prefira as classes `.t-display .t-h1 .t-h2 .t-corpo .t-pequeno .t-legenda .t-rotulo`
(`src/ui/ui.css`). Em CSS próprio, sempre o par:
`font:600 var(--t-md)/var(--a-md) var(--fonte);`  —  `--t-xs` legenda 12 · `--t-sm` apoio 13 ·
`--t-md` corpo 14 · `--t-lg` botão 15 · `--t-xl` campo e título de cartão 16 · `--t-2xl` seção 18 ·
`--t-4xl` página 24. `--t-2xs` (11) só em selo de mapa; `--t-5xl/6xl` só na apresentação.
Títulos: `var(--fonte-titulo)`.

Raio: `--r-xs` 4 (barrinha) · `--r-sm` 10 (campo pequeno) · `--r-md` 16 · `--r-lg` 20 (cartão) ·
`--r-xl` 24 (cartão grande) · `--r-2xl` 28 (folha) · `--r-pill` (botão, chip) · `50%` (círculo).
Espaço: `--e-1` 4 · `--e-2` 8 · `--e-3` 12 · `--e-4` 16 · `--e-5` 20 · `--e-6` 24 · `--e-8` 32.

## Tema escuro e abas: não escreva override

Os semânticos já trocam sozinhos em `:root[data-theme=dark]`, em `[data-contraste]` e por
`[data-aba=…]`. Se você está escrevendo `:root[data-theme=dark] .minha-coisa { color:… }`, quase
sempre é porque usou `--pal-*` onde cabia um `--cor-*`. Troque pelo semântico e apague o override.

## Criar um token novo

1. Procure antes: diferença pequena de cor não justifica outra (a paleta já tem ~120).
2. Cor nova: entre em `paleta.css` na família certa (`--pal-<familia>-<luminosidade>`).
3. Papel novo (que muda com o tema): em `semanticos.css`, com valor no `:root` **e** no
   `:root[data-theme=dark]` (e no contraste, se for texto/borda/fundo), sempre via `var(--pal-…)`.
4. Decisão de um componente (altura, raio, padding de uma peça): em `componentes.css`.
5. Mesmo nome no Figma ("Milton · Design System", variáveis).

## Exceções de propósito

- Desenho em `.ts` (cenas 3D, `ru/prato*.ts`, `campus/chao3d.ts`) e arte de SVG/canvas
  (`fill=`, `fillStyle`, como `app/telas/pacotinho-arte.ts`): `var()` não vale ali; cor literal
  é permitida e a trava ignora.
- `styles/abertura.css` vai embutido no `<head>` antes dos tokens (vite.config.ts embute
  `paleta.css` junto): use só `--pal-*` nele, com o semântico na frente quando houver.
