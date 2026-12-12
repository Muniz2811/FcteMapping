---
name: kampi-componentes
description: Use ao criar, estender ou mudar uma peça do kit do Kampi (frontend/src/ui/), ou quando uma tela precisa de botão, texto, título, campo, cartão, lista, linha, selo, estado, folha ou molde de tela. Diz qual peça usar, como escrever uma nova (pasta, props, classes k-, tokens, acessibilidade), como pôr na vitrine e como provar que o visual não mudou.
---

# Kit de componentes do Kampi

Cada papel visual existe **uma vez**, em `frontend/src/ui/<Nome>/`. Tela compõe peças; não desenha.
Antes de tudo: `kampi-padrao` (sempre) e `kampi-tokens` (para o CSS).

## 1. Qual peça usar

A porta única é `src/ui/index.ts`. Tela importa só de lá: `import {Botao, Texto} from '../../ui/index.ts'`.

| Preciso de… | Peça |
|---|---|
| texto corrido, legenda, número | `Texto` (`tipo`, `tom`) |
| título de tela, seção ou cartão | `Titulo` (`nivel` 1 a 3, `como`) |
| ação | `Botao` (`tipo`, `tamanho`, `icone`); só ícone: `BotaoIcone` (com `rotulo`, vira `aria-label`) |
| filtro clicável, escolha | `Chip`/`Chips` (`ia`: pergunta pronta ao guia, em amarelo), `Segmentado`, `Opcao`, `Interruptor` |
| estado curto ("Aberto", "IA") | `Etiqueta` (não é clicável); data e hora: `DataHora` |
| campo | `Campo`, `Seletor`, `AreaDeTexto`, `Busca`; com rótulo: `CampoRotulado`; formulário: `Formulario` |
| bloco | `Cartao` (`variante`), `CabecalhoDeCartao`, `Secao`, `Expansivel`/`Gaveta`, `Folha` |
| lista | `Lista` + `Linha` (`titulo`, `texto`, `inicio`, `valor`, `direita`, `seta`, `progresso`); `variante`: `agrupada` (um cartão), `simples` (soltas), `embutida` (dentro de um `Cartao`), `trilha` (passos ligados por uma linha, com `Linha atual` no passo de agora); `escolha` com `Linha marcado` |
| tela de ajustes | início curto com uma `Linha seta` por grupo (com o resumo do que vale) e cada grupo na sua subtela; nada de 20 linhas numa tela só |
| aviso | `Aviso` (no fluxo; `tom` sutil, info, sucesso, alerta, perigo, `ia` = sugestão da IA em amarelo; o ícone é pintado na cor do tom), `AvisoFlutuante` (por cima), `Estado` (vazio, erro, sem rede), `Carregando`, `Esqueleto` (todo conteúdo assíncrono) |
| ícone | `Icone` (`nome`, `tamanho`); `tinta` pinta o desenho na cor do texto onde está (aviso, aba, chip da IA) |
| agenda | `CartaoDeAgenda` (`tom` = o módulo: aula/estudo roxo, ru, evento, trajeto verde); o selo dentro dele já sai na cor do cartão |
| Milton | `Milton`, `CaixaMilton`, `Balao`, `Citacao` |
| peças de domínio | `CartaoDeNota`, `CartaoDeLugar`, `Movimento`, `FaixaDeFotos`, `Avaliar`, `Estrelas`, `Rosto`, `Metrica` |
| a tela inteira | `Tela` + `Topo`; ou um molde: `TelaDePassos`, `TelaDeLista`, `TelaDeDetalhe`, `TelaDeConclusao` |

A lista completa, com as variantes vivas, está na vitrine: `/?prototipo=1&tela=dev/componentes`.

## 2. Parecido mas não igual: estenda

1. Procure na vitrine e em `ui/index.ts`.
2. Falta uma variação? **Prop nova** na peça que existe (`tom`, `tipo`, `tamanho`, `variante`), com o valor
   padrão igual ao visual de hoje. Nunca uma classe nova na tela, nunca `className` para mudar o visual
   (`className` só posiciona: margem, grade, ordem).
3. Só crie peça nova quando o **papel** for novo. Nome em português, substantivo (`CartaoDeLugar`, não `PlaceCard`).
4. **Viu repetição, promova.** Ao mexer numa tela, o pedaço que aparece duas vezes (nela ou em outra tela) vira
   peça do kit ou prop de uma peça que existe, na mesma passada. Componente local da tela que duplica o kit sai.

