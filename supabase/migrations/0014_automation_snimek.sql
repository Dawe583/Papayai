-- ============================================================
-- Papayai, migrace 14: snimky LinkedIn automatizace jdou z ciziho
-- projektu do vlastni databaze.
--
-- JAK TO SPUSTIT
-- Supabase dashboard, SQL Editor, vlozit cely tenhle soubor a spustit.
-- Skript je IDEMPOTENTNI stejne jako 0001 az 0013: da se pustit znovu,
-- druhy pruchod nic nerozbije, nic nesmaze a nic nezmeni. Vsechno je
-- "if not exists" nebo "drop policy if exists" a hned nato create.
--
-- PROC TO NESPoustil AGENT SAM
-- Klic sb_secret_ umi pres PostgREST cist a psat data, ale zakladat
-- tabulky ne. DDL chce osobni pristupovy token sbp_, a ten je admin
-- k celemu uctu: do repozitare ani do chatu takovy token nepatri.
-- Schema proto lezi verzovane v repozitari a spusti ho clovek, ktery
-- ten token ma. Zadny klic ani token v tomhle souboru neni.
--
-- PROC TATO TABULKA VUBEC VZNIKA
-- Obrazovky Leads, Sends, Accounts, Replies a prehled Automation
-- (preview/screens/38 az 42, modul preview/moduly/96-lautomation.js)
-- dnes ctou RESTem cizi projekt LAutomation. Kazde prekresleni se
-- ptá ven, tvar cizich tabulek se hadá z chybovych hlasek a bez
-- vyplneneho pripojeni v Settings je prehled prazdny. Zrcadlo
-- v automatizace/ si jednou za hodinu precte stav a zapise SOUHRN
-- sem. Appka pak cte z vlastniho projektu, vlastnim klicem, pod
-- vlastni RLS. Plny popis drzi automatizace/README.md a navrh
-- v docs/36-leadautomatizace.md, oddil 6.1.
--
-- CO TABULKA NESMI NEST, A NENI TO OPOMENUTI
-- Jen cisla, nikdy radky se jmeny. Snimek nese pocty, stropy a klice
-- schranek ve tvaru prezdivky, ne e-mailu. Zadny full_name, zadny
-- linkedin_url, zadny nazev firmy. Kdo chce videt jmena, otevre si
-- jejich /app, kde ta data patri. Duvod je zapsany v docs/09-agent.md,
-- zlte pasmo: ulozit se smi nazev firmy a URL, nikdy jmeno, e-mail
-- ani profil cloveka. Tady se neuklada ani ta firma.
--
-- PROC NOVA TABULKA A NE ROZPAD DO SLOUPCU
-- Tvar drzi automatizace/schema.json a overuje ho automatizace/overit.js
-- DRIV, nez se sem cokoli posle. Opsat tenhle tvar podruhe do sloupcu
-- by znamenalo dve definice tehoz a jistotu, ze se jednou rozejdou.
-- Vzor je tym_snimek z migrace 0005.
--
-- ROZVRH TATO MIGRACE NEZAPINA. Zapne ho David, az uvidi, ze v teto
-- tabulce radky pribyvaji. Prepsat vypnuty rozvrh nalezem brany se
-- nedela.
-- ============================================================


-- ============================================================
-- 1. TABULKA
--
-- vzniklo je cas SERVERU, ne prohlizece ani behu Actions: hodiny na
-- cizim stroji jdou spatne a tenhle sloupec jediny rozhoduje, ktery
-- snimek je posledni. Je to totež rozhodnuti jako u funkce dotkni_se()
-- v migraci 0001.--
-- POZOR NA DVE RUZNA vzniklo. Uvnitr jsonb snimek je klic vzniklo taky,
-- a je to DEN jako YYYY-MM-DD, tak jak ho zapisuje automatizace/sber.js
-- a jak ho cte prehled. Sloupec vzniklo je proti tomu presny cas zapisu
-- a slouzi k razeni. Nejde je zamenit: den se porovnava s dnem, cas
-- s casem.
-- ============================================================

create table if not exists public.automation_snimek (
  id       bigint generated always as identity primary key,
  vzniklo  timestamptz not null default now(),
  snimek   jsonb not null default '{}'::jsonb
);

