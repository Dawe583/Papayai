# Srovnání Vision pláště s připnutou šablonou, první měřená vlna

**Datum:** 28. října 2026. **Větev:** `feature/vision-ui-rebuild`. **Stav:** měření a nálezy, ne prohlášení o vizuální shodě. Co je změřené, je níž s čísly; co změřené není, je v části Meze.

## Zdroje

| Co | Odkud | Poznámka |
| --- | --- | --- |
| Referenční stránky | `preview/ui/upstream-reference/render.mjs` z commitu `78762699ec3de2882dda9ee9ea3bec164fc94f88` | 5 stránek: dashboard, tables, billing, profile, sign-in. Všechny assety vložené, 0 externích požadavků. Do sestavení appky nic z toho nevstupuje. |
| Snímky Papayai | `preview/ui-shots.mjs` | 320 snímků tras (40 tras x 4 šířky x 2 režimy) a 24 snímků tří interaktivních ploch, celkem 344. |
| Snímky reference | `scratchpad/upstream-shots.mjs` | 40 snímků (5 stránek x 4 šířky x 2 režimy). |
| Mapa tras na kompozice | `preview/ui/upstream-reference/MAPPING.md` | 40 řádků, 29 tras má upstream stránku nebo komponentu, 11 je adaptace bez předlohy. |

## Snímky

Všechny v `/tmp`, ne v repu: `/tmp/papayai-route-shots-1920` (344 PNG) a `/tmp/papayai-upstream-shots` (40 PNG). Pozor: `/tmp` se průběžně čistí, takže se PNG mohou ztratit; čísla drží commitnuté manifesty a snímky se reprodukují oběma skripty. Oba adresáře mají `manifest.json`.

Naměřeno na snímcích Papayai: **344 z 344 bez vodorovného přetečení, bez věty o nedostupné obrazovce a bez chyby stránky**, na 390, 768, 1440 i 1920 px, ve světlém i tmavém režimu. Žádný požadavek neopustil stránku. Tři plochy (roční list, Scénáře, Faktura) se otevřely a mají vlastní nadpis.

Naměřeno na referenci: 40 z 40 s nalezeným markerem, bez přetečení, bez chyby stránky, **0 externích požadavků** (každý http požadavek se blokuje a počítá).

## Srovnání tokenů a povrchů

Měřené vypočtené styly, 1440 x 900, tmavý režim.

| Vlastnost | Papayai | Připnutá šablona | Výsledek |
| --- | --- | --- | --- |
| Písmo těla | `"Plus Jakarta Display", Helvetica, Arial, sans-serif`, 20 px, řádek 32,5 px | totéž | **shoda** |
| Pozadí těla v tmavém režimu | vložený PNG gradient | totéž | **shoda** |
| Karta KPI na Přehledu | radius 20 px, stín `rgba(0,0,0,0.05) 0 20px 27px`, gradient 127,09°, výplň 17 px | radius 20 px, tentýž stín a gradient, výplň 17 px | **shoda** |
| Karta na Cash | radius 20 px, tentýž stín a gradient, výplň 22 px | totéž | **shoda** |
| Karta v Nastavení | radius 20 px, stín `xxl`, gradient 127,09° `rgba(6,11,40,.94)` až `rgba(10,14,35,.49)` | totéž | **shoda materiálu** |
| Světlý režim | `rgb(244,246,251)`, žádný obrázek | reference světlý režim nemá, zůstává tmavá | **rozdíl ze záměru**: Day skin je papayai přírůstek, ne upstream |

## Dva nálezy, které měření odhalilo a které byly v kódu

1. **`boxShadow` není prop `VuiBox`.** VuiBox čte `shadow`; `boxShadow` tiše ignoruje. Trináct panelů proto nemělo žádný stín, i když kód vypadal, že ho žádá: Nastavení, Capture (2x), Inbox, První spuštění, Přihlášení, Katalog typů práce, Promises, Proposals, Invoice, Runway (2x), PreviewDashboard. Opraveno na `shadow="xxl"`, což je přesně stín karty v šabloně; naměřeno `rgba(0,0,0,0.05) 0px 20px 27px 0px` na obou stranách. V Cashflow zůstal `boxShadow="none"` jako mrtvý prop, odstraněn.
2. **Radius karet byl 15 px, šablona má 20 px.** Devatenáct panelů žádalo `borderRadius="lg"` (15 px), zatímco karty v šabloně mají `borderRadius.xl` (20 px). Změněno na `borderRadius="xl"`. Nedotčené zůstaly vnitřní prvky (ikonové čtverce v MiniStatisticsCard, štítek v Inboxu, ikona na Runway), kde menší radius patří.

