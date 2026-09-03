-- ============================================================
-- Papayai, migrace 7: BUSINESS vlna, lide kolem zakazky.
--
-- JAK TO SPUSTIT
-- Supabase dashboard, SQL Editor, vlozit cely tenhle soubor a spustit.
-- Skript je IDEMPOTENTNI jako 0001 az 0006: tabulky jsou
-- "create table if not exists", indexy "create index if not exists",
-- politiky se nejdriv shodi a pak zalozi, spoustec taky, takze druhy
-- pruchod skonci ve stejnem stavu jako prvni a nic nesmaze.
--
-- PROC VZNIKA
-- BUSINESS vlna drzi tri nove kolekce v pristrojich (kontakty, ukoly,
-- cesty, viz preview/data.js, verze 13) a serverove tabulky k nim musi
-- stat driv, nez je nekdo zacne synchronizovat. Do te doby se nesahaji:
-- nejsou v KOLEKCE_NAHORU a sklad.js je nezna. Zadny DROP stavajiciho,
-- jen nove tabulky vedle starych.
--
-- CO TABULKY NESOU
-- kontakty: osoby u klienta (klient, jmeno, role, mail, tel).
-- ukoly: todo s prioritou a deadlinem, hotovo je datum splneni.
-- cesty: kilometrovnik (datum, odkud, kam, km, ucel, sazba).
-- Zbytek tvaru nese sloupec data jsonb jako vsude v 0001.
-- ============================================================

create table if not exists public.kontakty (
  id        text primary key,
  klient    text references public.klienti(id) on delete set null,
  jmeno     text not null default '',
  role      text,
  mail      text,
  tel       text,
  data      jsonb not null default '{}'::jsonb,
  smazano   boolean not null default false,
  zmeneno   timestamptz not null default now()
);

comment on table public.kontakty is
  'Kontaktni osoby u klientu. Po smazani karty se odvazou, ne smazou: jmeno v archivu zustava.';

create table if not exists public.ukoly (
  id        text primary key,
  text      text not null default '',
  priorita  int,
  deadline  date,
  hotovo    date,
  kdo       text not null default '',
  data      jsonb not null default '{}'::jsonb,
  smazano   boolean not null default false,
  zmeneno   timestamptz not null default now()
);

comment on column public.ukoly.priorita is
  'Priorita 1 az 3: dnes, tyden, nekdy.';

create table if not exists public.cesty (
  id        text primary key,
  datum     date,
  odkud     text,
  kam       text,
  km        numeric not null default 0,
  ucel      text,
  sazba     numeric not null default 0,
  kdo       text not null default '',
  data      jsonb not null default '{}'::jsonb,
  smazano   boolean not null default false,
  zmeneno   timestamptz not null default now()
);

comment on column public.cesty.sazba is
  'Sazba za kilometr u jizdy. Meni se, proto se pise ke kazde jizde, ne do nastaveni.';

-- ============================================================
-- SPOUSTECE NA CAS ZMENY
-- Ta funkce uz stoji v 0001, tady se jen pripoji nove tabulky.
-- ============================================================

do $$
declare t text;
begin
  foreach t in array array['kontakty','ukoly','cesty']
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

create index if not exists kontakty_zmeneno  on public.kontakty (zmeneno);
create index if not exists ukoly_zmeneno     on public.ukoly (zmeneno);
create index if not exists cesty_zmeneno     on public.cesty (zmeneno);
create index if not exists kontakty_klient   on public.kontakty (klient);
create index if not exists ukoly_deadline    on public.ukoly (deadline);

-- ============================================================
-- ZAMKY
-- Provozni data: prihlaseny clen tymu smi vsechno, neprihlaseny nic.
-- Taz politika jako v 0001, jmeno funkce je_nas() plati dal.
-- ============================================================

do $$
declare t text;
begin
  foreach t in array array['kontakty','ukoly','cesty']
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
