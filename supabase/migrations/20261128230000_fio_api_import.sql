begin;
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- D110 B1 - Fio banka API parovani. Bankovni token patri vyhradne do vaultu,
-- cte ho jen service_role (nikdy browser, ani authenticated primo).
-- Staging/fronta nepotrebujeme: edge fn zapisuje rovnou do platby s dedup
-- klicem data.importKey (idempotentni; specitatelny prefix fio:<transactionId>).

create or replace function public.fio_server_config()
returns jsonb language sql security definer set search_path=pg_catalog as $$
 select coalesce(jsonb_object_agg(substring(name from 12),decrypted_secret),'{}'::jsonb)
 from vault.decrypted_secrets where name in (
   'papayai_fio_FIO_TOKEN','papayai_fio_FIO_SCHEDULER_SECRET','papayai_fio_endpoint');
$$;
revoke all on function public.fio_server_config() from public,anon,authenticated;
grant execute on function public.fio_server_config() to service_role;

create or replace function public.fio_config_status()
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare result jsonb:='{}'; k text;
begin
 if public.je_nas() is not true then
  raise exception 'Workspace owner required.' using errcode='42501';
 end if;
 foreach k in array array['FIO_TOKEN'] loop
  result:=result||jsonb_build_object(k,exists(select 1 from vault.secrets where name='papayai_fio_'||k));
 end loop;
 return result;
end;
$$;
revoke all on function public.fio_config_status() from public,anon;
grant execute on function public.fio_config_status() to authenticated;

create or replace function public.fio_configure("values" jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare plain text; secret_id uuid;
begin
 if public.je_nas() is not true then
  raise exception 'Workspace owner required.' using errcode='42501';
 end if;
 if jsonb_typeof("values")<>'object' or "values" is null then raise exception 'Expected credential object.'; end if;
 plain:=btrim(coalesce("values"->>'FIO_TOKEN',''));
 if plain='' then return public.fio_config_status(); end if;
 -- Fio token: API token je dlouhy alfanumericky retezec bez mezer.
 if length(plain)>4096 or length(plain)<16 or plain~'[[:space:]]' or plain~'^\*+$'
 then raise exception 'Invalid token format.'; end if;
 select id into secret_id from vault.secrets where name='papayai_fio_FIO_TOKEN';
 if secret_id is null then perform vault.create_secret(plain,'papayai_fio_FIO_TOKEN','Papayai Fio banka read-only token');
 else perform vault.update_secret(secret_id,plain); end if;
 return public.fio_config_status();
end;
$$;
revoke all on function public.fio_configure(jsonb) from public,anon;
grant execute on function public.fio_configure(jsonb) to authenticated;

-- Manualni trigger z UI: zavola edge fn (import 3 dni zpet, overlap proti hole
-- - edge fn deduplikuje pres importKey). Autopilot zapina jen vlastnik; cron
-- bezi, ale bez FIO_TOKEN a bez zapnuteho nastaveni je no-op.
create or replace function public.fio_import_now()
returns bigint language plpgsql security definer set search_path=pg_catalog as $$
declare config jsonb; endpoint text; request_id bigint;
begin
 if public.je_nas() is not true then
  raise exception 'Workspace owner required.' using errcode='42501';
 end if;
 config:=public.fio_server_config();
 if not (config ?& array['FIO_TOKEN','FIO_SCHEDULER_SECRET']) then
  raise exception 'Fio token is not configured.';
 end if;
 select decrypted_secret into endpoint from vault.decrypted_secrets where name='papayai_fio_endpoint';
 if endpoint is null then raise exception 'Fio endpoint is not configured.'; end if;
 select net.http_post(url:=endpoint||'/functions/v1/fio-import',headers:=jsonb_build_object(
  'Content-Type','application/json','x-fio-secret',config->>'FIO_SCHEDULER_SECRET'),
  body:='{"action":"run"}'::jsonb,timeout_milliseconds:=8000) into request_id;
 return request_id;
end;
$$;
revoke all on function public.fio_import_now() from public,anon;
grant execute on function public.fio_import_now() to authenticated;

create or replace function public.fio_tick()
returns bigint language plpgsql security definer set search_path=pg_catalog as $$
declare config jsonb; endpoint text; request_id bigint;
begin
 if not exists(select 1 from vault.secrets where name='papayai_fio_FIO_TOKEN') then return null; end if;
 config:=public.fio_server_config();
 if not (config ?& array['FIO_TOKEN','FIO_SCHEDULER_SECRET']) then return null; end if;
 select decrypted_secret into endpoint from vault.decrypted_secrets where name='papayai_fio_endpoint';
 if endpoint is null then return null; end if;
 select net.http_post(url:=endpoint||'/functions/v1/fio-import',headers:=jsonb_build_object(
  'Content-Type','application/json','x-fio-secret',config->>'FIO_SCHEDULER_SECRET'),
  body:='{"action":"run"}'::jsonb,timeout_milliseconds:=5000) into request_id;
 return request_id;
end;
$$;
revoke all on function public.fio_tick() from public,anon,authenticated;
grant execute on function public.fio_tick() to service_role;

create or replace function public.fio_schedule(project_url text)
returns void language plpgsql security definer set search_path=pg_catalog as $$
declare secret_id uuid;
begin
 if project_url is null or project_url !~ '^https://[a-z0-9-]+\.supabase\.co$'
 then raise exception 'Unexpected project url.'; end if;
 select id into secret_id from vault.secrets where name='papayai_fio_endpoint';
 if secret_id is null then perform vault.create_secret(project_url,'papayai_fio_endpoint','Papayai project url');
 else perform vault.update_secret(secret_id,project_url); end if;
 if not exists(select 1 from vault.secrets where name='papayai_fio_FIO_SCHEDULER_SECRET') then
  perform vault.create_secret(replace(gen_random_uuid()::text||gen_random_uuid()::text,'-',''),
    'papayai_fio_FIO_SCHEDULER_SECRET','Papayai internal fio scheduler authentication');
 end if;
 perform cron.schedule('papayai-fio-import','7-59/30 * * * *','select public.fio_tick();');
end;
$$;
revoke all on function public.fio_schedule(text) from public,anon,authenticated;
grant execute on function public.fio_schedule(text) to service_role;

commit;
