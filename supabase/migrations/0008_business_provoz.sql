-- ============================================================
-- Papayai, migrace 8: BUSINESS vlna, zazemi a provoz.
--
-- JAK TO SPUSTIT
-- Supabase dashboard, SQL Editor, vlozit cely tenhle soubor a spustit.
-- Skript je IDEMPOTENTNI jako 0001 az 0007: tabulky jsou
-- "create table if not exists", indexy "create index if not exists",
-- politiky se nejdriv shodi a pak zalozi, spoustec taky, takze druhy
-- pruchod skonci ve stejnem stavu jako prvni a nic nesmaze.
--
-- PROC VZNIKA
-- BUSINESS vlna drzi ctyri nove kolekce v pristrojich (majetek,
-- smlouvy, predplatne, objednavky, viz preview/data.js, verze 13)
-- a serverove tabulky k nim musi stat driv, nez je nekdo zacne
-- synchronizovat. Do te doby se nesahaji: nejsou v KOLEKCE_NAHORU
-- a sklad.js je nezna. Zadny DROP stavajiciho, jen nove tabulky
-- vedle starych.
--
-- CO TABULKY NESOU
-- majetek: evidence s odpisem (nazev, cena, porizeno, let).
-- smlouvy: registr vcetne pojistek a revizi (druh), dodavatel, cena,
--   zacatek, konec a vypovedni lhuta ve dnech. Pripominka 30 dni pred
--   koncem se pocita, neuklada, sloupec na ni neni.
-- predplatne: naklady s datem dalsi platby (nazev, castka, dalsi).
-- objednavky: vydane objednavky s cislem vlastni rady.
-- ============================================================

create table if not exists public.majetek (
  id        text primary key,
  nazev     text not null default '',
  cena      numeric not null default 0,
  porizeno  date,
  let       int,
  data      jsonb not null default '{}'::jsonb,
  smazano   boolean not null default false,
  zmeneno   timestamptz not null default now()
);

comment on column public.majetek.let is
  'Pocet let odpisu. Rocni odpis je cena delena lety, pocita pristroj, ne databaze.';

create table if not exists public.smlouvy (
  id         text primary key,
  druh       text,
  dodavatel  text not null default '',
  nazev      text not null default '',
  cena       numeric not null default 0,
  zacatek    date,
  konec      date,
  vypoved    int,
  poznamka   text,
  data       jsonb not null default '{}'::jsonb,
  smazano    boolean not null default false,
  zmeneno    timestamptz not null default now()
);

comment on column public.smlouvy.druh is
  'Druh zaznamu: contract, insurance nebo inspection. Jeden registr na vsechno, co bezi na papire.';

comment on column public.smlouvy.vypoved is
  'Vypovedni lhuta ve dnech. Pripominka je vzdy 30 dni pred koncem a pocita se v appce.';

create table if not exists public.predplatne (
  id        text primary key,
  nazev     text not null default '',
  castka    numeric not null default 0,
  dalsi     date,
  poznamka  text,
  data      jsonb not null default '{}'::jsonb,
  smazano   boolean not null default false,
  zmeneno   timestamptz not null default now()
);

comment on column public.predplatne.dalsi is
  'Datum dalsi platby. Po zaplaceni se posouva o mesic, od stavajiciho data, ne od dneska.';

create table if not exists public.objednavky (
  id         text primary key,
  cislo      text unique,
  dodavatel  text not null default '',
  castka     numeric not null default 0,
  datum      date,
  stav       text,
  poznamka   text,
  data       jsonb not null default '{}'::jsonb,
  smazano    boolean not null default false,
  zmeneno    timestamptz not null default now()
);

comment on column public.objednavky.cislo is
  'Cislo vlastni rady ve tvaru OBJ ROK/NNN. Poradi bere sekvence cislo_objednavky z migrace 0009.';

-- ============================================================
-- SPOUSTECE NA CAS ZMENY
-- ============================================================

do $$
declare t text;
begin
  foreach t in array array['majetek','smlouvy','predplatne','objednavky']
  loop
    execute format('drop trigger if exists dotkni_%1$s on public.%1$I', t);
    execute format(
      'create trigger dotkni_%1$s before insert or update on public.%1$I
       for each row execute function public.dotkni_se()', t);
  end loop;
end $$;

-- ============================================================
-- RYCHLOST
-- ============================================================

create index if not exists majetek_zmeneno     on public.majetek (zmeneno);
create index if not exists smlouvy_zmeneno     on public.smlouvy (zmeneno);
create index if not exists predplatne_zmeneno  on public.predplatne (zmeneno);
create index if not exists objednavky_zmeneno  on public.objednavky (zmeneno);
create index if not exists smlouvy_konec       on public.smlouvy (konec);
create index if not exists predplatne_dalsi    on public.predplatne (dalsi);

-- ============================================================
-- ZAMKY
-- Provozni data: prihlaseny clen tymu smi vsechno, neprihlaseny nic.
-- ============================================================

do $$
declare t text;
begin
  foreach t in array array['majetek','smlouvy','predplatne','objednavky']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists cte_%1$s on public.%1$I', t);
    execute format('drop policy if exists pis_%1$s on public.%1$I', t);
    execute format(
      'create policy cte_%1$s on public.%1$I for select
       using (public.je_nas())', t);
    execute format(
      'create policy pis_%1$s on public.%1$I for all
       using (public.je_nas()) with check (public.je_nas())', t);
  end loop;
end $$;
