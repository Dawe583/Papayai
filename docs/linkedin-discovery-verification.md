# Vyhledání člověka, analýza a koncept zprávy

Ověření 19. září 2026. Předchozí test odesílací fronty neprokazoval tento tok.
Původní import ukládal kontakty bez návrhu zprávy a náhledový režim hledání
vůbec nespouštěl. Tato dvě místa jsou nyní doplněná.

Doplnění 26. září 2026: stav Lovu už není jeden sdílený řádek, ale řádek na
účet, a obrazovka Automations zobrazuje stav účtu, který má vybraný. Místo,
kde to dokument psal opak, je opravené níže; ostatní popisy se tou
migrací nemění a zůstávají záznamem 19. září.

## Tok a ovládání

**Pomocník hledání neobsluhuje.** Přepínač `--discover` i instalátorový
`--Vyhledavat` zůstávají v repu, ale jsou záměrně omezené: instalátor
`-Vyhledavat` odmítá s výslovnou hláškou, že vyhledávání se nastavuje v
Papayai > Automations, a `smycka.js` v režimu `discovery` jen vypíše
hlášku, že hledání řídí Papayai a odesílací úlohy se nepřebírají.
Skutečné hledání, stahování profilu a sestavování konceptů běží
**v Papayai na backendu**, v `supabase/functions/li-discovery` a přes RPC
`li_backend_hunt`, které je `service_role`. Pomocník nevyhledává, takže
není co spouštět ani hlídat pauzu po chybě. Umřená cesta
`supabase/functions/lovec-hunt` vrací trvale HTTP 410 a volající musí
410 chápat jako vypnutou cestu, ne jako chybu.

Pomocník obsluhuje jen doručování schválených zpráv: v náhledu zůstává
čistě čtecí, `--live` je samostatný režim pro skutečné odesílání. Odesílací
úlohy přebírat nemůže, pozvánky posílat nemůže a LinkedIn v tomto režimu
neotevírá.

Papayai určuje služby, oblast, schránku, interval, rozpočet a Hunting. Režim
`services` generuje dotazy z nabídky čtyř schválených balíčků ve `zpravy/`.
Výběr se ukládá jednou do `hunt_config`; ruční `li_targets` nejsou potřeba.
Režim `manual` zachovává ručně zadané cíle. Globální Stop all blokuje
i hledání. Přepínače Invites, Messages a autopilot schránky mohou zůstat
vypnuté: nalezení člověka a příprava konceptu je na nich nezávislá.

Aktuální sběrač používá Google Places pro firmy, český ARES pro veřejné
statutární osoby a Serper pro kandidátní LinkedIn profily. Nejde o univerzální
vyhledávání všech zaměstnanců. Slovenský zdroj osob není implementovaný.
Shoda jména a firmy ve vyhledávači není ověření identity: profil vždy čeká
na lidské potvrzení. U výsledku zůstává zdroj i informace, zda byla stránka
skutečně načtena, nebo jde pouze o úryvek vyhledávače.

Název provozovny se nejdřív páruje přísně s rejstříkem. Reklamní dovětek za
právní formou lze odstranit v jednom dalším dotazu; nejednoznačná shoda se
odmítne. Pokud název nestačí, pomocník zkusí zveřejněné IČO na webu a nejvýše
dvou kontaktních/právních stránkách. Vyžaduje jednoznačné označení a kontrolní
součet, pak ověří ARES. Certifikáty, soukromé IP adresy ani cizí přesměrování
se neobcházejí.

Analýza je deterministická, bez modelového API: vychází z role ve veřejném
rejstříku, případné pracovní nabídky a statického auditu webu. Obchodní
hypotéza je tak označená; interní procesy, velikost ani problémy firmy se
nevymýšlejí. Koncept používá podložený balíček z povolených služeb a podpis účtu.
Přednost má služba aktuálního dotazu, ale pokud pro ni chybějí podklady, může
vybrat jinou povolenou službu s doloženými signály. Důvody i odmítnuté varianty
se ukládají do analýzy. Automatizace potřebuje veřejný signál agendy, agent
obsah s podporou dotazů, leadgen doložené partnerství a zákaznický kontext,
web přímo ověřený nefunkční odkaz. Pouhá metadata neprokazují rozbitý mobilní web.
Bez podkladů nebo podpisu vznikne viditelný důvod, proč koncept chybí.

