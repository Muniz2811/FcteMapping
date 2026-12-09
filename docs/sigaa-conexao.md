# Conexão com o SIGAA (investigação, 08/12/2026)

O que o app já pega do SIGAA hoje, as opções para ir além e o que recomendamos.

## O que já existe

| O quê | Como | Onde |
|---|---|---|
| Eventos de extensão com inscrição aberta (campus Gama) | Leitura da **página pública** "Inscrições Abertas", sem login, no máximo a cada N horas, com cópia guardada | `backend/eventos_sigaa.py`, `frontend/src/app/eventos-sigaa.ts` |
| Grade do semestre e histórico | A pessoa manda o **comprovante de matrícula ou o histórico** (print ou PDF). O backend repassa ao leitor do Grupo 09, que faz OCR só das tabelas e lê as turmas com o Gemini. O arquivo não é gravado | `backend/grade_sigaa.py`, `frontend/src/app/grade.ts` |
| Curso e semestre | Deduzidos dos códigos do documento, cruzando com os fluxogramas do RUmo | `frontend/src/app/curso_do_documento.ts` |
| Turmas e salas da oferta 2026.2 | Oferta pública (via RUmo, `GET /turmas`) | `frontend/src/shared/rumo.ts` |

## Opções para uma conexão direta

1. **Login do aluno no SIGAA feito pelo app (raspagem com usuário e senha).**
   - Não recomendamos. O app teria de receber a senha institucional, o que vai contra a LGPD (minimização e segurança, art. 6º e 46) e contra as regras de uso dos sistemas da UnB.
   - Também quebra a cada mudança de tela e não tem quem responda por ela.
   - Descartada.

2. **API oficial do SIGAA / OAuth institucional.**
   - O SIGAA (UFRN/Esig) tem uma API REST com OAuth2 em algumas instituições. Na UnB, o acesso depende do STI/CPD.
   - Não achamos documentação pública dessa API para a UnB. Precisa ser confirmado com o STI.
   - Se existir, seria o caminho certo: login único da UnB, escopo só de leitura (matrícula, turmas, histórico) e consentimento explícito.
   - Precisa de: pedido formal do grupo ou professor ao STI, cadastro do app como cliente OAuth e URL de retorno.

3. **Páginas públicas (sem login).**
   - Turmas públicas, calendário acadêmico e eventos de extensão. Já usamos eventos e oferta.
   - Dá para acrescentar o calendário (feriados e reposições) para o contador de faltas descontar feriados.
   - É barato e não envolve dado pessoal.

4. **Documento enviado pela pessoa (o que fazemos hoje).**
   - Funciona sem depender de ninguém, e a pessoa decide o que manda.
   - Custo: depende do leitor do Grupo 09 e de IA externa (Gemini). Isso está dito na tela "Seus dados e a LGPD".

## Recomendação

- **Curto prazo:** manter a opção 4 e acrescentar o calendário público (opção 3) para os feriados nas faltas.
- **Médio prazo:** abrir conversa com o STI/CPD da UnB sobre um cliente OAuth de leitura (opção 2), com o professor da disciplina como responsável.
- **Senha da pessoa:** nunca.

## Perguntas para o STI

- Existe API do SIGAA exposta para aplicações de alunos na UnB? Com qual login (UnB, gov.br)?
- Quais escopos dá para pedir só para leitura (vínculo, turmas do semestre, histórico)?
- Qual o processo de cadastro de um cliente e quem precisa assinar?
