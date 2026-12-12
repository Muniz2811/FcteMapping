---
name: kampi-revisao
description: Use ao terminar qualquer mudança no frontend do Kampi e antes de commitar. Roda as travas de padrão e de código morto, corrige o que fugiu, trava o ganho na lista de exceções e confere as telas.
---

# Revisão antes do commit

Rode na raiz do repositório, nesta ordem, e corrija até passar.

## 1. Tipos e build
```bash
cd frontend && npx tsc -b && npm run build && cd ..
```
O `npm run build` é o mesmo do CI e do Render: o minificador de CSS de produção recusa erro de sintaxe que o
`npm run dev` deixa passar (12/12: uma sobra `.k-botao) {…}` no `app.css` derrubou o deploy).

## 2. Padrão
```bash
node scripts/padrao_frontend.mjs            # resumo; sai com 1 se piorou
node scripts/padrao_frontend.mjs --linhas   # cada ocorrência com arquivo:linha
```
- **Piorou**: corrija o código seguindo `kampi-padrao` (e `kampi-tokens`, `kampi-componentes`,
  `kampi-servicos`). Nunca resolva aumentando `scripts/padrao_frontend.excecoes.json`.
- **Melhorou**: trave o ganho, senão ele pode voltar sem ninguém ver:
  ```bash
  node scripts/padrao_frontend.mjs --atualizar
  ```
  (recusa se algo subiu; `--forcar` existe só para a primeira gravação e não deve ser usado.)
- Mexeu num arquivo que ainda tem exceções? Aproveite e zere as dele (regra do escoteiro).

## 3. Código morto
```bash
node scripts/grafo_imports.mjs
```
Tem que dar 0 órfãos e 0 exports sem uso. Se apareceu algo, siga `kampi-limpeza`.

## 4. Testes
```bash
python -m pytest -q
```
`tests/test_padrao_frontend.py` repete as travas 2 e 3; os demais cobrem backend, rotas, RU etc.

## 5. Olhar a tela
Para mudança visível: `npm run dev` em `frontend/` + backend na 8000, abra `/?tela=<rota>` no Chrome,
nos temas claro e escuro (Perfil → Tema), largura de celular (~420 px) e de computador.
O mapa 3D só no Chrome do Windows; print de WebGL dentro do WSL derruba a máquina.
Sem navegador: Chromium headless com `--disable-webgl --disable-3d-apis` (playwright-core), semeando o
`localStorage` e tirando o `#abertura`; para conferir um painel do mapa, publique na loja dele
(`await import('/src/shared/tempo-agora.ts')`) e clique no gatilho. Meça o que o pedido fala (distância até a
barra, borda de cima, cor de fundo) em todas as abas, não só na que mudou.
Mexeu em cor: `node scripts/contraste_kit.mjs` não pode piorar; o que piorar por decisão do dono (ex.: campo sem
borda), diga no fim.

## 6. Commit
Na `main`, mensagem no estilo do histórico (`tipo(escopo): o que mudou`, em português). Push só se pedirem.
