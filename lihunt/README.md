> Aktuální provoz (19. září 2026): tento sběr běží na backendu Papayai,
> nikoli v osobním pomocníkovi. Serper a Places se nastavují v Automations,
> analýza vyžaduje skutečný obsah profilu a připojený model.
> Stav a meze ověření: [backend a profily](../docs/linkedin-profile-backend-verification.md).

# Lov hledani: novi lide do fronty, kazdy tyden sami

Beh `lihunt` jednou tydne najde firmy s cerstvym signalem (inzerat),
obohati je z registru, oboduje, dohleda LinkedIn profily mimo LinkedIn
a zapise davku do vlastnich tabulek. Tri prace, stejny postup jako
u Tymu a u zrcadla.

## Kde se hleda a cim se to plati

| Zdroj | Co da | Cena / klic | Pravidlo slusnosti |
| --- | --- | --- | --- |
| jobs.cz `/prace/` | inzeraty CZ | zdarma | jen povolene cesty, seriove, 3 az 5 s |
| prace.cz `/nabidky/` | inzeraty CZ z regionu | zdarma | totéz |
| profesia.sk `/praca/` | inzeraty SK | zdarma | totéz |
| ARES | ICO, velikost, obor, statutari (jen jmeno + funkce) | zdarma, bez klice | 0,5 s mezi dotazy |
| Serper (Google) | X-ray profily, **ne LinkedIn** | 2500 zdarma, pak cca $1/1000, klic `SERPER_KEY` | mesicni strop 500, bez klice se preskakuje |
| Google Places | firmy podle oboru a mista i bez inzeratu | placene po free kreditu, klic `PLACES_KEY` | jen kdyz to cil zapne |

Na LinkedIn se nesaha vubec: hledani pres nej ma mesicni strop a jeho
vycerpani ochromi i bezne hledani. Profily se ukladaji jen kdyz sedi
jmeno i firma; jen jmeno znamena vlajecku K potvrzeni; nic jineho nic.

## Co je v teto slozce

| Soubor | Co to je |
| --- | --- |
| `cile.json` | Cile hledani (rubriky opsane z lauotomation/segments.py). Verze 1. |
| `sber.js` | Krok 1: sběr, registry, skore, profily, davka do `data/`. |
| `audit.js` | Krok 2: audit webu firem (viewport, titulek, kontakt, rychlost a dalsi), nalezy k firme. Bez nalezu se weby zprava neposila. |
| `overit.js` | Overeni davky: tvar, URL, zadne osobni udaje navic. |
| `zapis.js` | Krok 3: deduplikace a zapis do `li_companies` a `li_leads` (web a audit do `data` sloupce). |
| `nasucho.js` | Zkouska retezu bez site (`node lihunt/nasucho.js`). |
| `vzorek/` | Ulozene stranky a odpovedi pro nasucho. Zadna realna data. |
| `data/` | Mezikrok mezi pracemi, do repozitare nepatri. |

## Skore (vahy z lauotomation/score.py)

Cerstvy inzerat (do 14 dnu) 30, pozice sedi 25, mzda v inzeratu 10,
obor sedi 10, velikost 1 az 50 podle registru 20 (hrana 50 az 99: 5),
zabehnuta firma 15. Poradi, ne verdikt: tydenni strop pozvanek je
kolem 100, takze rozhoduje, kdo se do nej vejde.

## Vyrazeni (verejna data, ne odhad)

Velikost mimo 1 az 50, personalni agentura (NACE 78, nazev), call
centrum (NACE 82.2, nazev), banka a pojistovna, nazev pozice mimo
segment. Vyrazene firmy se ukladaji taky s duvodem, aby je pristi
tyden beh nehledal a nevyrazoval znovu.

## Tajemstvi (jmena, nikdy hodnoty)

| Jmeno | Karta | Co zapne |
| --- | --- | --- |
| `SERPER_KEY` | Secrets | dohledavani profilu (bez nej K potvrzeni) |
| `PLACES_KEY` | Secrets | Google Places (bez nej jen inzeraty) |
| `HUNT_SUPABASE_URL` | Secrets | adresa naseho projektu, jen krok zapisu |
| `HUNT_SUPABASE_KLIC` | Secrets | tajny klic, jen prostredi kroku zapisu |

Bez tajemstvi se na sit sahne jen na verejne zdroje a zapis skonci
nulou po overeni. Nula firem shodi beh s chybou: planovana uloha
nesmi tise vracet nuly.

## Beh

Workflow `.github/workflows/lihunt.yml`: sber (verejne zdroje, zadny
tajny klic) / nasucho (bez site) / zapis (overeni + service klic).
Rozvrh je vypnuty a zapne ho David (nedele vecer, aby v pondeli rano
bylo koho oslovit). Rucni beh je `workflow_dispatch`.
