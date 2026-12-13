---
name: kampi-nova-tela
description: Use ao criar uma tela ou seção de tela no Kampi, ou ao migrar uma tela antiga para o kit (fase 3). Diz a estrutura de pasta, o molde, como montar blocos, espaço e hierarquia iguais às telas prontas (Perfil, RU), de onde vêm os dados e como conferir antes de mostrar.
---

# Tela nova (ou migrada) no Kampi

Antes: `kampi-padrao`, `kampi-componentes` e `kampi-tokens`. Esta skill junta o que aprendemos migrando o
Perfil e o RU (12/12): a tela tem que **parecer da mesma família** das que já estão prontas. Quem decide
se está certo é a comparação lado a lado, não a trava.

## 1. Pasta e arquivos

```
src/app/telas/<tela>/index.tsx        roteador: export function <Tela>({tela}) lê tela.split('/') e escolhe a subtela
src/app/telas/<tela>/<Subtela>.tsx     uma subtela ou um bloco grande por arquivo (~150 linhas no máximo)
src/app/telas/<tela>/use<Dado>.ts      busca e cache do dado da tela
src/app/telas/<tela>/<tela>.css        só o que é desenho da tela (ilustração, câmera), todo em tokens; o resto é kit
src/<dominio>/...                      regra de negócio sem React (ru/perfil.ts, ru/prato.ts)
```

- `app/telas.ts` aponta para `./telas/<tela>/index.tsx`. Ao terminar, `git rm` do arquivo antigo e
  religue quem importava dele (`grep -rn "<Antigo>.tsx"`).
- Função repetida (filtro, formatação) vai para `shared/` ou para o módulo de domínio **na mesma passada**.

## 2. Dados

- Do backend: `shared/api.ts`. Preferência e cache local: `shared/armazem.ts` (chave nova em `CHAVES`).
  Aviso a outro módulo: `shared/eventos.ts`. Detalhes em `kampi-servicos`.
- Dado de exemplo (modo protótipo): **nunca** um `if (PROTOTIPO)` na tela, nem uma segunda versão da
  tela. A tela pede o dado a `app/FonteDeDados.ts` (`fonte.<tela>`), que escolhe a fonte real ou a de exemplo.
  Uma tela só, para os dois casos.

## 3. Molde e blocos

| Tela | Molde |
|---|---|
| lista com filtro | `TelaDeLista` ou `Tela` + `Topo` + `Chips`/`Segmentado` + `Lista` |
| detalhe de uma coisa | `TelaDeDetalhe` (capa `Imagem`, seções, `Acoes` no pé) |
| fluxo em passos | `TelaDePassos` |
| fim de fluxo (publicado, obrigado) | `TelaDeConclusao` |
| qualquer outra | `Tela` + `Topo` (um `Topo` por tela; o título é o h1) |

Regras de bloco (o que o usuário cobrou no RU):
- **Bloco é superfície clara sobre o fundo da página**: `Cartao`, `Lista variante="agrupada"`. Texto solto
  entre blocos só para legenda curta. A `Folha` tem fundo de página: dentro dela, os grupos também são
  `Lista agrupada`.
- **Espaço vem do molde**: entre blocos `--tela-gap` (a `Tela` e a `Folha` já põem), dentro do cartão
  `--cartao-padding`/`--cartao-gap`. Nunca margem na tela para "afastar" um bloco.
- **Título em cima do bloco só quando ele não se explica.** Cartão com título próprio ou lista que se entende
  (Perfil, RU, Eventos) fica sem; "Pré-requisitos", "1º semestre" e "Sua semana" precisam. Destaque de um item é
  etiqueta dentro dele (`Linha selo="Combina com você"`), não um rótulo em cima.
- **Um título por bloco.** Nada de rótulo + valor que dizem a mesma coisa ("Fila do RU" + "Sem fila"): o
  valor é o título.
- **Hierarquia igual em toda tela**: título do cartão e valor em destaque no peso do `Titulo 2`; texto de
  apoio em `Texto apoio`; nome de seção em `Secao titulo` (um formato só, sem caixa alta). O nome de uma coisa nunca pesa menos que um número
  ao lado.
- **Mesmo papel, mesma peça e mesma cara**: dois seletores são `Segmentado`; dois links com seta são
  `Botao tipo="texto" iconeDepois="acoes/avancar"` (ou `Expansivel variante="link"`); selos no mesmo canto têm a
  mesma altura; a rota usa o ícone `acoes/a-pe` em todo lugar. Ícone novo só se nenhum do app serve.
- **Sem borda, sem hover que muda o cartão, sem sombra a mais**: todos os cartões com a mesma sombra; nada de
  variante só para "chamar atenção".
- **Contraste**: a opção escolhida contrasta com as outras (cor cheia da aba); fundo de controle não some no
  fundo da página.
- Conteúdo secundário que ocupa espaço (gráfico, detalhes) vai numa `Expansivel` que lembra o estado
  (`useGuardado`).

## 4. Conferir antes de mostrar

1. `kampi-revisao` inteira (tsc, trava `--atualizar`, grafo, pytest).
2. `node scripts/contraste_kit.mjs` com `npm run dev` no ar: "Sem problemas".
3. Fotos headless (WebGL desligado; nunca print de 3D no WSL) de **cada subtela**, nos temas claro e escuro,
   em ~420 px e em ~1280 px, inclusive folhas abertas e estados (vazio, erro, carregando).
4. **Lado a lado com Perfil e RU**: espaço entre blocos, tamanho de título, cor das setas, altura de selos,
   sombra dos cartões. Diferente sem motivo é erro.
5. Atualize `docs/plano-frontend.md` (tela feita, decisões, o que mudou no visual) e a vitrine, se o kit
   ganhou prop.
