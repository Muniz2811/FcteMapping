---
name: kampi-limpeza
description: Use ao remover, desligar ou trocar uma funcionalidade do Kampi (tela, motor, componente, rota, asset), ou quando a trava acusar arquivo órfão ou export sem uso. Garante que nada fique "desligado mas guardado" no repositório.
---

# Limpeza: o que sai, sai inteiro

O Kampi já carregou 2.400 linhas de um motor de mapa desligado, 350 regras de CSS sem uso e modelos 3D
que nenhuma tela pedia. Código desligado confunde quem lê, pesa no build e é "corrigido" à toa.
Regra: **o git guarda o histórico; o repositório guarda só o que roda.**

## Quando tirar algo

1. Apague o código da funcionalidade. Não comente, não deixe atrás de flag "por via das dúvidas".
2. Rode o grafo e apague o que ficou sem uso, em cascata, até zerar:
   ```bash
   node scripts/grafo_imports.mjs
   ```
   - "Arquivos que nenhuma página carrega": apague.
   - "Exports sem uso": apague a declaração (e os imports/helpers que só ela usava; o `tsc -b` aponta).
   - "Exports que só os testes usam": o app não chama. Decida: ou liga no app, ou apaga a função **e** o teste.
3. CSS: procure as classes que só a parte removida usava e apague as regras, os `@keyframes` e os
   comentários de seção que ficaram sem regra embaixo. Classe montada por texto (`` `ilha--${estado}` ``)
   continua viva; confira antes de apagar.
4. Assets (`public/assets/**`, `src/ui/figma/**`): apague o que nenhum código, HTML ou CSS cita. Nomes
   montados em tempo de execução (`comida3d.ts`, `Icone` com `glifos/${nome}`) precisam ser conferidos à mão.
5. Testes que liam o arquivo removido: ajuste para o que substituiu, ou apague se a garantia deixou de existir.
6. Comentários e docs que citam o arquivo: `grep -rn "<nome>" --include=*.{ts,tsx,css,md,py}` e atualize
   (README, `docs/`, comentários de cabeçalho).
7. Rode `kampi-revisao`.

## Não é lixo (não apague)

- `src/pets/*.js` (OpenMascot, terceiros) e `src/ui/figma/**` exportados do Figma, salvo conferência.
- Classes `leaflet-*` (página /coleta) e as do MapLibre na página /planta.
- Dados gerados em `public/assets/data/` lidos pelo backend ou por `scripts/*.py`.
- Originais de marca em `docs/marca/`.
