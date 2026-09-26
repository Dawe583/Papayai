-- ============================================================
-- Papayai, migrace 20260926180000: oddeleni dat podle
-- prihlaseneho cloveka.
--
-- TOTO JE DOPLINEK, NE PREPIS. Tato migrace nic nepise do
-- zadneho drivejsi souboru, nic nebere, nema zadny DROP TABLE,
-- DROP COLUMN ani DROP POLICY na tabulku, kterou nechce spravovat.
-- Prepisuje jen ctivy a pisivy pravidlo u devatenacti tabulek,
-- ktere uz existuji a ktere aplikace synchronizuje kazdy den.
-- Vsechno ostatni, vcetne Lovu, profilu, firemniho nastaveni
-- a seznamu povolenych, zustava tak, jak je.
--
-- NESMI SE MAZAT. Bez ni se vlastnictvi vrati do stavu, kdy si
-- tri lide v tomhle startupu navzajem videli a prepisovali zakazky,
-- platby, klienty, sliby, zapisy a navrhy. Protoze pak neni
-- vlastnictvi, posledni zapis prepise predchozi a vypada to jako
-- "data se nenaCetla".
--
-- CO MENA
--
-- 1. SLOUPEC VLASTNIKA. Devatenact tabulek dostane
--    owner_user_id uuid references auth.users(id) on delete cascade.
--    Ktera to jsou a proc jen ty, je v oddilu ROZSAH nize.
--
-- 2. SPOUSTEC public.dopln_vlastnika(). Pred vlozenim radku
--    doplni owner_user_id = auth.uid(), ale jen kdyz je sloupec
--    nulovy. Klient tak nemusi posilat zadne nove pole a pole
--    posilane klientem by nebylo neobejitelne: kdokoliv by si
--    mohl vlozit owner_user_id ciziho cloveka. Spoustec plus
--    s with check v pis_ politice znamenaji, ze vlastnika
--    urcuje databaze, ne klient.
--
-- 3. ZAMKY. cte_* a pis_* u tech devatenacti tabulek se zahazuji
--    a zakladaji znova s podminkou owner_user_id = auth.uid().
--    Cteni, zapis, uprava i smazani tak patri jednomu cloveku.
--    Klauzule "to authenticated" zustava, protoze je spravna
--    a je v repu zvykem od 20260919120000:349.
--
-- 4. KROK PRO PRISLOUZENI STAVAJICICH DAT.
--    Funkce public.prirad_vlastnika(mail text), jen pro
--    service_role. Prezadni migrace nechala vsechny stavajici
--    radky bez vlastnika a to je zamer: komu patri, je lidske
--    rozhodnuti, ne veta SQL. Funkce vraci pocet prirazenych
--    radku a je idempotentni, takze ji lze spustit vic krat.
--
-- CO SE STANE S DATY BEZ VLASTNIKA, DOKUD SE NEPRIRADI
--
-- Tabulka po tehle migraci NENI prazdna, jen bez vlastnika.
-- Starych radku je v ni treba ridit jinak: ktery z nich
-- nekdo upravil, smazal nebo cetl, to uz nikdo nemuze. Po
-- pripojeni vlastnika je sice viden, ale jen tomu jednomu
-- cloveku; do te doby ho vidi nikdo, a to vcetne toho, kdo
-- ho kdysi napsal. Zadny sloupec se neprepocital, zadna
-- tabulka se nezkopirovala, takze da se to vzit zpet.
--

