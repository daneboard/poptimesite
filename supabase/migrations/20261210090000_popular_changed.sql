-- Populares: o cron de 10 min só revalida o feed do site quando o top 5 muda.
-- refresh_popular passa a devolver 0 quando a ordem dos 5 primeiros não mudou.
create or replace function public.refresh_popular() returns int
language plpgsql security definer set search_path = '' as $$
declare v int; before uuid[]; after uuid[];
begin
  select coalesce(array_agg(content_id order by rank), '{}') into before from public.popular where rank <= 5;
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
  select coalesce(array_agg(content_id order by rank), '{}') into after from public.popular where rank <= 5;
  return case when before is distinct from after then v else 0 end;
end $$;
revoke execute on function public.refresh_popular() from public, anon, authenticated;
grant execute on function public.refresh_popular() to service_role;
