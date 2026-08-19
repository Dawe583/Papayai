-- ============================================================
-- QuantX, migrace 3: doplňky ke schématu. Čtyři věci, které se při
-- měření proti živému serveru ukázaly jako chybějící nebo nedořečené.
--
-- JAK TO SPUSTIT
-- Supabase dashboard, SQL Editor, vložit celý tenhle soubor a spustit.
-- Skript je IDEMPOTENTNÍ stejně jako 0001: dá se pustit znovu, druhý
-- průchod nic nerozbije, nic nesmaže a nic nezmění.
--
-- PROČ TO NESPUSTIL AGENT SÁM
-- Klíč sb_secret_ umí přes PostgREST číst a psát data, ale zakládat
-- tabulky ne. DDL chce osobní přístupový token sbp_, a ten je admin
-- k celému účtu: do repozitáře ani do chatu takový token nepatří.
-- Tohle je bezpečnější cesta: schéma leží verzované v repozitáři
-- a spustí ho člověk, který ten token má.
--
-- CO SE ZMĚŘILO NA ŽIVÉM SERVERU, NEŽ SE TOHLE PSALO
-- Z dvanácti tabulek migrace 0001 existují na serveru všechny a RLS
-- drží: nepřihlášený dostane 200 s prázdným polem, ne data. Chybí
-- jediná tabulka, checklisty, ta vrací 404.
--
-- CO TU VĚDOMĚ NENÍ, A NENÍ TO OPOMENUTÍ
-- 1. Tabulka na ceník. Ceník leží ve firma.cenik jsonb a patří tam:
--    je to nastavení jednoho firemního řádku, ne evidence záznamů.
-- 2. Tabulka na záznamy hodin. Evidence hodin se podle bodu 3 backlogu
--    ruší celá. Zakládat tabulku pro data, která mají zaniknout, je
--    práce na vyhození, viz i rozhodnutí 6 v hlavičce migrace 0001.
-- 3. Sloupec profily.prezdivka. Proč ne, stojí v oddílu 4 dole.
-- ============================================================


-- ============================================================
-- 1. CHECKLISTY
--
-- Šablony úkonů: spuštění webu, nasazení agenta, technický audit.
-- Nářadí, ne obsah, jak to říká komentář u osiva v preview/data.js.
-- Nahoru přesto patří: appka je odškrtává (odskrtni() v data.js mění
-- polozky[i].done) a David si šablony upravuje, takže by se jinak
-- rozešly telefon od telefonu.
--
-- TVAR JE OPSANÝ Z KÓDU, NE VYMYŠLENÝ. V preview/data.js vypadá
-- checklist takhle:
--   { id: 'web', nazev: 'Spuštění webu',
--     polozky: [ { text: 'Certifikát a doména', done: false }, ... ] }
-- Tři sloupce id, nazev a polozky tomu sedí přesně, nic se nelišilo.
-- Položka nese jen text a done, žádného majitele: checklisty vlastníka
-- vědomě nemají (seznam S_MAJITELEM v data.js je bez nich), a proto tu
-- není sloupec kdo, na rozdíl od zakázek nebo slibů.
--
-- CO SE PŘITOM NAŠLO A CO TAHLE MIGRACE NEOPRAVUJE
-- Sloupec public.zakazky.checklist z migrace 0001 je jsonb s výchozí
-- hodnotou '[]', ale appka do něj ukládá ŘETĚZEC s id šablony, tedy
-- 'web' nebo 'agent' (novaZakazka() v data.js, a 10-cas.js pak hledá
-- checklist podle rovnosti c.id === z.checklist). Jsonb řetězec unese,
-- takže to nespadne, ale výchozí hodnota '[]' je proti kódu špatně
-- a vazba na checklisty.id není nikde vidět. Neopravuje se to tady
-- vědomě: je to změna tvaru sloupce, který už na serveru stojí, a ta
-- si zaslouží vlastní krok a vlastní měření, ne přílepek k doplňkům.
-- ============================================================