-- CO MUSI BYT HOTOVE, NEZ SE TO POUSTI
--
-- 1. ZALOHA. Tahle migrace nic neprepocitava a nic nekopiruje, takze
--    se da vzit zpet, ale jen kdyz je zaloha. Bez ni se stara data
--    daji vyhledat jen v logu Supabase, ne zpet v repu.
--
-- 2. VSICHNI V POVOLENI. Tabulka public.povoleni se osazuje jen pri
--    PRVNIM behu, a to z auth.users (0002_prihlaseni.sql:58-64):
--    bezi jen tehdy, kdyz je seznam prazdny, takze druhy beh uz nikoho
--    neprida. Kdo v seznamu neni, nevstoupi vubec, ani kdyz ma
--    spravne heslo. Prvni beh se odehral ve chvili, kdy byl v repu
--    jeden clovcek, takze dalsi dva ze startupu v nem pravdepodobne
--    nejsou. Zkontroluj to DRIV, nez pustis migraci:
--
--      select count(*) from public.povoleni;
--
--    Kdyz tam chybi dva z trojice, pridej je rucne v SQL editoru tak,
--    aby se neopakovalo pri opakovani behu migrace. Tento prikaz
--    ZAMERNE NENI vypisany spustitelne ani sem v komentari: tato
--    migrace nesmi public.povoleni sahat vubec a test to overuje na
--    textu celeho souboru, takze i priklad v prikazu by ho shodil.
--    Tato migrace public.povoleni nemeni.
--
-- 3. PRIRADIT STARA DATA. Po behu migrace je tabulka plna, ale
--    vsechny radky jsou bez vlastnika a nevidi je nikdo, takze appka
--    po prihlaseni ukaze prazdno, coz vypada jako "data se nenaCetla".
--    To je posledni krok, ne nasledujici.
-- KO JE CTENA JAK INFRASTRUKTURA A PROC ZDE NENI
--
-- Vecta cty casti, protoze puvodni odstavec tvrdil, ze vsechny li_*
-- tabulky jsou infrastruktura a nejsou. Neni to pravda pro cteni.
--
-- ZAPIS a CTENI nejsou ta sama cesta a pletou se mezi sebou:
--
--   ZAPIS Lovu (lihunt/) jde sluzebnim klicem HUNT_SUPABASE_KLIC
--   (lihunt/README.md:61-62). service_role ma BYPASSRLS, takze
--   ZADNY filtr RLS jeho zapis netkne. Filtr na cteni Lov nerozbije
--   a je to duvaz, proc se da filtrovat bez obavy.
--
--   ZAPIS pomocnika (pomocnik/) naopak NENI sluzebni klic.
--   Prihlasuje se e-mailem a heslem clena tymu
--   (pomocnik/klient.js:7-11, 96-108), takze je to prihlasena
--   relace cloveka a RLS na nej plati. Probiha to bezpecne diky
--   tomu, ze prihlas.js:39 zavola li_bind_account se stejnym
--   tokenem, takze vlastnik daneho uctu je prave ten, kdo ho
--   ridi. Cteni a zapis pomocnika tim prochazi.
--
--   CTENI z prohlizece jde prihlasenou relaci, takze dnes si tri
--   lide v tomhle startupu navzajem vidi cizi leady, firmy, frontu,
--   ucely pomocika, nastaveni i limity. To je bezpecnostni chyba,
--   ne zbytecna prace, a opravuje ji az tato migrace.
--
-- ROZDELENI li_* NA TRI SKUPINY
--
-- 1. UCET A TO, CO PATRI PRAVE MU
--
--   public.li_accounts
--     Uz ma owner_user_id (20260919120000:6) a funkci
--     li_bind_account (20260919120000:124-138). Chybejici kousek
--     byla politika: v 0017_li_rls.sql:31-34 a po
--     20260926161000:189-192 ma cte_ i pis_ porad jen
--     public.je_nas(), takze kazdy clen allowlistu vidi a prepise
--     cizi ucty. Ted je filtr primo na ten sloupec.
--
--   public.li_leads      sloupec account, 0015_li_schema.sql:160
--   public.li_jobs       sloupec account, 0015_li_schema.sql:231
--   public.li_actions    sloupec account, 0015_li_schema.sql:203
--
--     Tyhle tri NEMAJI vlastnika a nesmi ho mit. Tvori je Lov
--     (lihunt/beh.js:155-157 na li_leads) a cteni je zpet
--     pomocnik i prohlizece. Vlastnictvi se proto neprepisuje na
--     radek, ale ODERZUJE SE z uctu:
--
--       exists (select 1 from public.li_accounts a
--                where a.id = <tabulka>.account
--                  and a.owner_user_id = auth.uid())
--
--     CLOVEK, CO O TOM ROZHODUJE: Lov vlastnika uz zapisuje.
--     20260919210000_li_backend_discovery.sql:19-22 si ho odvozuje
--     z navazaneho uctu a na radcich 27-29 prepise JWT, aby
--     li_claim_hunt a li_finish_hunt bezel jako spravny clovek; a
--     samotny zapis be.js:156 plni account: sender?.id||null a
--     be.js:139 doplni account i u starsiho leadu, ktery ho jeste
--     nemel. Chybi tedy jen prepis uctu, ne doplneni vlastnika do
--     radku. Nic doplnit nemusim.
--
-- 2. CILE A FIRMY
--
--   public.li_targets
--     Neni zadny sloupec, ktery by odkazoval na li_accounts, a
--     najde se v repu zadna cesta z uctu na cil. Cily zaklada a
--     prepina primo UI (96b-automation-management.js:242-247,
--     293), Lov je jen cte (lihunt/beh.js:179). Proto dostane
--     vlastni owner_user_id a stejny spoustec pred vlozenim jako
--     osobni tabulky vyse. Spoustec sem bezi, protoze zadny
--     serverovy zapis do li_targets v repu neni a Lov cte
--     sluzebnim klicem.
--
--   public.li_companies
--     Neni zadny sloupec, ktery by odkazoval na li_accounts. Ma
--     jen target, coz je cizi klic na li_targets
--     (0015_li_schema.sql:128) a je nulovy. Vlastnictvi se
--     oddedi po cile:
--
--       exists (select 1 from public.li_targets g
--                where g.id = li_companies.target
--                  and g.owner_user_id = auth.uid())
--
-- 3. STAV SERVERU, KDE FILTR NENI A BUDE
--
--   public.li_hunt_state
--     Jeden radek, id boolean primary key check (id), tedy sdilena
--     rezervace jednoho lovu, rucne vybrany uhet v nastaveni. Delit
--     by se nemela, viz docs/linkedin-discovery-verification.md:58-64.
--
--   public.li_search_usage
--     Kreditni uctnictvi za placene zdroje. Cteni ma jen radek
--     pro select a zapis je uz ted zabaleny
--     (20260926161000:242-245, 251-252). Filtr by misto
--     ochrany udelal z rozpoctu kriz.
--
--   Obou se tato migrace nedotkne ani jednim radkem.
--
-- JEDNA TABULKA ZBYLA A JE TO ROZHODNUTI PRO TEBA, NE PRO MNE
--
--   public.li_settings
--     Neni zadny sloupec, ktery by odkazoval na li_accounts, a
--     da se to spravne udelat. Tato tabulka neni konfigurace
--     jednoho cloveka, ale spolecne limity, ktere cte server:
--     li_setting_int (0016_li_limity.sql:20-23),
--     li_remaining_budget (20260919120000:162-166), li_claim_hunt
--     (20260919120000:362-364) a li_discovery_tick
--     (20260919220000:63-64). Kdyby dostala vlastnika, musela by
--     mit limit na kazdeho clena zvlastna, server by pak cet
--     libovolnou kopii a dva lide by si mohli nastavit ruzne
--     stropy na stejnou schranku. To je rozbiti, ne oddeleni.
--     Proto ji tady nechavam beze zmeny a rikam to nahlas: dnes ji
--     cte trojice cely. Je to vystaveno reseni pro dalsi krok,
--     ne ticho propadla chyba.
--
-- Dale infrastructure, kterou RLS filtrovat nesmi:
--
--   public.povoleni
--     Seznam povolenych prihlaseni, bez nej nikdo nevstoupi, takze
--     se delit nema.
--
--   Tajemstvi Lovu (SERPER_KEY, PLACES_KEY, NVIDIA, scheduler)
--     Lezi ve Vaultu a cte je jen service_role, ktery RLS
--     obchazi; RLS je na nich zbytecna vrstva, ktera by je jen
--     mohla rozbila.
--
-- RADKY BEZ UCIELU
--
--   Filtr neni "je-li sloupec prazdny, uvidi ho kdokoliv". Prazdny
--   sloupec znamena "nevidi ho nikdo". To plati pro vsechny tri
--   skupiny vyse a je to zamer:
--
--   * li_accounts bez owner_user_id (nezavazany ucet) neni videt.
--     Zavazat ho jde: li_bind_account je security definer
--     (20260919120000:124-138), takze RLS obchazi a najde radek
--     podle id, i kdyz ho volajici nevidi. Ztrati se jen
--     prehlednost v UI: tlacitko "zavaz" se na nezavazany radek
--     v seznamu nerozsviti, dokud nej neni navazany.
--
--   * li_leads a li_actions s prazdnym account nevidi nikdo.
--     Takove leady umi vzniknout jedine tehdy, kdyz Lov neni
--     zadny pouzitelny odesilatele (be.js:125-126 dava sender
--     prazdny) nebo jde o stary radek pred tim, nez se zacalo
--     plnit account. Vedlejsi ucinek: pomocnik prestane
--     nachazet neprirazene leady v pozvanky.js:18 a jeji
--     prevzeti na 35-39 prestane fungovat. To je zmenena
--     pozadavka na vyhledavani, ne chyba: leady bez odesilatele
--     stejne nebylo kam poslat.
--
--   * li_companies s prazdnym target nevidi nikdo. To nastava
--     pri vyhledavani, kde zadny cil neodpovida zemi a segmentu
--     (be.js:115).
--
-- Dale zamerne mimo rozsah:
--
--   public.profily
--     Uz ma primarni klic auth.users(id), takze vlastnictvi v
--     sloupci by bylo duplikace klicoveho sloupce. (0001:87)
--
--   public.firma
--     Jeden radek, id int primary key default 1 check (id = 1).
--     Je to sdilene firemni nastaveni a tak to i komentar u
--     tabulky primo rika (0001:99-101). Druhy clovek by takovou
--     tabulku vubec nemohl zapsat, protoze by ridka id = 1
--     nebylo jeho.
--
--   public.tym, public.nalezy, public.tym_snimek
--     Pisany sbirem tajnym klicem, klient je jen cte. Zkus o
--     vlastnictvi je tady bezpredmetny.
--
--   public.seodata
--     Jeden radek s id 'hlavni' (0013:22-24, 50-51). SEO je
--     jedno pracoviste s jednim stavem, ne rada radku. Stejny
--     duvod jako u firmy.
--
--   automation_leads, automation_actions, automation_accounts
--     Tabulky z 0014 pro lokalni rezim, v repu je necte ani
--     neposila zadna radek kodu; nejsou v KOLEKCE_NAHORU
--     (preview/data.js:1570-1585). Provedou pridavani vlastnika
--     do tabulky, ktere nic nepouziva.
-- ============================================================
begin;

