# Marca Kampi

Tudo aqui deriva das logos horizontal e vertical da página **logo** do Figma "Milton · Design System"
(nós `145:871` e `151:900`). Os vetores são os mesmos do Figma, só trocados de cor e recortados.
A conferência visual de todas as versões está em `kampi-folha.png`.

## Cores

| Uso | Cor |
|---|---|
| Azul Kampi (capelo e nome) | `#4279B2` |
| Amarelo faísca (IA) | `#FDC53A` |
| Negativa | branco `#FFFFFF` com a faísca amarela |
| Mono preto | `#1B1B1F` |

## Arquivos

`svg/kampi-<peça>-<versão>.svg`, onde:

- **peça:** `horizontal`, `vertical`, `simbolo` (capelo, faísca e risquinhos),
  `simbolo-compacto` (sem os risquinhos, para tamanhos pequenos) e `nome` (só "Kampi");
- **versão:** `cor` (fundo claro), `negativo` (fundo azul ou escuro), `mono-azul`,
  `mono-preto` e `mono-branco` (uma cor só, para carimbo, impressão e bordado).

`png/` tem as versões cor e negativa da horizontal, da vertical e do símbolo com 2000 px de largura,
mais a imagem de compartilhamento `og-image.png` (1200×630).

`icones/` tem o que vai para o app e o navegador:

| Arquivo | Uso |
|---|---|
| `favicon.svg`, `favicon.ico` (16/32/48), `favicon-16/32/48.png` | aba do navegador: símbolo compacto negativo num quadrado azul arredondado |
| `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` | ícone do app (manifest e iPhone): símbolo negativo sobre azul |
| `icon-maskable-512.png` | Android com máscara: o desenho fica dentro da zona segura |

`svg/cores/` tem a horizontal e o símbolo em cada cor dos capelos coloridos do Figma (frame `151:12196`):
azul, laranja, turquesa, marrom, lilás, verde, azul-claro, roxo e rosa. Os risquinhos acompanham a cor
do capelo; a faísca fica sempre amarela `#FFC639`.

`adesivos/` tem as folhas do Figma sem o fundo cinza (`folha-adesivos.svg`, frame `151:12261`, e
`folha-capelos.svg`) e recortes de exemplo em `amostras/`. Na hora de usar no app, cada adesivo sai do
Figma como SVG próprio.

A proposta de onde cada peça entra no app está em `proposta.html`.

## Regras de uso

- Em fundo claro use a versão **cor**; em azul, no tema escuro ou sobre foto escura, a **negativa**.
- Abaixo de ~48 px use o **símbolo compacto**: os risquinhos amarelos viram ruído em tamanho pequeno.
- Nas versões mono a faísca fica na mesma cor do capelo; ela continua separada pelo recorte.
- Não recolorir o nome com as cores das abas nem aplicar sombra ou contorno.
