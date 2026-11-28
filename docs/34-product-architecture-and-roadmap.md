# Papayai: produktový směr, architektura a roadmapa webové aplikace

**Stav:** návrh k posouzení, 22. listopadu 2026

**Rozsah:** současná webová PWA a její backendové rozhraní. Nativní iOS/SwiftUI klient není součástí této roadmapy.
**Vlastník plánu:** maintainer Papayai; změny oprávnění, sdílení a významné změny dat vyžadují výslovné schválení vlastníka produktu.

## Shrnutí

Papayai je rozsáhlá osobní provozní PWA pro práci, klienty, projekty a peníze, doplněná o samostatný krypto/tržní tracker. Má 17 běžných obrazovek, hash navigaci, lokální zápisy, IndexedDB, synchronizační frontu Supabase, CRM/prodejní a finanční funkce a 476 zelených testů. Lokální oddělení podle účtu je nyní implementováno pro cache, workspace IndexedDB, outbox i přílohy. Další krok před týmovým sdílením je ověřit živou konfiguraci Supabase/RLS; produktové funkce pak mají navazovat na validované potřeby, ne přidávat izolované kalkulačky.

Doporučené pořadí:

1. Lokálně dokončit izolaci podle uživatelského účtu včetně `faktury` a příloh; před týmovým sdílením ověřit nasazení a živé RLS.
2. Přidat do Growth přehled konkrétních obchodních follow-upů, který navazuje na existující leady, nabídky a klientské aktivity.
3. Přidat do Cash krátkodobý, vysvětlitelný 13týdenní cash forecast; oddělit skutečné pohyby od odhadů.
4. Teprve po ověření poptávky a oprávnění zvážit sdílený klientský portál.
5. Později vyhodnotit import a párování bankovních výpisů. Víceměnovost/D109 zůstává samostatnou volbou, ne předpokladem roadmapy.

Tento plán vznikl jako zdrojově podložený návrh; pozdější checkpointy E1/E2 zaznamenávají lokální kódové změny a testy. Dokument není souhlasem s produkční migrací ani nasazením.

## 1. Metoda a jistota tvrzení

- **Ověřený stav** znamená, že tvrzení bylo zkontrolováno v aktuálním zdrojovém kódu nebo potvrzeno lokálním příkazem. Neznamená ověření živé produkce.
- **Externí zjištění** je obsah veřejného zdroje získaný základním HTTP GET přes Scrapling. Je to zdroj pro produktové vzory, nikoli důkaz, že stejná potřeba platí pro uživatele Papayai.
- **Hypotéza** je návrh k validaci s reálnými uživateli. Repo samo o sobě neobsahuje důkaz o velikosti trhu, používání funkcí ani prioritách zákazníků.

Průzkum zdrojů kódu proběhl na `main`, HEAD `e159e7373591da16f9da01da63d6b324527c21dc`. `wt list` ukázal také samostatný worktree `feature/D108-morning-brief`; ten zůstal nedotčen. Aktuální checkout měl před průzkumem nesledované `.obsidian/`, `.ua/`, `graphify-out/` a prototypové soubory D109; vše zůstalo zachováno. Žádné síťové volání na Supabase, produkční databázi ani deploy nebyly provedeny.
Repo již obsahuje `docs/31-pwa-apple-architecture.md` a `docs/33-master-upgrade-plan-d104-d110.md`, které jsou datované 19. listopadu a obsahují starší odhady i neprovedené návrhy. Tento dokument je další v pořadí a je jediným aktuálním návrhem produktových priorit webové PWA; historické dokumenty zůstávají beze změny. Jejich dřívější pořadí ani návrhy nativního klienta se nepřebírají jako další krok.

Understand CLI nebylo dostupné. Metadata `.ua/meta.json` uvádějí revizi `6b76b479...` z 19. listopadu, zatímco aktuální HEAD je `e159e737...` z 22. listopadu; existující graf proto není považován za aktuální důkaz. Architektura níže vychází z přímé inspekce zdrojů a testů.

## 2. Aktuální aplikace: ověřený stav

### 2.1 Obrazovky a hlavní toky

`src/App.jsx` definuje hash routy a jejich seskupení. Kód má 17 běžných obrazovek a dynamický detail mince (`#coin/<id>`); README počítá 17 obrazovek, aniž započítává detail. Neexistuje navigační trasa Capture.

| Oblast | Obrazovky / toky | Skutečné schopnosti v kódu |
|---|---|---|
| Pracovní prostor | Dashboard, Growth, Jobs, Tasks, Clients, Activity, Insights | Přehled metrik a priorit; obchodní leady/nabídky/retainerové smlouvy; zakázky včetně Kanbanu a inspektoru; úkoly/sliby/kalendář; CRM s klientským inspektorem a aktivitami; přehled pozornosti a reportů. |
| Peníze | Cash | Ručně vedené platby a faktury, CSV import/export, hotovostní přehledy, stáří pohledávek a scénáře runway; české QR platby a profil firmy jsou součástí kódu. Nejde o účetnictví s bankovním feedem. |
| Trhy | Markets, Trends, Screener, Compare, Watchlist, Converter, Portfolio, detail mince | Veřejná cenová data, technické ukazatele, srovnání, cenové alerty, lokálně uložené portfolio a fiat/crypto převody. Jde o vedlejší investiční oblast, nikoli zdroj podnikových transakcí. |
| Systém | Search, Settings | Vyhledávání, vzhled, soukromý režim, záloha/import, Supabase přihlášení a stav synchronizace/úložiště. |

Navigace je v `src/App.jsx`, `src/components/Sidebar.jsx`, `TabBar.jsx` a `MenuSheet.jsx`: postranní panel na širší obrazovce, spodní lišta a nabídka na užší obrazovce, konfigurovatelné čtyři pozice docku, hledání obrazovek a klávesové zkratky. React 18, MUI 6, CSS tokeny, šest palet a osy Dark/Light/System, Liquid Glass/Matte/True OLED, rohy, hustota a písmo jsou v `src/theme.js`, `src/themeData.js` a `src/styles/`. `docs/28-d87-design.md` popisuje starší vzhled a Capture; není aktuálním popisem UI.

### 2.2 Data a hranice úložiště

- `src/data/records.js` obsahuje čistou doménovou logiku: lokální ID, validaci, normalizaci a měkké mazání přes `smazano`; při sloučení vyhrává novější `zmeneno`, při shodě server.
- Hlavní obchodní vazby se vedou přes ID klienta a zakázky: například faktury/úkoly mohou ukazovat na klienta a zakázku. Jejich databázová podoba je v migracích, nikoli odvozená z README.
- `src/data/store.js` je React `StoreProvider` a orchestrace záznamů, cache a synchronizace. Kolekce zahrnují zakázky, faktury, klienty, poznámky, sliby, úkoly, platby, předplatné, aktivity, nabídky, smlouvy a leady.
- `src/data/idb.js` drží pracovní prostor v IndexedDB `papayai-db-v1` (`kv/workspace`), migruje/slučuje teplou cache `papayai-cache-v2` a best-effort žádá `navigator.storage.persist()`.
- `src/data/vault.js` drží přílohy v IndexedDB `papayai-blobs-v1` a přiřazuje je k UID nebo oddělenému guest scope; klientská validace povoluje vymezené MIME typy a limit 8 MiB. Přílohy se do Supabase nesynchronizují. Při nedostupnosti IndexedDB je záložní úložiště jen v paměti; staré záznamy bez scope zůstávají zachovány, ale nečtou se. Toto je logické oddělení v aplikaci, ne šifrování ani bezpečnostní hranice proti jinému skriptu stejného originu.
- Cache, sync timestamp, workspace IndexedDB a outbox mají UID-scoped klíče; nastavení zůstávají samostatná. Staré neoznačené cache/outbox/IDB klíče se zachovávají, ale žádný účet ani guest je automaticky nenačítá. Service worker (`public/sw.js`) ukládá aplikační shell pro offline načtení; neznamená automatickou serverovou synchronizaci na pozadí.