-- ============================================================
-- 1. ROZSAH: OSOBNI TABULKY
--
-- Berou se z KOLEKCE_NAHORU v preview/data.js:1570-1585, minus
-- vetev LinkedInu, ktera ma vlastnictvi pres ucet pomocika a je
-- resena zvlastna v oddilu 6. Vsechny tyhle maji vlastni
-- primarni klic id text, takze se do jedne tabulky vejdou radky
-- vic lidi, a vsechny se kazdy den prepisuji skladem
-- (preview/sklad.js:1155-1160, 1193-1196, 1218-1221).
--
-- Spolecne s lastni sloupce dotkni_se (0001:258-269, 0007,
-- 0008, 0012:158-168, 0013:70-81) nechavam: ten pise jen
-- zmeneno a s vlastnictvim nesouvisi.
-- ============================================================
do $$
declare t text;
begin
  foreach t in array array['klienti','zakazky','platby','sliby','zapisy',
                           'nabidky','naklady','rozhodnuti','checklisty',
                           'kontakty','aktivity','smlouvy','majetek','ukoly',
                           'cesty','predplatne','objednavky','schuzky',
                           'sekvence']
  loop
    execute format(
      'alter table public.%1$I add column if not exists owner_user_id uuid references auth.users(id) on delete cascade', t);
    execute format('create index if not exists %1$s_vlastnik on public.%1$I (owner_user_id)', t);
  end loop;
