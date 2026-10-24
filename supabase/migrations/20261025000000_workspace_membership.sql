-- Papayai migration 20261025000000: workspace a membership pro SEC-02.
-- Vytvari tabulky workspace a workspace_clen, pridava workspace_id na
-- osobni tabulky a backfilluje existici data do vychoziho workspace.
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

-- ============================================================
-- 6. BACKFILL: vychozi workspace pro kazdeho uzivatele v auth.users
-- a prirazeni vsech existujicich radku bez workspace_id.
-- ============================================================
do $$
declare
  u record;
  w uuid;
  t text;
begin
  for u in select id from auth.users loop
    select id into w from public.workspace_clen where uzivatel_id = u.id limit 1;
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
        'update public.%1$I set workspace_id = $1 where workspace_id is null', t) using w;
    end loop;
  end loop;
end $$;

-- ============================================================
-- 7. RLS POLITIKY
-- ============================================================
-- workspace: clen vidi svuj workspace; owner ho muze menit; vsichni
-- autentizovani smi vytvorit prvni vlastni workspace.
create policy if not exists workspace_cte on public.workspace
  for select to authenticated
  using (exists (
    select 1 from public.workspace_clen wc
    where wc.workspace_id = public.workspace.id and wc.uzivatel_id = auth.uid()
  ));

create policy if not exists workspace_vytvor on public.workspace
  for insert to authenticated
  with check (true);

create policy if not exists workspace_pis on public.workspace
  for all to authenticated
  using (exists (
    select 1 from public.workspace_clen wc
    where wc.workspace_id = public.workspace.id and wc.uzivatel_id = auth.uid() and wc.role = 'owner'
  ))
  with check (exists (
    select 1 from public.workspace_clen wc
    where wc.workspace_id = public.workspace.id and wc.uzivatel_id = auth.uid() and wc.role = 'owner'
  ));

-- workspace_clen: clen vidi sve clenstvi; owner spravuje clenstvi.
-- Vlozeni prvniho clenstvi (registrace) je povoleno vsem autentizovanym,
-- kteri jeste zadny workspace nemají; dalsi uz jen vlastnikovi.
create policy if not exists workspace_clen_cte on public.workspace_clen
  for select to authenticated
  using (uzivatel_id = auth.uid());

create policy if not exists workspace_clen_prvni on public.workspace_clen
  for insert to authenticated
  with check (uzivatel_id = auth.uid()
              and not exists (select 1 from public.workspace_clen wc
                              where wc.uzivatel_id = auth.uid()));

create policy if not exists workspace_clen_pis on public.workspace_clen
  for all to authenticated
  using (uzivatel_id = auth.uid() and exists (
    select 1 from public.workspace_clen wc2
    where wc2.workspace_id = public.workspace_clen.workspace_id
      and wc2.uzivatel_id = auth.uid() and wc2.role = 'owner'
  ))
  with check (uzivatel_id = auth.uid() and exists (
    select 1 from public.workspace_clen wc2
    where wc2.workspace_id = public.workspace_clen.workspace_id
      and wc2.uzivatel_id = auth.uid() and wc2.role = 'owner'
  ));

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
    execute format(
      'create policy if not exists cte_workspace_%1$s on public.%1$I for select to authenticated
       using ((select auth.uid()) is not null
              and owner_user_id = (select auth.uid())
              and workspace_id is not null
              and exists (select 1 from public.workspace_clen wc
                          where wc.workspace_id = public.%1$I.workspace_id
                            and wc.uzivatel_id = auth.uid()))', t);
    execute format(
      'create policy if not exists pis_workspace_%1$s on public.%1$I for all to authenticated
       using ((select auth.uid()) is not null
              and owner_user_id = (select auth.uid())
              and workspace_id is not null
              and exists (select 1 from public.workspace_clen wc
                          where wc.workspace_id = public.%1$I.workspace_id
                            and wc.uzivatel_id = auth.uid()))
       with check ((select auth.uid()) is not null
                   and owner_user_id = (select auth.uid())
                   and workspace_id is not null
                   and exists (select 1 from public.workspace_clen wc
                               where wc.workspace_id = public.%1$I.workspace_id
                                 and wc.uzivatel_id = auth.uid()))', t);
  end loop;
end $$;

-- ============================================================
-- KOMENTARE
-- ============================================================
comment on table public.workspace is 'Pracovni prostor — skupina dat patrici jednomu nebo vice uzivatelum.';
comment on table public.workspace_clen is 'Clenstvi uzivatele v pracovnim prostoru s roli.';
comment on column public.workspace_clen.role is 'Role: owner nebo member.';

commit;