begin;

-- Receipt AI scanner - konfigurace vision LLM ve vaultu. Klic patri vyhradne
-- do vaultu, cte ho jen service_role (nikdy browser, ani authenticated primo).
-- Zadny cron: scanner je user-facing (edge fn volana primo z klienta),
-- proto tu neni schedule ani pg_net volani.
-- Prefix papayai_ai_ = 11 znaku, spravne substring(name from 12) - viz
-- oprava 20261128360000_fio_config_key_prefix_fix.sql.

create or replace function public.ai_scanner_server_config()
returns jsonb language sql security definer set search_path=pg_catalog as $$
 select coalesce(jsonb_object_agg(substring(name from 12),decrypted_secret),'{}'::jsonb)
 from vault.decrypted_secrets where name in (
   'papayai_ai_AI_API_KEY','papayai_ai_AI_BASE_URL','papayai_ai_AI_MODEL');
$$;
revoke all on function public.ai_scanner_server_config() from public,anon,authenticated;
grant execute on function public.ai_scanner_server_config() to service_role;

create or replace function public.ai_scanner_config_status()
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare result jsonb:='{}'; k text;
begin
 if public.je_nas() is not true then
  raise exception 'Workspace owner required.' using errcode='42501';
 end if;
 foreach k in array array['AI_API_KEY','AI_BASE_URL','AI_MODEL'] loop
  result:=result||jsonb_build_object(k,exists(select 1 from vault.secrets where name='papayai_ai_'||k));
 end loop;
 return result;
end;
$$;
revoke all on function public.ai_scanner_config_status() from public,anon;
grant execute on function public.ai_scanner_config_status() to authenticated;

create or replace function public.ai_scanner_configure("values" jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare plain text; secret_id uuid;
begin
 if public.je_nas() is not true then
  raise exception 'Workspace owner required.' using errcode='42501';
 end if;
 if jsonb_typeof("values")<>'object' or "values" is null then raise exception 'Expected credential object.'; end if;

 -- AI_API_KEY (povinny pro funkci scanneru): prazdny = zadna zmena, stejne
 -- jako fio token. OpenRouter/OpenAI-compatible klic: dlouhy retezec bez mezer.
 if "values" ? 'AI_API_KEY' then
  plain:=btrim(coalesce("values"->>'AI_API_KEY',''));
  if plain<>'' then
   if length(plain)>4096 or length(plain)<16 or plain~'[[:space:]]' or plain~'^\*+$'
   then raise exception 'Invalid API key format.'; end if;
   select id into secret_id from vault.secrets where name='papayai_ai_AI_API_KEY';
   if secret_id is null then perform vault.create_secret(plain,'papayai_ai_AI_API_KEY','Papayai AI scanner API key');
   else perform vault.update_secret(secret_id,plain); end if;
  end if;
 end if;

 -- Optional klice: prazdna hodnota = smazat secret (fallback na default
 -- v edge fn: base url openrouter, model nemotron free).
 if "values" ? 'AI_BASE_URL' then
  plain:=btrim(coalesce("values"->>'AI_BASE_URL',''));
  if plain='' then
   delete from vault.secrets where name='papayai_ai_AI_BASE_URL';
  else
   if plain!~'^https://[^[:space:]]+$' or length(plain)>2048
   then raise exception 'AI_BASE_URL must be a https url.'; end if;
   select id into secret_id from vault.secrets where name='papayai_ai_AI_BASE_URL';
   if secret_id is null then perform vault.create_secret(plain,'papayai_ai_AI_BASE_URL','Papayai AI scanner base url');
   else perform vault.update_secret(secret_id,plain); end if;
  end if;
 end if;

 if "values" ? 'AI_MODEL' then
  plain:=btrim(coalesce("values"->>'AI_MODEL',''));
  if plain='' then
   delete from vault.secrets where name='papayai_ai_AI_MODEL';
  else
   if length(plain)>200 then raise exception 'AI_MODEL too long.'; end if;
   select id into secret_id from vault.secrets where name='papayai_ai_AI_MODEL';
   if secret_id is null then perform vault.create_secret(plain,'papayai_ai_AI_MODEL','Papayai AI scanner model');
   else perform vault.update_secret(secret_id,plain); end if;
  end if;
 end if;

 return public.ai_scanner_config_status();
end;
$$;
revoke all on function public.ai_scanner_configure(jsonb) from public,anon;
grant execute on function public.ai_scanner_configure(jsonb) to authenticated;

create or replace function public.ai_scanner_remove()
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
begin
 if public.je_nas() is not true then
  raise exception 'Workspace owner required.' using errcode='42501';
 end if;
 delete from vault.secrets where name in (
   'papayai_ai_AI_API_KEY','papayai_ai_AI_BASE_URL','papayai_ai_AI_MODEL');
 return public.ai_scanner_config_status();
end;
$$;
revoke all on function public.ai_scanner_remove() from public,anon;
grant execute on function public.ai_scanner_remove() to authenticated;

commit;