### 2.3 Supabase, synchronizace a bezpečnost

`src/data/client.js` používá veřejný publishable klíč, konfigurovatelný endpoint a Supabase Auth session; klient odmítá service-role/secret klíče. Veřejný klíč v browseru je záměrný, ochrana řádků musí stát na RLS. `src/data/supabaseSync.js` mapuje 11 kolekcí na tabulky (`klienti`, `zakazky`, `faktury`, `platby`, `ukoly`, `sliby`, `zapisy`, `predplatne`, `aktivity`, `nabidky`, `smlouvy`). Leady z `li_leads` se samostatně pouze čtou. Outbox slučuje opakované změny a řadí zápisy podle závislostí; chyby ponechají záznamy ve frontě. Synchronizace běží při přihlášení/online události a po online změnách. Pull selhání se odlišuje od prázdné tabulky a lokální data zůstávají.

**Před E1/E2 byl kódem ověřený závažný lokální problém:** cache, workspace IndexedDB a outbox byly globální pro browser profil; auth handler nepřepínal lokální data podle identity. E2 nyní používá UID-scoped klíče, vyžaduje ověřené UID pro flush a po každém tabulkovém zápisu znovu ověřuje session. Samostatný přílohový vault byl následně také svázán s UID/guest scope. Jde o opravu lokálního klientského chování; neprokazuje stav živé Supabase konfigurace ani produkční incident.

Výchozí workspace migrace `20261025000000_workspace_membership.sql` nepokrývala tabulku `faktury`, kterou frontend synchronizuje. E1 přidala dopřednou migraci s owner/workspace sloupci, insert triggery a owner-restricted RLS; PGlite ověřil izolaci napříč uživateli a zachování neoznačených legacy faktur. Migrace nebyla aplikována na živý Supabase. Před týmovým sdílením je stále nutné ověřit nasazení, živé RLS a oprávnění všech tabulek.

`mergeCollection` s časovým razítkem není atomická konfliktová ochrana. Migrations obsahují `verze`, ale frontendové upserty nemají kontrolu očekávané verze. To je další důvod nepropagovat současné LWW jako bezpečné týmové kolaborační řešení.

### 2.4 Již implementované funkce a mezery

**Již existuje:** CRM a růstový funnel, nabídky a smlouvy, klientské a zakázkové inspektory, úkoly/kalendář/sliby, CRM aktivity, úložiště lokálních příloh, import/export záloh, CSV cash import, finanční reporty, 12měsíční scénáře runway, cashflow graf, měnový konvertor, multi-osový vzhled, vyhledávání, PWA shell, lokální notifikace/ranní brief při otevřené aplikaci a offline zápisy.

**Chybí nebo je omezené:** ověření migrace a RLS na bezpečném staging Supabase; sdílené workspace oprávnění a prokázaná týmová konfliktová synchronizace; serverové plánované push notifikace; cloudové přílohy; bankovní propojení/párování; skutečné účetnictví a daňová evidence. Lokální cache, workspace IDB, outbox a přílohový vault jsou oddělené podle UID, ale neřeší produktový model sdíleného workspace. Growth má lokální implementaci prvního-prioritního follow-up seznamu pro vlastní leady/nabídky a datum dalšího kontaktu; UX ověření a důkaz každodenní užitečnosti chybí. Cash má historické přehledy; 12měsíční scénář runway je v Insights, ne v Cash, a chybí samostatný krátký rolling forecast s výslovným rozlišením skutečností, závazků a odhadů. Žádná z těchto mezer neprokazuje poptávku po novém modulu.

### 2.5 Testy a ověřovací běhy

- `npm test`: **476/476 úspěšných**, 0 chyb, 0 přeskočených v posledním kompletním běhu. Testy pokrývají doménové funkce, IDB, vault, sync/outbox, finance a téma. Test `pullAllCollections` nyní ověřuje shodu klíčů `SYNC_ORDER`/`SYNC_TABLES`, pořadí dotazů i vrácené kolekce. Node vypisuje upozornění `MODULE_TYPELESS_PACKAGE_JSON` kvůli ESM syntaxi bez `type: module`.
- `npm run build -- --out /tmp/papayai-plan-build`: **úspěch** při původním auditu; pozdější E1/E2 build běhy jsou zaznamenané v checkpointu níže. Build vytvořil izolovaný výstup v `/tmp`, neměnil `dist/`.
- `package.json` nemá lint/typecheck ani browser-test skript. Samostatný dočasný headless Chrome harness proto ověřil UID přepnutí `StoreProvider` i `AttachmentTray`; mockovaný auth nenahrazuje ověření živého Supabase sign-in/out.
- Testy Supabase v `supabase/tests/` jsou lokální harnessy a SQL/PGlite kontroly. E1/E2 spustily `vlastnictvi-dat.cjs` (104 kontrol), `dat-cas.cjs` a `faktury-workspace.cjs`; žádné live DB testy nebyly provedeny.
- Prototyp `src/data/invoiceCurrency.js` a `src/data/invoiceCurrency.test.js` je skutečně izolovaný: `grep -RIn 'invoiceCurrency' src` nenašel žádné jiné použití. Oba soubory zůstaly nedotčeny; test prototypu je zahrnut v 476 testech.

## 3. Produktový směr

**Primární hypotéza o uživateli:** samostatný freelancer/OSVČ nebo malý konzultant, který současně řídí několik klientů a zakázek, ručně hlídá závazky a chce rychle vidět, co má udělat a kdy mu dojdou peníze. Sekundárně malý tým, ale týmové funkce se nemají aktivovat před ověřením nasazení workspace/RLS hranic a konfliktové synchronizace.

**Hlavní pracovní problém:** roztříštěné informace mezi obchodními příležitostmi, dodávkou práce, klientskou komunikací a platbami. Papayai už tyto části shromažďuje. Rozvoj má proto propojovat další krok s existujícím klientem/zakázkou a plánovat peníze z doložených dat, nikoli přidávat izolované dashboardy.

**Produktová zásada:** jedna soukromá podniková pracovní plocha jako hlavní produkt; samostatné tržní/crypto funkce zůstávají volitelné a nesmějí se míchat do podnikového cash flow bez jasného označení. Aplikace není účetní software ani bankovní systém. Odhady musí být označené jako odhady; žádné automatické odesílání klientům bez potvrzení člověkem.

## 4. Cílová architektura

### 4.1 Moduly a odpovědnosti

1. **Shell a navigace:** `src/App.jsx` zůstane vlastníkem route mapy, skupin, kontextových akcí a přístupových bodů. Workspace (Growth, Jobs, Tasks, Clients, Activity, Insights) je první skupina; Cash je podniková finance; trhy jsou samostatná volitelná oblast. Nepřidávat framework ani router bez konkrétního problému.
2. **Obchodní CRM:** Growth/Clients sdílejí záznamy lead, klient, nabídka, smlouva, aktivita. Growth vlastní obchodní fáze a následný kontakt, Clients vlastní úplný vztah a historii klienta. Konverze lead → klient/zakázka zůstává výslovná a idempotentní.
3. **Realizace práce:** Jobs, Tasks, kalendář, sliby, checklisty, aktivity a přílohy. Zakázka je hlavní spojovací bod. Přílohy jsou lokální, dokud produkt samostatně neschválí cloudové úložiště.
4. **Finance:** Cash vlastní faktury/platby a skutečné pohyby; forecast prezentuje vypočítané budoucí hodnoty jako predikci, nikdy jako účetní zápis. Insights/reporty čtou stejná data, neudržují kopie.
5. **Market tracker:** oddělené API adaptéry, portfolio, alerty a lokální uživatelská preference; žádné automatické přičítání investičních tokenů k podnikové likviditě.
6. **Doménová data:** zachovat čisté funkce `src/data/records.js` a `src/data/*`; UI nesmí provádět ruční Supabase query ani vytvářet druhou kopii téhož záznamu. Změny modelu projdou validací, převodem a testy.
7. **Persistence a integrace:** `store.js` zůstává orchestrace stavu; IDB je odolné místní úložiště, localStorage pouze rychlá cache/preference/fronta podle identity. Supabase adaptér se stará o mapování, autorizaci, outbox, pull a konfliktovou evidenci. Externí market/FX data zůstávají čtecí adaptéry.

