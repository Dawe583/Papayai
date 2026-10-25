-- Papayai migration 20261025000000: workspace a membership pro SEC-02.
-- Vytvari tabulky workspace a workspace_clen, pridava workspace_id na
-- osobni tabulky a prirazuje data se znamym vlastnikem do jeho workspace.
-- Re-running this file is safe. Žádný DROP TABLE, žádné mazání dat.

begin;

-- ============================================================
-- 1. TABULKA WORKSPACE
-- ============================================================
create table if not exists public.workspace (
  id uuid primary key default gen_random_uuid(),
  nazev text not null,
  created_at timestamptz not null default now()
);

-- ============================================================
-- 2. TABULKA WORKSPACE_CLEN (MEMBERSHIP)
-- ============================================================
create table if not exists public.workspace_clen (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspace(id) on delete cascade,
  uzivatel_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member',
  created_at timestamptz not null default now(),
  unique (workspace_id, uzivatel_id)
);

-- ============================================================
-- 3. PRIDAT workspace_id NA OSOBNI TABULKY
-- Stejných 19 tabulek jako v 20260926180000_vlastnictvi_dat.sql.
-- ============================================================
do $$
declare t text;
begin
  foreach t in array array['klienti','zakazky','platby','sliby','zapisy',
                           'nabidky','naklady','rozhodnuti','checklisty',
                           'kontakty','aktivity','smlouvy','majetek','ukoly',
                           'cesty','predplatne','objednavky','schuzky','sekvence']
  loop
    execute format(
      'alter table public.%1$I add column if not exists workspace_id uuid references public.workspace(id)', t);
    execute format('create index if not exists %1$s_workspace on public.%1$I (workspace_id)', t);
  end loop;
end $$;

