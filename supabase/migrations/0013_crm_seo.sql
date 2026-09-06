-- ============================================================
-- Papayai, migrace 13: CRM a SEO vlna 16.
--
-- JAK TO SPUSTIT
-- Supabase dashboard, SQL Editor, vlozit cely tenhle soubor a spustit.
-- Skript je IDEMPOTENTNI jako 0001 az 0009: tabulky jsou
-- "create table if not exists", indexy "create index if not exists",
-- politiky a spoustece se nejdriv shodi a pak zalozi, takze druhy
-- pruchod skonci ve stejnem stavu jako prvni a nic nemaze.
--
-- PROC VZNIKA
-- Vlna 16 drzi tri nove kolekce v pristrojich (sekvence, seoData
-- a schuzky, viz docs/39-vlna16.md) a serverove tabulky k nim musi
-- stat driv, nez je nekdo zacne synchronizovat. Do te doby se
-- nesahaji: nejsou v KOLEKCE_NAHORU a sklad.js je nezna. Zadny DROP
-- stavajici tabulky ani sloupce, jen nove tabulky vedle starych.
--
-- CO TABULKY NESOU
-- sekvence: spustene follow up behy (klient, sablona, start). Kroky
--   behu vcetne ukolu ziji ve sloupci data, protoze je to zaznam
--   jednoho behu, ne sdileny slovnik.
-- seoData: jeden radek s id 'hlavni', vsechno ostatni (slova, audit,
--   linky, ai, gsc) zije ve sloupci data. SEO je jedno pracoviste
--   s jednim stavem, ne rada radku.
-- schuzky: domluvene schuzky (den, nazev, kde). Pripominka se nepise,
--   schuzka je udalost v kalendari, ne ukol.
-- ============================================================

create table if not exists public.sekvence (
  id       text primary key,
  klient   text,
  sablona  text,
  nazev    text not null default '',
  start    date,
  data     jsonb not null default '{}'::jsonb,
  smazano  boolean not null default false,
  zmeneno  timestamptz not null default now()
);

comment on column public.sekvence.sablona is
  'Sablona behu: jemna, prima nebo tepla. Kroky se kopiruji do data, zmena sablony bezici beh neprepise.';

create table if not exists public.seodata (
  id       text primary key,
  data     jsonb not null default '{}'::jsonb,
  smazano  boolean not null default false,
  zmeneno  timestamptz not null default now()
);

comment on table public.seodata is
  'SEO pracoviste, jeden radek s id hlavni. Slova, audit, linky, ai a gsc ziji ve sloupci data.';

create table if not exists public.schuzky (
  id       text primary key,
  den      date,
  nazev    text not null default '',
  kde      text not null default '',
  data     jsonb not null default '{}'::jsonb,
  smazano  boolean not null default false,
  zmeneno  timestamptz not null default now()
);

comment on column public.schuzky.kde is
  'Misto nebo odkaz na hovor. Poznamka, ne podminka: schuzka bez mista plati.';

-- ============================================================
-- SPOUSTECE NA CAS ZMENY
-- ============================================================

do $$
declare t text;
begin
  foreach t in array array['sekvence','seodata','schuzky']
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

create index if not exists sekvence_zmeneno  on public.sekvence (zmeneno);
create index if not exists seodata_zmeneno on public.seodata (zmeneno);
create index if not exists schuzky_zmeneno   on public.schuzky (zmeneno);
create index if not exists sekvence_klient   on public.sekvence (klient);
create index if not exists schuzky_den       on public.schuzky (den);

-- ============================================================
-- ZAMKY
-- Provozni data: prihlaseny clen tymu smi vsechno, neprihlaseny nic.
-- ============================================================

do $$
declare t text;
begin
  foreach t in array array['sekvence','seodata','schuzky']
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
