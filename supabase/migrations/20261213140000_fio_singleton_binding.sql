begin;

-- Fio pripojeni je jeden globalni bankovni token. Vazbu na workspace proto
-- nesmi menit jiny vlastnik: odklonil by cizi bankovni tok do sveho workspace.
-- Zmena vazby vyzaduje token ve stejnem volani; prvni vazba token take.

create or replace function public.fio_config_status()
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare result jsonb:='{}'; k text; bound uuid;
begin
 if public.je_ownerem() is not true then
  raise exception 'Workspace owner required.' using errcode='42501';
 end if;
 select decrypted_secret::uuid into bound from vault.decrypted_secrets
  where name='papayai_fio_FIO_WORKSPACE_ID';
 if bound is not null and not exists(
   select 1 from public.workspace_clen wc
   where wc.workspace_id=bound and wc.uzivatel_id=auth.uid() and wc.role='owner') then
  raise exception 'Workspace owner required.' using errcode='42501';
 end if;
 foreach k in array array['FIO_TOKEN','FIO_WORKSPACE_ID'] loop
  result:=result||jsonb_build_object(k,exists(select 1 from vault.secrets where name='papayai_fio_'||k));
 end loop;
 return result;
end;
$$;
revoke all on function public.fio_config_status() from public,anon;
grant execute on function public.fio_config_status() to authenticated;

create or replace function public.fio_configure("values" jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare plain text; secret_id uuid; requested uuid; bound uuid;
begin
 if public.je_ownerem() is not true then
  raise exception 'Workspace owner required.' using errcode='42501';
 end if;
 if jsonb_typeof("values")<>'object' or "values" is null then raise exception 'Expected credential object.'; end if;

 select decrypted_secret::uuid into bound from vault.decrypted_secrets
  where name='papayai_fio_FIO_WORKSPACE_ID';

 -- Cilovy workspace: explicitni uuid, jinak prvni workspace volajiciho.
 if "values" ? 'FIO_WORKSPACE_ID' then
  plain:=btrim(coalesce("values"->>'FIO_WORKSPACE_ID',''));
  if plain<>'' then
   begin requested:=plain::uuid; exception when others then raise exception 'FIO_WORKSPACE_ID must be a uuid.'; end;
  end if;
 end if;
 if requested is null then
  select wc.workspace_id into requested from public.workspace_clen wc
  where wc.uzivatel_id=auth.uid() and wc.role='owner'
  order by wc.created_at, wc.workspace_id limit 1;
 end if;
 if requested is null then raise exception 'No owned workspace.'; end if;
 if not exists(select 1 from public.workspace_clen wc
               where wc.workspace_id=requested and wc.uzivatel_id=auth.uid() and wc.role='owner') then
  raise exception 'Caller is not an owner of that workspace.' using errcode='42501';
 end if;

 -- Existujici pripojeni smi menit jen vlastnik jiz svazaneho workspace.
 if bound is not null and not exists(
   select 1 from public.workspace_clen wc
   where wc.workspace_id=bound and wc.uzivatel_id=auth.uid() and wc.role='owner') then
  raise exception 'Workspace owner required.' using errcode='42501';
 end if;

 plain:=btrim(coalesce("values"->>'FIO_TOKEN',''));
 if plain<>'' then
  if length(plain)>4096 or length(plain)<16 or plain~'[[:space:]]' or plain~'^\*+$'
  then raise exception 'Invalid token format.'; end if;
 end if;

 -- Prvni vazba i zmena workspace musi prijit s tokenem v jednom volani.
 if bound is null and plain='' then
  raise exception 'Fio token is required for the initial binding.';
 end if;
 if bound is not null and bound<>requested and plain='' then
  raise exception 'Changing the Fio workspace requires the bank token.';
 end if;

 if bound is distinct from requested then
  select id into secret_id from vault.secrets where name='papayai_fio_FIO_WORKSPACE_ID';
  if secret_id is null then
   perform vault.create_secret(requested::text,'papayai_fio_FIO_WORKSPACE_ID','Papayai Fio import target workspace');
  else
   perform vault.update_secret(secret_id,requested::text);
  end if;
 end if;

 if plain<>'' then
  select id into secret_id from vault.secrets where name='papayai_fio_FIO_TOKEN';
  if secret_id is null then
   perform vault.create_secret(plain,'papayai_fio_FIO_TOKEN','Papayai Fio banka read-only token');
  else
   perform vault.update_secret(secret_id,plain);
  end if;
 end if;

 return public.fio_config_status();
end;
$$;
revoke all on function public.fio_configure(jsonb) from public,anon;
grant execute on function public.fio_configure(jsonb) to authenticated;

create or replace function public.fio_import_now()
returns bigint language plpgsql security definer set search_path=pg_catalog as $$
declare config jsonb; endpoint text; request_id bigint;
begin
 if public.je_ownerem() is not true then
  raise exception 'Workspace owner required.' using errcode='42501';
 end if;
 config:=public.fio_server_config();
 if not (config ?& array['FIO_TOKEN','FIO_SCHEDULER_SECRET','FIO_WORKSPACE_ID']) then
  raise exception 'Fio token or workspace is not configured.';
 end if;
 -- Manualni import smi spustit jen vlastnik svazaneho workspace.
 if not exists(select 1 from public.workspace_clen wc
               where wc.workspace_id=(config->>'FIO_WORKSPACE_ID')::uuid
                 and wc.uzivatel_id=auth.uid() and wc.role='owner') then
  raise exception 'Workspace owner required.' using errcode='42501';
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

notify pgrst, 'reload schema';
commit;
