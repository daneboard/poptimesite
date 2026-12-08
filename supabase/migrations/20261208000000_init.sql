-- POPTime · esquema inicial
-- Leitor não tem conta: tudo que é público passa pelo Worker (chave secreta, servidor).
-- A equipe usa Supabase Auth com MFA TOTP obrigatório (AAL2), checado no RLS.

create extension if not exists unaccent with schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------- tipos
create type public.content_format as enum ('materia','guide','flash','enquete','versus','quiz','ranking','album','paredao','radar');
create type public.content_status as enum ('draft','scheduled','published','archived');
create type public.team_role as enum ('admin','editor','colunista');
create type public.media_kind as enum ('photo','gif','video','audio','archive','file');
create type public.poll_kind as enum ('poll','reaction','rating');
create type public.ad_kind as enum ('house','image','gif','video','html');
create type public.ad_placement as enum ('feed','guide_chapter','article_mid','article_end','desktop_side');

-- unaccent imutável (para índice/tsvector)
create or replace function public.f_unaccent(text) returns text
language sql immutable parallel safe strict set search_path = ''
as $$ select extensions.unaccent('extensions.unaccent'::regdictionary, $1) $$;

-- ---------------------------------------------------------------- equipe
create table public.media (
  id uuid primary key default gen_random_uuid(),
  kind public.media_kind not null,
  r2_key text not null unique,
  variants jsonb not null default '{}'::jsonb,       -- { avif, webp, src, video, poster, audio }
  width int, height int, duration_s numeric(8,2),
  dominant_color text check (dominant_color ~ '^#[0-9A-Fa-f]{6}$'),
  text_color text check (text_color in ('#121014','#FFFFFF')),
  thumb text,                                        -- placeholder minúsculo (data URI)
  alt text not null default '',
  credit text,
  bytes bigint,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.authors (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  bio text,
  role_label text,
  avatar_id uuid references public.media(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role public.team_role not null default 'colunista',
  author_id uuid references public.authors(id) on delete set null,
  created_at timestamptz not null default now()
);

-- papel do usuário atual, só com MFA concluído (aal2).
-- Os is_* sempre devolvem true/false (nunca null): `if not is_editor()` com null deixaria passar.
create or replace function public.current_role_aal2() returns public.team_role
language sql stable security definer set search_path = ''
as $$
  select p.role from public.profiles p
  where p.id = auth.uid() and coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
$$;
create or replace function public.is_team() returns boolean
language sql stable set search_path = '' as $$ select public.current_role_aal2() is not null $$;
create or replace function public.is_editor() returns boolean
language sql stable set search_path = '' as $$ select coalesce(public.current_role_aal2() in ('admin','editor'), false) $$;
create or replace function public.is_admin() returns boolean
language sql stable set search_path = '' as $$ select coalesce(public.current_role_aal2() = 'admin', false) $$;

-- ---------------------------------------------------------------- conteúdo
create table public.contents (
  id uuid primary key default gen_random_uuid(),
  format public.content_format not null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 90),
  title text not null check (length(title) between 1 and 120),
  kicker text not null default '',
  dek text,
  seo_title text check (seo_title is null or length(seo_title) <= 70),
  seo_description text check (seo_description is null or length(seo_description) <= 170),
  cover_id uuid references public.media(id) on delete set null,
  color_mode text not null default 'auto' check (color_mode in ('auto','preset')),
  tone text check (tone in ('sunset','sky','mint','lilac','wine','sand','graphite','lemon','coral','ocean')),
  categories text[] not null default '{}' check (categories <@ array['alta','musica','realities','cinema','internet']),
  keywords text[] not null default '{}',
  status public.content_status not null default 'draft',
  publish_at timestamptz,
  published_at timestamptz,
  read_minutes smallint,
  -- campos do formato (páginas do guide, blocos da matéria, opções, perguntas…)
  -- mídia referenciada como {"$media": "<uuid>"}; votações como {"key": "...", "labels": [...]}
  data jsonb not null default '{}'::jsonb,
  search tsvector,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint scheduled_needs_date check (status <> 'scheduled' or publish_at is not null)
);
create index contents_feed_idx on public.contents (status, published_at desc);
create index contents_sched_idx on public.contents (publish_at) where status = 'scheduled';
create index contents_search_idx on public.contents using gin (search);
create index contents_cats_idx on public.contents using gin (categories);

create or replace function public.contents_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  new.search :=
    setweight(to_tsvector('portuguese', public.f_unaccent(coalesce(new.title,''))), 'A') ||
    setweight(to_tsvector('portuguese', public.f_unaccent(array_to_string(new.keywords, ' '))), 'A') ||
    setweight(to_tsvector('portuguese', public.f_unaccent(coalesce(new.kicker,'') || ' ' || coalesce(new.dek,''))), 'B');
  if new.status = 'published' and new.published_at is null then new.published_at := now(); end if;
  return new;
end $$;
create trigger contents_touch before insert or update on public.contents
for each row execute function public.contents_touch();

create table public.content_authors (
  content_id uuid not null references public.contents(id) on delete cascade,
  author_id uuid not null references public.authors(id) on delete cascade,
  position smallint not null default 0,
  primary key (content_id, author_id)
);

-- ordem manual da home (admin → Home e feed); o resto entra por data
create table public.feed_slots (
  content_id uuid primary key references public.contents(id) on delete cascade,
  position int,
  hidden boolean not null default false,
  tone_override text check (tone_override in ('sunset','sky','mint','lilac','wine','sand','graphite','lemon','coral','ocean'))
);

-- ---------------------------------------------------------------- votos
create table public.polls (
  key text primary key check (length(key) <= 120),
  content_id uuid references public.contents(id) on delete cascade,
  kind public.poll_kind not null default 'poll',
  labels text[] not null check (array_length(labels, 1) between 1 and 12),
  closes_at timestamptz,
  closed boolean not null default false,
  created_at timestamptz not null default now()
);
create index polls_content_idx on public.polls (content_id);

create table public.poll_counts (
  key text not null references public.polls(key) on delete cascade,
  option smallint not null,
  count bigint not null default 0 check (count >= 0),
  primary key (key, option)
);

create table public.votes (
  key text not null references public.polls(key) on delete cascade,
  device_hash text not null,
  option smallint not null,
  ip_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (key, device_hash)
);
create index votes_recent_idx on public.votes (key, created_at desc);

-- Voto/troca/remoção (option null) de um aparelho. Só o Worker chama (service_role).
create or replace function public.cast_vote(p_key text, p_device text, p_option smallint, p_ip text default null)
returns bigint[]
language plpgsql security definer set search_path = '' as $$
declare
  v_poll public.polls;
  v_prev smallint;
  v_n int;
begin
  select * into v_poll from public.polls where key = p_key;
  if not found then raise exception 'poll_not_found' using errcode = 'P0002'; end if;
  if v_poll.closed or (v_poll.closes_at is not null and v_poll.closes_at <= now()) then
    raise exception 'poll_closed' using errcode = 'P0001';
  end if;
  v_n := coalesce(array_length(v_poll.labels, 1), 0);
  if p_option is not null and (p_option < 0 or p_option >= v_n) then
    raise exception 'bad_option' using errcode = '22023';
  end if;

  select option into v_prev from public.votes where key = p_key and device_hash = p_device for update;
  if found then
    if v_prev is distinct from p_option then
      update public.poll_counts set count = greatest(count - 1, 0) where key = p_key and option = v_prev;
      if p_option is null then
        delete from public.votes where key = p_key and device_hash = p_device;
      else
        update public.votes set option = p_option, ip_hash = p_ip, updated_at = now()
        where key = p_key and device_hash = p_device;
        insert into public.poll_counts as pc (key, option, count) values (p_key, p_option, 1)
        on conflict (key, option) do update set count = pc.count + 1;
      end if;
    end if;
  elsif p_option is not null then
    insert into public.votes (key, device_hash, option, ip_hash) values (p_key, p_device, p_option, p_ip);
    insert into public.poll_counts as pc (key, option, count) values (p_key, p_option, 1)
    on conflict (key, option) do update set count = pc.count + 1;
  end if;

  return (
    select array_agg(coalesce(pc.count, 0) order by i)
    from generate_series(0, v_n - 1) as i
    left join public.poll_counts pc on pc.key = p_key and pc.option = i
  );
end $$;

create or replace function public.poll_results(p_keys text[])
returns table (key text, counts bigint[])
language sql stable security definer set search_path = '' as $$
  select p.key, array(
    select coalesce(pc.count, 0) from generate_series(0, array_length(p.labels, 1) - 1) i
    left join public.poll_counts pc on pc.key = p.key and pc.option = i order by i
  )
  from public.polls p where p.key = any(p_keys)
$$;

-- Anula votos suspeitos (admin → Enquetes e votos → alertas)
create or replace function public.void_votes(p_key text, p_from timestamptz, p_to timestamptz, p_ip text default null)
returns int language plpgsql security definer set search_path = '' as $$
declare v_count int;
begin
  if not public.is_editor() and coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  with del as (
    delete from public.votes
    where key = p_key and created_at between p_from and p_to and (p_ip is null or ip_hash = p_ip)
    returning option
  ), agg as (select option, count(*) c from del group by option),
  upd as (
    update public.poll_counts pc set count = greatest(pc.count - agg.c, 0) from agg
    where pc.key = p_key and pc.option = agg.option
  )
  select coalesce(sum(c), 0)::int into v_count from agg;
  return v_count;
end $$;

-- ---------------------------------------------------------------- publicidade
create table public.ad_placements (
  key public.ad_placement primary key,
  enabled boolean not null default true,
  every_n smallint check (every_n between 2 and 20),        -- feed: 1 anúncio a cada N cards
  start_after smallint check (start_after between 1 and 20),-- feed: primeiro anúncio depois de N cards
  after_chapter smallint,                                   -- guide: posição da página de anúncio
  updated_at timestamptz not null default now()
);
insert into public.ad_placements (key, every_n, start_after, after_chapter) values
  ('feed', 4, 4, null), ('guide_chapter', null, null, 3), ('article_mid', null, null, null),
  ('article_end', null, null, null), ('desktop_side', null, null, null);

create table public.ad_campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  advertiser text,
  kind public.ad_kind not null,
  media_id uuid references public.media(id) on delete set null,
  html text,                       -- tag de terceiros (UOL etc.), roda isolada em iframe sandbox
  href text check (href is null or href ~ '^https://'),
  placements public.ad_placement[] not null,
  categories text[] not null default '{}',
  starts_at timestamptz,
  ends_at timestamptz,
  weight smallint not null default 1 check (weight between 1 and 100),
  freq_cap_per_day smallint,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.ad_stats (
  campaign_id uuid not null references public.ad_campaigns(id) on delete cascade,
  day date not null,
  placement public.ad_placement not null,
  impressions bigint not null default 0,
  clicks bigint not null default 0,
  primary key (campaign_id, day, placement)
);

create or replace function public.track_ad(p_campaign uuid, p_placement public.ad_placement, p_type text)
returns void language sql security definer set search_path = '' as $$
  insert into public.ad_stats as s (campaign_id, day, placement, impressions, clicks)
  values (p_campaign, (now() at time zone 'America/Sao_Paulo')::date, p_placement,
          case when p_type = 'imp' then 1 else 0 end, case when p_type = 'click' then 1 else 0 end)
  on conflict (campaign_id, day, placement) do update
  set impressions = s.impressions + excluded.impressions, clicks = s.clicks + excluded.clicks
$$;

-- ---------------------------------------------------------------- configurações / busca / alertas
create table public.settings (
  id smallint primary key default 1 check (id = 1),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
insert into public.settings (id, data) values (1, '{
  "tintPercent": 30, "hintSeconds": 4, "glass": true, "photoBlend": true, "toss": true, "desktopKeys": true,
  "colorMode": "auto",
  "pills": [{"key":"all","label":"Para você","visible":true},{"key":"alta","label":"Em alta","visible":true},
            {"key":"musica","label":"Música","visible":true},{"key":"realities","label":"Realities","visible":true},
            {"key":"cinema","label":"Cinema","visible":true},{"key":"internet","label":"Internet","visible":true}],
  "noResultSuggestions": ["BBB","divas","remake","quiz","turnê"],
  "popularMode": "auto", "popularManual": [], "pinnedPoll": null,
  "pinGuide": true, "mixFormats": true, "reactivate": false,
  "abuse": {"oneVote": true, "rate": true, "captcha": false, "closeBeforeResultMinutes": 60},
  "integrations": {"ga": true, "lgpd": true, "uol": false}
}'::jsonb);

create table public.synonyms (
  from_term text primary key,
  to_term text not null
);
insert into public.synonyms values ('big brother','bbb'), ('diva','divas'), ('show','turnê'), ('fandom','fãs');

create table public.popular (
  rank smallint primary key check (rank between 1 and 10),
  content_id uuid not null references public.contents(id) on delete cascade,
  score bigint not null default 0,
  computed_at timestamptz not null default now()
);

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'vote_spike',
  poll_key text references public.polls(key) on delete cascade,
  detail jsonb not null default '{}'::jsonb,
  status text not null default 'open' check (status in ('open','dismissed','voided')),
  created_at timestamptz not null default now()
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor uuid,
  action text not null,
  entity text not null,
  entity_id text,
  diff jsonb,
  at timestamptz not null default now()
);

create or replace function public.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_log (actor, action, entity, entity_id, diff)
  values (auth.uid(), lower(tg_op), tg_table_name,
          coalesce((to_jsonb(new) ->> 'id'), (to_jsonb(old) ->> 'id'), (to_jsonb(new) ->> 'key'), (to_jsonb(old) ->> 'key')),
          case when tg_op = 'UPDATE' then jsonb_build_object('status', to_jsonb(new) -> 'status') else null end);
  return coalesce(new, old);
end $$;
create trigger audit_contents after insert or update or delete on public.contents for each row execute function public.audit();
create trigger audit_settings after update on public.settings for each row execute function public.audit();
create trigger audit_profiles after insert or update or delete on public.profiles for each row execute function public.audit();
create trigger audit_ads after insert or update or delete on public.ad_campaigns for each row execute function public.audit();
create trigger audit_polls after update on public.polls for each row execute function public.audit();

-- agendamento: chamado pelo cron do Worker a cada minuto
create or replace function public.publish_due() returns setof uuid
language sql security definer set search_path = '' as $$
  update public.contents set status = 'published', published_at = coalesce(published_at, now())
  where status = 'scheduled' and publish_at <= now()
  returning id
$$;

-- alertas de pico de votos (cron a cada 10 min)
create or replace function public.detect_vote_spikes(p_window interval default '2 minutes', p_threshold int default 200)
returns int language plpgsql security definer set search_path = '' as $$
declare v int := 0; r record;
begin
  for r in
    select key, ip_hash, count(*) c, min(created_at) f, max(created_at) t
    from public.votes where created_at > now() - interval '10 minutes' and ip_hash is not null
    group by key, ip_hash, date_trunc('minute', created_at)
    having count(*) >= p_threshold / 2
  loop
    if not exists (select 1 from public.alerts a where a.poll_key = r.key and a.detail ->> 'ip' = r.ip_hash and a.created_at > now() - interval '30 minutes') then
      insert into public.alerts (poll_key, detail) values (r.key, jsonb_build_object('ip', r.ip_hash, 'votes', r.c, 'from', r.f, 'to', r.t));
      v := v + 1;
    end if;
  end loop;
  return v;
end $$;

-- ---------------------------------------------------------------- RLS
alter table public.media enable row level security;
alter table public.authors enable row level security;
alter table public.profiles enable row level security;
alter table public.contents enable row level security;
alter table public.content_authors enable row level security;
alter table public.feed_slots enable row level security;
alter table public.polls enable row level security;
alter table public.poll_counts enable row level security;
alter table public.votes enable row level security;
alter table public.ad_placements enable row level security;
alter table public.ad_campaigns enable row level security;
alter table public.ad_stats enable row level security;
alter table public.settings enable row level security;
alter table public.synonyms enable row level security;
alter table public.popular enable row level security;
alter table public.alerts enable row level security;
alter table public.audit_log enable row level security;

-- leitura para a equipe (aal2) em tudo; o próprio perfil é legível mesmo antes do MFA
create policy team_read on public.media for select to authenticated using (public.is_team());
create policy team_read on public.authors for select to authenticated using (public.is_team());
create policy self_or_team_read on public.profiles for select to authenticated using (id = auth.uid() or public.is_team());
create policy team_read on public.contents for select to authenticated using (public.is_team());
create policy team_read on public.content_authors for select to authenticated using (public.is_team());
create policy team_read on public.feed_slots for select to authenticated using (public.is_team());
create policy team_read on public.polls for select to authenticated using (public.is_team());
create policy team_read on public.poll_counts for select to authenticated using (public.is_team());
create policy team_read on public.ad_placements for select to authenticated using (public.is_team());
create policy team_read on public.ad_campaigns for select to authenticated using (public.is_team());
create policy team_read on public.ad_stats for select to authenticated using (public.is_team());
create policy team_read on public.settings for select to authenticated using (public.is_team());
create policy team_read on public.synonyms for select to authenticated using (public.is_team());
create policy team_read on public.popular for select to authenticated using (public.is_team());
create policy editor_read on public.alerts for select to authenticated using (public.is_editor());
create policy admin_read on public.audit_log for select to authenticated using (public.is_admin());

-- mídia: toda a equipe envia; editor apaga
create policy team_insert on public.media for insert to authenticated with check (public.is_team() and created_by = auth.uid());
create policy team_update on public.media for update to authenticated using (public.is_editor() or created_by = auth.uid());
create policy editor_delete on public.media for delete to authenticated using (public.is_editor());

-- conteúdo: colunista só mexe nos próprios rascunhos; editor/admin publicam
create policy team_insert on public.contents for insert to authenticated
  with check (public.is_editor() or (public.is_team() and status = 'draft' and created_by = auth.uid()));
create policy team_update on public.contents for update to authenticated
  using (public.is_editor() or (public.is_team() and created_by = auth.uid() and status = 'draft'))
  with check (public.is_editor() or (public.is_team() and created_by = auth.uid() and status = 'draft'));
create policy admin_delete on public.contents for delete to authenticated using (public.is_admin());

create policy team_write on public.content_authors for all to authenticated
  using (public.is_editor() or exists (select 1 from public.contents c where c.id = content_id and c.created_by = auth.uid() and c.status = 'draft'))
  with check (public.is_editor() or exists (select 1 from public.contents c where c.id = content_id and c.created_by = auth.uid() and c.status = 'draft'));

-- votações do conteúdo (criadas pelo Studio)
create policy team_write on public.polls for all to authenticated
  using (public.is_editor() or exists (select 1 from public.contents c where c.id = content_id and c.created_by = auth.uid() and c.status = 'draft'))
  with check (public.is_editor() or exists (select 1 from public.contents c where c.id = content_id and c.created_by = auth.uid() and c.status = 'draft'));

-- configurações editoriais: editor/admin
create policy editor_write on public.authors for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy editor_write on public.feed_slots for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy editor_write on public.ad_placements for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy editor_write on public.ad_campaigns for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy editor_write on public.settings for update to authenticated using (public.is_editor()) with check (public.is_editor());
create policy editor_write on public.synonyms for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy editor_write on public.popular for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy editor_write on public.alerts for update to authenticated using (public.is_editor()) with check (public.is_editor());

-- equipe: só admin muda papéis
create policy admin_write on public.profiles for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- votes não tem política de escrita: só cast_vote/void_votes (security definer) mexem.

-- funções sensíveis: só o servidor (service_role)
revoke all on function public.cast_vote(text, text, smallint, text) from public, anon, authenticated;
revoke all on function public.poll_results(text[]) from public, anon;
revoke all on function public.track_ad(uuid, public.ad_placement, text) from public, anon, authenticated;
revoke all on function public.publish_due() from public, anon, authenticated;
revoke all on function public.detect_vote_spikes(interval, int) from public, anon, authenticated;
revoke all on function public.void_votes(text, timestamptz, timestamptz, text) from public, anon;
grant execute on function public.cast_vote(text, text, smallint, text) to service_role;
grant execute on function public.poll_results(text[]) to service_role, authenticated;
grant execute on function public.track_ad(uuid, public.ad_placement, text) to service_role;
grant execute on function public.publish_due() to service_role;
grant execute on function public.detect_vote_spikes(interval, int) to service_role;
grant execute on function public.void_votes(text, timestamptz, timestamptz, text) to service_role, authenticated;

-- nada para anon: o leitor nunca fala direto com o banco
revoke all on all tables in schema public from anon;

-- privilégios explícitos (não dependem dos default privileges do projeto); o RLS acima filtra o authenticated
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