Úspěšné hledání se opakuje po 24, 72 nebo 168 hodinách. Rezervace, čítač
běhů a pauza po chybě v `li_hunt_state` chrání před souběhem více PC,
restart neobchází interval. Od 26. září 2026 je stav **na účet, ne
sdílený**: `supabase/migrations/20260926190000_li_hunt_po_uctatech.sql`
přidala `li_hunt_state.hunt_enabled boolean not null default false`, snímla
omezení jediného řádku a zavedla částečný unikátní index na `account`.
**Řádek stavu je sám povolení:** `li_claim_hunt(account_key)` vrací `null`,
pokud účet nemá vlastní zapnutý řádek, takže Lov běží pro každý účet
zvlášť a druhý účet už nespadne kvůli jednomu sdílenému lease
(`20260926190000`, funkce `li_claim_hunt` a `li_finish_hunt` mají
`where account=account_key`). Bezargumentové `li_request_hunt()` si vybere
účet, který vlastní přihlášený člověk a který má zapnutý vlastní řádek.
Stav se ze starého jediného řádku přesune na účet z `hunt_account` jen
jednou, a to idempotentně, takže druhý běh migrace nemůže přesunout stav
jinam. `hunt_account` zůstává, ale je to výběr účtu pro UI, ne podmínka
běhu; `li_set_outreach_mode` zapisuje `hunt_enabled` pro účet, kterým
přepínač právě přepínáš, a `li_discovery_tick` se bez zapnutého účtu
neptá Edge funkce vůbec. Klient to odpovídá: `lihunt/beh.js` čte stav
přes `?account=eq.<ucet>`, plánovač v
`supabase/functions/li-discovery/index.ts:111` pustí všechny účty a
ruční požadavek jeden, a `preview/moduly/96b-automation-management.js`
zobrazuje stav účtu, který má obrazovka vybraný, ne stav prvního účtu,
který odpoví. Ostatní text tohoto odstavce (24/72/168 hodin, nejvýše tři
firmy na běh, týdenní a měsíční stropy) platí dál.
Automatický běh zpracuje nejvýše tři nové firmy; týdenní limit je počítaný
přes posledních sedm dní a placené dotazy mají samostatné měsíční stropy.
Značka `discovery_completed_at` se zapíše až po uložení všech kontaktů, takže
přerušený import může další běh dokončit. Běh bez nových firem nebo bez
dostatečných podkladů skončí s konkrétním důvodem; nejde o výpadek API.
Volitelné Run discovery now zapisuje požadavek odděleně od historie. Umožní
ověření opravy bez přepisování data posledního úspěchu; automatický restart
jinak dodržuje patnáctiminutovou pauzu po chybě. Aktivní běh ani minimální
minutový odstup ruční požadavek neobchází.

**Dvě věci, které kód potvrzuje a je nutné vědět před nasazením.** Za prvé,
plánovaný běh není automatický jen nasazením: `li_schedule_discovery`
(`supabase/migrations/20260919220000_li_backend_secrets.sql:78`) musí
po nasazení zavolat ručně, jinak cron ticho vrací `null`. Za druhé, `worker.js`
je gitignorovaný (`supabase/functions/li-discovery/.gitignore:1`) a generuje
ho `build.mjs`, takže Edge Function se z čistého klonu nenasadí, dokud se
nesestaví. Tajemství `LI_DISCOVERY_SCHEDULER_SECRET` se generuje do Vaultu
jednorázově a v repu na něj není nástroj; otočení je ruční operace nad
databází. Podrobnosti jsou v `supabase/functions/li-discovery/README.md`.

Leads a Replies zobrazují `Research and message draft`: pozorování, zdroje,
hypotézu, chybějící údaje a celý koncept. Import nikdy sám neschvaluje zprávu.

## Co prošlo

- `node lihunt/pipeline-test.cjs`: skutečné funkce režimu pomocníka, sběrače,
  auditu, analýzy a importu; odpovědi šesti externích API a HTTP stránky jsou
  nahrazené testovacími odpověďmi, úložiště je v paměti. Výsledek: jedna firma,
  jedna osoba, kandidátní profil, doložená analýza a podepsaný koncept.
  Autopilot vypnutý, žádná odesílací úloha. Není to živý test internetu.
- 33 testů pomocníka, včetně oddělení režimů, místních klíčů a čekání
  instalátoru na uvolnění profilu při restartu.
- Další tři testy trvalé patnáctiminutové pauzy po chybě hledání.
  Stav neúspěchu loveného účtu kontroluje i importer před získáním další
  rezervace. Regrese chrání také doplňování leadu před záměnou firmy nebo
  podpisu jiného účtu.
- 48 kontrol sběrače, 69 kontrol bezpečného HTTP, testy párování profilů,
  konců funkcí v rejstříku, důkazů, analýzy, importu, UI a synchronizace.
- Sestavení localhostu. Režim `discovery` na pomocníkovi byl v té době
  přítomen jako naplánovaná úloha Max, ale hledání v něm **neběželo**;
  skutečný běh zajišťoval backend `li-discovery`. Záznam z 19. září
  popisuje pomocník jako vyhledávajícího, a to už neplatí.
