-- ============================================================
-- QuantX, základ databáze. Okruhy 1 az 3 z docs/16-backlog.md.
--
-- JAK TO SPUSTIT
-- Supabase dashboard, SQL Editor, vložit celý tenhle soubor a spustit.
-- Skript je IDEMPOTENTNÍ: dá se pustit znovu, nic nerozbije a nic
-- nesmaže. Všechno je "if not exists" nebo "create or replace".
--
-- PROČ TO NESPUSTIL AGENT SÁM
-- Klíč sb_secret_ umí číst a psát data přes PostgREST, ale zakládat
-- tabulky ne. DDL chce osobní přístupový token (sbp_), který je admin
-- k celému účtu, a ten si do chatu dávat nemá cenu. Tohle je bezpečnější
-- cesta: schéma leží ve verzované podobě v repozitáři a spustí ho člověk.
--
-- ZÁSADNÍ ROZHODNUTÍ, KTERÁ JSOU V TOM ZAPSANÁ
--
-- 1. RLS JE ZAPNUTÁ VŠUDE A NENÍ TO OZDOBA. Veřejný klíč appky leží
--    v commitnutém index.html, protože appka je jeden statický soubor.
--    Bez RLS by si obsah přečetl každý, kdo si zobrazí zdroj stránky.
--    Nepřihlášený nesmí nic, ani čtení.
--
-- 2. TŘI LIDÉ VE FIRMĚ VIDÍ NA VŠECHNO. Je to vědomé rozhodnutí, ne
--    lenost. Appka sloupec kdo má, ale používá ho jako FILTR NA DISPLEJI
--    (přepínač Já a Všichni), ne jako hranici oprávnění. Dělat z něj
--    bezpečnostní hranici by znamenalo, že Max neuvidí Davidovu zakázku
--    ani v pohledu Všichni, což je proti tomu, k čemu ten přepínač je.
--
-- 3. KAŽDÝ ŘÁDEK MÁ zmeneno A smazano. Bez toho je synchronizace
--    "poslední zápis vyhrává" nad celým přístrojem. smazano je měkké
--    mazání: řádek smazaný na telefonu se musí umět propsat nahoru,
--    a kdyby prostě zmizel, druhé zařízení by ho poslalo zpátky.
--
-- 4. ČÍSLA FAKTUR JDOU ZE SEKVENCE, ne z maxima v prohlížeči. Dnes se
--    počítají jako max plus jedna nad lokálním polem, takže dva lidé
--    nebo dvě zařízení vyrobí totéž číslo dokladu. To je účetní problém,
--    ne technický detail. DŮSLEDEK: fakturovat offline nepůjde.
--
-- 5. NASTAVENÍ PŘÍSTROJE SEM NEPATŘÍ. Vzhled, zvuk, zámek, mikrofon
--    a sloty lišty zůstávají jen v telefonu. Kdyby šly nahoru, přepnul
--    by si Max vzhled a Davidovi by se přeskládala lišta.
--
-- 6. TABULKA NA HODINY TU NENÍ. David evidenci hodin ruší celou, viz
--    položka 3 v backlogu. Zakládat tabulku pro data, která mají příští
--    týden zaniknout, je práce na vyhození.
--
-- 7. TŘI TABULKY MAJÍ JEN JSONB. U nabídek, nákladů a rozhodnutí se
--    tvar záznamu z kódu doložit nedal, a vymýšlet si sloupce, které
--    jsem neviděl, by byla lež. Až se tvar ustálí, dostanou sloupce.
--    Sloupec data jsonb má ostatně KAŽDÁ tabulka, takže se při změně
--    tvaru nic neztratí ani jinde.
-- ============================================================

-- ============================================================
-- SPOLEČNÉ NÁŘADÍ
-- ============================================================

-- Čas poslední změny se nedoplňuje z prohlížeče, ale z databáze.
-- Hodiny na telefonu jdou špatně a jde o to, kdo zapsal později.
create or replace function public.dotkni_se()
returns trigger
language plpgsql
as $$
begin
  new.zmeneno = now();
  return new;
end;
$$;

-- Je ten, kdo se ptá, přihlášený člověk z týmu? Jedno místo, ať se to
-- pravidlo nemusí opisovat do každé politiky zvlášť.
create or replace function public.je_nas()
returns boolean
language sql
stable
as $$
  select auth.role() = 'authenticated';
$$;

-- ============================================================
-- PROFILY
-- Most mezi Supabase a appkou. Appka zná lidi jako řetězce
-- (max, david, oliver), Supabase jako UUID. Bez týhle tabulky se
-- sloupec kdo nedá spárovat s přihlášeným účtem.
-- ============================================================