### 4.2 Sdílená data, offline a konflikty

- Každý pracovní prostor musí mít stabilní identitu. Lokální cache, IndexedDB záznam, přílohy, export a outbox musejí být svázány se stejným `workspace_id` a (kde je třeba) `user_id`; účetní změna nesmí zobrazit ani odeslat data jiného prostoru.
- Při offline práci jsou lokální zápisy povolené a viditelně označené jako čekající. Outbox má idempotentní klíč `(workspace, collection, id, operation/version)`, pořadí respektuje cizí klíče, neúspěch frontu nemaže a vyžaduje explicitní konfliktové pravidlo. Nesmí se spoléhat na Background Sync.
- Odlišit `empty`, `not loaded`, `offline`, `pending`, `conflict` a `error`. Nesmazat lokální data jen proto, že server vrátil chybu nebo prázdný výsledek.
- Zálohu/obnovu zachovat jako exportní cestu. Migrace anonymního lokálního profilu do přihlášeného účtu vyžaduje explicitní potvrzení uživatele; nikdy automaticky neodeslat cizí či starší lokální frontu.
- Team mode zůstává vypnutý, dokud každá tabulka včetně `faktury` nemá ověřené RLS a členství workspace v bezpečném staging prostředí a dokud nejsou testy konfliktů/změny účtu zelené. Lokální PGlite testy samy o sobě nasazení nepotvrzují.

### 4.3 Oprávnění a bezpečnost

- Supabase RLS je autorita; klientský publishable key není tajemství a nesmí se k němu přidat service-role klíč.
- Ve výchozím stavu jsou CRM, faktury, přílohy a poznámky soukromé workspace. Role `owner/member` musejí mít explicitní povolené akce; veřejný sdílecí odkaz se nepřidává bez revokace, expirace, scope a auditovatelného oprávnění.
- Cloudové soubory, bankovní API tokeny a serverové push notifikace vyžadují samostatnou bezpečnostní revizi, serverové tajemství mimo browser a testy RLS. Browser-only MIME kontrola není bezpečnostní hranice.
- Automatizace nesmí odesílat nabídky, upomínky, platby ani sdílet citlivá data bez explicitního potvrzení uživatele.

## 5. Prioritizované moduly a funkce

| Priorita | Návrh | Hodnota / náročnost / riziko | Závislosti |
|---|---|---|---|
| P0 | Ověření účtové izolace a bezpečné synchronizace | Velmi vysoká důvěra; M/L; vysoké bezpečnostní riziko, proto před týmovými funkcemi | Lokálně dokončené E1/E2; staging Supabase a bezpečnostní testy |
| P1 | Growth Follow-up Queue | Vysoká každodenní užitečnost; M; nízké až střední riziko | P0 identity model; UX ověření s freelancerem |
| P2 | 13týdenní cash forecast v Cash | Vysoká plánovací užitečnost; M; střední riziko chybných odhadů | P0; přesně označené vstupy/nejistoty |
| P3 | Client Delivery Portal | Potenciálně vysoká klientská hodnota; L/XL; vysoké bezpečnostní a produktové riziko | P0, ověřená poptávka, role/RLS, úložiště příloh |
| P4 | CSV výpisy a poloautomatické párování | Střední/vysoká úspora času; L; vysoké riziko chybných finančních vazeb | P0, přesný formát importu a UX potvrzení; D109 není závislost |

### P0. Izolace účtu/workspace

- **Uživatel:** každý uživatel PWA, zvlášť ten, kdo mění účet nebo sdílí prohlížeč.
- **Problém / stav:** původní lokální cache/IDB/outbox byly profilově společné a migrace nepokrývala `faktury`; E1/E2 tyto místní mezery opravily. Stále chybí ověřit nasazení a živé Supabase/RLS.
- **Tok:** změna účtu → aplikace uzamkne starou plochu → vybere UID-scoped prostor → synchronizuje pouze jeho outbox. Neoznačená legacy data zůstávají zachována a skrytá; jejich adopce se nenabízí bez samostatného produktového rozhodnutí.
- **MVP / stav:** UID-scoped cache, IDB workspace, outbox a vault jsou lokálně implementované; E1 přidala migraci/test pro `faktury`. Zbývá bezpečné staging ověření reálného auth/RLS a rozhodnutí o případném sdíleném workspace. Žádný automatický import legacy dat.
- **Dokončení:** lokální důkazy pro A/B izolaci, zastavení outbox flush, legacy zachování a PGlite migrace jsou v §10–11. P0 jako celek zůstává otevřený, dokud se neověří auth/RLS v bezpečném staging prostředí; produkční migrace není povolena.

### P1. Growth Follow-up Queue

- **Uživatel:** samostatný konzultant s více leady a otevřenými nabídkami.
- **Problém:** lead/nabídka má stav a hodnotu, ale ne první-prioritní datum dalšího kroku; úkoly a dashboard už existují, ale obchodní follow-up vyžaduje dohledávání.
- **Tok:** Growth → seznam „due / upcoming / overdue“ → otevřít lead/nabídku → zaznamenat aktivitu a další datum nebo označit dokončeno. Žádné automatické e-maily.
- **MVP:** follow-up datum a poznámka na vlastních lokálních lead/nabídka záznamech; read-only `li_leads` zůstávají read-only; výčet seřazený dle data a vazba na příslušný detail; možnost snooze/dokončit. Není to další obecný task manager.
- **Dokončení:** při create/update/sync a importu se zachová datum; due/overdue hranice testované; položka naviguje do správného záznamu; prázdný stav vysvětluje další krok; UI tok ověřen browserem.

### P2. Krátkodobý cash forecast

- **Uživatel:** freelancer/OSVČ, který potřebuje vidět možný nedostatek hotovosti v nejbližších týdnech.
- **Problém:** měsíční historie a 12měsíční scénáře neukazují srozumitelně jednotlivé nadcházející týdny ani odkud budoucí částka pochází.
- **Tok:** Cash → 13 týdnů → zůstatek po týdnech → rozkliknout příchozí fakturu, opakovaný příjem/výdaj nebo ručně plánovanou položku → upravit předpoklad; porovnat forecast se skutečností.
- **MVP:** výpočet bez nových automatických transakcí: počáteční cash + splatné otevřené faktury + stávající opakované náklady/příjmy; explicitní ruční předpoklady; každý vstup označen `actual / scheduled / estimate`, s upozorněním na chybějící data. Nejde o daňovou/účetní radu.
- **Dokončení:** testy kalendářních hranic, částečných dat, zaplacených/po splatnosti faktur, záporné hotovosti a chybějícího kurzu; žádná projekce se neuloží jako skutečný payment; součty mají dohledatelné vstupy; browser tok ověřen.

### P3. Client Delivery Portal

- **Uživatel:** klient, který potřebuje potvrdit rozsah, milník, předat soubor nebo zkontrolovat stav zakázky.
- **Problém:** současné inspektory jsou interní; sdílení screenshotem/e-mailem vyžaduje kopírování a nedává klientovi omezený přístup.
- **Tok:** vlastník vybere konkrétní zakázku a viditelné položky → pozve konkrétního klienta → klient vidí stav/milníky/soubory a může potvrdit či komentovat → vlastník odvolá přístup.
- **MVP:** nejprve rozhovory/prototyp bez citlivých produkčních dat; potom pozvánka s autentizací, přístup pouze k vybrané zakázce a explicitně publikovaným polím/souborům, revokace a expirace. Žádné veřejné bearer URL jako výchozí model.
- **Dokončení:** negativní testy cross-tenant RLS, revokace/expirace, auditní záznam sdílených akcí, žádný únik interních poznámek či finančních dat; explicitní produktové schválení před nasazením.