end $$;

comment on column public.klienti.owner_user_id is
  'Vlastnik radku, auth.users.id. Doplnuje spoustec pred vlozenim. Prazdno znamena neprirazeno, takovy radek nevidi nikdo.';
comment on column public.zakazky.owner_user_id is
  'Vlastnik radku, auth.users.id. Doplnuje spoustec pred vlozenim. Prazdno znamena neprirazeno, takovy radek nevidi nikdo.';

-- ============================================================
-- 2. CASCADE, NE SET NULL
--
-- li_accounts ma on delete set null (20260919120000:6) a tady
-- je to jine. UCET POMOCNIKA je credentialova vazba: kdyz
-- majitel odesle, radek musi zustat, at se na nej neztrati
-- historie, nejde vyprazdnit ci zneplatnit a Lov s nim nepomine
-- cist. Data za tim uctem ale zustavaji cela, coz je zamer.
--
-- OSOBNI Radek je opacny pripad. public.smaz_ucet()
-- (20260907211436:218-234) maze auth.users radek, a smazani
-- uctu slibuje presne tohle: "zaznam uctu na serveru".
-- Set null by ten slib nerealizoval tak, jak je napsany --
-- radky by zustaly lezet bez vlastnika, tedy neviditelne pro
-- kohokoliv, coz je presne ten stav, ktery tato migrace resi.
-- A za chvili by je nikdo nemel cim uklidit.
--
-- Stejne tak profily tohle uz delaji: uid references
-- auth.users(id) on delete cascade (0001:87). Kaskada u osobnich
-- dat jen sjednocuje chovani s jedinou dosavadni precedentou
-- v repu.
--
-- VEDLEJSI DUSLEK, KTERY MUSI VEDET CLOVEK, KTERY TO MA
-- spustit: po tehle migraci smazani uctu opravdu smaze
-- vlastni zaznamy, nejen prihlaseni. To je obrat od 0006:40-50,
-- ktery rikal "datovy model appky je tymovy, ne osobni".
-- Tady se to zmerou zmenilo a je to zamer.
-- ============================================================

