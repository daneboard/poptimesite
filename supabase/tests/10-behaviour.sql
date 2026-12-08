-- Testes de comportamento: votos, publicação, anúncios, alertas e RLS por papel (anon / sem MFA / admin / colunista).
-- Rode com tools/db-test.sh (banco descartável). Cada verificação lança erro se falhar.
\set ON_ERROR_STOP 1
create or replace function pg_temp.ok(c boolean, msg text) returns void language plpgsql as $$
begin if c is not true then raise exception 'FAIL: %', msg; end if; raise notice 'ok  %', msg; end $$;

insert into auth.users(id,email) values ('00000000-0000-0000-0000-00000000000a','a@x'),('00000000-0000-0000-0000-00000000000c','c@x');
insert into public.profiles(id,role) values ('00000000-0000-0000-0000-00000000000a','admin'),('00000000-0000-0000-0000-00000000000c','colunista');
insert into public.contents(id,format,slug,title,status,publish_at,keywords) values
 ('11111111-1111-1111-1111-111111111111','enquete','quem-leva','Canção do Ano: quem leva?','scheduled', now()-interval '1 minute','{bbb}');
insert into public.polls(key,content_id,labels) values ('t:main','11111111-1111-1111-1111-111111111111','{A,B,C}');
insert into public.polls(key,labels,closed) values ('t:closed','{A,B}',true);

select pg_temp.ok((select search @@ websearch_to_tsquery('portuguese', public.f_unaccent('canção')) from public.contents where slug='quem-leva'), 'busca ignora acento');

-- publicação agendada
select pg_temp.ok((select count(*) from public.publish_due()) = 1, 'publish_due publica 1');
select pg_temp.ok((select status='published' and published_at is not null from public.contents where slug='quem-leva'), 'status published');

-- votos (como service_role)
set role service_role; select set_config('request.jwt.claims','{"role":"service_role"}',false);
select pg_temp.ok(public.cast_vote('t:main','dev1',0::smallint,'ip1') = '{1,0,0}', 'voto novo');
select pg_temp.ok(public.cast_vote('t:main','dev1',0::smallint,'ip1') = '{1,0,0}', 'voto repetido não conta 2x');
select pg_temp.ok(public.cast_vote('t:main','dev1',2::smallint,'ip1') = '{0,0,1}', 'troca de voto');
select pg_temp.ok(public.cast_vote('t:main','dev2',2::smallint,'ip1') = '{0,0,2}', 'outro aparelho');
select pg_temp.ok(public.cast_vote('t:main','dev1',null,'ip1') = '{0,0,1}', 'remove voto');
select pg_temp.ok((select counts from public.poll_results(array['t:main'])) = '{0,0,1}', 'poll_results');
do $$ begin perform public.cast_vote('t:main','dev3',3::smallint); raise exception 'FAIL: bad_option aceito';
exception when sqlstate '22023' then raise notice 'ok  opção inválida recusada'; end $$;
do $$ begin perform public.cast_vote('t:closed','dev3',0::smallint); raise exception 'FAIL: enquete fechada aceitou';
exception when sqlstate 'P0001' then raise notice 'ok  enquete fechada recusada'; end $$;
do $$ begin perform public.cast_vote('nao:existe','dev3',0::smallint); raise exception 'FAIL: poll inexistente';
exception when sqlstate 'P0002' then raise notice 'ok  enquete inexistente recusada'; end $$;

-- void_votes
select pg_temp.ok(public.cast_vote('t:main','dev4',1::smallint,'ipX') = '{0,1,1}', 'voto ipX');
select pg_temp.ok(public.void_votes('t:main', now()-interval '1 hour', now()+interval '1 hour', 'ipX') = 1, 'void_votes anula 1');
select pg_temp.ok((select counts from public.poll_results(array['t:main'])) = '{0,0,1}', 'contagem após anular');