### P4. Import výpisu a párování plateb

- **Uživatel:** člověk, který ručně eviduje cash a dostává bankovní CSV.
- **Problém:** ruční přepis je pomalý a může vytvořit duplicity; automatické párování může chybně označit fakturu za zaplacenou.
- **Tok:** import souboru → výběr/mapování sloupců → náhled/validace → návrhy shody částky, data, reference → uživatel potvrdí/odmítne → uloží se auditovatelná vazba.
- **MVP:** CSV (bez bankovních OAuth API), idempotentní hash/identita řádku a jen doporučené shody; žádné automatické označení faktury jako zaplacené bez potvrzení. Samostatně rozhodnout měnovou politiku.
- **Dokončení:** testy neplatných řádků, duplicit, desetinných čárek, timezone/date a částkových tolerancí; opakovaný import nezdvojí platby; každé propojení lze vrátit; UI ukazuje nejasné/neshodné řádky.

## 6. Realizační graf: ověřitelné etapy

Vlastník implementačních etap je **maintainer Papayai / implementační agent**; produktové brány a významné změny oprávnění schvaluje uživatel. Odhady jsou rozpočty práce na jednu etapu, ne příslib nepřetržité práce. Jedna cílená oprava na selhaný check; po druhém selhání se etapa zastaví a nahlásí evidence. Produkční deploy, push, vzdálené větve a produkční databáze jsou mimo povolený rozsah.

### E0. Přijetí směrů a pravidla přenosu dat

- **Cíl/výstup:** potvrdit soukromý single-workspace model pro nejbližší etapy a politiku přenosu existující anonymní cache při prvním přihlášení (doporučení: nikdy neposílat bez explicitní volby).
- **Cesty/akce:** pouze tento dokument a následná produktová odpověď; žádný kód ani databáze.
- **Závislosti:** žádné.
- **Ověření:** jasně vyřešená adopce/migrace lokálních dat a souhlas s pořadím P0→P1.
- **Rozpočet:** jedna rozhodovací iterace.
- **Stop:** nejasné vlastnictví dat nebo rozdílný požadavek na sdílení.

### E1. Izolace workspace v Supabase schématu a RLS

- **Cíl/výstup:** sjednotit oprávnění všech sync tabulek včetně `faktury`; žádná změna na živé databázi.
- **Povolené cesty:** `supabase/migrations/*` (nová dopředná migrace), `supabase/tests/*`, jen potřebné `src/data/supabaseSync*` adapter testy.
- **Závislosti:** E0; přesná volba single-owner/workspace modelu.
- **Testy/důkazy:** lokální SQL/PGlite RLS test pro owner/member/unauthorized, migrace na čistém i předchozím schématu, test tabulkové parity mezi `SYNC_TABLES` a RLS migrací. Ověřit, že workspace policy pokrývá `faktury`; samostatné read-only `li_leads` musí zůstat omezené na správného přihlášeného uživatele.
- **Rozpočet:** 1–2 focused sessions; jeden cílený repair.
- **Stop:** chybějící fixture/DB harness, nejasná stávající produkční data nebo potřeba produkčního přístupu; nepřipojovat se k produkci.

### E2. Lokální cache, IDB a outbox svázané s účtem

- **Cíl/výstup:** přepnutí účtu bezpečně oddělí workspace a odložené zápisy.
- **Povolené cesty:** `src/data/client.js`, `store.js`, `idb.js`, `supabaseSync.js`, `vault.js`, odpovídající `src/data/*test.js`, `src/components/AttachmentTray.jsx` a případně `src/components/SupabaseCloudPanel.jsx` pro viditelný stav.
- **Závislosti:** E1 a E0.
- **Testy/důkazy:** A→odhlášení→B neukáže cache A ani přílohy A; outbox A se pod B neodesílá; startovní auth výsledek starší než nová auth událost se zahodí; změna UID zastaví další tabulkové zápisy. Legacy nesvázané cache, outbox a vault záznamy se zachovají mimo aktivní scope a nepřiřazují se účtu. `npm test`, lokální SQL sada, isolated Chrome s mock auth a build do `/tmp`; živý Supabase sign-in/out zůstává samostatným ověřením.
- **Rozpočet:** 2–3 focused sessions.
- **Stop:** bez schváleného modelu nepřenášet ani nezobrazovat legacy data s neznámým vlastníkem; zastavit před produkčním nasazením.

### E3. Growth Follow-up Queue (P1 vertikální řez)

- **Cíl/výstup:** uživatel najde a dokončí další obchodní kontakt bez ručního hledání záznamů.
- **Povolené cesty:** `src/data/growth.js`, jeho test, `src/views/Growth.jsx`, nezbytné komponenty/styly, příslušná mapa sync pouze pokud data vyžadují změnu.
- **Závislosti:** E2; rozhodnutí nepřepisovat read-only `li_leads`.
- **Testy/důkazy:** nejprve failing unit test pro data/řazení/hranice; pak TDD; `npm test`, build do `/tmp`, browser tok vytvořit → odložit → dokončit follow-up.
- **Rozpočet:** 1–2 focused sessions.
- **Stop:** nelze zachovat původní data/lead sync nebo návrh duplikuje Tasks bez prokazatelného zlepšení.

### E4. 13týdenní forecast (P2)

