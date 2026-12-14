begin;

-- Dva soubezne prvni konfigurace mohou oba precist bound IS NULL a druhy
-- pak prepsat prvniho. Transakcni advisory lock serializuje celou zmenu
-- vazby; druha relace po commit prvni precte novy bound a skonci 42501.
create or replace function public.fio_configure("values" jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare plain text; secret_id uuid; requested uuid; bound uuid;
begin
 if public.je_ownerem() is not true then
  raise exception 'Workspace owner required.' using errcode='42501';
 end if;
 if jsonb_typeof("values")<>'object' or "values" is null then raise exception 'Expected credential object.'; end if;

 -- Serializace cteni a zapisu vazby; drzi se do konce transakce.
 perform pg_advisory_xact_lock(hashtextextended('papayai_fio_binding', 0));

 select decrypted_secret::uuid into bound from vault.decrypted_secrets
  where name='papayai_fio_FIO_WORKSPACE_ID';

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

notify pgrst, 'reload schema';
commit;
