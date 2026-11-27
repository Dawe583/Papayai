-- Papayai migration 20261128000000: autentizace morning-brief edge funkce (issue #55).
--
-- Problem z review 2026-11-27: verify_jwt=false a nulovy in-handler auth znamenaly,
-- ze kdokoliv z internetu mohl POSTnout na /functions/v1/morning-brief a spustit
-- service-role praci (push spam, mazani subscriptions 404/410 smyckou, DB zatez).
--
-- Model je stejny jako u li-discovery: sdileny scheduler secret ve vaultu,
-- edge funkce ho porovnava konstantnim casem proti x-brief-secret hlavicce.
-- pg_cron posila secret v kazdem ticku.

-- Secret pro scheduler vznikne jednorazove; hodnotu cte jen service kontext.
do $$ begin
 if not exists(select 1 from vault.secrets where name='papayai_BRIEF_SCHEDULER_SECRET') then
  perform vault.create_secret(replace(gen_random_uuid()::text||gen_random_uuid()::text,'-',''),
    'papayai_BRIEF_SCHEDULER_SECRET','Papayai morning-brief scheduler authentication');
 end if;
end $$;

-- Jednorazove nastaveni endpointu pro scheduler. Stejny tvar jako
-- li_configure_discovery: service kontext zavola jednou po nasazeni migrace,
-- tim je zavislost na endpointu explicitni a dokumentovana misto tiche
-- vazby na li-discovery setup (review PR62, issue #55).
-- Priklad: select public.brief_configure_scheduler('https://<ref>.supabase.co');
create or replace function public.brief_configure_scheduler(p_endpoint text)
returns void language plpgsql security definer set search_path=pg_catalog as $$
declare secret_id uuid;
begin
 if p_endpoint is null or p_endpoint!~'^https://[a-z0-9-]+\.supabase\.co$' then
  raise exception 'endpoint must be a project URL like https://<ref>.supabase.co';
 end if;
 select id into secret_id from vault.secrets where name='papayai_brief_endpoint';
 if secret_id is null then
  perform vault.create_secret(p_endpoint,'papayai_brief_endpoint','Papayai morning-brief edge endpoint');
 else
  perform vault.update_secret(secret_id, p_endpoint);
 end if;
end;
$$;
revoke all on function public.brief_configure_scheduler(text) from public,anon,authenticated;
grant execute on function public.brief_configure_scheduler(text) to service_role;

-- Endpoint je dedikovany teto migraci: sdileni papayai_li_endpoint znamenalo,
-- ze bez rucniho LinkedIn-discovery setupu se brief nikdy nespustil a chyba
-- byla ticha (review PR62, issue #55). create_secret je idempotentni jen
-- pri chybejicim zaznamu, pripravene RPC si ho muze prepast vlastni hodnotou.
create or replace function public.brief_digest_tick()
returns bigint language plpgsql security definer set search_path=pg_catalog as $$
declare endpoint text; secret text; request_id bigint;
begin
 select decrypted_secret into endpoint from vault.decrypted_secrets where name='papayai_brief_endpoint';
 if endpoint is null or endpoint!~'^https://[a-z0-9-]+\.supabase\.co$' then
  raise warning 'brief_digest_tick: vault secret papayai_brief_endpoint chybi nebo je neplatny - nastavte URL projektu';
  return null;
 end if;
 select decrypted_secret into secret from vault.decrypted_secrets where name='papayai_BRIEF_SCHEDULER_SECRET';
 if secret is null then
  raise warning 'brief_digest_tick: vault secret papayai_BRIEF_SCHEDULER_SECRET chybi';
  return null;
 end if;
 select net.http_post(
  url:=endpoint||'/functions/v1/morning-brief',
  headers:=jsonb_build_object('Content-Type','application/json','x-brief-secret',secret),
  body:='{"action":"digest"}'::jsonb,
  timeout_milliseconds:=10000
 ) into request_id;
 return request_id;
end;
$$;
revoke all on function public.brief_digest_tick() from public,anon,authenticated;
grant execute on function public.brief_digest_tick() to service_role;

-- Naplanovani je idempotentni: existujici job se prejmenuje nebo zalozi.
-- Push sluzby toleruji zpozdeni; due logika dobihazena i meskana spusteni.
do $$
begin
 perform cron.unschedule('papayai-morning-brief');
exception when others then null;
end $$;
select cron.schedule('papayai-morning-brief','*/15 * * * *','select public.brief_digest_tick();');

comment on function public.brief_digest_tick() is
 'pg_cron tick pro morning-brief digest; posila x-brief-secret z vaultu (issue #55).';
