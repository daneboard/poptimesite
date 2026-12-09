-- Studio: vínculo mídia ↔ conteúdo (para a galeria de reuso) e busca de mídia.

-- Quais mídias cada conteúdo usa (capa + todas as referências {"$media": id} no JSON do formato).
-- Mantido pelo Studio a cada gravação. Serve para a galeria achar imagens pelo texto do post.
create table public.content_media (
  content_id uuid not null references public.contents(id) on delete cascade,
  media_id uuid not null references public.media(id) on delete cascade,
  primary key (content_id, media_id)
);
create index content_media_media_idx on public.content_media (media_id);

alter table public.content_media enable row level security;
create policy team_read on public.content_media for select to authenticated using (public.is_team());
create policy team_write on public.content_media for all to authenticated
  using (public.is_editor() or exists (select 1 from public.contents c where c.id = content_id and c.created_by = (select auth.uid()) and c.status = 'draft'))
  with check (public.is_editor() or exists (select 1 from public.contents c where c.id = content_id and c.created_by = (select auth.uid()) and c.status = 'draft'));
revoke all on public.content_media from anon;
grant select, insert, update, delete on public.content_media to authenticated, service_role;

-- Galeria: busca mídias pelo texto de qualquer post em que aparecem (título, chapéu, linha fina,
-- palavras-chave e todo o conteúdo do formato) e pelo texto alternativo/crédito da própria mídia.
-- Sem termo: as mais recentes. Roda com as permissões de quem chama (RLS da equipe).
create or replace function public.search_media(p_q text default '', p_limit int default 60, p_kind public.media_kind default null)
returns table (
  id uuid, kind public.media_kind, variants jsonb, width int, height int, dominant_color text, thumb text,
  alt text, credit text, created_at timestamptz, used_in text[]
)
language sql stable set search_path = '' as $$
  with q as (select nullif(trim(public.f_unaccent(lower(coalesce(p_q, '')))), '') as t),
  hits as (
    select m.id
    from public.media m, q
    where (p_kind is null or m.kind = p_kind)
      and (
        q.t is null
        or public.f_unaccent(lower(coalesce(m.alt, '') || ' ' || coalesce(m.credit, ''))) like '%' || q.t || '%'
        or exists (
          select 1 from public.content_media cm join public.contents c on c.id = cm.content_id
          where cm.media_id = m.id
            and public.f_unaccent(lower(
              c.title || ' ' || c.kicker || ' ' || coalesce(c.dek, '') || ' ' || array_to_string(c.keywords, ' ') || ' ' || c.data::text
            )) like '%' || q.t || '%'
        )
      )
  )
  select m.id, m.kind, m.variants, m.width, m.height, m.dominant_color, m.thumb, m.alt, m.credit, m.created_at,
    coalesce((select array_agg(c.title order by c.updated_at desc) from public.content_media cm
              join public.contents c on c.id = cm.content_id where cm.media_id = m.id), '{}')
  from public.media m join hits h on h.id = m.id
  order by m.created_at desc
  limit least(greatest(coalesce(p_limit, 60), 1), 200)
$$;
revoke all on function public.search_media(text, int, public.media_kind) from public, anon;
grant execute on function public.search_media(text, int, public.media_kind) to authenticated, service_role;