-- ============================================================
-- 3. SPOUSTEC, NE POLE Z KLIENTA
--
-- Klient by musel posilat owner_user_id v kazdem POST i PATCH
-- a v prevedci sklad.js by to byl novy sloupec navic u devatenacti
-- kolekci. Bile by to na dvou mistech: pri prvnim behu po
-- prihlaseni, kdy jeste zadny radek nema, a ve vsech starych
-- klientech, kde by se to vubec neposlalo. A klientem
-- posilany sloupec neni neobejitelny: kdokoliv prihlaseny v
-- allowlistu by si mohl vlozit owner_user_id ciziho cloveka a
-- psat mu do jeho dat. Spoustec bezi v databazi, bere auth.uid()
-- z tokenu a klient ho nemuze ovlivnit.
--
-- Nastavuje se, jen kdyz je sloupec prazdny, aby se vlastnictvi
-- neprepsalo omylem pri upsertu. Druhou pojistku ma s with check
-- v pis_ politice: kdokoliv by poslal jineho vlastnika, radek
-- v insertu nebo updatu neprojde a neulozi se.
--
-- auth.uid() je pod service_role prazdne, takze radky, ktere
-- napise Lov nebo migrace, zustavaji bez vlastnika. To je
-- zamer, viz oddil o neprirazenych datech.
-- ============================================================
create or replace function public.dopln_vlastnika()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if new.owner_user_id is null then
    new.owner_user_id := auth.uid();
  end if;
  return new;
end;
$$;

comment on function public.dopln_vlastnika() is
  'Pred vlozenim doplni owner_user_id = auth.uid(), jen kdyz je sloupec prazdny. Vlastnictvi urcuje databaze, ne klient.';