create table if not exists public.checklisty (
  id        text primary key,
  nazev     text not null default '',
  polozky   jsonb not null default '[]'::jsonb,
  data      jsonb not null default '{}'::jsonb,
  smazano   boolean not null default false,
  zmeneno   timestamptz not null default now()
);

comment on table public.checklisty is
  'Šablony úkonů (web, agent, audit). Nářadí, ne obsah. Vlastníka nemají schválně.';

comment on column public.checklisty.polozky is
  'Pole objektů { text, done } přesně tak, jak je vyrábí a odškrtává preview/data.js.';

-- Čas změny doplňuje databáze, ne prohlížeč. Stejný spouštěč jako
-- u dvanácti tabulek v 0001, ze stejného důvodu: hodiny na telefonu
-- jdou špatně a jde o to, kdo zapsal později.
drop trigger if exists dotkni_checklisty on public.checklisty;
create trigger dotkni_checklisty
  before insert or update on public.checklisty
  for each row execute function public.dotkni_se();

-- Synchronizace se ptá vždycky stejně: co se změnilo od minule.
create index if not exists checklisty_zmeneno on public.checklisty (zmeneno);

-- Zámek. Bez něj si obsah přečte každý, kdo si zobrazí zdroj stránky,
-- protože veřejný klíč appky leží v commitnutém index.html.
alter table public.checklisty enable row level security;

drop policy if exists cte_checklisty on public.checklisty;
drop policy if exists pis_checklisty on public.checklisty;

create policy cte_checklisty on public.checklisty for select
  using (public.je_nas());

create policy pis_checklisty on public.checklisty for all
  using (public.je_nas()) with check (public.je_nas());


-- ============================================================
-- 2. ČÍSLO FAKTURY ZE SEKVENCE
--
-- Dnes se číslo počítá v prohlížeči, ve fakturuj() v preview/data.js:
--   var poradi = Math.max(...čísla za lomítkem...) + 1;
--   cislo = new Date().getFullYear() + '/' + String(poradi).padStart(3, '0')
-- Tedy tvar ROK/NNN, například 2026/001, s pořadím přes všechny roky
-- dohromady (na Nový rok se nenuluje). Funkce níž dělá TOTÉŽ, jen
-- pořadí bere ze sekvence, aby dva lidé nebo dvě zařízení nevyrobili
-- stejné číslo dokladu. To je účetní problém, ne technický detail.
--
-- DŮSLEDEK: FAKTUROVAT OFFLINE PŘESTANE JÍT. Číslo dokladu už nevzniká
-- v prohlížeči, takže bez sítě se faktura vystavit nedá. Je to ZÁMĚR
-- z backlogu (bod 8, okruh 2 databáze), ne nedopatření: jediné číslo
-- dvakrát je horší než faktura vystavená o hodinu později. Zbytek
-- appky offline zůstává, sáhne po síti jen tenhle jeden krok.
--
-- PROČ SECURITY DEFINER, a poctivě o tom, co to NEDOKÁŽE. Znělo tu, že
-- díky němu role authenticated nad sekvencí nic nesvede. To je na
-- Supabase obráceně: projekt má nastavená výchozí práva, která roli
-- anon i authenticated dávají nad novými sekvencemi v public schématu
-- USAGE, SELECT i UPDATE, takže setval umí i bez téhle funkce.
-- SECURITY DEFINER tedy nechrání sekvenci, ale zajišťuje, že se číslo
-- vydá vždycky stejnou cestou, i kdyby se ta výchozí práva jednou
-- utáhla. Skutečná brána je kontrola je_nas() uvnitř, a ta stojí
-- ZÁMĚRNĚ před nextval: kdo není na seznamu povolených, neuteče ani
-- s jedním číslem, protože vydaná čísla se v řadě nevracejí zpátky.
--
-- Kdo bude chtít sekvenci opravdu zamknout, musí jí práva odebrat
-- výslovně, viz revoke pod funkcí. Spoléhat na to, že je nikdo nemá,
-- se nedá.
--
-- POCTIVĚ O DVOU ROZDÍLECH PROTI PROHLÍŽEČI
-- 1. Rok bere now() na serveru, tedy UTC, kdežto getFullYear() bere
--    čas v telefonu. Liší se to jedinou noc v roce, mezi půlnocí
--    a druhou hodinou 1. ledna. Srovnat to napevno na Europe/Prague
--    by byla další skrytá vazba, a tady jde o to, mít tvar stejný.
-- 2. padStart(3) delší číslo nezkracuje, kdežto lpad(x, 3) ano.
--    U tisící faktury by lpad vyrobil z '1000' řetězec '100' a doklad
--    by se srazil se starším. Proto to greatest(3, length(...)).
-- ============================================================

