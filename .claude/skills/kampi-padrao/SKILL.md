---
name: kampi-padrao
description: Use SEMPRE antes de criar ou alterar código em frontend/ do Kampi (telas, componentes, CSS, módulos TS). Define os princípios SOLID e de reuso do projeto, onde cada coisa mora, os limites de tamanho e as regras que a trava scripts/padrao_frontend.mjs cobra.
---

# Padrão do frontend do Kampi

O app tinha cada tela de um jeito: 341 cores soltas, 6 cabeçalhos diferentes, a mesma função copiada em
7 arquivos. Esta skill é o jeito único. As outras skills `kampi-*` detalham cada assunto.

## 1. Procure antes de criar (reuso)

Antes de escrever qualquer coisa nova, procure se já existe:

| Preciso de… | Procure em |
|---|---|
| cor, tamanho, espaço, raio, sombra, duração | `src/styles/tokens/` (skill `kampi-tokens`) |
| botão, cartão, lista, cabeçalho, folha, chip, estado vazio | `src/ui/` (skill `kampi-componentes`) |
| texto sem acento, hora "08:30", minuto do dia, dia da semana, distância | `src/shared/texto.ts`, `tempo.ts`, `geo.ts` |
| falar com o backend | `src/shared/api.ts` (skill `kampi-servicos`) |
| guardar preferência no aparelho | `src/shared/armazem.ts` (no React, `app/useGuardado.ts`) |
| avisar outro módulo (mapa, Milton, telas) | `src/shared/eventos.ts` |
| dado que o motor do mapa produz e o React desenha | uma loja em `src/shared/` com `criarLoja` (`kampi-servicos` 3b) |
| lugares fixos do campus (centro do RU etc.) | `src/shared/lugares.ts` |

Achou parecido mas não igual? **Estenda** (prop nova, variante, parâmetro). Só crie algo novo quando não
houver o que estender, e crie no lugar compartilhado, não dentro da tela.

**Sempre SOLID, em toda mudança:**
- **Repetiu, vira componente.** O mesmo pedaço (marcação, CSS ou lógica) em dois lugares, na mesma tela ou em
  telas diferentes, sobe para o kit (`src/ui/`) ou para `shared/`. Não espere a terceira cópia.
- **Reuse o que já existe hoje.** Componente local dentro de tela que faz o papel de uma peça do kit é trocado
  pela peça.
- **Aprimore em vez de duplicar.** A peça existente não atende o caso novo? Melhore ela (prop, variante,
  parâmetro com padrão igual ao de hoje), confira na vitrine, e use. Peça nova paralela só com papel novo.

## 2. SOLID, do jeito que vale aqui

- **S — uma responsabilidade por arquivo.** Tela compõe; componente desenha; serviço busca/guarda;
  utilitário calcula. Uma tela não faz `fetch`, não lê `localStorage`, não monta HTML com string.
  Arquivo de código passou de **600 linhas** (componente React: ~300) → separe por responsabilidade.
- **O — aberto para extensão.** Variação vira prop/variante (`<Cartao tom="destaque">`), não classe CSS
  nova copiada. Tela nova entra no registro de telas sem mexer no roteador.
- **L — trocas seguras.** Duas implementações da mesma coisa (dados reais × exemplo do modo protótipo)
  seguem a mesma interface; quem usa não sabe qual está usando.
- **I — interfaces pequenas.** Props com tipo nomeado e exportado; módulos de `shared/` por assunto,
  não "utils" genérico.
- **D — dependa da abstração.** Tela depende de `api.ts`, `armazem.ts`, `eventos.ts`, nunca de `fetch`,
  `localStorage`, `CustomEvent`/`window.x` direto.

## 3. Onde cada coisa mora

```
frontend/src/
  styles/tokens/   primitivos.css → semanticos.css (claro/escuro) → componentes.css   (só aqui tem número de cor/tamanho)
  ui/              kit de componentes (cada um com seu .css), Icone, figma-urls
  shared/          serviços e utilitários sem tela: api, armazem, eventos, texto, tempo, geo, lugares, tipos…
  app/             o app React: main.tsx, navegação, BarraAbas, estado do dia
  app/telas/       uma tela por arquivo (ou pasta, se tiver seções); só composição
  mapa3d/          motor 3D (Three.js); navegar/ (busca, ficha, rota, gps… cada um instalarX(nav)); cena/ (pincel, peças)
  campus/          regras do campus sem tela (rotas/ com tipos e utilidades do motor, clima, movimento, chat do Milton)
  ru/, coleta/, planta/, entrar/, apresentacao/   outras páginas do site
```