comment on table public.automation_snimek is
  'Historie snimku LinkedIn automatizace, radek za beh zrcadla. Pise sem GitHub Action automatizace/zapis.js svym tajnym klicem, appka jen cte. Tvar sloupce snimek drzi automatizace/schema.json. Vzniklo na vetvi automatizace-linkedin, viz automatizace/README.md.';

comment on column public.automation_snimek.vzniklo is
  'Cas zapisu z hodin serveru. Radi se podle nej, posledni snimek je ten s nejvetsim vzniklo. Nezamenovat s klicem vzniklo uvnitr snimek, ten je den YYYY-MM-DD z behu zrcadla.';


-- ============================================================
-- 2. INDEX
--
-- Jediny dotaz, ktery sem appka posila, zni "dej posledni snimek":
--   ?select=snimek,vzniklo&order=vzniklo.desc&limit=1
-- Sestupny index tuhle otazku obslouzi bez razeni cele tabulky.
-- Vzestupny by ji obslouzil taky, Postgres umi index cist pozpatku,
-- ale sestupny rika ctenari, k cemu tabulka je, a to je tady levne.
--
-- Tentyz dotaz posila i zapis, nez se rozhodne, jestli ma co zapsat:
-- shodny obsah se znovu nevklada (viz automatizace/zapis.js). Bez toho
-- by hodinovy beh vyrobil 8 760 radku rocne.
-- ============================================================

create index if not exists automation_snimek_vzniklo on public.automation_snimek (vzniklo desc);


-- ============================================================
-- 3. ZAMEK
--
-- Stejne pravidlo jako u tabulky tym_snimek v migraci 0005: prihlaseny
-- clen tymu snimky CTE, ale nezapisuje. Zapisuje sem jedine zrcadlo
-- svym tajnym klicem, ktery RLS obchazi.
--
-- POLITIKA NA ZAPIS TU SCHVALNE ZADNA NENI, a je to ta bezpecnostni cast
-- cele migrace. Kdyby appka smela vkladat, stacilo by jedno spatne
-- prekresleni a v historii lezi radek, ktery nikdo nesbiral. Chybejici
-- politika neni dira: bez politiky RLS zapis odmitne, mlcky a vzdycky.
--
-- Neprihlaseny nesmi nic, ani cteni, protoze verejny klic appky lezi
-- v commitnutem index.html. Viz rozhodnuti 1 migrace 0001.
-- ============================================================

alter table public.automation_snimek enable row level security;

drop policy if exists cte_automation_snimek on public.automation_snimek;
drop policy if exists pis_automation_snimek on public.automation_snimek;

create policy cte_automation_snimek on public.automation_snimek for select
  using (public.je_nas());


-- ============================================================
-- ZKOUSKA, KTERA ZA TIMHLE SOUBOREM STOJI
--
-- Nespusteno proti serveru: DDL chce token, ktery agent nema, a ten se
-- do repozitare nedava. Co se da tvrdit a co ne:
--
--   tvrdi se   idempotence tvaru. Tabulka i index jsou "if not exists",
--              politika je "drop if exists" a hned nato create, takze
--              druhy pruchod skonci ve stejnem stavu jako prvni.
--   tvrdi se   ze skript nepotrebuje nic nez migraci 0001, a to kvuli
--              funkci public.je_nas(). Ta je v 0001 jako "create or
--              replace function", takze existuje i po opakovanem behu.
--   NETVRDI SE ze to na zivem projektu probehlo.
--
-- JAK SE TO OVERI PO SPUSTENI, tri dotazy a vsechny tri musi projit:
--
--   1. neprihlaseny GET /rest/v1/automation_snimek?select=id vrati 200
--      s prazdnym polem, ne radky. To je RLS.
--   2. neprihlaseny POST /rest/v1/automation_snimek vrati chybu, ne 201.
--      To je chybejici politika na zapis.
--   3. beh automatizace/zapis.js s tajemstvim vrati kod 0 a
--      select count(*) from public.automation_snimek povyroste o jedna,
--      druhy beh se stejnym obsahem uz o zadny.
-- ============================================================