-- Sekvence z migrace 0001 by po prvním spuštění začala jedničkou, tedy
-- pod už vystavenými doklady. Tenhle blok ji posadí NAD nejvyšší číslo,
-- které v platbách leží. Posouvá se jedině dopředu: kdyby byla sekvence
-- napřed (číslo vydané, řádek ještě nezapsaný), couvnout by znamenalo
-- vyrobit duplicitu. Druhý průchod už nemá kam posunout, takže nemění
-- nic. Pořadí se čte přes všechny roky, protože stejně to dělá i kód.
--
-- PŘETYPOVÁNÍ ::bigint PATŘÍ DOVNITŘ max(), NE ZA ZÁVORKU. Nad textem
-- porovnává max() lexikograficky, takže '999' vyjde větší než '1000'
-- a '7' větší než '012'. Sekvence by pak sedla POD už vystavený doklad
-- a první faktura po migraci by dostala číslo, které v platbách leží:
-- buď duplicitní doklad, nebo pád na unique platby_cislo_key z 0001,
-- a číslo je přitom spálené, protože nextval se zpátky nevrací. Uvnitř
-- max() se porovnávají čísla, ne řetězce, a vyjde 1000, respektive 12.
-- Dnešní appka vyrábí přes fakturuj() jen trojciferná čísla, kde se obě
-- pořadí shodují, takže dnes by na tom prošlo i to špatné. Bije to až nad
-- delším nebo nedoplněným číslem, tedy po obnově ze zálohy nebo po
-- založení projektu znovu nad importovanými platbami. Právě kvůli té
-- větvi stojí níž greatest(3, length(...)), viz poznámka 2 v hlavičce.
do $$
declare
  nejvyssi bigint;
  vydane   bigint;
begin
  select coalesce(max(nullif(regexp_replace(split_part(p.cislo, '/', 2), '\D', '', 'g'), '')::bigint), 0)
    into nejvyssi
    from public.platby p
   where p.cislo is not null;

  -- is_called říká, jestli už někdo nextval volal. U čerstvé sekvence
  -- je false a last_value 1, takže "nejvyšší vydané" je ve skutečnosti
  -- nula. Bez toho rozlišení by první faktura 2026/001 v datech prošla
  -- jako "sekvence už je na jedničce" a příští číslo by bylo znovu 001.
  select case when s.is_called then s.last_value else s.last_value - 1 end
    into vydane
    from public.cislo_faktury s;

  if nejvyssi > vydane then
    perform setval('public.cislo_faktury', nejvyssi, true);
  end if;
end $$;

create or replace function public.dalsi_cislo_faktury()
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  poradi bigint;
  cifry  text;
begin
  if not public.je_nas() then
    raise exception 'Číslo faktury dostane jen přihlášený člověk ze seznamu povolených.';
  end if;

  poradi := nextval('public.cislo_faktury');
  cifry  := poradi::text;
  return to_char(now(), 'YYYY') || '/' || lpad(cifry, greatest(3, length(cifry)), '0');