## 4. Regras que a trava cobra

`node scripts/padrao_frontend.mjs` (também no hook do Claude Code e no `pytest`):

| Regra | Não pode | Use |
|---|---|---|
| `cor-solta` | `#3a4256`, `rgb(0 0 0 / .2)` em CSS ou TSX | `var(--cor-…)` (`kampi-tokens`) |
| `fonte-solta` | `font-size:13px`, `font:600 18px/…` | classes `.t-*` ou `var(--texto-…)` |
| `raio-solto` | `border-radius:20px` | `var(--r-…)` ou token do componente |
| `espaco-solto` | `padding:10px`, `gap:6px`, `top:3px` | `var(--e-…)` ou token do componente |
| `borda-solta` | `border:1px solid`, `outline:3px` | `var(--borda-fina\|media\|selecao)`, `--foco-*` |
| `peso-solto` | `font-weight:600`, `font:700 …` | `var(--peso-…)` ou `var(--texto-…)` |
| `sombra-solta` | `box-shadow:0 4px 12px …` | `var(--sombra-…)`, traço: `inset 0 0 0 var(--borda-…)` |
| `camada-solta` | `z-index:60` | `var(--z-…)` |
| `opacidade-solta` | `opacity:.45` (0 e 1 podem) | `var(--opacidade-…)` |
| `tamanho-solto` | `width:42px`, `min-height:44px` | `--toque*`, `--icone-*` ou token do componente |
| `duracao-solta` | `transition:… .2s` | `var(--rapido\|medio\|lento\|pulso)` |
| `botao-cru` | `<button>` fora de `src/ui/` | `Botao`, `BotaoRedondo`, `Chip`, `Segmentado`… |
| `elemento-cru` | `<input>`, `<select>`, `<textarea>`, `<h1-3>` fora de `src/ui/` | `Campo`, `Seletor`, `AreaDeTexto`, `Busca`, `Titulo` |
| `texto-solto` | `<p className=…>`, `<span className=…>`, `<small>`/`<strong>` com classe, fora de `src/ui/` | `Texto` (tipo e tom por prop) |
| `classe-do-kit` | seletor de tela com papel do kit no nome (`.ag-cartao`, `.fi-botao`, `.ru-tag`→`selo`, `.lista-x`…) | o componente do kit; o CSS da tela só posiciona |
| `svg-inline` | `<svg>` numa tela (ilustração declarada em `ILUSTRACOES` pode) | `Icone` com glifo de `ui/figma` |
| `html-de-componente` | `className="u-btn …"`, `class="k-…"` escrito à mão | o componente, ou `classesDoBotao()` e afins em HTML |
| `funcao-copiada` | `function semAcento`, `const hhmm = (…) =>`… fora de `shared/` | `shared/texto\|tempo\|geo\|andares.ts` |
| `prototipo-espalhado` | `PROTOTIPO`/`prototipo()` fora de `app/prototipo.ts` e da `FonteDeDados` | `FonteDeDados` (dado de exemplo e real com a mesma interface) |
| `fetch-direto` | `fetch(` fora de `shared/api.ts` (worker e sw podem) | função em `api.ts` |
| `storage-direto` | `localStorage.*` fora de `shared/armazem.ts` | `ler`/`gravar`/`useGuardado` |
| `evento-string` | `new CustomEvent('…')` fora de `shared/eventos.ts` | `emitir`/`ouvir` |
| `global-window` | `window.algo = …` | export do módulo ou evento |
| `arquivo-grande` | arquivo com mais de 600 linhas | separar |

O que já existia antes da regra está em `scripts/padrao_frontend.excecoes.json`, que **só diminui**.
As pastas do kit (`src/ui/<Nome>/`) estão em zero em todas as regras: peça do kit nunca entra na lista.
Mexeu num arquivo com exceção: zere as dele se der.

Exceções de propósito (não são violação): desenhos e cenas 3D em `.ts` (`ru/prato*.ts`, `mapa3d/*.ts`,
`campus/chao3d.ts`) têm paleta própria em código; dados gerados; `src/pets/*.js` de terceiros.

## 5. Antes de dar por pronto

Rode a skill `kampi-revisao`.