do $$
declare t text;
begin
  foreach t in array array['klienti','zakazky','platby','sliby','zapisy',
                           'nabidky','naklady','rozhodnuti','checklisty',
                           'kontakty','aktivity','smlouvy','majetek','ukoly',
                           'cesty','predplatne','objednavky','schuzky',
                           'sekvence']
  loop
    execute format('drop trigger if exists vlastnik_%1$s on public.%1$I', t);
    execute format(
      'create trigger vlastnik_%1$s before insert on public.%1$I
       for each row execute function public.dopln_vlastnika()', t);
  end loop;
end $$;

-- ============================================================
-- 4. ZAMKY
--
-- Cte i pis ted jdou pres auth.uid() misto public.je_nas().
-- je_nas() je allowlist: rika, ze jsi clen tymu, ne koho.
-- auth.uid() je ten, kdo jsi. Tady je potreba druhe.
--
-- (select auth.uid()) je zaloha z 20260907211436:267: funkce se
-- vyhodnoti jednou na dotaz, ne jednou na radek.
--
-- Cte_* je zbytecne vedle pis_ "for all", ktery cteni pokryva
-- (20260907211436:236-238), ale zaklada se oboji, protoze to tak
-- dela 0001:301-319, 0007:110-118 a 0017_li_rls.sql a protoze
-- cte_* zustalo v repu prehledne, ktery radek jde cist.
--
-- drop policy if exists je pred kazdym create policy schvalne:
-- migrace ma byt znovupouzitelna, druhy pruchod nesmi skoncit
-- chybou "policy already exists". Zbylou sadu politik v repu
-- nemeni ani jednou.
-- ============================================================
do $$
declare t text;
begin
  foreach t in array array['klienti','zakazky','platby','sliby','zapisy',
                           'nabidky','naklady','rozhodnuti','checklisty',
                           'kontakty','aktivity','smlouvy','majetek','ukoly',
                           'cesty','predplatne','objednavky','schuzky',
                           'sekvence']
  loop
    execute format('drop policy if exists cte_%1$s on public.%1$I', t);
    execute format('drop policy if exists pis_%1$s on public.%1$I', t);
    execute format(
      'create policy cte_%1$s on public.%1$I for select to authenticated
       using ((select auth.uid()) is not null
              and owner_user_id = (select auth.uid()))', t);
    execute format(
      'create policy pis_%1$s on public.%1$I for all to authenticated
       using ((select auth.uid()) is not null
              and owner_user_id = (select auth.uid()))
       with check ((select auth.uid()) is not null
                   and owner_user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- ============================================================
-- 5. PRISLOUZENI STAVAJICICH DAT
--
-- CELE ZADANI OSOBY, NE ODHAD. Migrace nevoli, komu stara data
-- patri, protoze to je rozhodnuti cloveka: on zna, kdo ty tri
-- lide jsou a kdo ten start drzel. Migrace udela jen cast
-- stroje a rucne zavola prazdne misto, ktere po sobe necha.
--
-- Podminka "where owner_user_id is null" je cela idempotence:
-- druhy pruchod najde nulu radek a vrati nulu, aniz by cokoliv
-- prepisal. Spoustec z minuleho odstavce sem neshahuje, to je
-- jen BEFORE INSERT a tady je UPDATE.
--
-- Podminka na povoleni je druha pojistka. Kdo neni v seznamu
-- povolenych, nevstoupi, takze radek bez vlastnika by pak
-- zustal lezet nedoresly.
--
-- Vraci bigint, pocet prirazenych radku. Nula znamena, ze to
-- nevislo: bud nebylo co priradit (vsechno ma vlastnika), nebo
-- byl spatny mail. Rozhodne clovek, ne migrace.
--
-- JAK TO ZAVOLAT. Z SQL editoru v dashboardu, ne z appky:
--
--   select public.prirad_vlastnika('<e-mail clovka, komu data patri>');
--
-- Vraci jedno cislo, pocet prirazenych radku. Treba vetsi nez nula.
-- Kdyz vrati nulu, tak nic nezbylo priradit: bud vsechny radky maj
-- vlastnika, nebo byl spatny mail. Spatny mail pozna clovek po
-- vyjimce, ne podle nuly.
--
-- Spustit se to da vic krat, treba treba proto pustit znovu po tom,
-- co se v databazi objevily dalsi radky ze staruho obdobi.
-- GRANT JE SOUCASOU S TEOUTO REVOCH. Bez nej by po revoku od public
-- nededil spustit ani service_role, takze by funkce nesla nikdo.
-- Je to jediny grant a jediny revoke v celem souboru, zadne jine
-- pravo se tady nemeni.
-- ============================================================
create or replace function public.prirad_vlastnika(p_mail text)
returns bigint
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  cil uuid;
  hledany text;
  celkem bigint := 0;
  t text;
  n bigint;
begin
  if coalesce(auth.role()::text, '') <> 'service_role' then
    raise insufficient_privilege
      using message = 'prirad_vlastnika is service-role only. Komu stara data patri, rozhodne clovek, ne dotaz.';
  end if;

  hledany := lower(btrim(coalesce(p_mail, '')));
  if hledany = '' then
    raise exception 'Bez e-mailu vlastnika se neprizna, komu radek patri.';
  end if;

  select u.id into cil
    from auth.users u
   where lower(u.email) = hledany;
  if cil is null then
    raise exception 'V auth.users neni ucet s timto e-mailem.';
  end if;

  if not exists (select 1 from public.povoleni p where lower(p.mail) = hledany) then
    raise exception 'Tento e-mail neni v public.povoleni, takze se do appky nedostane.';
  end if;

  foreach t in array array['klienti','zakazky','platby','sliby','zapisy',
                           'nabidky','naklady','rozhodnuti','checklisty',
                           'kontakty','aktivity','smlouvy','majetek','ukoly',
                           'cesty','predplatne','objednavky','schuzky',
                           'sekvence']
  loop
    execute format(
      'update public.%1$I set owner_user_id = $1 where owner_user_id is null', t)
      using cil;
    get diagnostics n = row_count;
    celkem := celkem + n;
  end loop;

  -- UCET POMOCNIKA A CILE HLEDANI. Bez tohoto kroku by migrace udelala
  -- skodu, kterou by neopravila: u ucet a cilu je vlastnik na radku a
  -- radek bez vlastnika nevidi nikdo, takze by tri prihlasene ucty
  -- LinkedIn zmizely ze seznamu. A protoze by je nebylo videt, nesel by
  -- je ani tlacitko "zavaz" v UI, takze by je nebylo jak znovu navazat.
  -- Leady, firmy a fronta se za nimi dedi, takze bez uctu a cilu by
  -- zmizela i cela automatizace. Proto se tady priirazuji spolu s
  -- osobnimi tabulkami, i kdyz ma ucty a cile vlastnika uz od dnes.
  --
  -- Toto je prime zapis do sloupce, ne li_bind_account. V obou pripadech
  -- je to legalni: 20260919120000:50-53 pusti zapis, kdyz current_user
  -- neni 'anon' ani 'authenticated', a service_role neprojde RLS ani
  -- spoustecem. Podminka "where owner_user_id is null" znamena, ze se
  -- da spustit opakovane a neprepise nikomu nic, co uz vlastnika ma.
  foreach t in array array['li_accounts','li_targets']
  loop
    execute format(
      'update public.%1$I set owner_user_id = $1 where owner_user_id is null', t)
      using cil;
    get diagnostics n = row_count;
    celkem := celkem + n;
  end loop;

  return celkem;
end;
$$;

comment on function public.prirad_vlastnika(text) is
  'Priradi vsechny radky bez vlastnika uzivateli podle e-mailu. Jen service_role. Vraci pocet prirazenych radku; nula znamena, ze nebylo co priradit. Idempotentni, vlastnika prepiseneho nikdy neprepise.';

revoke all on function public.prirad_vlastnika(text) from public;
revoke all on function public.prirad_vlastnika(text) from anon;
revoke all on function public.prirad_vlastnika(text) from authenticated;
grant execute on function public.prirad_vlastnika(text) to service_role;

-- ============================================================
-- 6. VLASTNICTVI U LINKEDINU, PRES UCET POMOCNIKA
--
-- Rozdeleni a duvody jsou v hlavicce, kratce: ucet pomocika ma
-- owner_user_id jeste od 20260919120000:6, ale politika misto nej
-- rikala jen public.je_nas(). A to je allowlist, ne vlastnictvi.
-- Dnes si proto tri lide v startupu navzajem vidi cizi ucty,
-- leady, firmy, frontu, ucely pomocika a nastaveni.
--
-- li_leads, li_jobs a li_actions si vlastnika NA RADKU mit
-- nesmeji. Je plni Lov sluzebnim klicem (lihunt/beh.js:155-157)
-- a ten auth.uid() neplni, takze by takovy sloupec zstal prazdny
-- a radek by po sobe nikdo nevidel. Vlastnictvi se proto bere
-- z uctu, ke kteremu radek patri.
--
-- DULEZITE A NEZAMYSLENE: ten exists dotaz bezi s pravama
-- volajiciho, takze na li_accounts ho jeste plati je nova
-- politika. To je zamer a je to dalsi pojistka, ne chyba.
-- service_role ma BYPASSRLS, takze Lov projde oboji.
-- ============================================================
alter table public.li_targets
  add column if not exists owner_user_id uuid references auth.users(id) on delete cascade;
create index if not exists li_targets_vlastnik on public.li_targets (owner_user_id);

comment on column public.li_targets.owner_user_id is
  'Vlastnik cilu, auth.users.id. Doplnuje spoustec pred vlozenim. Cile bez vlastnika nevidi nikdo.';
comment on column public.li_accounts.owner_user_id is
  'Vlastnik uctu pomocika, auth.users.id. Uz od 20260919120000:6; tato migrace pridava chybejici filtr v politice. Bez vlastnika ucet nevidi nikdo, vazat ho lze pres li_bind_account.';

drop trigger if exists vlastnik_li_targets on public.li_targets;
create trigger vlastnik_li_targets before insert on public.li_targets
  for each row execute function public.dopln_vlastnika();

-- Ucet pomocika: filtr primo na sloupec, ktery uz tu je.
drop policy if exists cte_li_accounts on public.li_accounts;
drop policy if exists pis_li_accounts on public.li_accounts;
create policy cte_li_accounts on public.li_accounts for select to authenticated
  using ((select auth.uid()) is not null
         and owner_user_id = (select auth.uid()));
create policy pis_li_accounts on public.li_accounts for all to authenticated
  using ((select auth.uid()) is not null
         and owner_user_id = (select auth.uid()))
  with check ((select auth.uid()) is not null
              and owner_user_id = (select auth.uid()));

-- Cile hledani: vlastnik na radku, plni spoustec pred vlozenim.
drop policy if exists cte_li_targets on public.li_targets;
drop policy if exists pis_li_targets on public.li_targets;
create policy cte_li_targets on public.li_targets for select to authenticated
  using ((select auth.uid()) is not null
         and owner_user_id = (select auth.uid()));
create policy pis_li_targets on public.li_targets for all to authenticated
  using ((select auth.uid()) is not null
         and owner_user_id = (select auth.uid()))
  with check ((select auth.uid()) is not null
              and owner_user_id = (select auth.uid()));

-- Leady, fronta a audit: vlastnik se odvodi z uctu, ke kteremu
-- radek patri (sloupec account).
do $$
declare t text;
begin
  foreach t in array array['li_leads','li_jobs','li_actions']
  loop
    execute format('drop policy if exists cte_%1$s on public.%1$I', t);
    execute format('drop policy if exists pis_%1$s on public.%1$I', t);
    execute format(
      'create policy cte_%1$s on public.%1$I for select to authenticated
       using ((select auth.uid()) is not null
              and exists (select 1 from public.li_accounts a
                           where a.id = %1$I.account
                             and a.owner_user_id = (select auth.uid())))', t);
    execute format(
      'create policy pis_%1$s on public.%1$I for all to authenticated
       using ((select auth.uid()) is not null
              and exists (select 1 from public.li_accounts a
                           where a.id = %1$I.account
                             and a.owner_user_id = (select auth.uid())))
       with check ((select auth.uid()) is not null
                   and exists (select 1 from public.li_accounts a
                                where a.id = %1$I.account
                                  and a.owner_user_id = (select auth.uid())))', t);
  end loop;
end $$;

-- Firmy: vlastnik se odvodi po cili, ke kteremu firma patri
-- (sloupec target, cizi klic na li_targets).
drop policy if exists cte_li_companies on public.li_companies;
drop policy if exists pis_li_companies on public.li_companies;
create policy cte_li_companies on public.li_companies for select to authenticated
  using ((select auth.uid()) is not null
         and exists (select 1 from public.li_targets g
                      where g.id = li_companies.target
                        and g.owner_user_id = (select auth.uid())));
create policy pis_li_companies on public.li_companies for all to authenticated
  using ((select auth.uid()) is not null
         and exists (select 1 from public.li_targets g
                      where g.id = li_companies.target
                        and g.owner_user_id = (select auth.uid())))
  with check ((select auth.uid()) is not null
              and exists (select 1 from public.li_targets g
                           where g.id = li_companies.target
                             and g.owner_user_id = (select auth.uid())));

-- NECHOU SE: public.li_hunt_state a public.li_search_usage jsou
-- stav a kreditni uctnictvi Lovu, viz hlavicka. Ani jeden grant
-- ani revoke zde neni, aby se jejich opravneni nehnulo.

notify pgrst, 'reload schema';
commit;