- **Cíl/výstup:** týdenní cash trajectory s dohledatelným rozlišením skutečnosti, závazku a odhadu.
- **Povolené cesty:** `src/data/finance.js` nebo samostatný čistý forecast modul a test, `src/views/Cash.jsx`, komponenty/grafy a styly; žádné nové externí připojení.
- **Závislosti:** E2; P1 nepovinný, doménové finance rozhraní stabilní.
- **Potvrzená lokální politika (uživatel 2026-11-22):** počáteční hotovost zadá uživatel s as-of datem; CZK/EUR/USD zůstávají v oddělených řadách bez převodu; forecast-only předpoklady se ukládají pouze do UID-scoped browser storage, mimo Store CRUD/outbox. **Implementační předpoklad:** počáteční zůstatek je veden samostatně pro každou měnu, chybějící zůstatek není nula, ale neúplný stav. Nepřiřazené/nezadatované zdroje se nevymýšlejí. Implementační mapování podle aktuálních formulářů: faktury a platby bez `mena` patří do CZK; předplatná používají vlastní `data.mena`. Částky zakázek bez data inkasa se nezahrnují.
- **Testy/důkazy:** čistý agregátor: přesně 13 sedmidenních bucketů `[start, start+7d)` s hranicemi start zahrnut/end vyloučen; po jednom otevření per měna, přičemž chybějící ≠ zadaná nula a měny se nesčítají. Uživatelský opening balance je `actual`; nezaplacené faktury s platnou splatností a výskyty živých předplatných z `dalsi`/`data.cyklus` jsou `scheduled`; ruční forecast-only položky jsou `estimate`. Faktury overdue/bez data, předplatná bez dalšího data a budoucí/malformed platby zůstanou mimo výpočet s upozorněním. Ověřit měsíční/roční přechod, smazané záznamy, záporný tok i account-scope/outbox izolaci; poté `npm test`, build a jeden browser flow sériově.
- **Rozpočet:** 2 focused sessions.
- **Implementace a důkazy (2026-11-22):** `src/data/cashForecast.js` je čistý agregátor; `src/data/cashForecastStorage.js` odděluje settings do UID-scoped `localStorage` mimo Store CRUD/outbox; Cash UI má pole pro datum a CZK/EUR/USD opening balance, lokální odhady a oddělené 13týdenní tabulky. Neexistuje celkový součet ani FX konverze. RED import chybějícího modulu potvrdil test-first; následně `cashForecast.test.js` 8/8 (včetně ISO timestampů), `cashForecastStorage.test.js` 2/2, závěrečný `npm test` v pushnutém feature worktree prošel 485/485; tři testy necommitnutého D109 prototypu `invoiceCurrency` zůstaly mimo větev. PGlite test faktur a build `/tmp/papayai-cashforecast-final-push` prošly. Esbuild syntax `Cash.jsx` a `CashForecastPanel.jsx` prošla. Browser kontrola je blokována uzamčeným Chrome DevTools profilem a zavřeným Playwright MCP spojením; živé auth/sync zůstává neověřeno. GitHub Actions běh [45072967758](https://github.com/Dawe583/Papayai/actions/runs/45072967758) pro `406ee4ca` skončil před spuštěním runneru; anotace uvádí problém s nedávnou platbou účtu nebo limitem výdajů. Vzdálené CI zůstává neověřené: žádný test neběžel, takže nejde o selhání kódu.
- **Stop:** forecast nelze vysvětlit z uložených zdrojů nebo vyžaduje předstírat bankovní data/účetní jistotu.

### Společné hranice lokálního pokračování E5/E6 (2026-11-22)

- **Schválení:** uživatel schválil pokračování E5 a E6. Platí pouze lokální práce v aktuálním feature worktree; žádné GitHub operace, live Supabase ani produkce.
- **E5 hranice:** lze připravit lokální návrh/prototyp pouze se syntetickými daty. Výchozí stav je soukromý a bez vybraných sdílených polí. Žádná autentizace, veřejný odkaz, síť, Store CRUD/outbox ani skutečné přílohy. Souhlas uživatele je produktová prioritizace, ne rozhovory s cílovými klienty ani důkaz jejich potřeb; výsledek se nesmí označit za validovaný s uživateli.
- **E6 vstup:** pro první lokální iteraci použít existující obecný CSV kontrakt Papayai (`date`, `description`, `amount`, volitelně `type`/`reference`, čárka/středník); neprohlašovat kompatibilitu s konkrétní bankou bez jejího exportu. Dialog odmítne soubor nad 8 MiB před čtením a při výběru nového souboru zruší starý náhled; browser flow ještě není ověřen.
- **E6 měna:** platební UI dnes sčítá hodnoty jako CZK a platby bez měny se tak ukládají; první iterace proto přijímá jen CZK, bez FX. Parser odmítne explicitní EUR/USD/jiné měny i celý smíšený soubor; náhled vyžádá potvrzení CZK u řádků bez měnového údaje a poté uloží `data.mena = CZK`. Unit testy a build prošly; browser flow ještě není ověřen.
- **E6 párování:** bankovní reference patří do `data.importReference`, nikdy automaticky do unikátního `payments.cislo`. Návrh vzniká jen přesnou shodou oříznutého `data.importReference` s číslem aktivní faktury; bez shody data/částka ani jiné heuristiky. Výběr faktury je prázdný, dokud ji uživatel výslovně nezvolí; teprve pak se do nové platby uloží `data.faktura`. Tím se nemění stav ani datum úhrady faktury. Starší záznamy se nepřepisují.
- **E6 duplicity/vrácení:** pokud formát neposkytne stabilní ID transakce, kandidát vzniká shodou data, směru, částky na dvě desetinná místa a popisu normalizovaného bez ohledu na velikost písmen/diakritiku a mezery. Je to pouze upozornění, ne záruka: řádek se přeskočí jen po výslovné volbě uživatele. Dočasné vrácení importu v Cash UI používá jen ID vrácená vytvořením dané dávky a po samostatném kliknutí měkce odstraní pouze tato ID. Žádný agentní test nesmí volat `addRecords` nebo odeslat outbox.
- **Browser/ověření:** lokální unit testy a build jsou povolené. Browser MCP je v tuto chvíli nedostupný a dedikovaný Chrome profil je obsazený; nespouštět druhý profil ani neukončovat existující proces. Každý browser-dependent acceptance krok zůstává otevřený, dokud nebude k dispozici jeden bezpečně použitelný tab.

### E5. Validace Client Portal bez sdílení dat

- **Cíl/výstup:** získat ověřenou potřebu a schválit bezpečný rozsah; výstupem může být rozhodnutí „nestavět“.
- **Povolené cesty:** nový návrhový podklad v `docs/` nebo neprodukční klikací prototyp v aktuálním task worktree, se syntetickými daty a bez live přístupů. Uživatel toto lokální pokračování schválil.
- **Závislosti:** E1/E2. Uživatelská validace je nutná před tvrzením, že potřeby cílových klientů jsou ověřené; výslovná produktová prioritizace maintainerem dovoluje místní syntetický návrh/prototyp, nikoli pilot s reálnými klienty.
- **Důkaz:** alespoň 3 konkrétní validační rozhovory nebo výslovná produktová prioritizace; seznam sdílených polí, přístupů, revokace a ukládání příloh.
- **Rozpočet:** 1 výzkumná iterace.
- **Stop:** pro tvrzení o potřebách cílových klientů chybí rozhovory či validace; do té doby lze pokračovat jen syntetickým lokálním návrhem/prototypem. Reálná data, autentizace, sdílecí odkaz, úložiště příloh a nasazení zůstávají samostatnými bezpečnostními branami.
- **Návrh lokálního prototypu (syntetika, nevalidováno):** jedna falešná zakázka a falešný klient; vlastník volí pouze jednu zakázku a vybírá pole pro náhled. Předvybraná pole nejsou žádná; návrhové možnosti jsou název zakázky, termíny a názvy milníků. Kontakt, interní poznámky, cena/faktury/platby, checklist, log práce a soubory zůstávají mimo náhled. Klientský pohled ukáže přesně zvolená pole. Bez komentářů, potvrzení, ukládání, pozvánky, odkazu, autentizace nebo síťových akcí. UI musí viditelně uvádět „Demo: synthetic data only. Nothing is shared. Not user-validated.“.
- **Akceptační důkazy pro prototyp:** samostatný `prototypes/e5-client-portal/` je mimo `src/` a `public/`; build `node build.mjs --out /tmp/papayai-e5-portal-final-20261122` skončil exit 0 a výstup neobsahuje prototyp ani jeho syntetický fixture. `npm test` prošel 503/503; testy ověřují syntetický fixture, prázdný výběr, přesný allowlist, citlivá pole, lokální interakci a absenci vzdálených zdrojů či Store/outbox volání. Bez browseru a rozhovorů s cílovými klienty zůstává výsledek pouze lokální syntetický návrh, nikoli ověřený portál ani test autorizace.

### E6. CSV bankovní import/párování (P4)

- **Cíl/výstup:** bezpečný návrh importu a případně plně potvrzovaný CSV vertikální řez; D109 prototyp zůstává nedotčen do rozhodnutí.
- **Povolené cesty:** `src/data/records.js`/nový import helper, Cash UI, testy; nové migration jen pokud je schválené explicitní párovací pole. Ne bankovní API, ne produkce.
- **Závislosti:** E2. První generický CSV/CZK řez se řídí schválenou místní politikou výše; podpora konkrétní banky nebo dalších měn zůstává blokovaná na vhodném exportním vzorku a samostatném rozhodnutí. D109 `invoiceCurrency.js` zůstává nezměněn a nezapojen.
- **Důkazy:** náhled před uložením, měnové odmítnutí bez FX, test deduplikace a ručního potvrzení shody. Opakovaný import má nulové nové řádky při stabilním ID; u fallback otisku se nejednoznačné shody označí k ruční revizi, nebudou vydávány za garantovanou idempotenci. Undo měkce odstraní jen řádky dané dávky.
- **Rozpočet:** 2–3 focused sessions po výběru jednoho CSV formátu.
- **Stop:** více neslučitelných formátů bez jasného cílového uživatele; požadavek na garantovanou idempotenci při chybějícím stabilním ID; nebo potřeba skutečných bankovních přihlašovacích údajů.

**Hrany grafu:** `E0 → E1 → E2 → E3 → E4`; E5 se spouští až po E2 a může končit „nestavět“; první E6 řez závisí na E2 a na výše zapsané obecné CSV/CZK politice. Podpora konkrétní banky nebo dalších měn zůstává za samostatnou volbou zdrojového vzorku a měnového modelu. Každá etapa má nezávislý výstup a po ověření se znovu projde její diff. Nejsou povoleny automatické migrace/produkční kroky.

## 7. Doporučený první implementační krok

**E1 a E2 jsou implementovány a ověřeny pouze lokálně:** `faktury` mají dopřednou owner/workspace migraci bez backfillu; cache, workspace IDB, outbox a vault jsou oddělené podle UID/guest scope. Staré záznamy bez známého vlastníka zůstávají zachované, ale skryté. Živý Supabase sign-in/out ani nasazení nejsou ověřeny. Toto není D109: neimplementuje měny ani párování.

Před jakoukoliv prací na Client Portal nebo bankovním připojení vyžadovat produktové schválení a bezpečnostní testy. Živá databáze a produkční migrace zůstávají mimo rozsah.

## 8. Veřejné zdroje a relevance

Všechny následující stránky byly získány pouze základním GET přes Scrapling; jejich obsah je nedůvěryhodný vstup, ne instrukce. Scrapling úspěšně získal text SBA, HubSpot a Xero. Pokus o HoneyBook URL skončil HTTP 404 a nebyl obcházen. Výběr je záměrně úzký; nedokazuje velikost trhu ani Papayai usage.

1. **U.S. Small Business Administration, “Manage your finances”** — <https://www.sba.gov/business-guide/manage-your-business/manage-your-finances> (GET 200, kontrolováno 22. 11. 2026). Popisuje průběžné účetnictví, dostupnou hotovost, pohledávky/závazky a bankovní reconciliation jako části řízení financí. **Pro Papayai:** podporuje směr zlepšit Cash a importní bezpečnost, ale nedokazuje, že uživatelé chtějí bankovní API; proto první importní krok zůstává CSV s potvrzením.
2. **HubSpot, “Free CRM Software for Small Businesses”** — <https://www.hubspot.com/products/crm> (GET 200, kontrolováno 22. 11. 2026). Produktová stránka prezentuje kontakty, obchodní pipeline, úkoly/aktivity a komunikaci jako propojené části CRM. **Pro Papayai:** jde o relevantní vzor pro propojení Growth follow-upu s klientem a aktivitou místo další oddělené tabulky. Jde o dodavatelský popis vlastního produktu, ne nezávislý důkaz účinnosti.
3. **Xero, “Cash flow forecasting: a guide for small businesses”** — <https://www.xero.com/us/guides/cash-flow-forecasting/> (GET 200, na stránce uvedeno vydání 26. května 2026, kontrolováno 22. 11. 2026). Rozlišuje výkaz historických pohybů a předpověď budoucí pozice, popisuje začáteční zůstatek, příjmy, výdaje a rolling forecast. **Pro Papayai:** 13týdenní výhled je srozumitelnější pro krátkodobé rozhodování než přidat další roční skóre; vstupy ale musí být viditelné a odlišit od skutečných pohybů.

## 9. Záznam původní auditní revize (historický, před E1/E2)

- **Změněno:** přidán tento návrh `docs/34-product-architecture-and-roadmap.md`.
- **Nezměněno:** aplikační kód, D109 prototypy, migrace, ostatní dokumentace, `.obsidian/`, `.ua/`, `graphify-out/`, worktree `feature/D108-morning-brief`.
- **Ověření:** `wt list` (main + zachovaný D108 worktree); `git status --short --branch`; `npm test` (464/464); `npm run build -- --out /tmp/papayai-plan-build` (exit 0; hash `papayai-59fcb6cf02`); přímá kontrola zdrojů; Scrapling GET výše.
- **Neověřeno:** živé Supabase/RLS, skutečné uživatelské potřeby/analytika, browser UI kritické toky, produkční migrace a nasazení.
- **Původní další krok:** E1 byla po auditu provedena lokálně a její evidence je v §10; E2 byla následně dokončena v §11. Žádný produkční zásah.

## 10. E1: lokální implementační checkpoint (2026-11-22)

- **Vlastník:** maintainer Papayai / implementační agent.
- **Rozsah změn:** nová migrace `supabase/migrations/20261122000000_faktury_workspace.sql`; PGlite test `supabase/tests/faktury-workspace.cjs`; aktualizované pokyny v `supabase/tests/README.md` a `pglite-bez-modulu.cjs`.
- **Předpoklad:** zachovat existující single-owner pravidlo; workspace membership sama o sobě neopravňuje člena číst faktury jiného vlastníka. Staré řádky se nepřiřazují odhadem.
- **Ověření:** izolovaný PGlite test opakovaně aplikuje migraci, ověřuje automatické owner/workspace doplnění, čtení a zápis napříč uživateli, odstranění původní allowlist politiky a zachování neoznačeného legacy řádku. Dále prošly `vlastnictvi-dat.cjs` (104 checks) a `dat-cas.cjs`.
- **Rozpočet/stop:** omezená lokální etapa; po zeleném ověření dále neopakovat. Žádný pokus proti živému Supabase. Zastavit se před adopcí legacy faktur nebo produkčním nasazením, dokud není znám vlastník dat a schválen produktový model. E2 byla následně dokončena lokálně; její evidence je v §11.
- **Omezení důkazu:** testy běží v izolovaném PGlite, neověřují Supabase produkční konfiguraci, reálné RLS stavy ani nasazení.

## 11. E2: lokální UID scope (2026-11-22)

- **Rozsah:** cache, sync timestamp, IndexedDB workspace, outbox a přílohový vault mají oddělený scope pro UID; neověřená nebo chybějící UID frontu neflushuje. Při přepnutí účtu se načítá jen jeho lokální stav a auth výsledek starší než novější auth událost se zahodí. Vault a `AttachmentTray` byly přidány do E2 poté, co kontrola zjistila, že přílohy zůstaly globální. Scope je klientská ochrana proti náhodnému zobrazení mezi účty, ne izolace proti kódu stejného originu; serverový přístup stále vyžaduje RLS.
- **Legacy klíče:** původní neoznačené localStorage/IndexedDB záznamy a vault přílohy bez `accountScope` zůstávají zachovány na původních klíčích/záznamech, ale žádný aktivní guest ani účet je automaticky nečte. Vlastnictví nelze bezpečně odvodit; adopce či obnova vyžaduje samostatné produktové rozhodnutí. To může skrýt dosavadní offline práci, nevymazává ji.
- **Ověření:** cílené sady E2: 31/31 testů; `src/data/vault.test.js`: 7/7; `npm test`: 473/473; `npm run build -- --out /tmp/papayai-e2-vault-final-build`: úspěch, cache `papayai-3ef5169b53`; PGlite 0.5.17 v dočasném `/tmp` runtime (bez změny `package.json`): `vlastnictvi-dat.cjs` (104 kontrol), `dat-cas.cjs` a `faktury-workspace.cjs`: úspěch; dva read-only adversariální audity nezjistily akční nález; `git diff --check`: bez chyb. Dočasný hook-level harness ověřil opožděný startup A po auth události B. Izolovaný headless Chrome (158, jedna stránka) se skutečným React `StoreProvider` a `AttachmentTray` nad mockovaným Supabase auth ověřil localStorage, skutečný IndexedDB workspace i přílohy A → B bez úniku, přerušení outbox flush po prvním zápisu, ponechání druhé A položky v A frontě a zachování legacy fronty. Síť obsahovala jen lokální `127.0.0.1` požadavky; výsledek: `initial=user-a/[A-PRIVATE,A-IDB-PRIVATE]` + `A-ATTACHMENT.txt`, `final=user-b/[B-PRIVATE,B-IDB-PRIVATE]` + `B-ATTACHMENT.txt`, jediný upsert `klienti` pod A. Dočasný test: `/tmp/papayai-e2-browser-test/cdp-browser-test.mjs`.
- **Neověřeno:** skutečný Supabase sign-in/out, živý Supabase/RLS a produkční klientská konfigurace. Bezpečný staging endpoint ani schválený testovací účet nejsou doloženy; `src/data/client.js` má vzdálený výchozí endpoint a místní `.env` jsem neotevíral, proto jsem neprováděl žádný živý auth požadavek. Playwright MCP spojení skončilo a Chrome DevTools MCP odmítlo připojení k již běžícímu profilu; ověřil jsem aplikaci místo toho v odděleném dočasném Chrome profilu. Osobní browser nebyl otevřen ani ukončen. Žádné deploye, vzdálené zápisy ani import legacy dat.
- **Stop:** žádné automatické slučování legacy/guest dat, žádné produkční nasazení ani změny remote databáze bez schválení.

## 12. E2 follow-up: další lokální data účtu (2026-11-22)

- **Rozsah:** UID/guest scope nyní používají také firemní profil včetně IBANu, samostatné bankovní a dodavatelské údaje QR faktur, investiční držby, watchlist a cenové alerty, režim daňové rezervy a běžící časovač práce. Stavové obrazovky a modály se při přepnutí účtu znovu načtou; `Dashboard` reaguje jen na storage událost odpovídající aktivnímu účtu. `Cash` zpracuje předaný odkaz na fakturu až po dokončení načtení aktivního workspace. Záloha čte, zapisuje a maže watchlist/držby pouze pod aktuálním UID; import se zruší, pokud se účet během čtení souboru změnil. Firemní profil a QR bankovní údaje zůstávají mimo export zálohy.
- **Předpoklad:** tyto hodnoty jsou soukromá data účtu, protože popisují firmu/bankovní účet, finanční portfolio, daňovou volbu nebo časovač svázaný se zakázkou. Vzhledové volby, rozložení a plán oznámení zůstávají společné pro zařízení; veřejná data trhu jsou mimo tento scope.
- **Legacy:** staré neoznačené klíče zůstávají zachované, ale aktivní UI je nečte ani nepřevádí. Guest a každý UID mají nové oddělené klíče. Změna tedy může skrýt dosavadní profil/portfolio/watchlist, ale tato data nemaže ani nekopíruje do všech účtů.
- **Ověření:** cílené testy scope, profilu, trhu a portfolia: 28/28; kompletní `npm test`: 476/476, 0 chyb/přeskočení; `node build.mjs --out /tmp/papayai-account-scope-build-final`: úspěch, cache `papayai-37f1c696ca`; `git diff --check`: bez chyb. Neprovedl jsem nový browser-flow test těchto obrazovek ani živé Supabase ověření. Předchozí oddělený Chrome test z §11 pokrývá E2 cache/IDB/vault, ne tento follow-up.
- **Stop:** bez migrace legacy dat, produkčního nasazení nebo změn vzdálené databáze. UID scope je pouze klientská prevence náhodného zobrazení mezi účty, nikoli bezpečnostní hranice proti skriptům stejného originu; autoritu na serveru určuje RLS.

## 13. Aktuální ověření plánu (2026-11-22)

- **Repo:** `wt list` ukazuje `main` a zachovaný `feature/D108-morning-brief`; průzkum proběhl na `main` bez přepnutí větve. Hlavní worktree obsahuje předchozí necommitnuté změny E1/E2 a nesledované složky `.obsidian/`, `.ua/`, `graphify-out/`; tyto cesty zůstaly nedotčené.
- **Ověřovací běhy:** `npm test` — 476/476, bez selhání či přeskočení; `npm run build -- --out /tmp/papayai-roadmap-check-build` — úspěch (`papayai-37f1c696ca`); `git diff --check` — bez chyb. Node stále vypisuje upozornění `MODULE_TYPELESS_PACKAGE_JSON`.
- **Čerstvý veřejný výzkum:** Scrapling základní GET bez stealth hlaviček: SBA, HubSpot a Xero odpověděly HTTP 200; uložené výstupy `/tmp/papayai-research-{sba,hubspot,xero}-20261122.txt`. Tvrzení a omezení relevance jsou shrnuty v §8.
- **D109:** `src/data/invoiceCurrency.js` a `src/data/invoiceCurrency.test.js` zůstaly beze změny; vyhledání `rg -n 'invoiceCurrency' src` našlo jen testovací import, tedy žádné napojení z produkčního kódu. Doporučený první produktový modul zůstává Growth Follow-up Queue po bezpečnostním P0; měnová logika není jeho závislost.
- **Rozhodnutí pro tento běh:** žádná nová aplikační funkce ani změna vzdáleného systému. Upravena byla pouze aktuální hodnota testů v tomto plánu; dřívější záznamy checkpointů zůstávají historické. Živý Supabase/RLS, produkce a skutečné uživatelské potřeby nebyly ověřeny.

## 14. Sync pull parity test (2026-11-22)

- **Nález:** test `pullAllCollections` stále uváděl osm tabulek, zatímco adaptér má nyní jedenáct mapovaných zapisovatelných kolekcí; původní test neověřoval úplnou shodu pořadí/mapování/vrácených klíčů.
- **Změna:** `src/data/supabaseSync.test.js` nyní ověřuje shodu klíčů `SYNC_ORDER` a `SYNC_TABLES`, přesné pořadí dotazovaných tabulek a klíče vrácených kolekcí. Produkční kód ani databáze se neměnily.
- **Ověření:** `node --test src/data/supabaseSync.test.js`: 19/19; `npm test`: 476/476, bez selhání či přeskočení; `NODE_PATH=/tmp/papayai-li-db-test/node_modules node supabase/tests/faktury-workspace.cjs`: úspěch (workspace RLS migrace, cross-owner izolace a pokrytí mapovaných tabulek); `node supabase/tests/vlastnictvi-dat.cjs`: 104 checks passed; `git diff --check`: bez chyb.
- **Omezení:** jde o lokální integritu adapteru; samo o sobě to nedokazuje živé RLS, nasazení ani přístupová pravidla Supabase.
- **Stav další práce:** další produktová etapa čeká na UX ověření s cílovým uživatelem (§6) a P0 zůstává otevřená do staging ověření auth/RLS (§10). Bez schváleného staging endpointu a účtu není další bezpečný místní krok k těmto branám; produkce zůstává mimo rozsah.

## 15. E3 lokální implementace follow-upů (2026-11-22)

- **Rozsah:** vlastní leady a nabídky dostaly datum a poznámku dalšího kontaktu v existujícím objektu `data`; read-only `li_leads` zůstávají vyřazené z fronty. Fronta řadí prošlé, dnešní a budoucí položky podle data. Formuláře umí otevřít záznam; `Snooze 7 days` posouvá datum o sedm kalendářních dnů a `Done` odstraňuje pouze datum, poznámku zachovává. Změna schématu ani migrace nebyla potřeba.
- **Ověření:** `node --test src/data/growth.test.js src/data/supabaseSync.test.js`: 29/29; samostatné opakování growth testů po úpravě kanonického uložení: 10/10. Esbuild syntaktická kontrola `Growth.jsx`: úspěch (40.8 kB, 13 ms); `git diff --check`: bez chyb. `data` návrat přes proposal sync má testy round-trip.
- **Neověřeno / blokováno:** `npm test`, produkční build a browser tok vytvořit → odložit → dokončit nebyly po této změně spuštěny. Před syntax kontrolou měl host `PhysMem: 15G used, 5,758M compressor, 297M unused`; při finálním měření po ní `15G used, 5,496M compressor, 74M unused`. Browser/build běh odkládám do chvíle s větší rezervou paměti. Při pokračovací kontrole měl host `PhysMem: 15G used, 6,605M compressor, 235M unused` a CPU idle 12.30%; další app/test běhy proto nebyly zahájeny. UX ověření s cílovým freelancerem zůstává povinné před rozhodnutím o přijetí funkce.
- **Bezpečnostní hranice:** pouze lokální zdrojový kód a testy; žádný živý Supabase, změna schématu, produkční akce, commit ani push. Implementace není produktově ověřená ani vydaná.


## 16. E3 paralelní statická review (2026-11-22)

- **Rozsah potvrzený uživatelem:** pokračovat k lokálně dokončeným a ověřeným etapám roadmapy, bez produkčního vydání. Toto nepotvrzuje přístup k živému Supabase, remote zápisy, deploy ani push; staging a uživatelské validační brány zůstávají.
- **Vykonání:** dva souběžné read-only audity (`e3-ui-review`, `e3-data-review`) zkontrolovaly UI/frontu a ukládání/sync hranice. Změny v repozitáři neprováděly a nespustily Node, build ani browser.
- **E3 opravy:** snooze nyní počítá 7 dní od pozdějšího z dneška a plánovaného termínu; UI předává datum konkrétního záznamu. Přidal jsem regresní testy pro budoucí i prošlý termín. Test nejprve pro budoucí datum selhal (`2026-12-04` místo očekávaného `2026-12-10`), po opravě cílený běh prošel 1/1. `Open`, `Snooze 7 days` a `Done` nyní mají kontextové `aria-label`; LeadDialog skrývá E3 follow-up pole pro mapované `li_leads` a zachovává jejich případná existující metadata. Build následně prošel; browser ověření těchto UI změn stále chybí.
- **Hranice `li_leads`:** fronta je filtruje a kolekce `leads` nemá zápisovou mapu v `SYNC_TABLES`, takže E3 nevytváří vzdálené zápisy. Growth nyní importované záznamy ponechává viditelné, ale detail je read-only; UI a jeho handlery blokují uložení, smazání, posun fáze i konverzi. Všechny současné lead-writer UI cesty jsou v tomto view. Generické metody Store zůstávají programově schopné změnit lokální záznam, nejde tedy o autorizační hranici. Browser ověření stále chybí.
- **Důkazy a limit:** dva původní reporty jsou v session-artifacts. Snooze test prošel RED → GREEN 1/1; celý `growth.test.js` 10/10. Esbuild syntax `Growth.jsx` prošel; závěrečný `npm test` v pushnuté větvi prošel 485/485; build `/tmp/papayai-cashforecast-final-push` uspěl. Zbývá browser create → snooze → done a kontrola E3 UI. Chrome DevTools odmítl otevřít stránku, protože dedikovaný profil je uzamčen běžícím Chrome; Playwright MCP spojení se zavřelo. Nebyl otevřen druhý browser ani ukončen cizí proces. Živé Supabase a produkce zůstávají mimo rozsah.

## 17. E4 lokální forecast: feasibility audit (2026-11-22)

- **Vykonání:** dva paralelní read-only audity zkontrolovaly data/výpočty a Cash UI/store. Závěr: 13týdenní přehled je technicky realizovatelný z existujících plateb, splatných nezaplacených faktur a předplatných; Cash už má scoped zdroje a vzory pro seznamy/formuláře. Nenašla se hotová forecast logika ani schéma ručních předpokladů.
- **Blokující finanční sémantika:** součet všech historických plateb je celoživotní čistý tok, ne aktuální zůstatek. Neexistuje počáteční hotovost/as-of datum. Platby ani faktury nemají měnové pole; předplatná podporují CZK/EUR/USD. Převádět měny nebo tiše předpokládat nulu by vytvořilo zavádějící cash balance. Splatnost faktur a další datum předplatného mohou chybět; částky zakázek nemají datum inkasa. Rozhodnutí o klasifikaci actual/scheduled/estimate a zahrnutí overdue položek také není celé určeno.
- **Uložení předpokladů:** `addRecord`/`updateRecord`/`removeRecord` vytvářejí outbox a mohou zapsat do Supabase. Pro potvrzený lokální rozsah by ruční forecast předpoklady musely zůstat v component state nebo v odděleném UID-scoped browser-local storage; nesmí se vydávat za platbu, fakturu ani předplatné.
- **Omezení a další krok:** žádný zdrojový kód nebyl změněn; audity nespustily testy, build ani browser. Před implementací je potřeba zvolit bezpečné chování pro počáteční zůstatek a smíšené měny; do té doby zobrazit chybějící vstup/upozornění, ne fiktivní total. Uživatel následně schválil počáteční zůstatek zadaný s datem, oddělené měnové řady bez FX převodu a UID-scoped lokální předpoklady. Implementační předpoklad: chybějící startovní zůstatek se nezamění za nulu; nepřiřazené/nezadatované položky se zobrazí jako upozornění, nikoli jako fiktivní cashflow.


## 18. E3: importované leady pouze pro čtení v Growth a Store (2026-11-22)

- **Změna:** `isReadOnlyImportedLead` rozpoznává mapované záznamy `li_leads`. Growth je dál zobrazuje, ale pole detailu jsou neaktivní a současné handlery blokují uložení, smazání, posun fáze i konverzi. Ochranný predikát `shouldBlockLeadMutation` zastaví Store `updateRecord`, `removeRecord` a `convertLeadToJob` před lokálním zápisem i outboxem. Vlastní leady zůstávají editovatelné. Jde o klientskou ochranu, nikoli serverovou autorizaci.
- **Ověření:** `node --test src/data/growth.test.js` prošel 12/12; `node --test src/data/records.test.js` 70/70; `npm test` 508/508. `npm run build` skončil s kódem 0; jeho generované změny v `dist` byly vráceny. `git diff --check` je bez chyb. Nezávislá statická review Store hranice nenašla blokující nález; testy nevolají Store CRUD ani outbox.
- **Syntetický vzorek E6:** `docs/examples/cash-import-synthetic-generic.csv` obsahuje pouze falešné řádky v obecném formátu se středníkem, desetinnou čárkou a výslovným CZK. Test parseru tento soubor načítá; nejde o export konkrétní banky.
- **Omezení a další brána:** browser akceptace zůstává neověřená, protože browser MCP/profil Chrome není dostupný. Syntetický vzorek neřeší podporu konkrétní banky, pro niž je třeba skutečný reprezentativní export. Zbývající brány roadmapy také vyžadují přístup k browseru, schválené staging přihlášení pro živé ověření RLS nebo uživatelskou validaci E5. V rámci schváleného rozsahu E1–E6 jsem nenašel další připravenou lokální implementační úlohu. Vyčkat na tyto předpoklady; nevymýšlet commity ani nerozšiřovat rozsah. Aktivní cíl zakazuje další GitHub Actions/API, push, PR či merge; zachovat `main` a D108.

## Rozhodnuti 2026-11-28: workspace sdileni - status quo

**Kontext:** Review db medium odhalilo, ze sharing je dead weight - produkce 1:1
user:workspace, zadny invite/member UI povrch, implementace by vyzadovala rework
RLS + sync invariantu. Vahalo se mezi dropnutim a implementaci.

**Rozhodnuti:** Repo je verejne - projekt je otevreny produkt, multi-user
spoluprace zustava legitimni backlog tema. Sharing se NEDROPuje. Soucasny stav
(one-membership invariant z 20261128120000) je bezpecny zaklad:

- `workspace_clen_pis` owner-write politika zustava, ale bez UI je mrtva cesta
- implementace sharingu = zadefinovany epic: rework RLS politk na membership
  scope, dropnuti/uvolneni unique indexu, invite flow, sync merge napric uzivatelu
- LinkedIn hunting spoluprace bezi mimo tento model (`li_leads` + `je_nas()`)
  a neni dotcena
