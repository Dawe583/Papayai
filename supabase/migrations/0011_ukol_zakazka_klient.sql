-- ============================================================
-- Papayai, migrace 11: ukol dostava zakazku a klienta.
--
-- JAK TO SPUSTIT
-- Supabase dashboard, SQL Editor, vlozit cely tenhle soubor a spustit.
-- Skript je IDEMPOTENTNI jako 0001 az 0010: sloupce jsou "add column
-- if not exists", cizi klice se zakladaji jen tehdy, kdyz jeste
-- nestoji, indexy jsou "create index if not exists", zadny DROP nad
-- stavajici tabulkou a zadny zapis, ktery by neco prepsal. Druhy
-- pruchod skonci ve stejnem stavu jako prvni.
--
-- PROC VZNIKA
-- Mezera M15 (scratchpad, mezery-business.md). Ukol nesl do vlny 16
-- jenom text, prioritu, termin, hotovo a kdo. Devet z deseti ukolu
-- pritom k nejake zakazce patri, a protoze to zaznam nenesl, HADALA se
-- vazba z textu podle jmena klienta a nazvu zakazky
-- (preview/moduly/78-ukony.js, zakazkaUkolu) a odhad se v radku
-- priznaval slovem "guess". Odhad je poctivejsi nez tichy vymysl, ale
-- porad je to odhad; ted uz je kam napsat udaj.
--
-- Tvar radku drzi SLOUPCE_NAHORU v preview/data.js. Sloupec, ktery
-- v ni chybi, se tise neodesle, a sloupec, ktery je v ni navic, radek
-- shodi; obe pole jsou tam pridana v teze vlne, oboji jako typ odkaz,
-- tedy s prazdnem jako NULL.
--
-- CO SE TIM NEMENI
-- Zadny stavajici sloupec nemeni typ ani vychozi hodnotu, zadny radek
-- se neprepisuje. Obe nova pole jsou nullable, takze radky, ktere uz
-- v databazi lezi, zustavaji platne a dostanou NULL.
-- ============================================================

-- ============================================================
-- UKOLY: zakazka a klient
--
-- Obe vazby jsou NEPOVINNE a NULL znamena "k zadne", ne "nevi se":
-- ukol "zaplatit zalohu na socialni" k zadne zakazce nepatri a nikdy
-- patrit nebude. Tataz uvaha jako u naklady.zakazka z migrace 0010.
--
-- "on delete set null" u obou: smazana zakazka ani smazany klient nemaji
-- brat ukol s sebou. Ukol je prace, ktera se ma udelat, a ta smazanim
-- radku jinde nezanika; kdyby tu stalo cascade, zmizel by clovekovi ze
-- seznamu ukol, ktery si zapsal sam.
--
-- Klient se z ukolu se zakazkou NEDOPOCITAVA a neni to opomenuti:
-- zakazka sveho klienta zna, takze druha kopie teze vazby by jen cekala,
-- az se u zakazky klient zmeni a jedna z nich zestarne. Pole klient je
-- pro ukol, ktery k zadne zakazce nepatri, ale k cloveku ano.
-- ============================================================

alter table public.ukoly add column if not exists zakazka text;
alter table public.ukoly add column if not exists klient  text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'ukoly_zakazka_fkey'
       and conrelid = 'public.ukoly'::regclass
  ) then
    alter table public.ukoly
      add constraint ukoly_zakazka_fkey
      foreign key (zakazka) references public.zakazky(id) on delete set null;
  end if;

  if not exists (
    select 1 from pg_constraint
     where conname = 'ukoly_klient_fkey'
       and conrelid = 'public.ukoly'::regclass
  ) then
    alter table public.ukoly
      add constraint ukoly_klient_fkey
      foreign key (klient) references public.klienti(id) on delete set null;
  end if;
end $$;

comment on column public.ukoly.zakazka is
  'Zakazka, ke ktere ukol patri. NULL znamena k zadne, ne neznamo.';

comment on column public.ukoly.klient is
  'Klient, ke kteremu ukol patri, kdyz nepatri k zakazce. Zakazka sveho klienta zna sama.';

-- Index na obojim: ukoly jedne zakazky a ukoly jednoho klienta jsou dva
-- dotazy, ktere obrazovka detailu zakazky a karta klienta polozi pri
-- kazdem vykresleni.
create index if not exists ukoly_zakazka on public.ukoly (zakazka);
create index if not exists ukoly_klient  on public.ukoly (klient);

-- ============================================================
-- ZAMKY A SPOUSTECE
-- Nic noveho. Tabulka ukoly ma RLS podle je_nas() od migrace 0007
-- a spoustec na sloupec zmeneno taky, takze pridane sloupce jsou pod
-- nimi rovnou. Zakladat politiky znovu by znamenalo jediny DROP
-- v tomhle souboru a nic by tim nikdo neziskal.
-- ============================================================
