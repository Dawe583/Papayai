begin;
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- Vault already exists on Supabase. Only server code may read decrypted values.
create or replace function public.li_discovery_server_config()
returns jsonb language sql security definer set search_path=pg_catalog as $$
 select coalesce(jsonb_object_agg(substring(name from 12),decrypted_secret),'{}'::jsonb)
 from vault.decrypted_secrets where name in ('papayai_li_SERPER_KEY','papayai_li_PLACES_KEY',
  'papayai_li_PAPAYAI_NVIDIA_KEY','papayai_li_LI_DISCOVERY_SCHEDULER_SECRET');
$$;
revoke all on function public.li_discovery_server_config() from public,anon,authenticated;
grant execute on function public.li_discovery_server_config() to service_role;

create or replace function public.li_discovery_config_status()
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare result jsonb:='{}'; k text;
begin
 if public.je_nas() is not true or not exists(select 1 from public.li_accounts a join public.li_settings s
  on s.key='hunt_account' and s.value=to_jsonb(a.id) where a.owner_user_id=auth.uid() and a.active and not a.smazano)
 then raise exception 'Discovery account owner required.' using errcode='42501'; end if;
 foreach k in array array['SERPER_KEY','PLACES_KEY','PAPAYAI_NVIDIA_KEY'] loop
  result:=result||jsonb_build_object(k,exists(select 1 from vault.secrets where name='papayai_li_'||k));
 end loop;
 return result;
end;
$$;

create or replace function public.li_configure_discovery("values" jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare k text; v jsonb; plain text; secret_id uuid;
begin
 perform public.li_discovery_config_status();
 if jsonb_typeof("values")<>'object' or "values" is null then raise exception 'Expected credential object.'; end if;
 for k,v in select * from jsonb_each("values") loop
  if k not in ('SERPER_KEY','PLACES_KEY','PAPAYAI_NVIDIA_KEY') or jsonb_typeof(v)<>'string'
  then raise exception 'Unsupported backend setting.'; end if;
  plain:=btrim(v#>>'{}');
  if plain='' then continue; end if;
  if length(plain)>4096 or length(plain)<16 or plain~'[[:space:]]' or plain~'^\*+$'
  then raise exception 'Invalid backend setting format.'; end if;
  select id into secret_id from vault.secrets where name='papayai_li_'||k;
  if secret_id is null then perform vault.create_secret(plain,'papayai_li_'||k,'Papayai discovery backend');
  else perform vault.update_secret(secret_id,plain); end if;
 end loop;
 return public.li_discovery_config_status();
end;
$$;
revoke all on function public.li_configure_discovery(jsonb),public.li_discovery_config_status() from public,anon;
grant execute on function public.li_configure_discovery(jsonb),public.li_discovery_config_status() to authenticated;

do $$ begin
 if not exists(select 1 from vault.secrets where name='papayai_li_LI_DISCOVERY_SCHEDULER_SECRET') then
  perform vault.create_secret(replace(gen_random_uuid()::text||gen_random_uuid()::text,'-',''),
    'papayai_li_LI_DISCOVERY_SCHEDULER_SECRET','Papayai internal scheduler authentication');
 end if;
end $$;

create or replace function public.li_discovery_tick()
returns bigint language plpgsql security definer set search_path=pg_catalog as $$
declare config jsonb; endpoint text; request_id bigint;
begin
 if not exists(select 1 from public.li_settings where key='autopilot_hunt' and value='true'::jsonb)
  or exists(select 1 from public.li_settings where key='autopilot_stop' and value='true'::jsonb) then return null; end if;
 config:=public.li_discovery_server_config();
 if not (config ?& array['SERPER_KEY','PLACES_KEY','PAPAYAI_NVIDIA_KEY','LI_DISCOVERY_SCHEDULER_SECRET']) then return null; end if;
 select decrypted_secret into endpoint from vault.decrypted_secrets where name='papayai_li_endpoint';
 if endpoint is null then return null; end if;
 select net.http_post(url:=endpoint||'/functions/v1/li-discovery',headers:=jsonb_build_object(
  'Content-Type','application/json','x-discovery-secret',config->>'LI_DISCOVERY_SCHEDULER_SECRET'),
  body:='{"action":"run"}'::jsonb,timeout_milliseconds:=5000) into request_id;
 return request_id;
end;
$$;
revoke all on function public.li_discovery_tick() from public,anon,authenticated;
grant execute on function public.li_discovery_tick() to service_role;

create or replace function public.li_schedule_discovery(project_url text)
returns void language plpgsql security definer set search_path=pg_catalog as $$
declare secret_id uuid;
begin
 if project_url!~'^https://[a-z0-9]+\.supabase\.co$' or project_url is null then raise exception 'Expected Supabase project URL.'; end if;
 select id into secret_id from vault.secrets where name='papayai_li_endpoint';
 if secret_id is null then perform vault.create_secret(project_url,'papayai_li_endpoint','Papayai backend address');
 else perform vault.update_secret(secret_id,project_url); end if;
 perform cron.schedule('papayai-li-discovery','*/5 * * * *','select public.li_discovery_tick();');
end;
$$;
revoke all on function public.li_schedule_discovery(text) from public,anon,authenticated;
grant execute on function public.li_schedule_discovery(text) to service_role;
notify pgrst,'reload schema';
commit;
