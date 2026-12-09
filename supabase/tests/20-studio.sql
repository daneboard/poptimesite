-- Studio: galeria (search_media) e vínculo mídia ↔ conteúdo.
\set ON_ERROR_STOP 1
create or replace function pg_temp.ok(c boolean, msg text) returns void language plpgsql as $$
begin if c is not true then raise exception 'FAIL: %', msg; end if; raise notice 'ok  %', msg; end $$;

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a',false);
select set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',false);
insert into public.media(id,kind,r2_key,alt,credit,created_by) values
 ('22222222-2222-2222-2222-222222222221','photo','m/t/1.webp','Cantora no palco','Foto: Agência X','00000000-0000-0000-0000-00000000000a'),
 ('22222222-2222-2222-2222-222222222222','photo','m/t/2.webp','','', '00000000-0000-0000-0000-00000000000a');
insert into public.contents(id,format,slug,title,status,created_by,keywords,data) values
 ('33333333-3333-3333-3333-333333333333','versus','duelo','Quem é a rainha?','draft','00000000-0000-0000-0000-00000000000a','{divas}',
  '{"a":{"name":"Anitta","media":{"$media":"22222222-2222-2222-2222-222222222222"}}}');
insert into public.content_media(content_id,media_id) values ('33333333-3333-3333-3333-333333333333','22222222-2222-2222-2222-222222222222');
select pg_temp.ok((select count(*) from public.search_media('')) = 2, 'galeria sem termo lista tudo');
select pg_temp.ok((select array_agg(id) from public.search_media('ANITTÁ')) = '{22222222-2222-2222-2222-222222222222}', 'busca pelo texto do post (sem acento/caixa)');
select pg_temp.ok((select array_agg(id) from public.search_media('divas')) = '{22222222-2222-2222-2222-222222222222}', 'busca pelas palavras-chave do post');
select pg_temp.ok((select array_agg(id) from public.search_media('agencia x')) = '{22222222-2222-2222-2222-222222222221}', 'busca pelo crédito');
select pg_temp.ok((select used_in from public.search_media('anitta')) = '{"Quem é a rainha?"}', 'mostra em quais posts a mídia está');
select pg_temp.ok((select count(*) from public.search_media('nada-a-ver')) = 0, 'termo sem resultado');

-- sem MFA: a galeria vem vazia (RLS)
select set_config('request.jwt.claims','{"role":"authenticated","aal":"aal1"}',false);
select pg_temp.ok((select count(*) from public.search_media('')) = 0, 'sem MFA não vê a galeria');
reset role;

set role anon; select set_config('request.jwt.claims','{"role":"anon"}',false);
do $$ begin perform public.search_media(''); raise exception 'FAIL: anon buscou mídia';
exception when insufficient_privilege then raise notice 'ok  anon não usa a galeria'; end $$;
reset role;
