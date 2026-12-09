-- Grade importada do SIGAA com matrícula e senha (plano login sigaa.md): só amplia a check de
-- `grades.origem`. Sem tabela nova; nada de senha, nome ou matrícula vai para o banco.
-- Faltas (fcte-faltas) e disciplinas aprovadas do fluxo (fcte-fluxo) ficam em preferencias.dados;
-- curso e semestre continuam em perfis.curso/perfis.semestre.
alter table public.grades drop constraint if exists grades_origem_check;
alter table public.grades add constraint grades_origem_check
  check (origem in ('digitada', 'comprovante', 'sigaa'));
