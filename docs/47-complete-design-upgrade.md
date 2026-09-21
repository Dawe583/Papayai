# Kompletní designový upgrade Papayai, 13. září 2026

## Mandát

Tato vlna dokončuje vizuální a interakční upgrade celé statické PWA Papayai nad aktuálním `main`. Není to nový produkt ani změna informační architektury. Výsledkem musí být rychlejší, čitelnější a fyzicky přesvědčivější pracovní konzola na telefonu i velkém desktopu, v režimu Surface Den i Surface Noc.

Primární archetyp je **Operate / Monitor**: uživatel řídí zakázky, peníze, klienty a závazky. Proto má přednost rychlé skenování, jasný vlastník hran, hmatatelné ovladače a hustota bez chaosu. Marketingový hero, mřížka stejně silných karet, sklo na každé ploše a dekorativní 3D objekty sem nepatří.

## Pevné hranice

1. Zdroje se mění pouze v `preview/`; `index.html`, `nahled/index.html` a řádek cache v `sw.js` vytváří `python3 preview/build.py`.
2. Stack zůstává vanilla HTML/CSS/JS. Bez Reactu, Tailwindu, Spline, CDN ikon, icon fontu a nového bundleru.
3. Provozní data zůstávají výhradně v Supabase. Designová vlna nemění schéma ani datové kontrakty.
4. Papayai zůstává černobílý skeuomorfní pracovní nástroj s jedním světlem shora zleva.
5. Materiálová hierarchie: `ground -> instrument -> control -> floating dock`. Vnořená karta bez informační nebo interakční role je chyba.
6. Kruh/donut leží přímo na rodičovské ploše. Samotný graf ani jeho bezprostřední host nesmí mít box, rám, pozadí, radius ani stín.
7. Jeden panel nebo tabulka má jednoho vlastníka celého obvodu. Žádné dvojité rámy a žádný samostatně orámovaný nadpis nad volným obsahem.
8. V light mode nesmí selected, active ani text selection používat téměř černou výplň.
9. Mobilní centrální launcher otevírá pouze Menu a nikdy Voice capture.
10. Desktopové fruit logo je pouze v levém horním `.console-emblem`.
11. `prefers-reduced-motion`, 44px minimum zásahu, focus-visible, klávesnice a forced-colors zůstávají povinné.
12. Existující rozpracované změny se zachovají; žádný reset, stash ani přepis cizí práce.

## Designový systém vlny

### 1. Povrchy a hloubka

- **Ground:** `body`, `.screen`, `.stage`; bez samostatného stínu.
- **Instrument:** skutečné tabulky, ledgery, souhrnné a datové panely; neprůhledná vlastní face mírně odlišená od groundu, úplný obvod, sdílený střední radius a krátký kontaktní stín.
- **Control:** tlačítka, vstupy, segmenty a přepínače; menší radius, horní highlight, spodní hrana, jasný press well.
- **Floating:** dock, dialog, sheet, Command palette; nejsilnější, ale krátká elevace. Floating materiál se nesmí rozlézt na běžná data.

Tabulkový kontrast nesmí stát jen na stínu. Každý vlastník tabulky musí mít:

- rozlišitelnou face proti okolí v obou skinech,
- kompletní vnější hranici,
- header oddělený tonalitou nebo jemným vnitřním well efektem,
- čitelné row separators,
- poslední řádek uzavřený vlastním obvodem,
- radius a overflow na témž elementu,
- minimálně 16px vnitřního dechu bez změny kompoziční šířky.

### 2. Tlačítka a ovladače

- Primary: nejvýš jedna dominantní akce na ploše.
- Standard: fyzická face, 1px materiálová hrana, horní světlo a spodní kontakt.
- Quiet/text: nižší elevace, ale stále rozpoznatelná hmatová plocha; nikdy stejně silná jako primary.
- Press: komprese bez layout shiftu; press má přednost před hover leave.
- Hover: jen na `@media (hover:hover)`; po animaci nesmí zůstat inline transform.
- Disabled: stále čitelný, bez falešné klikatelnosti.

### 3. Grafy

