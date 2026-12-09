-- Painel admin: "Populares agora" automáticos.

-- "Populares agora" (modo automático): participação dos últimos 7 dias (votos em
-- enquetes, versus, paredão, termômetros e reações de cada conteúdo publicado).
-- Completa com os mais recentes quando há menos de 5 com votos. Cron a cada 10 min.
create or replace function public.refresh_popular() returns int
language plpgsql security definer set search_path = '' as $$
declare v int;
begin
  delete from public.popular where true; -- a API do Supabase recusa DELETE sem WHERE (safeupdate)
  with score as (
    select p.content_id, count(*)::bigint s
    from public.votes v join public.polls p on p.key = v.key
    where v.updated_at > now() - interval '7 days' and p.content_id is not null
    group by p.content_id
  ), ranked as (
    select c.id, coalesce(sc.s, 0) s,
           row_number() over (order by coalesce(sc.s, 0) desc, c.published_at desc) r
    from public.contents c left join score sc on sc.content_id = c.id
    where c.status = 'published' and c.published_at <= now()
  )
  insert into public.popular (rank, content_id, score)
  select r, id, s from ranked where r <= 10;
  get diagnostics v = row_count;
  return v;
end $$;
revoke execute on function public.refresh_popular() from public, anon, authenticated;
grant execute on function public.refresh_popular() to service_role;