Ověřeno po opravě: `node prime/brany.js build vision-routes vision-shell` všechny exit 0 (86 s dohromady).

## Co zůstává otevřené a s jakým číslem

**Doplnění 7. listopadu 2026:** Na výslovné zadání sjednotit všechny obrazovky bylo 16 původních tmavých panelových míst ve 12 komponentách převedeno na `VisionCard`; navíc ji používají Cash receivables, Cash billing panely, statistiky Přehledu a čtyři Runway KPI, celkem 20 deklarací (`preview/ui-build-test.cjs:13-30`). Noc používá připnutý `gradients.card`, Den kontrastní `cardDark`. Texty reagují na kontext světlé/tmavé plochy přes textové tokeny; karty a tmavý boční panel předávají místní popředí (`preview/ui/components/VisionCard.jsx:1-22`, `preview/ui/vendor/vision-ui/src/components/VuiTypography/VuiTypographyRoot.js:52-63`, `preview/ui/theme.js:69-133`, `preview/ui/components/VisionSidenav.jsx:78-90`). Přehled navíc explicitně mapuje text, obtažená tlačítka i dnešní kalendářní akci na barvy režimu a testuje jejich kontrast (`preview/ui/components/PreviewDashboard.jsx:266-273`, `preview/ui-shell-test.cjs:1655-1698`).

Cílené testy: build 4/4, Search 4/4, Settings 2/2, Capture 6/6, finance 16/16, Promises 1/1, runtime 43/43, Settings runtime 3/3, Deadlines 1/1, GitHub 4/4, Automation 1/1, PWA 17/17, Undo 1/1 a Routes 2/2. SQL discovery ověřil 55 kontrol s PGlite z vedlejšího worktree; tato závislost v hlavním worktree stále chybí. Oficiální dílčí běh `node prime/brany.js build vision-build vision-shell vision-runtime vision-routes` skončil kódem 0 u všech pěti bran včetně `build`; úplná sada spuštěna nebyla.

Poslední izolovaný build a `ui-shots` zachytily 344 PNG: 40 tras, 3 interaktivní plochy, 390/768/1440/1920 px, den/noc, bez chyby stránky, přetečení, vynechané plochy či vnějšího HTTP požadavku. Běh trval 136,5 s; aktuální snímky a manifest jsou dočasně v `/tmp/papayai-vision-label-contrast-shots/`. Oprava posouvá štítky Settings nad hodnoty a používá textový token pro tmavé karty. RED browser test zachytil původní barvu štítků `rgb(52, 71, 103)` na tmavém povrchu; GREEN kontroluje 7 polí i zaměřený štítek v obou režimech a `ui-settings-workspace-test.cjs` prošel 3/3. Toto měření není pixelové porovnání ani lidská akceptace všech tras.

- **Gradient panelů sjednocen.** Všech 16 původních míst bez sdílené karty nyní používá `VisionCard`, spolu se čtyřmi nově sjednocenými skupinami; test hlídá přesně 20 zdrojových deklarací a zakazuje původní tmavé `VuiBox` gradienty. Tmavý režim má připnutý 127,09° gradient, světlý kontrastní token `cardDark`. Tím se sjednocuje materiál a část typografie, ne geometrie ani pixelová shoda všech tras.
- **Světlý režim nemá protějšek.** Upstream Vision UI Dashboard je tmavý; papayaiský Day skin je přírůstek. Srovnávat světlé snímky proti referenci nelze, jen proti tokenům tématu.
- **Žádný pixel diff.** Snímky jsou dvojice k ručnímu pohledu, ne automatická metrika. Geometrii po oblastech (výška hlavičky, šířky sloupců, rozestupy) nikdo neměřil.
- **Geometrie po oblastech není změřená.** Snímky jsou na 1920 na obou stranách, ale výšky hlaviček, šířky sloupců a rozestupy nikdo neporovnal.
- **Bez živého Supabase.** Fixture je v paměti, `fetch` je stub.
- **Ikony v referenci.** Referenční renderer nahrazuje Material Icons komponentami odpovídajících MUI rounded ikon. Každá z pěti stránek nyní vyžaduje aspoň jednu vykreslenou SVG ikonu, žádnou nevyřešenou ikonu, nulu chyb stránky a konzole a nulu vnějších požadavků; `node preview/ui/upstream-reference/render.mjs` prošel.
