# 42. Vizuální systém a rozšíření modulů - návrh

**Stav:** rozhodovací podklad, 7. prosince 2026.
**Metoda:** audit zdrojáků (21 views, 80 komponent, 14 039 řádků CSS, tokeny
a breakpointy) + inventura roadmap docs 33-41 a R5. Bez uživatelského testování;
vizuální tvrzení musí potvrdit browser acceptance.

## Část A - Vizuální vylepšení

### A.1 Co je už silné

- Jeden zdroj tokenů `src/styles/tokens.css`: barvy, 8px stupnice, radiusy,
  typografie (`clamp`), touch target 44px.
- Šest palet x dark/light, tři povrchy (glass/matte/OLED), hustota.
- Globální `:focus-visible` záruka (2026-12-03), `prefers-reduced-motion`
  ve 13 souborech, `prefers-contrast`/`prefers-reduced-transparency` fallbacky.
- Kontrastní audit 2026-12-06 zdokumentovaný přímo u tokenů.

### A.2 Nálezy s důkazy

| # | Nález | Důkaz | Dopad |
|---|---|---|---|
| V1 | Rozjezd tokenů a natvrdo zadaných barev | 556 hex barev vs 2587 použití `var(--)` v CSS | palety nemusí sedět na méně navštěvovaných obrazovkách |
| V2 | Nerovnoměrné stavy načítání/prázdna/chyby | `Skeleton` jen v 5 souborech, `EmptyState` v 19 ze 21 views | obrazovka bez dat vypadá jinak než sousední |
| V3 | Žádné container queries | 0 výskytů `@container`/`container-type` | panel v inspectoru nebo side baru se lámne podle okna, ne podle svého místa |
| V4 | Grafy bez textové alternativy | `aria-label` existuje, tabulkový přepis ne | data nelze přečíst čtečkou ani zkopírovat |
| V5 | Pohyb mimo reduced-motion pokrytí | 14 bloků `prefers-reduced-motion` na 14k CSS | novější animace mohou ignorovat systémové nastavení |
| V6 | Parita světlého režimu po paletách | světlé override jen u konkrétních selektorů v `themes.css` | kontrast světlých variant není plošně změřený |
| V7 | MUI prvky mimo globální focus pravidlo | selektor `:not([class*="MuiButton"])` | focus na MUI tlačítkách závisí na lokálním stylu |

### A.3 Navržené vlny

**V1 - Konzistence (nízká náročnost, nejvyšší poměr hodnoty)**

1. Dotáhnout tokeny v nejnavštěvovanějších obrazovkách (`Cash`, `Growth`,
   `TaxHub`, `Dashboard`): každá barva buď token, nebo dokumentovaná výjimka.
2. Jednotný kontrakt stavů: `Skeleton` pro každý asynchronní seznam,
   `EmptyState` vždy s akcí, nový `ErrorState` s retry a odkazem na `errorLog`.
3. Sjednotit focus ring i pro MUI komponenty.
4. Akceptace: screenshoty 390/768/1440 px, kontrola kontrastu, 0 chyb konzole.

**V2 - Systém (střední)**

1. Container queries pro `Card`, inspector panely a mřížky v `Cash`/`Growth`.
2. Motion tokeny (`--motion-fast/base/slow`, `--ease-out`) a audit všech
   `transition`/`animation` na `prefers-reduced-motion`.
3. Kontrakt data-viz: každý graf má `aria-label`, souhrn a volitelný tabulkový
   přepis.
4. Maticový test šesti palet x dark/light na kontrast (deterministický výpočet
   z tokenů, ne oko).

**V3 - Craft (vyšší)**

1. Přechody mezi views a jemný motion pro akce (bez blokování obsahu).
2. Mobilní dock/tabbar a gesta doladit podle reálného 390px provozu.
3. Print/report styl sjednotit s PDF fakturou a Executive reportem.
4. Accessibility audit (axe + ruční klávesnicový průchod).

## Stav části A (aktualizace 2026-12-11)

Všechny body části A **uzavřené**:
1. Přechody/motion - realizováno ve vlnách AppleUIPrimitivesMotion/UXPolish.
2. Mobilní dock/tabbar - ověřeno interakčním QA na 390px: 5 tabů naviguje,
   aktivní stav trackuje, menu sheet otevírá, žádný overflow ani clipped text.
3. Print/report sjednocení - jednotná tisková smlouva v `responsive.css`
   (commit 914b49012e): tmavé komponenty se v printu přebíjejí na černou,
   inputy se tisknou jako podtržené plain hodnoty, interaktivní chrome
   (buttony/segmented/search) se skryje, body pozadí bílé. Ověřeno vizuální
   simulací print pravidel na živém DOM přes cash/jobs views.