end;
$$;

comment on function public.dalsi_cislo_faktury() is
  'Další číslo dokladu ve tvaru ROK/NNN. DŮSLEDEK: fakturovat offline přestane jít, je to záměr z backlogu.';

-- Odebrání od public NESTAČÍ, a je to past, na kterou se dá snadno
-- naletět. Supabase má v projektu výchozí práva, která roli anon
-- a authenticated udělují spouštění nových funkcí v public schématu
-- PŘÍMO, ne přes public. Přímý grant odebrání od public nesundá, takže
-- se anon musí odebrat jmenovitě. Na holém PostgreSQL je ten řádek
-- zbytečný a nic nerozbije, na Supabase je to ten, který drží.
revoke all on function public.dalsi_cislo_faktury() from public;
revoke all on function public.dalsi_cislo_faktury() from anon;
grant execute on function public.dalsi_cislo_faktury() to authenticated;

-- A totéž nad samotnou sekvencí, ze stejného důvodu. Bez tohohle umí
-- přihlášený člověk zavolat setval napřímo, přetočit číslování zpátky
-- a vyrobit duplicitní doklad, aniž by o funkci vůbec zavadil.
revoke all on sequence public.cislo_faktury from public;
revoke all on sequence public.cislo_faktury from anon;
revoke all on sequence public.cislo_faktury from authenticated;


-- ============================================================
-- 3. ODLOŽENÉ NÁLEZY A RADAR JAKO FIREMNÍ ROZHODNUTÍ
--
-- db.odlozeneNalezy a db.radar (prijate, schovane) v preview/data.js
-- nejsou evidence, ale rozhodnutí firmy: "tenhle nález mlčí 90 dní",
-- "tuhle zakázku z Radaru jsme vzali", "tuhle schovali". Je jich pár
-- a nikdo je nikdy nebude filtrovat ani řadit. Vlastní tabulku proto
-- nedostávají, ukládají se do jediného firemního řádku, do jsonb
-- public.firma.data pod klíče odlozeneNalezy a radar.
--
-- VĚDOMĚ SE TÍM VOLÍ CESTA "POSLEDNÍ ZÁPIS VYHRÁVÁ" NAD CELÝM
-- OBJEKTEM. Kdo uloží později, přepíše celý firma.data, ne jen ten
-- svůj klíč. Když Max odloží nález ve stejnou minutu, kdy David přijme
-- zakázku z Radaru, jedno z těch dvou rozhodnutí zmizí a nikdo se to
-- nedozví. U tabulky s vlastními řádky by se to nestalo, protože každý
-- řádek má svoje zmeneno. Platí se to za to, že rozhodnutí nemají
-- vlastní tvar a jejich klíče se ještě budou hýbat. Až se ustálí,
-- je to kandidát na vlastní tabulku, ne trvalé řešení.
--
-- Tvar se opsal z kódu: odlozeneNalezy je mapa id nálezu na
-- { kdy, castka }, radar je { prijate: {}, schovane: {} }, kde prijate
-- mapuje id na { kdy, klient, slib } a schovane id na den.
-- ============================================================

comment on column public.firma.data is
  'Firemní rozhodnutí bez vlastního tvaru: klíč odlozeneNalezy a klíč radar (prijate, schovane). Poslední zápis vyhrává nad celým objektem, viz oddíl 3 migrace 0003.';

-- Prázdný tvar se dopíše jen tam, kde klíč chybí. Sloučení jde schválně
-- takhle: výchozí || data, protože v tom pořadí vyhrává to, co v řádku
-- už leží, takže se ničí rozhodnutí nepřepíše. Podmínka na konci je
-- tam kvůli idempotenci: při druhém průchodu neprojde žádný řádek,
-- takže se nehne ani sloupec zmeneno.
update public.firma
   set data = jsonb_build_object(
                'odlozeneNalezy', '{}'::jsonb,
                'radar', jsonb_build_object('prijate', '{}'::jsonb,
                                            'schovane', '{}'::jsonb)
              ) || data
 where id = 1
   and not (data ? 'odlozeneNalezy' and data ? 'radar');


