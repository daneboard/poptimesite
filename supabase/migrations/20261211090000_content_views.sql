-- Pageviews por conteúdo (cada card visto = 1 pageview; 1 por sessão do leitor).
-- Só totais por conteúdo e dia (horário de Brasília): sem cookie, IP ou identificação.
-- O site grava pela rota /api/view (chave secreta); o painel lê (equipe).

create table if not exists public.content_views (
  day date not null,
  content_id uuid not null references public.contents(id) on delete cascade,
  views bigint not null default 0,
  -- tempo somado na tela (ms): card visível + matéria aberta
  ms bigint not null default 0,
  primary key (day, content_id)
);
create index if not exists content_views_content on public.content_views (content_id, day desc);

alter table public.content_views enable row level security;
drop policy if exists team_read on public.content_views;
create policy team_read on public.content_views for select to authenticated using (public.is_team());

create or replace function public.track_views(p_ids uuid[], p_views int[], p_ms int[]) returns void
language sql security definer set search_path = '' as $$
  insert into public.content_views as cv (day, content_id, views, ms)
  select (now() at time zone 'America/Sao_Paulo')::date, t.id,
         sum(least(greatest(coalesce(t.v, 0), 0), 1)),
         sum(least(greatest(coalesce(t.m, 0), 0), 600000))
  from unnest(p_ids, p_views, p_ms) as t(id, v, m)
  where exists (select 1 from public.contents c where c.id = t.id and c.status = 'published')
  group by t.id
  on conflict (day, content_id) do update
    set views = cv.views + excluded.views, ms = cv.ms + excluded.ms;
$$;
revoke execute on function public.track_views(uuid[], int[], int[]) from public, anon, authenticated;
grant execute on function public.track_views(uuid[], int[], int[]) to service_role;

-- "Em alta": últimos 7 dias, pageviews + 5 × votos (votar vale mais que só ver)
create or replace function public.refresh_popular() returns int
language plpgsql security definer set search_path = '' as $$
declare v int; before uuid[]; after uuid[];
begin
  select coalesce(array_agg(content_id order by rank), '{}') into before from public.popular where rank <= 5;
  delete from public.popular where true; -- a API do Supabase recusa DELETE sem WHERE (safeupdate)
  with votes7 as (
    select p.content_id, count(*)::bigint s
    from public.votes v join public.polls p on p.key = v.key
    where v.updated_at > now() - interval '7 days' and p.content_id is not null
    group by p.content_id
  ), views7 as (
    select content_id, sum(views)::bigint s
    from public.content_views
    where day > (now() at time zone 'America/Sao_Paulo')::date - 7
    group by content_id
  ), ranked as (
    select c.id, coalesce(vw.s, 0) + 5 * coalesce(vt.s, 0) s,
           row_number() over (order by coalesce(vw.s, 0) + 5 * coalesce(vt.s, 0) desc, c.published_at desc) r
    from public.contents c
    left join votes7 vt on vt.content_id = c.id
    left join views7 vw on vw.content_id = c.id
    where c.status = 'published' and c.published_at <= now()
  )
  insert into public.popular (rank, content_id, score)
  select r, id, s from ranked where r <= 10;
  get diagnostics v = row_count;
  select coalesce(array_agg(content_id order by rank), '{}') into after from public.popular where rank <= 5;
  return case when before is distinct from after then v else 0 end;
end $$;
revoke execute on function public.refresh_popular() from public, anon, authenticated;
grant execute on function public.refresh_popular() to service_role;
