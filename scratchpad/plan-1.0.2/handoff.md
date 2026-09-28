# Handoff: stav práce po Vlně 1 a UI-03 analýze

Zapsáno 27. září 2026 přes 19:00. Navazuje na `tasks/plan-1.0.2.md` a tři
výzkumné zprávy ve `scratchpad/plan-1.0.2/`.

## Co je hotové (Vlna 1, úkoly 1.1–1.5)

| # | úkol | stav | důkaz |
| --- | --- | --- | --- |
| 1.1 | Strop kreditů (LI-24) | **implemented, v produkci** | `20260927020000_li_rozpocet.sql`, 48 statických + 13 behaviorálních testů |
| 1.2 | Zmizet mrtvý klíč `SERPER_MESICNE` a věta „neomezuje" | **hotové** (splněno v rámci LI-24) | `lihunt/sber.js:47-51` a `lihunt/kontrola.js:1-17` mají komentáře vysvětlující nový model |
| 1.3 | Opravit faktickou chybu v `docs/16-backlog.md:32-34` | **hotové** | `20260922010000_li_search_usage_places.sql` je aplikovaná (pg_constraint + 9 řádků places) |
| 1.4 | Záznam o `supabase_migrations.schema_migrations` není zdroj pravdy | **hotové** | `tasks/todo.md:198` |
| 1.5 | Srovnat `README.md` s fakty o vlastnictví | **hotové** | `README.md:100-103` nyní zmiňuje LI-22 a `20260926180000` |

**Brány po Vlně 1:** `python3 build.py` prošel (41 obrazovek, 20 modulů, 2677375 znaků galerie). `check.js` prošel. `projdi.js` a `mezery.js` nelze spustit (chybí globální playwright), ale tyto se nedotýkaly - měnil jsem jen dokumenty.

## UI-03: Clients a obě varianty detailu (analýza hotová, implementace čeká)

### Co je problém

**18-klient.html a 46-klient.html oba zobrazují detail klienta.** 46-klient je
novější a má více funkcí (kontakty, SLA, hodnocení, GDPR, historie), ale
18-klient má jiný layout (čelo + 4 boky) a některé prvky, které 46 nemá
(platební morálka, teploměr, next step v čele).

### Výsledky analýzy (4 agenti)

| soubor | funkce | hlavní problémy |
| --- | --- | --- |
| `17-klienti.html` | Přehled klientů (kartotéka) | Minimální HTML, vše renderované přes JS; kolotoč pro „In care" |
| `18-klient.html` | Detail klienta (starší) | Zastaralé komentáře, hidden handling, workaround se zpátečním tlačítkem |
| `46-klient.html` | Detail klienta (novší, klient-plus) | Dvě kontaktní formuláře, žádný inline validační feedback |
| `40-obchod.js` | Modul pro obchodní funkce | 4400+ řádků, více domén v jednom souboru |

### KLÍČOVÝ NÁLEZ: design systém se změnil

Agent pro 46-klient.hmtl odhalil rozpor:

- `docs/03-design.md` byl **přepsán 20. srpna 2026**
- **Skeuomorfismus byl zrušen** (pět stupňů hmoty, radiusy 12/18/26/30, stín tokenem)
- Nyní platí **plochý design** podle MUI 9.3.1 a HeroUI 2.4.26:
  - Jeden radius 4 body, pilulky 16, kruhy
  - Elevace 0/1/4/8/24, lišta 1100, dialog 1300
  - Všechny komponenty s prefix `q-`
  - Akcent `#1976d2` (Den) / `#90caf9` (Noc)

Skill `papayai-kuze-surface` tedy **už neplatí** - odkazuje na starý
skeuomorfní systém, který byl zrušen.

## Co je na řadě

### 1. Rozhodnutí: sjednocení 18-klient a 46-klient

**Varianta A (doporučená):** 46-klient se stane jediným detailem klienta.
18-klient se zavře jako deprecated a přesměruje na 46. Výhody: jeden
zdroj pravdy, méně údržbě. Nevýhody: ztratí se layout čelo+4 boky.

**Varianta B:** Dát oběma jasné role. 18 = rychlý detail (karta, zakázky,
next step), 46 = kompletní workspace. Výhody: obě zůstaní. Nevýhledy:
duplicita, těžší údržba.

**Varianta C:** Sjednotit do jedné obrazovky se sekcemi. Výhody: nejlepší
UX. Nevýhody: největší práce.

### 2. Grafické vylepšení (po rozhodnutí o sjednocení)

Přidat:
- **Ikony** (Lucide 1.48.0) pro tlačítka, sekce, stavy
- **Vizuální komponenty** (karty, badge, progress bary, sparkline)
- **Interaktivní prvky** (hover states, focus states)
- **Lepší layout** podle nového design systému (MUI 9.3.1)

### 3. Vlna 2 (rozhodnutí vlastníka)

Z `tasks/plan-1.0.2.md`:
- 2.1: LinkedIn UA 8.2.13 (pomocník vs červené pásma)
- 2.2: NVIDIA ToS 4.3 (osobní údaje do API)
- 2.3: 490 `synx` řádků v `li_leads`
- 2.4: `li_companies.target` a mrtvé tlačítko
- 2.5: Oddělení dat (`LI-22`, `prirad_vlastnika`)
- 2.6: `li_settings` zapisuje kdokoli z allowlistu
- 2.7: `VIS-13` medailon, záměr u `ridic`

> **Oprava 28. 9. 2026:** Řádek 2.5 tady jen jmenuje `prirad_vlastnika`, ale tím
> vystihuje jen půl problému, a tak to čte i `tasks/plan-1.0.2.md`. Volání
> `prirad_vlastnika('<mail>')` po migraci samo nestačí. Filtr `li_leads` je
> `exists` přes `li_accounts` (`20260926180000:612-626`) a 490 z 502 leadů má
> `account is null`, takže ty zmizí oběma natrvalo, protože funkce
> (`20260926180000:497-531`) `li_leads.account` nezapisuje. Filtr
> `li_companies` je `exists` přes `li_targets` (`:634-647`), všech 515 firem má
> `target = null` a `li_targets` má 0 řádků, takže firmy neuvidí nikdo a
> funkce je neobnoví, protože přiřazuje vlastníka jen řádkům `li_targets`
> (`:524-531`). Počty 502, 490, 515 a 0 jsou zaznamenaný snímek
> `produkcni-audit.md:20`, `:22` a `:43`, ne živý dotaz. Chybí tu třetí
> lidský krok: rozhodnout, co s leady bez účtu a firmami bez cíle.

## Problémy a blokátory

| problém | blokátor | řešení |
| --- | --- | --- |
| `projdi.js` a `mezery.js` nespustitelné | Chybí globální playwright | `npm install -g playwright` nebo použít jiný nástroj |
| Skeuomorfismus vs plochý design | `docs/03-design.md` přepsán 20. 8. | Použít nový design systém (MUI) |
| Dva detaily klienta | 18-klient vs 46-klient | Rozhodnutí vlastníka (viz výše) |

## Součty

- **Ledger:** 109 úkolů (21 planned, 38 in-progress, 25 implemented, 20 blocked, 5 verified)
- **Brány:** 71 bran, 71 exit 0 (poslední běh 27. září před Vlnou 1)
- **Vlna 1:** 5/5 hotových
- **UI-03:** analýza hotová, implementace čeká na rozhodnutí o design systému
