-- ============================================================
-- Papayai, migrace 5: snímky týmu odcházejí z repozitáře do databáze.
--
-- JAK TO SPUSTIT
-- Supabase dashboard, SQL Editor, vložit celý tenhle soubor a spustit.
-- Skript je IDEMPOTENTNÍ stejně jako 0001 az 0004: dá se pustit znovu,
-- druhý průchod nic nerozbije, nic nesmaže a nic nezmění. Všechno je
-- "if not exists" nebo "drop policy if exists" a hned nato create.
--
-- PROČ TO NESPUSTIL AGENT SÁM
-- Klíč sb_secret_ umí přes PostgREST číst a psát data, ale zakládat
-- tabulky ne. DDL chce osobní přístupový token sbp_, a ten je admin
-- k celému účtu: do repozitáře ani do chatu takový token nepatří.
-- Schéma proto leží verzované v repozitáři a spustí ho člověk, který
-- ten token má. Žádný klíč ani token v tomhle souboru není.
--
-- PROČ TAHLE TABULKA VŮBEC VZNIKÁ
-- Sběr týmu dnes commituje tym.json do repozitáře. Kvůli tomu je
-- hodinový rozvrh v .github/workflows/tym.yml vypnutý od 16. srpna
-- Davidovým příkazem, a důvod je změřený: sběr tvořil 69 ze 100
-- posledních commitů, za čtyři dny 17, 14, 17 a 21 commitů denně.
-- Až bude sběr zapisovat sem, přestane se repozitáře dotýkat a hluk
-- zmizí i s důvodem k vypnutí. Viz docs/28-main-dodelani.md, oddíl 4.1.
--
-- ROZVRH TAHLE MIGRACE NEZAPÍNÁ. Zapne ho David, az uvidí, že v téhle
-- tabulce řádky přibývají a repozitář je přitom ticho. Přepsat vypnutý
-- rozvrh nálezem brány se nedělá.
--
-- PROČ NOVÁ TABULKA A NE public.tym Z MIGRACE 0001
-- Migrace 0001 založila public.tym: jeden jediný řádek (id = 1) se
-- sloupcem snimek jsonb. Je to místo na POSLEDNÍ stav a nikdo do něj
-- dodneška nezapsal. Tahle tabulka je něco jiného: HISTORIE snímků,
-- řádek za během. Rozdíl není kosmetický. Nad jediným řádkem se nedá
-- odpovědět na otázku, jestli práce roste nebo padá, protože předchozí
-- stav se přepsáním ztratí, a přesně tuhle otázku má rozdělovník
-- zodpovídat. Řádek s id = 1 v public.tym zůstává stát: nezjistil jsem
-- o něm, že by ho něco četlo, ale zjistil jsem jen to, že ho nic
-- nezapisuje, a to na smazání cizí tabulky nestačí.
--
-- CO TABULKA NEOBSAHUJE, A NENÍ TO OPOMENUTÍ
-- 1. Sloupec zmeneno ani spouštěč dotkni_se. Snímek je fakt z jednoho
--    běhu, ne záznam, který se edituje. Kdyby šel měnit, přestal by to
--    být snímek.
-- 2. Sloupec smazano. Měkké mazání z rozhodnutí 3 migrace 0001 je kvůli
--    synchronizaci mezi telefony. Sem appka nepíše vůbec, takže není
--    co synchronizovat a není co měkce mazat.
-- 3. Sloupec kdo. Snímek je o celém týmu, ne o jednom člověku.
-- 4. Rozpad snímku do sloupců. Tvar drží tym/schema.json a ověřuje ho
--    tym/overit.js DŘÍV, než se sem cokoli pošle. Opsat tenhle tvar
--    podruhé do sloupců by znamenalo dvě definice téhož a jistotu, že
--    se jednou rozejdou.
-- ============================================================


-- ============================================================
-- 1. TABULKA
--
-- vzniklo je čas SERVERU, ne prohlížeče ani běhu Actions: hodiny na
-- cizím stroji jdou špatně a tenhle sloupec jediný rozhoduje, který
-- snímek je poslední. Je to totéž rozhodnutí jako u funkce dotkni_se()
-- v migraci 0001.
--
-- POZOR NA DVĚ RŮZNÁ vzniklo. Uvnitř jsonb snimek je klíč vzniklo taky,
-- a je to DEN jako YYYY-MM-DD, tak jak ho zapisuje tym/sber.js a jak ho
-- čte appka (TYM_STARI v preview/app.js zahodí snímek starší týdne).
-- Sloupec vzniklo je proti tomu přesný čas zápisu a slouží k řazení.
-- Nejde je zaměnit: den se porovnává s dnem, čas s časem.
-- ============================================================

