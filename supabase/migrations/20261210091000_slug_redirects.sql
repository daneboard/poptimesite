-- Endereços antigos: ao trocar o slug de um conteúdo já publicado, o endereço antigo
-- continua funcionando (301 para o novo). Um conteúdo novo com aquele endereço o retoma.
create table public.slug_redirects (
  old_slug text primary key,
  content_id uuid not null references public.contents(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index slug_redirects_content_idx on public.slug_redirects(content_id);
alter table public.slug_redirects enable row level security; -- só o servidor (service role) lê

create or replace function public.track_slug_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- o endereço novo deixa de ser um redirecionamento (de qualquer conteúdo)
  delete from public.slug_redirects where old_slug = new.slug;
  if tg_op = 'UPDATE' and old.slug is distinct from new.slug and old.published_at is not null then
    insert into public.slug_redirects (old_slug, content_id) values (old.slug, new.id)
    on conflict (old_slug) do update set content_id = excluded.content_id, created_at = now();
  end if;
  return new;
end $$;
revoke execute on function public.track_slug_change() from public, anon, authenticated;

create trigger contents_slug_redirect
  after insert or update of slug on public.contents
  for each row execute function public.track_slug_change();
