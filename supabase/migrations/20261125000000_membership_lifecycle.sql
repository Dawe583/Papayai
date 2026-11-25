-- Papayai migration 20261125000000: membership lifecycle opravy (RLS-MEMBERSHIP-REPAIR-01).
-- Schvalene semantiky: kontrolovane vytvoreni prvniho ownera, zadny arbitrary
-- claim ciziho workspace, zakaz odstraneni/degradace posledniho ownera mimo
-- atomicky prenos, idempotentni signup/backfill provision, owner-only
-- viditelnost business radku beze zmeny.
-- Forward-only: zadny DROP TABLE, zadne mazani dat. Re-running is safe.

begin;

-- ============================================================
-- 1. PRVNI CLENSTVI MUSI BYT OWNER
-- Bez tohoto doplnku mohlo vzniknout workspace s jedinym memberem,
-- ktery nikdy nemuze spravovat clenstvi (pis politika vyzaduje ownera).
-- ============================================================
drop policy if exists workspace_clen_prvni on public.workspace_clen;
create policy workspace_clen_prvni on public.workspace_clen
  for insert to authenticated
  with check (uzivatel_id = auth.uid()
              and role = 'owner'
              and not private.workspace_has_membership()
              and private.workspace_bez_clenu(public.workspace_clen.workspace_id));

-- ============================================================
-- 2. POSLEDNI OWNER SE NESMI ODSTRANIT ANI DEGRADOVAT
-- Constraint trigger se vyhodnocuje jako DEFERRED: atomicky prenos
-- vlastnictvi v ramci jedne transakce (degradovat + povysit) projde,
-- protoze kontrola bezi az pred commitem.
-- ============================================================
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

revoke all on function private.workspace_kontrola_owneru() from public, anon, authenticated;

drop trigger if exists workspace_owner_guard on public.workspace_clen;
create constraint trigger workspace_owner_guard
  after insert or update or delete on public.workspace_clen
  deferrable initially deferred
  for each row execute function private.workspace_kontrola_owneru();

-- ============================================================
-- 3. IDEMPOTENTNI PROVISION: prvni workspace uzivatele
-- Advisory lock serializuje soubezne pokusy o zalozeni workspace
-- tehoz uzivatele; opakovane volani vrati existujici workspace.
-- SECURITY DEFINER: cte/vytvari radek i bez hotoveho clenstvi,
-- ale vystup je vzdy membership v roli owner pro volajiciho uzivatele.
-- ============================================================
create or replace function private.zajisti_vlastni_workspace()
returns uuid
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_uid uuid := auth.uid();
  v_workspace uuid;
begin
  if v_uid is null then
    raise exception 'authenticated user required' using errcode = '28000';
  end if;
  perform pg_advisory_xact_lock(hashtext(v_uid::text));
  select wc.workspace_id into v_workspace
  from public.workspace_clen wc
  where wc.uzivatel_id = v_uid
  order by wc.created_at, wc.workspace_id
  limit 1;
  if v_workspace is not null then
    return v_workspace;
  end if;
  insert into public.workspace (nazev) values ('Osobní workspace') returning id into v_workspace;
  insert into public.workspace_clen (workspace_id, uzivatel_id, role)
    values (v_workspace, v_uid, 'owner');
  return v_workspace;
end;
$$;

revoke all on function private.zajisti_vlastni_workspace() from public, anon, authenticated;
grant execute on function private.zajisti_vlastni_workspace() to authenticated;

-- ============================================================
-- 4. ATOMICKY PRENOS VLASTNICTVI
-- V jedne transakci povysi ciloveho clena na ownera a degraduje
-- vsechny ostatni ownery na membera; volajici musi byt owner.
-- Deferred constraint trigger po COMMITu overi, ze owner existuje.
-- ============================================================
create or replace function private.prenes_vlastnictvi(p_workspace_id uuid, p_novy_owner uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
  if auth.uid() is null then
    raise exception 'authenticated user required' using errcode = '28000';
  end if;
  if private.workspace_role(p_workspace_id) is distinct from 'owner' then
    raise exception 'only an owner can transfer workspace ownership' using errcode = '42501';
  end if;
  if p_novy_owner is null then
    raise exception 'new owner is required' using errcode = '23502';
  end if;
  if not exists (
    select 1 from public.workspace_clen
    where workspace_id = p_workspace_id and uzivatel_id = p_novy_owner
  ) then
    raise exception 'new owner must already be a workspace member' using errcode = '23503';
  end if;
  update public.workspace_clen
  set role = 'owner'
  where workspace_id = p_workspace_id and uzivatel_id = p_novy_owner;
  update public.workspace_clen
  set role = 'member'
  where workspace_id = p_workspace_id and role = 'owner' and uzivatel_id <> p_novy_owner;
end;
$$;

revoke all on function private.prenes_vlastnictvi(uuid, uuid) from public, anon, authenticated;
grant execute on function private.prenes_vlastnictvi(uuid, uuid) to authenticated;

-- ============================================================
-- 5. SIGNUP TRIGGER: nove vytvoreny ucet dostane vlastni workspace
-- Idempotentni pres zajisti_vlastni_workspace; beznej opakovany signup
-- ani backfill nevytvari duplicity.
-- ============================================================
create or replace function private.zajisti_workspace_po_registraci()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_workspace uuid;
begin
  perform pg_advisory_xact_lock(hashtext(new.id::text));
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
  -- Provision nesmi shodit registraci; prvni pouziti aplikace je
  -- idempotentni a workspace doplni dodatecne.
  return new;
end;
$$;

revoke all on function private.zajisti_workspace_po_registraci() from public, anon, authenticated;

drop trigger if exists workspace_po_registraci on auth.users;
create trigger workspace_po_registraci
  after insert on auth.users
  for each row execute function private.zajisti_workspace_po_registraci();

comment on function private.zajisti_vlastni_workspace() is 'Idempotentni provision prvniho workspace uzivatele; serializovano advisory lockem.';
comment on function private.prenes_vlastnictvi(uuid, uuid) is 'Atomicky prenos vlastnictvi workspace na existujiciho clena; volajici musi byt owner.';

commit;