create table if not exists public.tym_snimek (
  id       bigint generated always as identity primary key,
  vzniklo  timestamptz not null default now(),
  snimek   jsonb not null default '{}'::jsonb
);

comment on table public.tym_snimek is
  'Historie snímků činnosti týmu, řádek za běh sběru. Píše sem GitHub Action tym/zapis.js svým tajným klíčem, appka jen čte. Tvar sloupce snimek drží tym/schema.json. Vzniklo 26. srpna 2026, aby sběr přestal commitovat, viz migrace 0005.';

comment on column public.tym_snimek.vzniklo is
  'Čas zápisu z hodin serveru. Řadí se podle něj, poslední snímek je ten s největším vzniklo. Nezaměňovat s klíčem vzniklo uvnitř snimek, ten je den YYYY-MM-DD z běhu sběru.';


-- ============================================================
-- 2. INDEX
--
-- Jediný dotaz, který sem appka posílá, zní "dej poslední snímek":
--   ?select=snimek&order=vzniklo.desc&limit=1
-- Sestupný index tuhle otázku obslouží bez řazení celé tabulky. Vzestupný
-- by ji obsloužil taky, Postgres umí index číst pozpátku, ale sestupný
-- říká čtenáři, k čemu tabulka je, a to je tady levné.
--
-- Tentýž dotaz posílá i sběr, než se rozhodne, jestli má co zapsat:
-- shodný obsah se znovu nevkládá (viz tym/zapis.js). Bez toho by hodinový
-- běh vyrobil 8 760 řádků ročně po zhruba 5 kB, tedy asi 45 MB dat, která
-- se od sebe liší jedním datem. Index je tedy i pojistka proti růstu, ne
-- jenom zrychlení čtení.
-- ============================================================

create index if not exists tym_snimek_vzniklo on public.tym_snimek (vzniklo desc);


-- ============================================================
-- 3. ZÁMEK
--
-- Stejné pravidlo jako u tabulek tym a nalezy v migraci 0001: přihlášený
-- člen týmu snímky ČTE, ale nezapisuje. Zapisuje sem jedině sběr svým
-- tajným klíčem, který RLS obchází.
--
-- POLITIKA NA ZÁPIS TU SCHVÁLNĚ ŽÁDNÁ NENÍ, a je to ta bezpečnostní část
-- celé migrace. Kdyby appka směla vkládat, stačilo by jedno špatné
-- překreslení a v historii týmu leží řádek, který nikdo nesbíral. Chybějící
-- politika není díra: bez politiky RLS zápis odmítne, mlčky a vždycky.
--
-- Nepřihlášený nesmí nic, ani čtení, protože veřejný klíč appky leží
-- v commitnutém index.html. Viz rozhodnutí 1 migrace 0001.
-- ============================================================

alter table public.tym_snimek enable row level security;

drop policy if exists cte_tym_snimek on public.tym_snimek;
drop policy if exists pis_tym_snimek on public.tym_snimek;

create policy cte_tym_snimek on public.tym_snimek for select
  using (public.je_nas());


-- ============================================================
-- ZKOUŠKA, KTERÁ ZA TÍMHLE SOUBOREM STOJÍ
--
-- Nespuštěno proti serveru: DDL chce token, který agent nemá, a ten se
-- do repozitáře nedává. Co se dá tvrdit a co ne:
--
--   tvrdí se   idempotence tvaru. Tabulka i index jsou "if not exists",
--              politika je "drop if exists" a hned nato create, takže
--              druhý průchod skončí ve stejném stavu jako první.
--   tvrdí se   že skript nepotřebuje nic než migraci 0001, a to kvůli
--              funkci public.je_nas(). Ta je v 0001 jako "create or
--              replace function", takže existuje i po opakovaném běhu.
--   NETVRDÍ SE že to na živém projektu proběhlo.
--
-- JAK SE TO OVĚŘÍ PO SPUŠTĚNÍ, tři dotazy a všechny tři musí projít:
--
--   1. nepřihlášený GET /rest/v1/tym_snimek?select=id vrátí 200
--      s prázdným polem, ne řádky. To je RLS.
--   2. nepřihlášený POST /rest/v1/tym_snimek vrátí chybu, ne 201.
--      To je chybějící politika na zápis.
--   3. běh tym/zapis.js s tajemstvími vrátí kód 0 a
--      select count(*) from public.tym_snimek povyroste o jedna,
--      druhý běh se stejným obsahem už o žádný.
-- ============================================================