4. Accessibility audit - axe-core 4.10.2 wcag2a+2aa: **0 violations** na 8
   datově bohatých views (dashboard/jobs/cash/collections/clients/documents/
   growth/insights), canary kontrola potvrdila funkčnost axe. Klávesová
   navigace: 12/12 vzorku tab stops má viditelný focus, 78 tab stops na jobs.

## Část B - Další moduly, funkce a obrazovky

### B.1 Kritéria

Kandidát projde jen když: uzavírá existující smyčku, data už v modelu existují,
jde otestovat lokálně a nevyžaduje novou externí službu ani změnu oprávnění.

### B.2 Kandidáti

| # | Modul / obrazovka | Proč | Existující základ | Náročnost | Verdikt |
|---|---|---|---|---|---|
| M1 | **Nákladové doklady** | `naklady` tabulka existuje, marže se počítá, účtenky se už skenují | `naklady` migrace, `costMargins`, `receiptScan` | M | stavět |
| M2 | **Dokumentové centrum** | přílohy žijí jen v inspectoru, ne centrálně | `vault.js`, `AttachmentTray` | S-M | stavět |
| M3 | **Inkaso / kolekce pohledávek** | aging, upomínky a aktivity existují, chybí jedna pracovní fronta | `reminders`, `finance`, `aktivity` | M | stavět |
| M4 | **Sync health** | outbox a sync stav jsou schované v panelu | `SyncStatus`, `SupabaseCloudPanel` | S | stavět |
| M5 | **Účetní přístup** | čtečka + exporty pro účetního | workspace membership, `TaxHub` exporty | L | po rozhodnutí C3 |
| M6 | **AI asistent nad workspace** | přirozený dotaz nad vlastními daty | `CommandPalette`, ScaleDown/Jev volitelně | L | po rozhodnutí providera |
| M7 | Klientský portál | existuje, chybí validace s klienty | `Portal.jsx`, share linky | M | blokováno validací |
| M8 | Týmová spolupráce | RLS rework + invite flow + merge | membership migrace | XL | zamrzlé |
| M9 | LI hunting control surface | běží bez UI | LI backend | L | zamrzlé |
| M10 | Crypto rozšiřování | trh nasycený | markets moduly | M | nestavět |
| M11 | Izolované kalkulačky | produktová zásada | - | S | nestavět |

### B.3 Doporučené vlny

**M1 (první): Nákladové doklady + Dokumentové centrum.**
Obě staví na uložených datech, nepotřebují nové oprávnění ani externí API.
Náklady: nový view s filtry, formulář, vazba na zakázku, dopad na marži,
účtenka z `receiptScan` jako zdroj. Dokumenty: centrální seznam příloh
s filtrem podle entity, náhled a stažení.

**M2: Inkaso + Sync health.**
Inkaso spojí aging, upomínky a aktivity do fronty „kdo čeká na peníze".
Sync health ukáže outbox, konflikt a poslední sync bez otevírání Settings.

**M3: Účetní přístup** po rozhodnutí o týmovém modelu (C3).
**M4: AI asistent** po rozhodnutí o poskytovateli a rozpočtu.

### B.4 Co záměrně nestavět

- Rozšiřování crypto trackeru a samostatné kalkulačky.
- LI hunting UI a týmové funkce, dokud se nezmění produktové rozhodnutí.
- EET/ViDA nad rámec ročního sledování (docs 39).

## Část C - Navržený graf provedení

| Uzel | Závisí na | Výstup |
|---|---|---|
| `VIS-V1-TOKENS` | - | token sweep + focus ring |
| `VIS-V1-STATES` | - | Skeleton/Empty/Error kontrakt |
| `VIS-V2-CONTAINER` | VIS-V1-TOKENS | container queries panelů |
| `VIS-V2-DATAVIZ` | VIS-V1-STATES | tabulkové přepisy grafů |
| `MOD-M1-EXPENSES` | - | nákladové doklady |
| `MOD-M1-VAULT` | - | dokumentové centrum |
| `MOD-M2-COLLECTIONS` | MOD-M1-EXPENSES | inkasní fronta |
| `MOD-M2-SYNCHEALTH` | - | sync health |
| `MOD-M3-ACCOUNTANT` | rozhodnutí C3 | účetní role |
| `MOD-M4-AI` | rozhodnutí providera | AI asistent |

Vlny V1 a M1 lze spustit paralelně; V2 až po V1, M2 po M1.

## Část D - Rozhodnutí pro uživatele

1. Priorita: vizuální konzistence (V1), nebo nové moduly (M1)?
2. Účetní přístup: otevřít týmový model (C3), nebo zůstat u jednoho vlastníka?
3. AI asistent: který provider a jaký rozpočet?
4. Crypto a LI hunting: potvrdit, že zůstávají utlumené.
