-- ============================================================
-- Papayai, migrace 4: hodinová sazba odchází z databáze.
--
-- JAK TO SPUSTIT
-- Supabase dashboard, SQL Editor, vložit celý tenhle soubor a spustit.
-- Skript je IDEMPOTENTNÍ stejně jako 0001 az 0003: dá se pustit znovu,
-- druhý průchod nic nerozbije a nic nezmění. Všechno je "if exists"
-- nebo podmíněný update.
--
-- PROČ TO NESPUSTIL AGENT SÁM
-- Klíč sb_secret_ umí přes PostgREST číst a psát data, ale měnit
-- tabulky ne. DDL chce osobní přístupový token sbp_, a ten je admin
-- k celému účtu: do repozitáře ani do chatu takový token nepatří.
-- Schéma proto leží verzované v repozitáři a spustí ho člověk, který
-- ten token má. Žádný klíč ani token v tomhle souboru není.
--
-- CO SE MĚNÍ A PROČ
-- David rozhodl 20. srpna, že hodinová sazba má z appky zmizet úplně.
-- Navazuje to na škrt hodin z 19. srpna ("nikdo z nás nebude zapisovat
-- do faktury hodiny ani je účtovat"): po něm z ní nepočítalo v appce
-- vůbec nic, pole v Nastavení a v Prvním spuštění číslo jen uložilo
-- a vypsalo zpátky. Sloupec public.firma.sazba, který založila migrace
-- 0001, je od téhle chvíle bez čtenáře i bez pisatele: preview/sklad.js
-- ho ani neposílá nahoru (firmaNahoru), ani nečte dolů (firmaDolu),
-- a preview/data.js ho maže z uložených dat migrací na verzi 11.
--
-- MRTVÝ SLOUPEC SE RUŠÍ, NENULUJE. Nechat ho stát s hodnotou by
-- znamenalo, že v jediném firemním řádku leží číslo, které nikdo
-- nezapsal a nikdo nečte, a přesto se za rok najde a někdo podle něj
-- něco spočítá. Je to totéž rozhodnutí jako u migrace 10 v datech
-- appky: mrtvé pole v datech je horší než mrtvý kód, protože mrtvý kód
-- aspoň nikdo neposílá dál.
--
-- POŘADÍ NASAZENÍ, A NENÍ TO FORMALITA. Tenhle skript se pouští AŽ PO
-- nasazení sestavené appky, ne před ním. PostgREST odmítá celý zápis,
-- když v těle přijde sloupec, který tabulka nemá (chyba PGRST204).
-- Přístroj se starou appkou z mezipaměti by tedy po smazání sloupce
-- neuložil firemní řádek vůbec, ne jenom sazbu. Opačné pořadí je
-- bezpečné: nová appka sazbu neposílá, takže sloupec do spuštění
-- skriptu jen leží.
--
-- CO SE TÍM ZTRÁCÍ. Poslední uloženou hodnotu hodinovky. Není z čeho
-- ji dopočítat a nic ji nepotřebuje: jediné místo, které kdy sazbu
-- četlo, byla migrace 9 v preview/data.js, a ta ji bere z migrovaných
-- dat prohlížeče, ne odsud, a má vlastní pevnou náhradu 1 200 Kč.
-- Zálohovat číslo do jiného sloupce by byla stopa po hodinách přesně
-- tam, odkud mají zmizet.
-- ============================================================


-- ============================================================
-- 1. SLOUPEC firma.sazba
--
-- drop column if exists je idempotentní sám: druhý průchod nemá co
-- zahodit a projde bez chyby, stejně jako průchod nad databází, která
-- migraci 0001 dostala až po tomhle skriptu a sloupec nikdy neměla.
-- ============================================================

alter table public.firma drop column if exists sazba;


-- ============================================================
-- 2. KLÍČ sazba V JSONB firma.data
--
-- Do sloupce data appka sazbu nikdy neposílala, klíč měl vlastní
-- sloupec (viz mapa v hlavičce preview/sklad.js). Uklízí se přesto:
-- do firma.data se ukládá "poslední zápis vyhrává nad celým objektem"
-- (oddíl 3 migrace 0003), takže tam klíč mohl přistát z ruky, z pokusu
-- nebo z rozbité verze klienta, a nikdo by se to nedozvěděl.
--
-- Operátor "-" nad jsonb klíč odebere a nad objektem bez toho klíče
-- vrátí týž objekt. Podmínka na konci není ozdoba: bez ní by druhý
-- průchod přepsal řádek toutéž hodnotou, spouštěč dotkni_se z migrace
-- 0001 by posunul zmeneno a synchronizace by stáhla dolů "změnu",
-- která žádná není.
-- ============================================================

update public.firma
   set data = data - 'sazba'
 where id = 1
   and data ? 'sazba';


-- ============================================================
-- 3. KOMENTÁŘ U TABULKY
--
-- Hlavička migrace 0001 popisuje firmu větou "Sazba, zůstatek, daňový
-- režim, limit DPH, ceník". Ta věta je od téhle chvíle nepravdivá,
-- a 0001 se nepřepisuje: běží na produkci a přepsaný spuštěný skript
-- je horší než zastaralý komentář. Opravuje se to tam, kam se člověk
-- u tabulky doopravdy podívá, tedy v komentáři u tabulky samotné.
-- ============================================================

comment on table public.firma is
  'Firemní nastavení, jeden jediný řádek (id = 1). Zůstatek, osobní odběr, daňový režim, paušální daň, rezerva, limit DPH a ceník. Hodinová sazba tu stávala jako sloupec sazba a odešla 20. srpna 2026 se škrtem hodinovky, viz migrace 0004. Nastavení přístroje sem nepatří, viz rozhodnutí 5 migrace 0001.';


-- ============================================================
-- ZKOUŠKA, KTERÁ ZA TÍMHLE SOUBOREM STOJÍ
--
-- Nespuštěno proti serveru: DDL chce token, který agent nemá, a ten
-- se do repozitáře nedává. Co se dá tvrdit a co ne:
--
--   tvrdí se   idempotence tvaru. Obě věty jsou "if exists" nebo
--              podmíněný update, takže druhý průchod nemá co udělat.
--   tvrdí se   že skript nespadne nad databází bez sloupce sazba,
--              protože drop column if exists takový případ přeskočí.
--   NETVRDÍ SE že to na živém projektu proběhlo. Ověří se to po
--              spuštění: select * from public.firma where id = 1
--              nesmí vrátit sloupec sazba ani klíč sazba v data,
--              a přihlášená appka musí po změně zůstatku uložit
--              firemní řádek bez chyby PGRST204.
-- ============================================================
