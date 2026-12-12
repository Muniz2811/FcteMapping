---
name: kampi-servicos
description: Use ao chamar o backend, guardar algo no aparelho, avisar outro módulo, registrar uma tela, lidar com dado de exemplo (modo protótipo) ou precisar de utilitário de texto, hora, distância, andar ou lugar no frontend do Kampi. Diz qual serviço de src/shared/ usar e como estendê-lo.
---

# Serviços do Kampi

Tela compõe; serviço busca, guarda e avisa. Nenhuma tela faz `fetch`, lê `localStorage`, cria `CustomEvent`
ou pendura coisa em `window`: a trava (`fetch-direto`, `storage-direto`, `evento-string`, `global-window`)
está em zero nessas regras, então caso novo reprova.

## 1. Backend: `shared/api.ts`

Uma função tipada por endpoint. Não existe? Crie uma linha lá, ao lado das do mesmo assunto.

```ts
export const filaDoRu = <T extends {nivel: string}>(): Promise<T> => json('/api/ru/fila');
export const lerCartaz = <T>(foto: Blob): Promise<T> =>
  json('/api/eventos/ler-cartaz', {corpo: comFoto(foto, 'cartaz.jpg'), conta: true});
```

- Opções de `pedir`/`json`: `corpo` (objeto vira JSON, `FormData` vai como está), `conta: true` (manda o token
  da sessão), `sinal` (`AbortSignal`), `semCache`, `falha` (mensagem quando o servidor não explica).
- Todo erro é `ErroDeApi` (`status`, `detalhe`, `offline`), com mensagem pronta para a tela.
- Na tela:
  ```ts
  const fila = await talvez(api.filaDoRu());            // null no erro: segue sem o dado
  try { … } catch (e) { setErro(textoDoErro(e, 'Não consegui ler o cartaz.')); }
  ```
- Arquivos do site: `dados('arquivo.json')`; previsão do tempo: `previsaoDoTempo(url)`.
- Só `sw.ts` e os `*worker.ts` podem usar `fetch` direto.

## 2. Guardar no aparelho: `shared/armazem.ts`

- Toda chave mora em `CHAVES` (com comentário dizendo o que guarda). Chave nova: uma linha lá.
- `ler(chave, padrao)` / `gravar(chave, valor)` em JSON; `gravar` avisa as telas e a conta
  (`fcte-preferencia`). Cache e contador: `gravar(chave, v, false)`.
- Ajuste em texto puro, lido antes do app (tema): `lerTexto`/`gravarTexto`; liga/desliga: `ligado`/`gravarLigado`.
- Vale só até fechar a aba: `sessao.ler/gravar/apagar`.
- **No React:** `const [curso, setCurso] = useGuardado(CHAVES.curso, '')` (`app/useGuardado.ts`), que relê
  quando outra tela ou outra aba grava a mesma chave.

## 3. Avisar outro módulo: `shared/eventos.ts`

```ts
emitir('mapa-foco', 'uac');
useEffect(() => ouvir('mapa-foco', (predio) => { … }), []);   // ouvir devolve a função que para
```

Aviso novo: uma linha na interface `Avisos`, com o tipo do dado e um comentário dizendo quando acontece. Nome
ou dado errado não compila. Use para quem **não pode importar** o outro (mapa ↔ telas, chat, ilha, pet);
entre módulos que já se importam, chame a função.

## 3b. Motor fora do React publica, o React desenha: `shared/loja.ts`

O mapa 3D (`mapa3d/`) e o clima (`campus/clima.ts`) não montam HTML de lista, ficha ou painel: publicam o dado
numa loja e uma tela React desenha com o kit.

```ts
// shared/passos-rota.ts
export const passosDaRota = criarLoja<{passos: Passo[]; atual: number}>({passos: [], atual: 0});
// motor (mapa3d/navegar/rota.ts)
passosDaRota.publicar({passos, atual: 0});
// tela (telas/mapa/PassosDaRota.tsx)
const {passos, atual} = useSyncExternalStore(passosDaRota.ouvir, passosDaRota.ler);
```

Lojas de hoje: `lista-mapa.ts` (resultados da busca), `passos-rota.ts`, `ficha-predio.ts`, `tempo-agora.ts`
(o tempo e a previsão). Errado: o motor escrever `innerHTML` com string, ou o React ler o DOM do motor
(`document.querySelector('.cl-chip')`) para descobrir o dado. Loja é estado contínuo; aviso pontual é `eventos.ts`.

O `mapa3d/navegar/` é dividido por assunto (`busca`, `detalhe`, `rota`, `seguir`, `gps`, `folha`…), cada parte
`instalarX(nav)` recebendo o contexto `Nav` (`estado.ts`) e publicando suas funções nele.

## 4. Nada em `window`

Em vez de `window.milton.abrir()`: `shared/milton.ts`. Tema: `shared/tema.ts`. Clima: `shared/clima-controle.ts`.
Precisa expor algo novo? Exporte do módulo ou crie um aviso em `eventos.ts`.

## 5. Tela nova: `app/telas.ts`

Uma linha no registro `TELAS`: rota (`?tela=`), aba que a tinge, como carregar e se esconde a barra.

```ts
fluxo: {aba: 'perfil', componente: sobDemanda(() => import('./telas/Fluxo.tsx'), 'Fluxo')},
```

A tela baixa quando é aberta. Sub-rotas (`ru/entrevista`) chegam na prop `tela`. Estrutura e moldes da tela:
`kampi-nova-tela` e `kampi-componentes`.

## 6. Dado de exemplo (modo protótipo)

`?prototipo=1` liga dados de exemplo para telas sem backend. A tela **não** pergunta se é protótipo:
`PROTOTIPO` só aparece em `app/prototipo.ts`, em `app/telas.ts` (a vitrine) e, quando existir, na
`FonteDeDados` (interface única com as implementações `real` e `exemplo`, escolhida uma vez no início; fase 3,
tela Eventos). Os `if (PROTOTIPO)` de hoje estão nas exceções da regra `prototipo-espalhado` e saem tela a tela.
A demonstração (`app/demo.ts`) é outra coisa: manda `X-Kampi-Demo` e o backend decide o exemplo.

## 7. Utilitários: `shared/`

| Preciso de | Arquivo |
|---|---|
| tirar acento, escapar HTML, nome curto, plural | `texto.ts` |
| "08:30", minuto do dia, dia da semana, hoje em Brasília | `tempo.ts` |
| distância em metros, radianos | `geo.ts` |
| nome do andar | `andares.ts` |
| pontos fixos do campus (centro do RU…) | `lugares.ts` |
| tipos comuns (`LngLat`…) | `tipos.ts` |

Não reescreva: a regra `funcao-copiada` reprova `semAcento`, `hhmm`, `metros`, `nomeAndar`, `minDoDia` e
`diaDaSemana` fora de `shared/`. Faltou um utilitário? Ponha no arquivo do assunto (nunca um `utils.ts`), sem
React e sem DOM de tela.