- Data mají vždy vyšší optickou prioritu než dekorativní material layer.
- Donut hover ponechá aktivní i ostatní segmenty viditelné, stabilní střed a legendu.
- Žádný chart host nedostane automaticky panelovou face jen kvůli třídě wrapperu.
- Tooltip a focus musí pracovat klávesnicí a neopouštět viewport.

### 4. Typografie, ikony a stavy

- Space Grotesk zůstává identita; žádný přechod na generický Inter.
- Hierarchie vzniká velikostí, weightem a mezerou dřív než boxem.
- ASCII symboly používané jako UI controls se nahrazují malým lokálním inline SVG subsetem s licencí.
- Stav nesmí stát pouze na barvě.
- Command K v light skinu používá světlou selection face s tmavým inkem.
- Focus, hover, selected a pressed respektují skutečný radius prvku a nic neořezávají.

### 5. Responsive a výkon

Povinné viewporty pro oba skiny:

- `402x874`
- `1024x768`
- `1440x900`
- `1920x1080`

Na všech šířkách:

- žádný neočekávaný viewport-wide horizontal scroll,
- žádné oříznuté focus ringy, tooltipy nebo popupy,
- data začínají nad přehybem tam, kde to informační hierarchie dovolí,
- tabulky používají lokální scroll jen když skutečně potřebují více sloupců,
- Clients vykreslí prvních 30 karet a Load more přidává 30 bez změny práce filtrů nad plnou sadou,
- MutationObserver a motion listener zůstávají delegované a dávkované.

## Pracovní dráhy: maximálně tři subagenti

### Dráha A - datové plochy, tabulky a panely

Vlastnictví: `preview/neu.css`, `preview/tabulka.css`, `preview/crm-console.css`, `preview/neu-nasucho.js`.

Úkoly:

1. Inventarizovat všechny skutečné table/list/panel owners a transparentní layout wrappers.
2. Přidat regresní test, který selže, pokud tabulka v obou skinech splývá s groundem nebo jí chybí jedna hrana, radius, separator či uzavřený poslední řádek.
3. Sjednotit neprůhlednou instrument face a vnější perimeter bez plošného card slopu.
4. Zachovat donut no-box kontrakt a vyloučit chart hosty.
5. Ověřit Cash, Clients, Client detail, Proposals, Promises, Deadlines, Automation a Library v povinných viewports.

### Dráha B - interakce, motion, ikony a Command

Vlastnictví: `preview/motion.js`, `preview/motion-nasucho.js`, `preview/ikony.js`, `preview/ikony-nasucho.js`, `preview/povel.css`, `preview/premium.css`.

Úkoly:

1. Dokončit pointer lifecycle hover/press/drag-out/release/cancel bez zbytkového inline transformu.
2. Inventarizovat glyph-only controls a pokrýt je lokálními SVG ikonami v appce i galerii.
3. Ověřit Command search selection, klávesu, selected result a focus v obou skinech.
4. Ověřit reduced motion, keyboard a touch; nepřidávat dekorativní animace.
5. Měřit výkon dynamických renderů a zabránit opakovanému plnému DOM scanu.

### Dráha C - celoplošný audit obrazovek a produktová soudržnost

Vlastnictví: `preview/screens/`, `preview/moduly/` a případné cílené screen CSS mimo soubory dráhy A/B. Sdílené soubory smí pouze nahlásit vlastníkovi.

Úkoly:

1. Projít všech 42 inventarizovaných surfaces v obou skinech a čtyřech viewports.
2. Najít clipping, přetečení, prázdné mezery, dvojité rámy, nesprávnou hierarchii, nečitelný stav a nefunkční ovládání.
3. Opravit jen screen-specific markup/layout problémy, neobcházet systém lokálními hacky.
4. Ověřit shell, launcher, branding, Clients batching a klíčové flows.
5. Dodat seznam screenshotů před/po, konzolových chyb a zbylých rizik.

## Integrační postup

