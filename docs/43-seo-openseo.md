# OpenSEO v Papayai

Stav 5. září 2026: implementovaná omezená integrace postupů OpenSEO do
existující pipeline a UI. Nejde o spuštěnou instanci OpenSEO ani napojené
placené API. Schéma `seo/schema.json` zůstává verze 1 a čtečka v
`preview/app.js` ani datové API se nemění.

## Ověřený původ

Oficiální repozitář [every-app/open-seo](https://github.com/every-app/open-seo),
zkoumaný commit `3632f408528cd588fec98c3a174af8ea0ad205e8`:

- [IssuesView.tsx](https://github.com/every-app/open-seo/blob/3632f408528cd588fec98c3a174af8ea0ad205e8/src/client/features/audit/results/IssuesView.tsx):
  skupiny podle druhu problému, závažnost, dosah, oprava a rozbalené URL.
- [AuditHistorySection.tsx](https://github.com/every-app/open-seo/blob/3632f408528cd588fec98c3a174af8ea0ad205e8/src/client/features/audit/launch/AuditHistorySection.tsx):
  historie s datem, stavem a počtem stránek.
- [multipage-checks.ts](https://github.com/every-app/open-seo/blob/3632f408528cd588fec98c3a174af8ea0ad205e8/src/server/lib/audit/issues/multipage-checks.ts):
  duplicity napříč stránkami a řetězce přesměrování.
- [DataForSEO setup](https://github.com/every-app/open-seo/blob/3632f408528cd588fec98c3a174af8ea0ad205e8/docs/DATAFORSEO_API_KEY.md)
  a [Lighthouse provider](https://github.com/every-app/open-seo/blob/3632f408528cd588fec98c3a174af8ea0ad205e8/src/server/lib/audit/lighthouse.ts):
  autentizace poskytovatele a skutečné měření včetně chyb bez skóre.

Zdroj sloužil k ověření funkcí a přenosu chování. Nepřebírá se React,
databáze ani zdrojový kód OpenSEO. Implementace používá stávající
komponenty Papayai a anglický slovník podle kódů katalogu kontrol.
Slovník pokrývá všech 49 kódů a 15 pravidel driftu, úplnost hlídá test.
Číselné dodatky jsou oddělené jako pozorování konkrétní cesty, nikoli
součet celé skupiny. Číslo bez jednotky zůstává označené Recorded value.
Volný posudek se automaticky nepřekládá; UI odkazuje na zdrojový audit.

## Rozdíly a provedená práce

| Oblast | Papayai před změnou | Nynější výsledek |
| --- | --- | --- |
| Audity | Sběr, 49 kontrol, vážené skóre, jen tři nálezy na kartě | Tři skupiny priorit, zbývající skupiny lze rozbalit, každá má opravu a dostupné cesty |
| Priority | Opakovaný kód mohl obsadit 30 míst veřejného souboru | Uvnitř závažnosti se vybírá po jednom z každého kódu, pak další kolo; první jsou četnější skupiny |
| Pokrytí | Souhrnné skóre a krátká poznámka o odhadu | Sedm kategorií s rozlišením pravidel a heuristik, viditelné limity vzorku |
| Historie | Rozdíl skóre a počet změn | Obě data a skóre, jednotlivé změny s cestami, upozornění na srovnávání jen společných cest |
| Klientské weby | Audit byl dostupný pouze v kartě klienta | Radar ukazuje uložené audity existujících klientů, stav čtení, prioritu a cestu na detail |
| Chyby a prázdno | Chybějící snímek tvrdil, že běh ještě nebyl | Rozlišený výpočet otisku, chyba kryptografie, offline, chybějící či starý snímek, zákaz a nula HTML stránek |

Sběr a pravidla duplicit se v této změně nerozšiřují. Hlavní rozdíl proti
OpenSEO zůstává rozsah auditu a absence databáze všech historických běhů.

## Meze, které UI přiznává

- Skóre je původní heuristika Papayai. Počítá se ze všech nálezů před
  ořezem. Není to skóre OpenSEO, pozice ve vyhledávání ani měřená návštěvnost.
- Snímek má nejvýš 30 nálezů, 20 změn a 50 stránek na web. Počet cest
  ve skupině znamená dostupné zaznamenané cesty. Není to úplný dosah vady
  na webu; stránka z ořezu se nedá dopočítat. Dosažení stropu UI označí.
- Závažnost má přednost před rozmanitostí kódů. Zaplní-li strop kritické
  nálezy, nižší závažnosti mohou být dál vynechané.
- Historie obsahuje současné a jedno předchozí skóre. Nová pipeline
  nesrovnává neúspěšný nebo prázdný audit, ani stejný či budoucí den.
  Starší soubory zůstávají čitelné; stav minulého běhu v jejich `minule`
  chybí, takže zpětně nelze ověřit jeho úspěšnost ani shodný rozsah vzorku.
- Čtečka nevystavuje HTTP chybu ani stav načítání. Bez snímku UI říká
  unavailable, nikoli konkrétní chybu serveru nebo nepodložený spinner.
- Uložit web klienta znamená umožnit párování SHA-256. Neznamená to
  přidat ho do `SEO_WEBY` ani povolit či spustit crawl.

## Co potřebuje poskytovatele

OpenSEO nabízí keyword research, rank tracking, competitor insights,
backlinks a AI visibility. Jeho datové workflow vyžaduje konfiguraci
poskytovatele, zejména DataForSEO a `DATAFORSEO_API_KEY`; Lighthouse
v prozkoumaném zdroji také volá DataForSEO. Papayai zde nemá jejich
adapter, autentizaci ani výsledky. Pouhé přidání klíče do prostředí
Papayai tyto funkce nezapne. Potřebovaly by samostatnou implementaci
serverového adapteru, validaci výsledků a rozhodnutí o rozsahu dotazů.

Obsah, rychlost a AI v nynějším souboru zůstávají přiznané heuristiky.
Žádná větev negeneruje náhradní SERP, backlink ani Lighthouse výsledky.
V tomto úkolu nebyl čten žádný uživatelský web, měněna tajemství,
provedena migrace nebo nasazení.

## Ověření a předání

`node seo/nasucho.js`: všech 140 ověření prošlo. Nová ověření pokrývají
spravedlivý ořez, determinismus, historii, párování skutečným SHA-256,
seskupování a unikátní cesty, escapování, dostupnost, offline, chybu
digestu a přechod z Radaru na existující kartu. Používají stávající
SEO vzorek; nepřibyla obchodní identita ani změna fixture.

SEO část `preview/projdi.js` nyní ověřuje konkrétní tři priority a jejich
opravy, sedm kategorií, obě historická skóre, rozbalení a sbalení auditu,
zachování rozbalení při překreslení a navigaci z Radaru. Původní pevný
počet osmi řádků byl nahrazen těmito obsahovými a interakčními podmínkami.
Spuštění celé prohlížečové brány nad společným sestavením konsoliduje
hlavní dráha; SEO dráha sestavení nevytváří.

Cílený Playwright ověřil oba SEO scénáře přímo ze zdroje průchodu.
Při shodné závažnosti a dosahu rozhoduje kód: O01 před S07. Selektor
kategorií počítá datové řádky, nikoli rozbalovací záhlaví. Radar drží
SEO uvnitř boku Zvenku. Měřicí funkce mezery.js nad izolovanou stránkou
na 1920 px v obou skinech potvrdila díru 8 px místo 296,5 px,
využití 100 procent a přetečení 0. Baseline se nemění.

Graphify byl použit před čtením zdrojů. Obnova společného grafu a
sémantické zařazení tohoto dokumentu patří hlavní dráze po konsolidaci,
protože SEO dráha vlastní jen přidělené soubory a SEO scénáře průchodu.
