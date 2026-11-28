begin;

-- Signup auto-provision selhaval potichu (exception when others pohltil
-- chybu): nove uzivatele nemeli clenstvi. Precizni pričinu nezname -
-- mozna advisory lock v auth trigger kontextu. Bootstrap RPC se stejnou
-- logikou bez zamku overene funguje; trigger zjednodusen na nej. Exception
-- handler zustava, ale loguje WARNING pro observabilitu.

create or replace function private.zajisti_workspace_po_registraci()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_workspace uuid;
begin
  select wc.workspace_id into v_workspace
  from public.workspace_clen wc
  where wc.uzivatel_id = new.id
  limit 1;
  if v_workspace is null then
    insert into public.workspace (nazev) values ('Osobní workspace') returning id into v_workspace;
    insert into public.workspace_clen (workspace_id, uzivatel_id, role)
      values (v_workspace, new.id, 'owner');
  end if;
  return new;
exception when others then
  -- Provision nesmi shodit registraci; Settings panel nabidne bootstrap
  -- jako fallback. Warning je viditelny v postgres logu.
  raise warning 'workspace provision failed for %: %', new.id, sqlerrm;
  return new;
end;
$$;

notify pgrst, 'reload schema';
commit;