- 89 kontrol databázového kontraktu v izolovaném PostgreSQL/PGlite, včetně
  denního intervalu, pauzy po chybě a trvalého pořadí dotazů. Tato sada
  pustí jen migrace do `0021`, takže pravidla stavu z `20260926190000` necítí;
  ta drží dva textové testy níže.
- `plan-test.cjs`, `collector-recurring-test.cjs`, `audit-redirect-test.cjs`:
  střídání služeb, vynechání známých firem před limitem, globální limit,
  chyby API, ochrana před cizím webem po přesměrování a potvrzení HEAD chyby GETem.
- Testy převodu provozovny na právní název/IČO, komprimovaných odpovědí,
  limitu po rozbalení, znakových sad a neplatného Unicode před uložením JSONB.
- `node supabase/tests/li-hunt-po-uctatech.cjs` (brána `li-hunt-uctaty`):
  text nové migrace proti textu té, kterou nahrazuje, a `lihunt/beh.js`
  nad paměťovou databází se třemi účty. Kromě textu běží i zmutované kopie,
  které kontrola nesměla pustit.
- `lihunt/recurring-test.cjs` a `lihunt/pipeline-test.cjs` nesou ve fixture
  `hunt_enabled` i `account` a filtrují čtení podle účtu. Účet s vypnutým
  stavem ani účet bez řádku se nerezervuje a nic nezapíše, a běh, který se
  uprostřed vypne, skončí jako neúspěch. Bez toho by `lihunt/beh.js` směl
  porovnávat `hunt_enabled` jen na `false`.
- `node supabase/tests/lead-na-zakazku.cjs` (brána `lead-na-zakazku`): lead na
  zakázku jako jedna transakce s klíčem idempotence a UI, které nehlásí
  úspěch před odpovědí serveru.

Schéma ARES bylo ověřeno proti oficiálnímu
[OpenAPI](https://ares.gov.cz/ekonomicke-subjekty-v-be/rest/v3/api-docs).

## Živý výsledek 19. září 2026

Na místním pomocníkovi Max proběhl skutečný tok Places, ARES, Serper,
audit webu, výběr služby, sestavení zprávy a zápis do provozního Papayai.
Poslední dokončený běh číslo 4 uložil dvě nové firmy, tři veřejně dohledané
statutární osoby a tři podepsané koncepty. Leads v localhostu skutečně
zobrazuje zdroje, hypotézu, chybějící profil a celý koncept; první detail
byl otevřen a přečten. Nejde o testovací osoby nebo nahrazené API odpovědi.

Ani jednomu z těchto tří lidí Serper nedohledal dostatečně doložený LinkedIn
profil. `linkedin_url` proto zůstal prázdný a `profile_needs_review=true`.
Živě je ověřené vyhledání osob a příprava zpráv; úspěšné nalezení profilu
ani skutečné odeslání tento běh neprokazuje. Odesílací fronta i akce jsou
prázdné, Invites, Messages a autopilot účtu zůstávají vypnuté.

První dva živé běhy odhalily rozdíl mezi značkou provozovny a právním
názvem. Třetí odhalil nepodporované Unicode při ukládání obsahu webu.
Opravy pokrývají přísné párování právního názvu, IČO ze skutečného webu,
kompresi a znakové sady i finální sanitaci JSONB. Předchozí běhy nebyly
přepsané na úspěch; nové testy se vyžádaly přes Run discovery now.

Trvale uloženo: všechny čtyři služby, oblasti původního cílení na Moravě,
interval 24 hodin, nejvýše tři firmy na automatický běh a patnáct za sedm dní,
měsíčně nejvýše 100 dotazů Serper a 30 Places. Veškeré ověřování dohromady
spotřebovalo pět požadavků Places a tři Serper. Hledání je zapnuté a běží
na backendu Papayai v `supabase/functions/li-discovery`, ne v pomocníkovi;
pomocník v režimu `discovery` jen hlásí stav. Další pravidelný běh naváže
po 24 hodinách, pokud běží plánovaný cron.
Nastavení služeb a oblastí se nemusí opakovat.

Klíče se zadávají pouze na PC:

```powershell
.\pomocnik\windows\nastav-vyhledavani.ps1 -ProfileDir 'C:\Users\maxhr\Documents\pomocnik\profil'
```

Soubor s klíči má oprávnění pouze současného uživatele; klíče se neukládají
do Papayai, argumentů příkazů ani logu. Po uložení se restartuje vlastní
naplánovaná úloha. Další nastavení služeb, oblastí, rozpočtu a intervalu je
pouze v Papayai. Důkazem jsou skutečné zdroje, osoba a koncept viditelné
v Leads, nikoliv samotný heartbeat pomocníka.