-- ============================================================
-- 4. SPOUSTEC DOPLNENI workspace_id PRED VLOZENIM
-- Klient workspace_id neposila; databaze ho odvozi z clenstvi.
-- ============================================================
create or replace function public.dopln_workspace()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if new.workspace_id is null then
    select w.id into new.workspace_id
    from public.workspace w
    join public.workspace_clen wc on wc.workspace_id = w.id
    where wc.uzivatel_id = auth.uid()
    order by wc.created_at, wc.workspace_id
    limit 1;
  end if;
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['klienti','zakazky','platby','sliby','zapisy',
                           'nabidky','naklady','rozhodnuti','checklisty',
                           'kontakty','aktivity','smlouvy','majetek','ukoly',
                           'cesty','predplatne','objednavky','schuzky','sekvence']
  loop
    execute format('drop trigger if exists workspace_%1$s on public.%1$I', t);
    execute format(
      'create trigger workspace_%1$s before insert on public.%1$I
       for each row execute function public.dopln_workspace()', t);
  end loop;
end $$;

-- ============================================================
-- 5. RLS NA WORKSPACE A WORKSPACE_CLEN
-- ============================================================
alter table public.workspace enable row level security;
alter table public.workspace_clen enable row level security;

-- RLS politiky pouzivaji SECURITY DEFINER funkce, aby cetly clenstvi bez rekurze.
-- Kazda funkce omezuje cteni na auth.uid().
-- Owner funkci SECURITY DEFINER musi obchazet RLS; workspace_clen nesmi mit FORCE ROW LEVEL SECURITY.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create or replace function private.workspace_role(p_workspace_id uuid)
returns text
language sql
stable
security definer
set search_path = pg_catalog
as $$
  select wc.role from public.workspace_clen wc
  where wc.workspace_id = p_workspace_id and wc.uzivatel_id = auth.uid()
  limit 1;
$$;

create or replace function private.workspace_has_membership()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog
as $$
  select exists (
    select 1 from public.workspace_clen wc
    where wc.uzivatel_id = auth.uid()
  );
$$;

create or replace function private.workspace_bez_clenu(p_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog
as $$
  select not exists (
    select 1 from public.workspace_clen wc
    where wc.workspace_id = p_workspace_id
  );
$$;

revoke all on function private.workspace_role(uuid) from public, anon, authenticated;
revoke all on function private.workspace_has_membership() from public, anon, authenticated;
revoke all on function private.workspace_bez_clenu(uuid) from public, anon, authenticated;
grant execute on function private.workspace_role(uuid) to authenticated;
grant execute on function private.workspace_has_membership() to authenticated;
grant execute on function private.workspace_bez_clenu(uuid) to authenticated;

-- ============================================================
-- 6. BACKFILL: vychozi workspace pro kazdeho uzivatele v auth.users
-- a prirazeni radku se znamym owner_user_id do jeho workspace.
-- ============================================================
do $$
declare
  u record;
  w uuid;
  t text;
begin
  for u in select id from auth.users loop
    select workspace_id into w from public.workspace_clen
    where uzivatel_id = u.id order by created_at, workspace_id limit 1;
    if w is null then
      insert into public.workspace (nazev) values ('Osobní workspace') returning id into w;
      insert into public.workspace_clen (workspace_id, uzivatel_id, role) values (w, u.id, 'owner');
    end if;

    foreach t in array array['klienti','zakazky','platby','sliby','zapisy',
                             'nabidky','naklady','rozhodnuti','checklisty',
                             'kontakty','aktivity','smlouvy','majetek','ukoly',
                             'cesty','predplatne','objednavky','schuzky','sekvence']
    loop
      execute format(
        'update public.%1$I set workspace_id = $1 where workspace_id is null and owner_user_id = $2', t) using w, u.id;
    end loop;
  end loop;
end $$;

-- ============================================================
-- 7. RLS POLITIKY
-- ============================================================
-- workspace: clen vidi svuj workspace; owner ho muze menit; vsichni
-- autentizovani smi vytvorit prvni vlastni workspace.
drop policy if exists workspace_cte on public.workspace;
create policy workspace_cte on public.workspace
  for select to authenticated
  using (private.workspace_role(public.workspace.id) is not null);

drop policy if exists workspace_vytvor on public.workspace;
create policy workspace_vytvor on public.workspace
  for insert to authenticated
  with check (true);

drop policy if exists workspace_pis on public.workspace;
create policy workspace_pis on public.workspace
  for all to authenticated
  using (private.workspace_role(public.workspace.id) = 'owner')
  with check (private.workspace_role(public.workspace.id) = 'owner');

-- workspace_clen: clen vidi sve clenstvi; owner spravuje clenstvi.
-- Vlozeni prvniho clenstvi (registrace) je povoleno vsem autentizovanym,
-- kteri jeste zadny workspace nemají; dalsi uz jen vlastnikovi.
-- Prvni clenstvi smi vzniknout jen v workspace BEZ zadneho clenu,
-- jinak by si kdo novy prilastil cizi workspace.
drop policy if exists workspace_clen_cte on public.workspace_clen;
create policy workspace_clen_cte on public.workspace_clen
  for select to authenticated
  using (uzivatel_id = auth.uid());

drop policy if exists workspace_clen_prvni on public.workspace_clen;
create policy workspace_clen_prvni on public.workspace_clen
  for insert to authenticated
  with check (uzivatel_id = auth.uid()
              and not private.workspace_has_membership()
              and private.workspace_bez_clenu(public.workspace_clen.workspace_id));

drop policy if exists workspace_clen_pis on public.workspace_clen;
create policy workspace_clen_pis on public.workspace_clen
  for all to authenticated
  using (private.workspace_role(public.workspace_clen.workspace_id) = 'owner')
  with check (private.workspace_role(public.workspace_clen.workspace_id) = 'owner');

-- ============================================================
-- 8. ROZSIRENI EXISTUJICICH RLS POLITIK NA OSOBNICH TABULKACH
-- Kazda polozka musi byt ve workspace, do ktereho patri vlastnik.
-- ============================================================
do $$
declare t text;
begin
  foreach t in array array['klienti','zakazky','platby','sliby','zapisy',
                           'nabidky','naklady','rozhodnuti','checklisty',
                           'kontakty','aktivity','smlouvy','majetek','ukoly',
                           'cesty','predplatne','objednavky','schuzky','sekvence']
  loop
    execute format('drop policy if exists cte_%1$s on public.%1$I', t);
    execute format('drop policy if exists pis_%1$s on public.%1$I', t);
    execute format('drop policy if exists cte_workspace_%1$s on public.%1$I', t);
    execute format(
      'create policy cte_workspace_%1$s on public.%1$I for select to authenticated
       using ((select auth.uid()) is not null
              and owner_user_id = (select auth.uid())
              and workspace_id is not null
              and private.workspace_role(public.%1$I.workspace_id) is not null)', t);
    execute format('drop policy if exists pis_workspace_%1$s on public.%1$I', t);
    execute format(
      'create policy pis_workspace_%1$s on public.%1$I for all to authenticated
       using ((select auth.uid()) is not null
              and owner_user_id = (select auth.uid())
              and workspace_id is not null
              and private.workspace_role(public.%1$I.workspace_id) is not null)
       with check ((select auth.uid()) is not null
                   and owner_user_id = (select auth.uid())
                   and workspace_id is not null
                   and private.workspace_role(public.%1$I.workspace_id) is not null)', t);
  end loop;
end $$;

-- ============================================================
-- KOMENTARE
-- ============================================================
comment on table public.workspace is 'Pracovni prostor — skupina dat patrici jednomu nebo vice uzivatelum.';
comment on table public.workspace_clen is 'Clenstvi uzivatele v pracovnim prostoru s roli.';
comment on column public.workspace_clen.role is 'Role: owner nebo member.';

commit;