-- ============================================================
-- 4. SLOUPEC PREZDIVKA SE NEPŘIDÁVÁ
--
-- Zadání znělo přidat do public.profily sloupec prezdivka text unique,
-- ale JEN pokud tu roli neplní už sloupec clovek. Plní ji.
--
-- DŮKAZ Z MIGRACÍ, KTERÉ UŽ STOJÍ
-- Migrace 0001 zakládá profily.clovek jako "text not null unique"
-- a její vlastní komentář u sloupce říká: "Id člověka tak, jak ho zná
-- appka v nastaveni.lide, tedy max, david, oliver." Migrace 0002 pak
-- v mail_pro_prezdivku(prezdivka text) hledá adresu právě podle něj:
--   where lower(p.clovek) = lower(btrim(prezdivka))
-- Přezdívka, na kterou se přihlašuje, tedy UŽ DNES je sloupec clovek.
-- Potvrzuje to i appka: vychoziLide() v preview/data.js drží lidi jako
-- { id: 'max' }, { id: 'david' }, { id: 'oliver' } a sloupec kdo
-- v zakázkách nese přesně tahle id.
--
-- PROČ TO NEPŘIDAT PRO JISTOTU
-- Druhý sloupec s toutéž rolí je horší než žádný. Vznikly by dvě
-- pravdy o jednom člověku, obě unique, a nic by nehlídalo, že se
-- shodují. Přihlášení by se ptalo jedné (mail_pro_prezdivku čte
-- clovek), zobrazení druhé, a v den, kdy se rozejdou, se David
-- nepřihlásí jménem, které vidí na obrazovce. Kdyby se přezdívka
-- měla někdy oddělit od id, je to přejmenování s migrací dat, ne
-- přílepek vedle.
--
-- Jediné, co se tady mění, je komentář u sloupce: ta role z něj nebyla
-- vidět, a proto se sloupec prezdivka vůbec navrhoval.
-- ============================================================

comment on column public.profily.clovek is
  'Id člověka tak, jak ho zná appka v nastaveni.lide, tedy max, david, oliver. JE TO ZÁROVEŇ PŘEZDÍVKA PRO PŘIHLÁŠENÍ: podle tohohle sloupce hledá mail_pro_prezdivku() z migrace 0002 adresu. Druhý sloupec na přezdívku se proto nezakládá.';


