# Kampi (FcteMapping)

App do campus da UnB/FCTE: mapa 3D, RU, eventos, Milton (assistente). Backend FastAPI em `backend/`,
frontend Vite + React + TypeScript em `frontend/`, testes em `tests/` (`python -m pytest`).

## Padrão do frontend: leia a skill antes de mexer

Todo código novo ou alterado em `frontend/` segue as skills do projeto. Elas existem porque cada tela
tinha nascido de um jeito; agora há um jeito só.

| Vou… | Skill |
|---|---|
| mexer em qualquer coisa do `frontend/` | `kampi-padrao` (sempre) |
| escrever CSS, cor, tamanho, espaço, tema | `kampi-tokens` |
| criar ou mudar componente em `src/ui/` | `kampi-componentes` |
| criar tela ou seção de tela | `kampi-nova-tela` |
| chamar backend, guardar dado, avisar outro módulo | `kampi-servicos` |
| terminar uma mudança, antes de commitar | `kampi-revisao` |
| tirar ou trocar uma funcionalidade | `kampi-limpeza` |

Travas automáticas (não contorne, corrija):
- `node scripts/padrao_frontend.mjs` — padrão; `scripts/padrao_frontend.excecoes.json` só pode diminuir.
- `node scripts/grafo_imports.mjs` — nenhum arquivo órfão, nenhum export sem uso.
- `tests/test_padrao_frontend.py` roda as duas no `pytest` (e no CI).
- Hook em `.claude/settings.json` roda a trava a cada arquivo editado.

Plano do frontend (concluído em 12/12; o que foi feito, as decisões e as pendências): `docs/plano-frontend.md`.
Histórico e motivos: `docs/historico/proposta-arquitetura-frontend.md`.

## Verificar

- `cd frontend && npx tsc -b` e `python -m pytest -q`.
- Telas: `npm run dev` (5173) + backend (`python -m uvicorn backend.main:app --port 8000`), abrir `/?tela=<rota>`
  no Chrome, nos temas claro e escuro. O mapa 3D só no Chrome do Windows (WebGL derruba o WSL).

## Git

Commit direto na `main`; push só quando pedirem.
