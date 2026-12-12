-- Editorias cadastradas pela equipe (Home e feed → Editorias): contents.categories deixa de
-- aceitar só as 5 de fábrica. Vale qualquer chave curta (minúsculas, números e hífen), até 12.
alter table public.contents drop constraint if exists contents_categories_check;
alter table public.contents drop constraint if exists contents_categories_format;
alter table public.contents add constraint contents_categories_format check (
  cardinality(categories) <= 12
  and array_to_string(categories, ',') ~ '^([a-z0-9][a-z0-9-]{0,23}(,|$))*$'
);
