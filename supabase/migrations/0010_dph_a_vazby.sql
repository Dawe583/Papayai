-- ============================================================
-- Papayai, migrace 10: DPH, vazba nakladu na zakazku a ANO/NE u ukolu.
--
-- JAK TO SPUSTIT
-- Supabase dashboard, SQL Editor, vlozit cely tenhle soubor a spustit.
-- Skript je IDEMPOTENTNI jako 0001 az 0009: sloupce jsou "add column
-- if not exists", indexy "create index if not exists", zadny DROP nad
-- stavajici tabulkou a zadny zapis, ktery by neco prepsal. Druhy
-- pruchod skonci ve stejnem stavu jako prvni.
--
-- PROC VZNIKA
-- Vlna 16 posadila sedm business kolekci do KOLEKCE_NAHORU
-- (preview/data.js), takze se tvar zaznamu v pristroji poprve potkava
-- se sloupci z migraci 0007 a 0008. Porovnani polozku po polozce naslo
-- JEDINY rozchod, a ten resi oddil UKOLY niz. Zbytek migrace jsou nova
-- pole, ktera vlna 16 do dat pridala: DPH na fakture a v nastaveni
-- firmy, a vazba nakladu na zakazku.
--
-- CO SE TIM NEMENI
-- Zadny stavajici sloupec nemeni typ ani vychozi hodnotu, zadny radek
-- se neprepisuje. Vsechny nove sloupce jsou nullable nebo maji vychozi
-- hodnotu, takze radky, ktere uz v databazi lezi, zustavaji platne.
-- ============================================================

-- ============================================================
-- UKOLY: ANO/NE vedle dne splneni
--
-- Appka drzi u ukolu hotovo jako ANO/NE (preview/moduly/70-terminy.js,
-- ukPridej a ukSpln), kdezto migrace 0007 zalozila sloupec hotovo typu
-- date, tedy DEN splneni. Jsou to dve ruzne veci a ani jedna neni
-- spatne: den splneni je bohatsi udaj, ktery appka zatim nezapisuje.
--
-- Sloupec hotovo se proto nemeni ani neruzi, zustava volny pro den
-- splneni, az ho appka zacne psat, a ANO/NE dostava vlastni sloupec.
-- Prepsat typ hotovo z date na boolean by znamenalo zahodit udaj,
-- ktery uz nikdo nedoplni.
-- ============================================================

alter table public.ukoly add column if not exists splneno boolean not null default false;

comment on column public.ukoly.splneno is
  'Hotovo ANO/NE, jak to drzi appka. Sloupec hotovo vedle nej je DEN splneni a appka ho zatim nezapisuje.';

create index if not exists ukoly_splneno on public.ukoly (splneno);

-- ============================================================
-- PLATBY: zaklad, sazba a dan
--
-- Do vlny 16 nesla platba jen castku. Prepinac dphPlatce pritom stoji
-- v datech od vlny 13 a sloupec dphPlatce ve firme od migrace 0009,
-- jenze na fakture nebylo ani cislo sazby, ani zaklad, takze se z ni
-- odvod spocitat nedal a runway o DPH nevedela.
--
-- Dohoda o tvaru, tataz jako v preview/data.js (dphRozpis):
--   zaklad je sjednana cena BEZ dane, tedy to, co si David rekl,
--   sazba je v procentech (21 nebo 12; nula znamena mimo rezim DPH),
--   dph je dan v korunach,
--   castka zustava CELKEM K UHRADE, tedy zaklad plus dph.
-- U neplatce je zaklad roven castce a dph nula, takze se stara data
-- ctou stejne jako driv.
-- ============================================================

alter table public.platby add column if not exists zaklad numeric;
alter table public.platby add column if not exists sazba  numeric;
alter table public.platby add column if not exists dph    numeric;

comment on column public.platby.zaklad is
  'Zaklad dane, tedy sjednana cena bez DPH. castka je celkem k uhrade, tedy zaklad plus dph.';

comment on column public.platby.sazba is
  'Sazba DPH v procentech. 21 je zakladni, 12 snizena (od 1. 1. 2024), 0 znamena mimo rezim DPH.';

-- ============================================================
-- NAKLADY: vazba na zakazku
--
-- Bez ni se marze zakazky spocitat neda: dve zakazky za stejnou cenu
-- maji jinou marzi, jakmile se v jedne plati subdodavka nebo tokeny.
-- Nepovinna, protoze rezijni naklad k zadne zakazce nepatri, a
-- "on delete set null", protoze smazana zakazka nema brat s sebou
-- ucetni doklad.
-- ============================================================

alter table public.naklady add column if not exists zakazka text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'naklady_zakazka_fkey'
       and conrelid = 'public.naklady'::regclass
  ) then
    alter table public.naklady
      add constraint naklady_zakazka_fkey
      foreign key (zakazka) references public.zakazky(id) on delete set null;
  end if;
end $$;

comment on column public.naklady.zakazka is
  'Zakazka, na kterou naklad padl. NULL je rezie, ne neznamo.';

create index if not exists naklady_zakazka on public.naklady (zakazka);

-- ============================================================
-- FIRMA: sazba a obdobi priznani k DPH
--
-- dphPlatce ve firme uz je (migrace 0009). Sazba rika, kolik se pricita
-- na fakture, obdobi jen to, kolikrat za rok se hlasi: 'ctvrtleti' nebo
-- 'mesic'. Na vysi odvodu obdobi nic nemeni, meni termin, ktery appka
-- pocita v mojeTerminy() (preview/data.js).
--
-- Vychozi 21 a ctvrtleti nejsou predpoklad o tom, ze David je platce:
-- dphPlatce zustava false, dokud ho nikdo neprepne, a sazba se do
-- faktury dostane az tehdy.
-- ============================================================

alter table public.firma add column if not exists dphSazba  numeric not null default 21;
alter table public.firma add column if not exists dphObdobi text not null default 'ctvrtleti';

comment on column public.firma.dphSazba is
  'Sazba DPH v procentech, kterou appka nabidne na nove fakture. 21 je zakladni sazba.';

comment on column public.firma.dphObdobi is
  'Obdobi priznani k DPH: ctvrtleti nebo mesic. Urcuje termin, ne vysi odvodu.';

-- ============================================================
-- ZAMKY A SPOUSTECE
-- Nic noveho. Vsechny dotcene tabulky uz RLS podle je_nas() maji
-- (ukoly z 0007, platby, naklady a firma z 0001) a spoustec na sloupec
-- zmeneno taky, takze pridany sloupec je pod nimi rovnou. Kdyby se
-- politiky zakladaly znovu, byl by to jediny DROP v tomhle souboru
-- a nic by tim neziskal.
-- ============================================================