-- pico de votos
select pg_temp.ok((select count(*) from (select public.cast_vote('t:main','spam'||g,1::smallint,'ipS') from generate_series(1,100) g) s) = 100, '100 votos do mesmo IP');
select pg_temp.ok(public.detect_vote_spikes() = 1, 'pico gera alerta');
select pg_temp.ok(public.detect_vote_spikes() = 0, 'alerta não duplica');

-- anúncios
insert into public.ad_campaigns(id,name,kind,placements) values ('33333333-3333-3333-3333-333333333333','Casa','house','{feed}');
select public.track_ad('33333333-3333-3333-3333-333333333333','feed','imp');
select public.track_ad('33333333-3333-3333-3333-333333333333','feed','imp');
select public.track_ad('33333333-3333-3333-3333-333333333333','feed','click');
select pg_temp.ok((select impressions=2 and clicks=1 from public.ad_stats), 'track_ad agrega');
reset role;

-- anon: nada
set role anon;
do $$ begin perform 1 from public.contents; raise exception 'FAIL: anon leu contents';
exception when insufficient_privilege then raise notice 'ok  anon sem acesso a tabelas'; end $$;
do $$ begin perform public.cast_vote('t:main','x',0::smallint); raise exception 'FAIL: anon votou direto';
exception when insufficient_privilege then raise notice 'ok  anon não chama cast_vote'; end $$;
reset role;

-- authenticated sem MFA (aal1): não vê nada
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a',false);
select set_config('request.jwt.claims','{"role":"authenticated","aal":"aal1"}',false);
select pg_temp.ok((select count(*) from public.contents) = 0, 'admin sem MFA não lê conteúdo');
select pg_temp.ok((select count(*) from public.votes) = 0, 'votes invisível');
do $$ begin perform public.cast_vote('t:main','x',0::smallint); raise exception 'FAIL: authenticated votou direto';
exception when insufficient_privilege then raise notice 'ok  authenticated não chama cast_vote'; end $$;
do $$ begin perform public.void_votes('t:main', now()-interval '1 hour', now()); raise exception 'FAIL: void sem MFA';
exception when insufficient_privilege then raise notice 'ok  void_votes exige editor com MFA'; end $$;

-- admin com MFA
select set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',false);
select pg_temp.ok((select count(*) from public.contents) = 1, 'admin com MFA lê conteúdo');
update public.settings set data = data || '{"tintPercent":35}';
select pg_temp.ok((select (data->>'tintPercent')::int = 35 from public.settings), 'admin edita settings');
select pg_temp.ok((select count(*) from public.audit_log) >= 1, 'admin vê auditoria');

-- colunista com MFA: só rascunho próprio
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000c',false);
insert into public.contents(format,slug,title,status,created_by) values ('flash','rascunho-meu','Meu rascunho','draft','00000000-0000-0000-0000-00000000000c');
select pg_temp.ok(true, 'colunista cria rascunho');
do $$ begin insert into public.contents(format,slug,title,status,created_by) values ('flash','publica-direto','X','published','00000000-0000-0000-0000-00000000000c');
raise exception 'FAIL: colunista publicou'; exception when insufficient_privilege then raise notice 'ok  colunista não publica'; end $$;
update public.contents set title='y' where slug='quem-leva';
select pg_temp.ok((select title from public.contents where slug='quem-leva') <> 'y', 'colunista não edita conteúdo alheio');
update public.settings set data = '{}';
select pg_temp.ok((select (data->>'tintPercent')::int = 35 from public.settings), 'colunista não muda settings');
do $$ begin update public.profiles set role='admin' where id='00000000-0000-0000-0000-00000000000c';
 if (select role from public.profiles where id='00000000-0000-0000-0000-00000000000c') = 'admin' then raise exception 'FAIL: escalou para admin'; end if;
 raise notice 'ok  colunista não se promove'; end $$;
select pg_temp.ok((select count(*) from public.audit_log) = 0, 'colunista não vê auditoria');
reset role;
