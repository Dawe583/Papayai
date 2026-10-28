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
| Karta v Nastavení | radius 20 px, stín `xxl` po opravě, **gradient 310° `rgb(20,23,39)` až `rgb(58,65,111)`** | radius 20 px, stín `xxl`, gradient 127,09° `rgba(6,11,40,.94)` až `rgba(10,14,35,.49)` | **rozdíl v gradientu** |
| Světlý režim | `rgb(244,246,251)`, žádný obrázek | reference světlý režim nemá, zůstává tmavá | **rozdíl ze záměru**: Day skin je papayai přírůstek, ne upstream |

## Dva nálezy, které měření odhalilo a které byly v kódu

1. **`boxShadow` není prop `VuiBox`.** VuiBox čte `shadow`; `boxShadow` tiše ignoruje. Trináct panelů proto nemělo žádný stín, i když kód vypadal, že ho žádá: Nastavení, Capture (2x), Inbox, První spuštění, Přihlášení, Katalog typů práce, Promises, Proposals, Invoice, Runway (2x), PreviewDashboard. Opraveno na `shadow="xxl"`, což je přesně stín karty v šabloně; naměřeno `rgba(0,0,0,0.05) 0px 20px 27px 0px` na obou stranách. V Cashflow zůstal `boxShadow="none"` jako mrtvý prop, odstraněn.
2. **Radius karet byl 15 px, šablona má 20 px.** Devatenáct panelů žádalo `borderRadius="lg"` (15 px), zatímco karty v šabloně mají `borderRadius.xl` (20 px). Změněno na `borderRadius="xl"`. Nedotčené zůstaly vnitřní prvky (ikonové čtverce v MiniStatisticsCard, štítek v Inboxu, ikona na Runway), kde menší radius patří.

Ověřeno po opravě: `node prime/brany.js build vision-routes vision-shell` všechny exit 0 (86 s dohromady).

## Co zůstává otevřené a s jakým číslem

- **Gradient panelů.** Panely psané jako `VuiBox variant="gradient" bgColor="dark"` berou gradient z `gradients.dark`, tedy 310° a `rgb(20,23,39)` až `rgb(58,65,111)`; karta v šabloně bere `gradients.card`, 127,09°. Převedeno na `Card`: osm karet v katalogu typů zakázek, osm panelů zásad soukromí a dvě plochy v Kalendáři. Cílené testy připínají gradient, radius, stín a blur; navíc zachovávají rozložení, odsazení a chování. Zbývá 17 míst ve 13 komponentech (počítáno z aktuálního zdrojového stromu): Nastavení, Capture (2x), Inbox, První spuštění, Přihlášení, Deadline, Operations (2x), Search, Promises (2 plochy), Proposals, Invoice, Runway (2x) a PreviewDashboard. Pokračovat po malých vlnách podle vzoru `JobsWorkspace` a `ClientsWorkspace`.
- **Světlý režim nemá protějšek.** Upstream Vision UI Dashboard je tmavý; papayaiský Day skin je přírůstek. Srovnávat světlé snímky proti referenci nelze, jen proti tokenům tématu.
- **Žádný pixel diff.** Snímky jsou dvojice k ručnímu pohledu, ne automatická metrika. Geometrii po oblastech (výška hlavičky, šířky sloupců, rozestupy) nikdo neměřil.
- **Geometrie po oblastech není změřená.** Snímky jsou na 1920 na obou stranách, ale výšky hlaviček, šířky sloupců a rozestupy nikdo neporovnal.
- **Bez živého Supabase.** Fixture je v paměti, `fetch` je stub.
- **Ikony v referenci.** Chybí font Material Icons, takže glyfy upstream ikon se kreslí jako slova (`home`, `search`, `settings`); rozvržení to nemění, ale ikony se proti Papayai srovnat nedají.
