-- Moderação antes de publicar (backend/moderacao.py). Rodar depois das migrations de 28/11.
--
-- Antes: avaliação de sala/lugar/RU/evento saía publicada na hora, com comentário e tudo, e o evento
-- do aluno também. Agora:
--   - avaliação SEM comentário (só nota e marcas, que são chips fixos) continua saindo na hora;
--   - avaliação COM comentário, avaliação de disciplina e evento entram 'pendente';
--   - o backend (chave secreta, papel service_role) passa as pendentes pelas regras e pela IA e
--     publica as limpas; na dúvida ficam pendentes para a equipe, com o motivo anotado.
-- O app chama POST /api/moderacao/agora logo depois de enviar, então a espera é de segundos.

alter table public.avaliacoes add column if not exists moderacao_motivo text check (char_length(moderacao_motivo) <= 200);
alter table public.avaliacoes add column if not exists moderado_por text check (moderado_por in ('regras', 'ia', 'equipe'));
alter table public.eventos add column if not exists moderacao_motivo text check (char_length(moderacao_motivo) <= 200);
alter table public.eventos add column if not exists moderado_por text check (moderado_por in ('regras', 'ia', 'equipe'));

create or replace function public.avaliacao_moderacao() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select auth.role()) = 'service_role' then
    return new;                                  -- o backend já decidiu
  end if;
  new.moderado_por := null;
  new.moderacao_motivo := null;
  if new.alvo_tipo <> 'disciplina' and (new.comentario is null or char_length(trim(new.comentario)) = 0) then
    new.moderacao := 'publicada';                -- só nota e marcas
  else
    new.moderacao := 'pendente';
  end if;
  return new;
end $$;
drop trigger if exists avaliacao_moderacao on public.avaliacoes;
create trigger avaliacao_moderacao before insert on public.avaliacoes
  for each row execute function public.avaliacao_moderacao();

create or replace function public.evento_moderacao() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select auth.role()) <> 'service_role' then
    new.moderacao := 'pendente';
    new.moderado_por := null;
    new.moderacao_motivo := null;
  end if;
  return new;
end $$;
drop trigger if exists evento_moderacao on public.eventos;
create trigger evento_moderacao before insert on public.eventos
  for each row execute function public.evento_moderacao();

-- Quem publicou vê o próprio evento pendente (a política "dono lê" já existe); a lista pública
-- (eventos_publicos) continua só com os publicados.
create index if not exists avaliacoes_pendentes on public.avaliacoes (criado_em) where moderacao = 'pendente';
create index if not exists eventos_pendentes on public.eventos (criado_em) where moderacao = 'pendente';
