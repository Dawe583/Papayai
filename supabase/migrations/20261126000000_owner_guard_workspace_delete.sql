-- Papayai migration 20261126000000: oprava owner guard pro smazany workspace.
-- Forward-only; opravuje nekonzistenci z 20261125000000: cascade delete
-- workspace spousti guard pro jeste existujici (mizejici) workspace a zablokuje
-- smazani celeho workspace i testovacich/provisionovych instanci. Guard ma
-- kontrolovat jen zazijici workspace.
create or replace function private.workspace_kontrola_owneru()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  zmenene_workspace uuid;
  pocet_owneru integer;
begin
  zmenene_workspace := coalesce(
    case when tg_op in ('DELETE', 'UPDATE') then old.workspace_id end,
    case when tg_op in ('INSERT', 'UPDATE') then new.workspace_id end
  );
  if zmenene_workspace is null then
    return null;
  end if;
  -- Workspace, ktery se prave maze (cascade), zadneho ownera mit nemusi:
  -- guard hlida jen zijici workspace, jinak by delete workspace nebyl mozny.
  if not exists (select 1 from public.workspace where id = zmenene_workspace) then
    return null;
  end if;
  select count(*) into pocet_owneru
  from public.workspace_clen
  where workspace_id = zmenene_workspace and role = 'owner';
  if pocet_owneru = 0 then
    raise exception 'workspace % must keep at least one owner', zmenene_workspace
      using errcode = '23514';
  end if;
  return null;
end;
$$;

comment on function private.workspace_kontrola_owneru() is
  'Deferred owner guard: zijici workspace musi mit aspon jednoho ownera; mazejici se workspace preskoci.';
