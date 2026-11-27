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

-- Scheduler tick: precte endpoint a secret z vaultu a zavola edge funkci.
-- Pouziva stejny vault-endpoint pattern jako li_discovery_tick.
create or replace function public.brief_digest_tick()
returns bigint language plpgsql security definer set search_path=pg_catalog as $$
declare endpoint text; secret text; request_id bigint;
begin
 select decrypted_secret into endpoint from vault.decrypted_secrets where name='papayai_li_endpoint';
 if endpoint is null or endpoint!~'^https://[a-z0-9-]+\.supabase\.co$' then return null; end if;
 select decrypted_secret into secret from vault.decrypted_secrets where name='papayai_BRIEF_SCHEDULER_SECRET';
 if secret is null then return null; end if;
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
