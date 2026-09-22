# Vyhledání člověka, analýza a koncept zprávy

Ověření 19. září 2026. Předchozí test odesílací fronty neprokazoval tento tok.
Původní import ukládal kontakty bez návrhu zprávy a náhledový režim hledání
vůbec nespouštěl. Tato dvě místa jsou nyní doplněná.

## Tok a ovládání

Pomocník s `--discover` (instalátor Windows `-Vyhledavat`) obsluhuje vyhledávání
podle nastavení v Papayai. Nemůže přebírat odesílací úlohy, posílat pozvánky
ani otevírat LinkedIn. Náhled bez přepínače zůstává čistě čtecí; `--live` je
samostatný režim pro skutečné odesílání.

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

Úspěšné hledání se opakuje po 24, 72 nebo 168 hodinách. Sdílená rezervace a
čítač běhů v `li_hunt_state` chrání před souběhem více PC, restart neobchází
interval. Automatický běh zpracuje nejvýše tři nové firmy; týdenní limit je
počítaný přes posledních sedm dní a placené dotazy mají samostatné měsíční
stropy. Známé dokončené firmy se vynechají před placeným dohledáním osob.
Značka `discovery_completed_at` se zapíše až po uložení všech kontaktů, takže
přerušený import může další běh dokončit. Běh bez nových firem nebo bez
dostatečných podkladů skončí s konkrétním důvodem; nejde o výpadek API.
Volitelné Run discovery now zapisuje požadavek odděleně od historie. Umožní
ověření opravy bez přepisování data posledního úspěchu; automatický restart
jinak dodržuje patnáctiminutovou pauzu po chybě. Aktivní běh ani minimální
minutový odstup ruční požadavek neobchází.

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
  Sdílený stav neúspěchu kontroluje i importer před získáním další rezervace.
  Regrese chrání také doplňování leadu před záměnou firmy nebo podpisu jiného účtu.
- 48 kontrol sběrače, 69 kontrol bezpečného HTTP, testy párování profilů,
  konců funkcí v rejstříku, důkazů, analýzy, importu, UI a synchronizace.
- Sestavení localhostu. Na tomto PC je instalována naplánovaná úloha Max
  v režimu vyhledávání bez odesílání.
- 89 kontrol databázového kontraktu v izolovaném PostgreSQL/PGlite, včetně
  denního intervalu, sdílené pauzy po chybě a trvalého pořadí dotazů.
- `plan-test.cjs`, `collector-recurring-test.cjs`, `audit-redirect-test.cjs`:
  střídání služeb, vynechání známých firem před limitem, globální limit,
  chyby API, ochrana před cizím webem po přesměrování a potvrzení HEAD chyby GETem.
- Testy převodu provozovny na právní název/IČO, komprimovaných odpovědí,
  limitu po rozbalení, znakových sad a neplatného Unicode před uložením JSONB.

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
spotřebovalo pět požadavků Places a tři Serper. Hledání je zapnuté a pomocník
běží v režimu discovery; další pravidelný běh naváže po 24 hodinách, pokud
je počítač online. Nastavení služeb a oblastí se nemusí opakovat.

Klíče se zadávají pouze na PC:

```powershell
.\pomocnik\windows\nastav-vyhledavani.ps1 -ProfileDir 'C:\Users\maxhr\Documents\pomocnik\profil'
```

Soubor s klíči má oprávnění pouze současného uživatele; klíče se neukládají
do Papayai, argumentů příkazů ani logu. Po uložení se restartuje vlastní
naplánovaná úloha. Další nastavení služeb, oblastí, rozpočtu a intervalu je
pouze v Papayai. Důkazem jsou skutečné zdroje, osoba a koncept viditelné
v Leads, nikoliv samotný heartbeat pomocníka.