create table if not exists public.profily (
  uid       uuid primary key references auth.users(id) on delete cascade,
  clovek    text not null unique,
  jmeno     text not null default '',
  gh        text not null default '',
  zmeneno   timestamptz not null default now()
);

comment on column public.profily.clovek is
  'Id člověka tak, jak ho zná appka v nastaveni.lide, tedy max, david, oliver.';

-- ============================================================
-- FIRMA
-- Firemní nastavení, jeden jediný řádek. Sazba, zůstatek, daňový
-- režim, limit DPH, ceník. Tohle je sdílené, na rozdíl od nastavení
-- přístroje, které zůstává v telefonu.
-- ============================================================

create table if not exists public.firma (
  id              int primary key default 1 check (id = 1),
  sazba           numeric,
  zustatek        numeric,
  zustatekKdy     date,
  osobniOdber     numeric,
  danovyRezim     text,
  pausalniDan     numeric,
  rezerva         numeric,
  limitDPH        numeric,
  limitDPHihned   boolean,
  cenik           jsonb not null default '[]'::jsonb,
  data            jsonb not null default '{}'::jsonb,
  zmeneno         timestamptz not null default now()
);

-- ============================================================
-- PROVOZNÍ DATA
-- ============================================================

create table if not exists public.klienti (
  id         text primary key,
  jmeno      text not null default '',
  ico        text,
  kontakt    text,
  odkud      text,
  mesto      text,
  poznamka   text,
  prvni      date,
  zdroj      text,
  stav       text,
  zdrojUrl   text,
  data       jsonb not null default '{}'::jsonb,
  smazano    boolean not null default false,
  zmeneno    timestamptz not null default now()
);

create table if not exists public.zakazky (
  id          text primary key,
  cislo       text,
  klient      text references public.klienti(id) on delete set null,
  nazev       text not null default '',
  typ         text,
  faze        int,
  cenaTyp     text,
  cena        numeric,
  zaloha      numeric,
  termin      date,
  odhad       numeric,
  dalsiKrok   text,
  odkazy      jsonb not null default '[]'::jsonb,
  checklist   jsonb not null default '[]'::jsonb,
  historie    jsonb not null default '[]'::jsonb,
  kdo         text not null default '',
  data        jsonb not null default '{}'::jsonb,
  smazano     boolean not null default false,
  zmeneno     timestamptz not null default now()
);

-- Číslo dokladu ze sekvence. Viz rozhodnutí 4 v hlavičce: lokální
-- maximum plus jedna vyrobí dvěma lidem totéž číslo.
create sequence if not exists public.cislo_faktury start 1;

create table if not exists public.platby (
  id          text primary key,
  zakazka     text references public.zakazky(id) on delete set null,
  cislo       text unique,
  castka      numeric not null default 0,
  druh        text,
  vystaveno   date,
  splatnost   date,
  zaplaceno   date,
  data        jsonb not null default '{}'::jsonb,
  smazano     boolean not null default false,
  zmeneno     timestamptz not null default now()
);

comment on column public.platby.zakazka is
  'Po smazání zakázky se odváže, ne smaže. Zaplacená faktura je fakt, i když zakázka zmizela.';

create table if not exists public.sliby (
  id        text primary key,
  text      text not null default '',
  komu      text,
  termin    date,
  splneno   date,
  kdo       text not null default '',
  data      jsonb not null default '{}'::jsonb,
  smazano   boolean not null default false,
  zmeneno   timestamptz not null default now()
);

create table if not exists public.zapisy (
  id         text primary key,
  text       text not null default '',
  prepis     text,
  zdroj      text,
  vazba      text,
  navrh      text,
  zarazeno   boolean not null default false,
  cas        timestamptz,
  kdo        text not null default '',
  data       jsonb not null default '{}'::jsonb,
  smazano    boolean not null default false,
  zmeneno    timestamptz not null default now()
);

-- Tři tabulky, jejichž tvar se z kódu doložit nedal. Viz rozhodnutí 7.
create table if not exists public.nabidky (
  id        text primary key,
  kdo       text not null default '',
  data      jsonb not null default '{}'::jsonb,
  smazano   boolean not null default false,
  zmeneno   timestamptz not null default now()
);

create table if not exists public.naklady (
  id        text primary key,
  data      jsonb not null default '{}'::jsonb,
  smazano   boolean not null default false,
  zmeneno   timestamptz not null default now()
);