1. Zmrazit rozsah a zaznamenat výchozí git stav.
2. Spustit Graphify `reflect --if-stale`; pro architekturu použít query/explain a poté číst konkrétní zdroje.
3. Vytvořit tento plán a soupis acceptance criteria.
4. Spustit tři dráhy s výhradním vlastnictvím souborů. Subagenti necommitují a nepushují.
5. Každá změna chování projde RED -> GREEN regresí.
6. Integrátor přečte všechny diffy, vyřeší žádosti mezi drahami a odstraní konfliktní lokální výjimky.
7. Sestavit aplikaci pouze `python3 preview/build.py`.
8. Spustit úzké regrese a poté celý release matrix.
9. Udělat screenshot audit 360 kombinací a cílené hover/press/Command interakce.
10. Nechat výsledný diff zkontrolovat nezávislým reviewerem; blocking findings opravit a znovu ověřit.
11. Spustit `git diff --check`, Graphify update a uložit hodnotná rozhodnutí.
12. Ověřit `main == origin/main`, nastavit autora Dawe583, commitnout nový commit a pushnout na `origin/main`.
13. Po pushi načíst vzdálený SHA a ověřit čistý pracovní strom.

## Release matrix

### Build a syntax

- `python3 preview/build.py`
- `node --check` pro každý změněný JS
- `git diff --check`

### Cílené vizuální a interakční regrese

- `preview/grafy-test.js`
- `preview/neu-nasucho.js`
- `preview/motion-nasucho.js`
- `preview/ikony-nasucho.js`
- `preview/premium-nasucho.js`
- `preview/soucastky-test.js`
- `preview/vzhled-test.js`
- `preview/skeu-test.js`
- cílený donut before/hover light/dark
- cílený table face/perimeter contrast light/dark
- cílený Command selection light/dark

### Plné brány

- `preview/check.js`
- `preview/shoda.js --prisne`
- `preview/projdi.js`
- `preview/stul.js`
- `preview/pretek.js`
- `preview/mezery.js`
- `preview/kompozice.js`
- `preview/elevace.js`
- `hunter/nasucho.js`
- `tym/nasucho.js`
- `seo/nasucho.js`
- `ios/Papayai/nasucho.py`
- `ios/Papayai/store.py`

### Vizuální QA

- 42 surfaces x 4 viewporty x 2 skiny plus overlay/interaction stavy.
- Nula capture errors, nula inaccessible surfaces, nula console errors.
- Ruční vision review klíčových contact sheets pro table blending, card slop, donut no-box, hierarchy, clipping a touch targets.

## Acceptance criteria

Vlna je hotová pouze pokud:

1. Všechny viditelné tabulky a datové seznamy jsou jasně oddělené od groundu v light i dark skinu neprůhlednou instrument face, kompletním obvodem a čitelnými separators.
2. Žádná tabulka nemá dvojitý rám ani samostatně orámovaný nadpis nad volným obsahem.
3. Donut nemá vlastní box a při hoveru nezmizí žádná datová vrstva ani středová hodnota.
4. Každé skutečné tlačítko působí hmatatelně v rámci své úrovně; quiet není stejně silné jako primary.
5. Command K selection není v light skinu černý blok.
6. Hover, press, focus a selected stavy mají správný tvar, neřežou obsah a nezanechávají inline transform.
7. Glyph-only controls používají lokální SVG nebo čistou CSS geometrii; licence je v repozitáři.
8. Launcher, Voice capture, branding, Clients batching a Supabase-only data kontrakt nejsou regresí změněné.
9. Povinných 360 screenshotů má 0 chyb a release matrix skončí bez nové regrese.
10. Nezávislé review nemá security concern ani logic error.
11. Výsledný commit je nový potomek aktuálního `main`, je pushnutý na `origin/main` a lokální/vzdálený SHA se shodují.

## Anti-slop brána

Před commitem se výsledek hodnotí podle deseti signálů z design auditu. Cílové skóre je `0/10` pro compositional tells a nejvýš `1/10` celkem. Automaticky blokují:

- feature-tile grid stejně silných karet,
- nezasloužený blur,
- dekorativní box kolem grafu,
- monumentální číslo bez rozhodovací hodnoty,
- rounded rectangle použitý jako náhrada hierarchie,
- Monitor/Operate obrazovka přestavěná na marketingový hero.

## Stav při založení plánu

Předchozí rozpracovaný upgrade už obsahuje opravu donutu, Command selection, leaf panel frames, tactile controls, motion lifecycle a lokální SVG runtime. Tento plán jej nepovažuje za hotový: musí projít novým systematickým auditem tabulek, celým matrixem po posledních změnách a nezávislým review před commitem.