A trava reprova as fugas comuns: `botao-cru`, `elemento-cru` (`<input>`, `<h1-3>`), `texto-solto`
(`<p className>`), `classe-do-kit` (`.ag-cartao` em CSS de tela), `svg-inline`, `html-de-componente`
(`className="u-btn"` à mão).

## 3. Como uma peça é escrita

```
src/ui/Etiqueta/Etiqueta.tsx   componente, props tipadas e exportadas, classesDa…() se o HTML precisar
src/ui/Etiqueta/Etiqueta.css   só classes k-etiqueta*, só var(--…)
src/ui/index.ts                uma linha de export (a peça e os tipos)
```

```tsx
export type TomEtiqueta = 'sutil' | 'acao' | 'sucesso' | 'alerta' | 'perigo' | 'ia' | 'contorno';
export interface EtiquetaProps {tom?: TomEtiqueta; icone?: string; tamanho?: 'p' | 'm'; className?: string; children: ReactNode}
export function classesDaEtiqueta(tom: TomEtiqueta = 'sutil', tamanho: 'p' | 'm' = 'm'): string {
  return `k-etiqueta k-etiqueta--${tom} k-etiqueta--${tamanho}`;
}
```

- **Classes com prefixo `k-`** e modificador `--` (`k-etiqueta--sucesso`). É assim que a trava sabe que a classe
  é do kit.
- **Só tokens.** Medida própria da peça (padding de etiqueta, altura do topo) vira token em
  `styles/tokens/componentes.css` (`--etiqueta-padding`), não número no CSS. A pasta da peça fica em **zero**
  na trava, sem exceção.
- **Feita das peças menores.** Cartão usa `Titulo`, `Texto`, `Botao`; não recria texto nem botão.
- **Tema pelos semânticos** (`--cor-*`), sem override de escuro. Peça que segue a cor da aba usa tokens
  redeclarados em `[data-aba]`.
- **Acessibilidade de série:** alvo de toque `--toque*` (44 px no mínimo), foco com `--sombra-foco`,
  `role` certo (`switch`, `tablist`, `radio`), `aria-label` em ícone sozinho, rótulo ligado ao campo.
- **Pesos 400, 600 e 700 só**, por `--peso-*` ou `--texto-*`. Hierarquia por tamanho e peso, não só por cor.
- Componente React até ~300 linhas.

## 4. Vitrine

Toda peça nova ou mudada entra em `app/telas/Vitrine.tsx` antes de ir para uma tela:

```tsx
<Peca nome="Etiqueta" nivel="átomo" origem={"de onde vem hoje (.etiqueta…)"} novas={"o que é proposta nova"}>
  <Fila>{…todas as variantes…}</Fila>
</Peca>
```

`origem` diz qual classe ou tela antiga a peça substitui; `novas` diz o que ainda não existia no app (precisa de
aprovação para aparecer numa tela).

## 5. Provar que nada mudou sem querer

Refatorar o kit **não muda o visual de hoje**, salvo aprovação.

1. **Contraste AAA:** com `npm run dev` na 5173, `node scripts/contraste_kit.mjs` tem que terminar em zero
   problemas (`--tudo` mostra tipografia e espaço). Texto 7:1 (4,5:1 se grande), controle e ícone 3:1.
2. **Olhar:** a peça na vitrine nos temas claro, escuro e contraste, e com as 5 cores de aba. O script mede
   razão, não diz se um erro ainda parece erro.
3. **Comparar estilos calculados** com o commit anterior: `git worktree add` numa pasta à parte, `npm run dev`
   lá na porta 5174, e comparar `getComputedStyle` elemento a elemento nas duas vitrines, em claro e escuro.
   Diferença só na largura de texto é a fonte Nunito, que não carrega na cópia.

## 6. Classe antiga ainda nas telas

Até a tela ser migrada (fase 3 de `docs/plano-frontend.md`), o CSS da tela mira as duas:
`:is(.cartao, .k-cartao) { … }`. Quando a tela migra, a classe antiga e o CSS dela saem (`kampi-limpeza`) e a
exceção cai (`node scripts/padrao_frontend.mjs --atualizar`).

## 7. Fora do React

Os cartões do mapa não têm montador de HTML: o `navegar.ts` publica dados (`shared/ficha-predio.ts`) e o React
desenha com o kit num portal. Se um pedaço por texto for inevitável (fase 4.1 do plano), use as funções
`classesDo…()` da própria peça, nunca a classe escrita à mão.