create table if not exists public.rozhodnuti (
  id        text primary key,
  data      jsonb not null default '{}'::jsonb,
  smazano   boolean not null default false,
  zmeneno   timestamptz not null default now()
);

-- ============================================================
-- DATA TÝMU
-- Okruh 1. Tohle appka jen ČTE, nikdy do toho nezapisuje, takže tu
-- není žádný konflikt a žádná migrace uživatelských dat. Píše sem
-- GitHub Action svým vlastním klíčem. Tím zmizí hodinové commity,
-- které tvořily 69 ze 100 posledních.
-- ============================================================

create table if not exists public.tym (
  id        int primary key default 1 check (id = 1),
  snimek    jsonb not null default '{}'::jsonb,
  zmeneno   timestamptz not null default now()
);

create table if not exists public.nalezy (
  id        int primary key default 1 check (id = 1),
  snimek    jsonb not null default '{}'::jsonb,
  zmeneno   timestamptz not null default now()
);

-- ============================================================
-- SPOUŠTĚČE NA ČAS ZMĚNY
-- ============================================================

do $$
declare t text;
begin
  foreach t in array array['profily','firma','klienti','zakazky','platby','sliby',
                           'zapisy','nabidky','naklady','rozhodnuti','tym','nalezy']
  loop
    execute format('drop trigger if exists dotkni_%1$s on public.%1$I', t);
    execute format(
      'create trigger dotkni_%1$s before insert or update on public.%1$I
       for each row execute function public.dotkni_se()', t);
  end loop;
end $$;

-- ============================================================
-- RYCHLOST
-- Synchronizace se ptá vždycky stejně: co se změnilo od minule.
-- ============================================================

create index if not exists klienti_zmeneno    on public.klienti (zmeneno);
create index if not exists zakazky_zmeneno    on public.zakazky (zmeneno);
create index if not exists platby_zmeneno     on public.platby (zmeneno);
create index if not exists sliby_zmeneno      on public.sliby (zmeneno);
create index if not exists zapisy_zmeneno     on public.zapisy (zmeneno);
create index if not exists nabidky_zmeneno    on public.nabidky (zmeneno);
create index if not exists naklady_zmeneno    on public.naklady (zmeneno);
create index if not exists rozhodnuti_zmeneno on public.rozhodnuti (zmeneno);
create index if not exists zakazky_klient     on public.zakazky (klient);
create index if not exists platby_zakazka     on public.platby (zakazka);

-- ============================================================
-- ZÁMKY
-- Tohle je ta část, na které stojí bezpečnost celé appky. Bez ní si
-- obsah přečte každý, kdo si zobrazí zdroj stránky, protože veřejný
-- klíč je v commitnutém index.html.
-- ============================================================

do $$
declare t text;
begin
  foreach t in array array['profily','firma','klienti','zakazky','platby','sliby',
                           'zapisy','nabidky','naklady','rozhodnuti','tym','nalezy']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists cte_%1$s on public.%1$I', t);
    execute format('drop policy if exists pis_%1$s on public.%1$I', t);
  end loop;
end $$;

-- Provozní data a nastavení: přihlášený člen týmu smí všechno.
-- Nepřihlášený nesmí nic, ani čtení. Viz rozhodnutí 2 v hlavičce.
do $$
declare t text;
begin
  foreach t in array array['profily','firma','klienti','zakazky','platby','sliby',
                           'zapisy','nabidky','naklady','rozhodnuti']
  loop
    execute format(
      'create policy cte_%1$s on public.%1$I for select
       using (public.je_nas())', t);
    execute format(
      'create policy pis_%1$s on public.%1$I for all
       using (public.je_nas()) with check (public.je_nas())', t);
  end loop;
end $$;

-- Data týmu: přihlášený je ČTE, ale nezapisuje. Zapisuje sem jedině
-- sběr svým tajným klíčem, který RLS obchází. Kdyby to appka směla
-- přepsat, stačilo by jedno špatné překreslení a snímek týmu je pryč.
create policy cte_tym on public.tym for select using (public.je_nas());
create policy cte_nalezy on public.nalezy for select using (public.je_nas());

-- ============================================================
-- ZALOŽENÍ PRVNÍHO ŘÁDKU TAM, KDE MÁ BÝT PRÁVĚ JEDEN
-- ============================================================

insert into public.firma (id) values (1) on conflict (id) do nothing;
insert into public.tym (id) values (1) on conflict (id) do nothing;
insert into public.nalezy (id) values (1) on conflict (id) do nothing;