-- ============================================================
-- ZKOUŠKA, KTERÁ ZA TÍMHLE SOUBOREM STOJÍ
--
-- Spuštěno proti skutečnému PostgreSQL 16.13 s napodobeninou schématu
-- auth (tabulka users, funkce role, jwt a uid, role anon, authenticated
-- a service_role), ne přečteno očima. Postup: čistý start, pak 0001,
-- 0002, 0003 a 0003 ještě jednou. Naměřeno:
--
--   celý řetěz projde bez jediné chyby, druhý průchod 0003 nezmění
--     ani jeden ze 387 řádků snímku stavu (sloupce, politiky, RLS,
--     spouštěče, indexy, těla funkcí, práva, komentáře, sekvence,
--     řádek firmy). Diff je prázdný.
--   nepřihlášený nad checklisty      čte 0 řádků, zápis vrací
--                                    "new row violates row-level
--                                    security policy for table checklisty"
--   David ze seznamu povolených      zapíše šablonu a přečte ji zpátky
--   přihlášený mimo seznam           čte 0 řádků, zápis odmítnut toutéž
--                                    hláškou
--   spouštěč dotkni_checklisty       odškrtnutí položky přepsalo zmeneno
--                                    na teď, i když do něj klient poslal
--                                    rok 2000
--   dalsi_cislo_faktury() z anon     "permission denied for function"
--
-- POZOR, POSLEDNÍ ŘÁDEK NEDOKAZUJE TOLIK, KOLIK SE ZDÁ. Napodobenina
-- nemá výchozí práva, která Supabase roli anon nad novými funkcemi
-- uděluje přímo, takže odmítnutí je tady zčásti její vlastnost, ne
-- vlastnost migrace. Proto v souboru stojí jmenovité odebrání od anon
-- i nad funkcí, i nad sekvencí. Ověřit se to dá jedině na ostrém
-- projektu, po spuštění: curl na /rest/v1/rpc/dalsi_cislo_faktury
-- bez přihlášení musí vrátit 401 nebo 403, ne číslo.
--   táž funkce mimo seznam           "Číslo faktury dostane jen přihlášený
--                                    člověk ze seznamu povolených",
--                                    a to PŘED nextval, číslo se nespálí
--   táž funkce jako David            2026/001, pak 2026/002, tedy přesně
--                                    tvar, jaký dnes vyrábí fakturuj()
--   doklad 2026/007 v datech         další spuštění 0003 posadilo sekvenci
--                                    na 7, další číslo bylo 2026/008
--   v platbách 2026/999 a 2026/1000, 0003 posadilo sekvenci na 1000, další
--     sekvence čerstvá               číslo bylo 2026/1001 a zápis do plateb
--                                    prošel. TOHLE JE TA VĚTEV, KVŮLI KTERÉ
--                                    stojí ::bigint uvnitř max(). Se starým
--                                    tvarem vyšlo 999, vydalo se znovu číslo
--                                    2026/1000 a zápis skončil na
--                                    "duplicate key value violates unique
--                                    constraint platby_cislo_key". Hodnotu
--                                    klíče v DETAIL appka nedostane: pod RLS
--                                    ji Postgres roli authenticated zamlčuje
--                                    a přečte ji jen superuser. Změřeno
--                                    obojí, rekonstrukcí souboru před
--                                    opravou nad týmiž daty.
--   v platbách 2026/001, 2026/012    0003 posadilo sekvenci na 12, pět čísel
--     a 2026/7                       za sebou vyšlo 2026/013 až 2026/017
--                                    a všechna se do plateb zapsala. Před
--                                    opravou vyšlo 7, čísla 2026/008 až
--                                    2026/012, a to páté v platbách leželo.
--   druhý průchod nad obojími daty   snímek beze změny, sekvenci nevrátil
--                                    dolů. Setval jde jedině dopředu.
--   sekvence na 1000                 vrátí 2026/1000, číslo se nezkrátilo
--   0003 nad sekvencí na 1000        nevrátilo ji dolů na 7
--   čerstvá sekvence a 2026/001      další číslo je 2026/002, ne duplicita
--                                    (na tom stojí ta větev s is_called)
--   firma.data s cizím obsahem       chybějící klíč odlozeneNalezy se
--                                    doplnil, přijaté a schované z radaru
--                                    zůstaly beze změny, druhý průchod
--                                    neupravil žádný řádek
--
-- CO SE OVĚŘIT NEDALO, A NEBUDE SE O TOM PSÁT, ŽE JE OVĚŘENÉ
-- Napodobenina není Supabase. Nedokazuje chování GoTrue, potvrzovací
-- maily ani skutečné nároky v tokenu. Práva rolí anon a authenticated
-- na tabulky si zkouška musela udělit sama, protože je v Supabase dává
-- projekt, ne migrace: měřila se tedy politika, ne GRANT. A hlavně
-- nedokazuje, že appka umí novou cestu použít: klient dnes číslo pořád
-- počítá v prohlížeči a volání dalsi_cislo_faktury() do preview/data.js
-- teprve patří. Do té doby tahle migrace nic nerozbíjí ani nespravuje,
-- jen připravuje místo.
-- ============================================================
