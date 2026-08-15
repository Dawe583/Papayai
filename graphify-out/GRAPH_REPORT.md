# Graph Report - dsakapp  (2026-08-15)

## Corpus Check
- Large corpus: 141 files · ~532,398 words. Semantic extraction will be expensive (many Claude tokens). Consider running on a subfolder.

## Summary
- 2189 nodes · 4560 edges · 103 communities (101 shown, 2 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 237 edges (avg confidence: 0.52)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Jádro appky a router
- Modul Obchod
- Modul Systém
- Pohyb a gesta
- Modul Čas
- Modul Zápis a Inbox
- Lovec: zdroje dat
- Datová vrstva: úložiště
- Modul GitHub
- Lovec: běh nasucho
- iOS: typografie
- Modul Peníze
- Lovec: brief
- Modul Scénáře
- Lovec: psaní návrhů
- Lovec: ověření schématu
- Lovec: mozek (LLM)
- Knihovna Lenis (scroll)
- Modul Report
- Modul Radar
- Lovec: vzorky odpovědí
- Modul Úkony
- Tým: schéma reportu
- Tým: běh nasucho
- iOS: medailon
- Výpočty nad zakázkami
- Modul Board
- Projití appky (Playwright)
- GitHub API klient
- Build galerie náhledů
- Modul Výhled (runway)
- Modul Revize
- iOS: skin a povrchy
- Lovec: recenze a Naive
- Datum, fáze a nálezy
- iOS: hloubka a stíny
- Modul Outreach
- Lovec: posudek
- Tým: sběr z GitHubu
- Tým: schéma metrik
- Modul Termíny
- Lovec: sběr zdrojů
- Výpočty peněz a pipeline
- QR platba (SPD)
- Šablony oslovení
- iOS: dok
- Modul Připojení
- Tým: společné a zápis
- Tým: vzorky odpovědí
- Lovec: mapa modelů
- Tým: ověření reportu
- iOS: tokeny a pohyb
- Lidé a zakládání záznamů
- Tým: schéma repa a týdnů
- Filtr a časové součty
- Tým: skládání reportu
- Lovec: schéma návrhu
- Kontrola kontrastu
- iOS: linky
- iOS: pomocné pohledy
- Vývojový server
- Generátor ikon
- Lovec: pole nálezu
- Lovec: hlavička schématu
- Zvuk a haptika
- Lovec: seznam nálezů
- Tým: stav sběru
- Tým: GitHub klient
- iOS: úrovně textu
- Lovec: pole do
- Lovec: pole id
- Lovec: pole zdroj
- Lovec: pole url
- Hledání v zakázkách
- Tým: kořen schématu
- Tým: pole issues
- Lovec: pole částka
- Lovec: pole nadpis
- Lovec: pole věta
- Tým: pole commitů
- Tým: pole dnů práce
- Tým: pole zavřených issues
- Tým: pole lidí
- Tým: pole přidáno
- Tým: pole sloučených PR
- Tým: pole zavřených PR
- Tým: pole revizí
- Tým: pole souborů
- Tým: pole ubráno
- Nasazení na Vercel
- Tým: pole gh
- Tým: pole id
- Tým: pole kdo
- Tým: pole kdy
- Tým: pole nadpis
- Tým: pole od
- Tým: pole repo
- Tým: pole revize
- Tým: pole sloučené
- Tým: pole url
- Tým: pole větev
- Service worker (offline)
- iOS: manifest balíčku

## God Nodes (most connected - your core abstractions)
1. `dnes()` - 42 edges
2. `main()` - 32 edges
3. `required` - 32 edges
4. `zDne()` - 26 edges
5. `zmen()` - 26 edges
6. `jdi()` - 21 edges
7. `den()` - 20 edges
8. `sber()` - 20 edges
9. `main()` - 18 edges
10. `EtalonShadow` - 17 edges

## Surprising Connections (you probably didn't know these)
- `pryc()` --indirect_call--> `prvek()`  [INFERRED]
  preview/pohyb.js → lovec/zdroje/rss.js
- `stahni()` --indirect_call--> `dnes()`  [INFERRED]
  lovec/nasucho.js → preview/data.js
- `dotaz()` --indirect_call--> `hlavicky()`  [INFERRED]
  tym/github.js → lovec/zdroje/naive.js
- `stahni()` --indirect_call--> `dnes()`  [INFERRED]
  tym/nasucho.js → preview/data.js
- `.body` --calls--> `EtalonShadow`  [INFERRED]
  ios/EtalonUI/Sources/EtalonUI/Medallion.swift → ios/EtalonUI/Sources/EtalonUI/Depth.swift

## Import Cycles
- None detected.

## Communities (103 total, 2 thin omitted)

### Community 0 - "Jádro appky a router"
Cohesion: 0.05
Nodes (87): aktualni(), arg(), bokPata(), bokPolozky(), bokZastavka(), cukni(), dialog(), dilek() (+79 more)

### Community 1 - "Modul Obchod"
Cohesion: 0.06
Nodes (77): A(), argument(), cislo(), dalsiKrok(), dnuOd(), dnuTicha(), dojedNaMisto(), dopisKontakt() (+69 more)

### Community 2 - "Modul Systém"
Cohesion: 0.09
Nodes (59): A(), ceka(), ceskyDen(), cisloZPole(), ctiCeskyDen(), datumSRokem(), doPole(), esc() (+51 more)

### Community 3 - "Pohyb a gesta"
Cohesion: 0.07
Nodes (54): bezPohybu(), bezPrechodu(), chyba(), chytStisk(), cislo(), dojed(), snimek(), doskok() (+46 more)

### Community 4 - "Modul Čas"
Cohesion: 0.08
Nodes (43): A(), argument(), cilZapisu(), cislo(), esc(), formularHodin(), hintKlienta(), kusy() (+35 more)

### Community 5 - "Modul Zápis a Inbox"
Cohesion: 0.09
Nodes (51): A(), cerstvaNahravka(), esc(), jdePrepis(), kamPatri(), kodNalezu(), kodPrikazu(), kresliFiltr() (+43 more)

### Community 6 - "Lovec: zdroje dat"
Cohesion: 0.07
Nodes (49): bezPomlcek(), bezZnacek(), cislo(), { DATA, den, denZApi }, datumVTextu(), denZTextu(), fs, median() (+41 more)

### Community 7 - "Datová vrstva: úložiště"
Cohesion: 0.08
Nodes (43): bezRozpadu(), cenikOd(), ctiIDB(), db(), doLocalStorage(), export_(), firmaZNalezu(), githubSmaz() (+35 more)

### Community 8 - "Modul GitHub"
Cohesion: 0.10
Nodes (44): A(), aktivnich(), esc(), hlavaPolozky(), jmeno(), kresliFronty(), kresliGraf(), kresliHero() (+36 more)

### Community 9 - "Lovec: běh nasucho"
Cohesion: 0.05
Nodes (50): brief, BRIEF_NIKDY, BRIEF_POCTIVY, BRIEF_UTOK, cesky(), CIL, detiProcesu, FEEDY_VZORKU (+42 more)

### Community 10 - "iOS: typografie"
Cohesion: 0.09
Nodes (17): Font, EtalonEngraved, EtalonFonts, EtalonHeroStyle, EtalonInkTone, EtalonLabelStyle, EtalonNumStyle, EtalonSlotNameStyle (+9 more)

### Community 11 - "Modul Peníze"
Cohesion: 0.09
Nodes (45): A(), bezDiakritiky(), castkaZ(), den(), hlavniCastka(), hlavniCislo(), hlavniUkon(), importFakturoid() (+37 more)

### Community 12 - "Lovec: brief"
Cohesion: 0.08
Nodes (46): briefuj(), chybyVety(), CIL, CIZI_TEXT, { DATA, SOUBORY, nacti, uloz, spi, konec }, doPromptu(), faktaProNalez(), jeVKlici() (+38 more)

### Community 13 - "Modul Scénáře"
Cohesion: 0.11
Nodes (43): A(), doNoveZakazky(), dopadVeta(), dotcitelni(), esc(), indexVolby(), klavesa(), kresli() (+35 more)

### Community 14 - "Lovec: psaní návrhů"
Cohesion: 0.06
Nodes (40): brief, chybyNavrhu(), CIL, { DATA, SOUBORY, nacti, uloz, spi, konec, konecCekam }, doPromptu(), fs, KANALY, mozek (+32 more)

### Community 15 - "Lovec: ověření schématu"
Cohesion: 0.08
Nodes (39): bezPozdravu(), KANALY, KANALY_PRO_PRIJEMCE, path, podleSchematu(), POZDRAVY, pravidla(), prvniVetaKVeci() (+31 more)

### Community 16 - "Lovec: mozek (LLM)"
Cohesion: 0.09
Nodes (40): BEZ_KLICE, CEKA_SE, cekaSe(), cestaOdpovedi(), cestaOtazky(), crypto, fs, jenCesta() (+32 more)

### Community 17 - "Knihovna Lenis (scroll)"
Cohesion: 0.08
Nodes (26): advance(), checkOverflow(), cleanUpClassName(), constructor(), destroy(), emit(), i(), internalStart() (+18 more)

### Community 18 - "Modul Report"
Cohesion: 0.10
Nodes (35): A(), cvakni(), denRok(), doSchranky(), jmenoUctu(), kresliOkno(), kusy(), nedosazene() (+27 more)

### Community 19 - "Modul Radar"
Cohesion: 0.10
Nodes (34): A(), cisla(), cislo(), detail(), dnuDoLhuty(), domena(), esc(), hleda() (+26 more)

### Community 20 - "Lovec: vzorky odpovědí"
Cohesion: 0.09
Nodes (29): DOBRY_TVAR, FAKTA_DOBRA, FAKTA_SPATNA, idZeZpravy(), KANDIDATI, kritikaPrepis(), nadpisNalezu(), NALEZY (+21 more)

### Community 21 - "Modul Úkony"
Cohesion: 0.12
Nodes (29): A(), cekaVInboxu(), esc(), formularHodin(), uloz(), kamHodiny(), kdoDoReportu(), kusy() (+21 more)

### Community 22 - "Tým: schéma reportu"
Cohesion: 0.07
Nodes (32): commitu, dnu, dnuPrace, gh, issues, issuesZavrenych, kdo, kdy (+24 more)

### Community 23 - "Tým: běh nasucho"
Cohesion: 0.10
Nodes (31): CIL, clovek(), clovekNavic(), fs, { klient }, { KOREN, DATA, SOUBORY, nacti, uloz, den, posun, zDne, denZUtc }, main(), nasuchoKlient() (+23 more)

### Community 24 - "iOS: medailon"
Cohesion: 0.13
Nodes (23): .body, EtalonKnurledRing, .body, EtalonLogo, EtalonMedallion, .body, EtalonMedallionBody, .body (+15 more)

### Community 25 - "Výpočty nad zakázkami"
Cohesion: 0.19
Nodes (31): datum(), dnu(), hodiny(), hotoveZakazky(), jmenoKlienta(), kc(), kdyOdFaze(), median() (+23 more)

### Community 26 - "Modul Board"
Cohesion: 0.13
Nodes (25): A(), bunka(), dlouheJmeno(), doutnavka(), esc(), hlava(), jmenoSloupce(), kamPatri() (+17 more)

### Community 27 - "Projití appky (Playwright)"
Cohesion: 0.10
Nodes (23): { chromium }, fs, githubNadDaty(), http, malyServer(), NARADI, nasadZkusebni(), odkliz() (+15 more)

### Community 28 - "GitHub API klient"
Cohesion: 0.17
Nodes (28): chyba(), cislo(), commityPoDnech(), stranka(), den(), dnesText(), dotaz(), dvaMista() (+20 more)

### Community 29 - "Build galerie náhledů"
Cohesion: 0.13
Nodes (26): bez_ukazky(), dock(), main(), moduly_z_dat(), moduly_z_fragmentu(), nacti(), propoj(), psane_sloty() (+18 more)

### Community 30 - "Modul Výhled (runway)"
Cohesion: 0.17
Nodes (24): cislo(), datumDne(), esc(), kamVede(), kc(), kresliDiru(), kresliPipeline(), kresliRunway() (+16 more)

### Community 31 - "Modul Revize"
Cohesion: 0.15
Nodes (22): A(), cislaNalezu(), cislo(), detail(), esc(), jmenoCile(), kc(), kusy() (+14 more)

### Community 32 - "iOS: skin a povrchy"
Cohesion: 0.11
Nodes (20): ColorScheme, EnvironmentKey, EtalonInnerShadow, .body, EnvironmentValues, .etalonSkin, EtalonSkin, .panelGradient (+12 more)

### Community 33 - "Lovec: recenze a Naive"
Cohesion: 0.11
Nodes (19): dotaz(), hlavicky(), nactiSpecifikaci(), najdiCestu(), zavolej(), copropadlo(), KATEGORIE, kategorieTextu() (+11 more)

### Community 34 - "Datum, fáze a nálezy"
Cohesion: 0.16
Nodes (23): den(), dnes(), dnesek(), fakturuj(), hori(), minutyTydne(), nazvyStavu(), obdobi() (+15 more)

### Community 35 - "iOS: hloubka a stíny"
Cohesion: 0.14
Nodes (17): CaseIterable, Equatable, EtalonDepth, .dark, e1, e2, e3, e4 (+9 more)

### Community 36 - "Modul Outreach"
Cohesion: 0.13
Nodes (16): A(), cvakni(), doSchranky(), esc(), kandidati(), nalezPodle(), nalezy(), nouzovka() (+8 more)

### Community 37 - "Lovec: posudek"
Cohesion: 0.14
Nodes (22): jeCekani(), cislo(), CIZI_TEXT, doPromptu(), main(), mozek, normalizuj(), O_DAVIDOVI (+14 more)

### Community 38 - "Tým: sběr z GitHubu"
Cohesion: 0.22
Nodes (22): repoJmeno(), cisloPolozky(), commity(), denZUnixu(), fs, issuesOtevrene(), issuesZavrene(), jedenRepozitar() (+14 more)

### Community 39 - "Tým: schéma metrik"
Cohesion: 0.09
Nodes (23): description, maximum, minimum, type, description, maxItems, type, description (+15 more)

### Community 40 - "Modul Termíny"
Cohesion: 0.20
Nodes (19): A(), bezTecky(), datumRok(), esc(), kusy(), lhuta(), novySlib(), otevri() (+11 more)

### Community 41 - "Lovec: sběr zdrojů"
Cohesion: 0.14
Nodes (19): bezOsobnich(), hlidac, res, rss, sber(), smlouvy, { SOUBORY, uloz, den, posun, spi, konec }, { stahni, pametNaDisku, orizni } (+11 more)

### Community 42 - "Výpočty peněz a pipeline"
Cohesion: 0.14
Nodes (19): dobaDoZaplaceni(), dotceniZdrazenim(), kFakturaci(), konverze(), nevyfakturovaneMinuty(), ocekavanaPlatba(), odKdyScenare(), odtok() (+11 more)

### Community 43 - "QR platba (SPD)"
Cohesion: 0.21
Nodes (18): bajty(), datoveKodovani(), funkcni(), generator(), korekce(), kostra(), kresli(), mrizka() (+10 more)

### Community 44 - "Šablony oslovení"
Cohesion: 0.22
Nodes (19): duvod(), email(), formular(), kanaly(), kopie(), linkedin(), navrh(), navrhy() (+11 more)

### Community 45 - "iOS: dok"
Cohesion: 0.20
Nodes (14): Binding, Identifiable, EtalonDock, .slots, EtalonDockItem, EtalonDockMetrics, EtalonDockSlot, .body (+6 more)

### Community 46 - "Modul Připojení"
Cohesion: 0.28
Nodes (18): A(), aktivnichDnu(), chyba(), esc(), G(), importuj(), kresli(), kusy() (+10 more)

### Community 47 - "Tým: společné a zápis"
Cohesion: 0.16
Nodes (17): main(), DATA, den(), fs, konec(), KOREN, path, SOUBORY (+9 more)

### Community 48 - "Tým: vzorky odpovědí"
Cohesion: 0.18
Nodes (15): posun(), cas(), commit(), druheCommity(), druheStatistiky(), issues(), issuesZavrene(), PODROBNOSTI (+7 more)

### Community 49 - "Lovec: mapa modelů"
Cohesion: 0.22
Nodes (17): main(), { MODEL: MODEL_BRIEF }, { MODEL: MODEL_PISAR }, { MODEL_TRIDENI, MODEL_POSUDEK }, nepouzite(), { poskytovatel, prelozModel, mapaModelu }, potize(), role() (+9 more)

### Community 50 - "Tým: ověření reportu"
Cohesion: 0.21
Nodes (17): cisloZNadpisu(), jedinecne(), main(), over(), overSoubor(), path, podleSchematu(), pravidla() (+9 more)

### Community 51 - "iOS: tokeny a pohyb"
Cohesion: 0.14
Nodes (12): Animation, ButtonStyle, EtalonDockSlotButtonStyle, Configuration, EtalonGrain, EtalonMotion, EtalonRadius, EtalonSpace (+4 more)

### Community 52 - "Lidé a zakládání záznamů"
Cohesion: 0.18
Nodes (17): clovek(), clovekPodleGh(), ja(), jmenoCloveka(), jsouCizi(), lide(), lideProZapis(), nastavGh() (+9 more)

### Community 53 - "Tým: schéma repa a týdnů"
Cohesion: 0.21
Nodes (17): items, additionalProperties, properties, type, items, items, repa, tydny (+9 more)

### Community 54 - "Filtr a časové součty"
Cohesion: 0.17
Nodes (16): datumKratce(), filtr(), historieFazi(), minuty(), minutyDne(), minutyMesice(), minutyPlacene(), moje() (+8 more)

### Community 55 - "Tým: skládání reportu"
Cohesion: 0.23
Nodes (14): cislo(), hlaskaOPravu(), nadpisIssue(), nadpisPr(), odkaz(), sber(), slozIssues(), slozLidi() (+6 more)

### Community 56 - "Lovec: schéma návrhu"
Cohesion: 0.17
Nodes (12): additionalProperties, description, properties, required, type, formular, linkedin, navrhy (+4 more)

### Community 57 - "Kontrola kontrastu"
Cohesion: 0.17
Nodes (6): { chromium }, path, PODKLADY, root, VYJIMKY, zlib

### Community 58 - "iOS: linky"
Cohesion: 0.27
Nodes (6): EtalonRule, .body, EtalonVerticalRule, .body, CGFloat, View

### Community 59 - "iOS: pomocné pohledy"
Cohesion: 0.22
Nodes (6): Content, .body, EtalonLogoPlaceholder, .body, Configuration, View

### Community 60 - "Vývojový server"
Cohesion: 0.22
Nodes (8): body, { chromium }, css, fs, html, name, path, root

### Community 61 - "Generátor ikon"
Cohesion: 0.22
Nodes (7): { chromium }, css, fs, IKONY, out, path, root

### Community 62 - "Lovec: pole nálezu"
Cohesion: 0.25
Nodes (8): required, id, nadpis, url, castka, do, veta, zdroj

### Community 63 - "Lovec: hlavička schématu"
Cohesion: 0.25
Nodes (8): properties, verze, vzniklo, const, description, description, pattern, type

### Community 64 - "Zvuk a haptika"
Cohesion: 0.39
Nodes (4): cvak(), kontext(), nastavZvuk(), probud()

### Community 65 - "Lovec: seznam nálezů"
Cohesion: 0.29
Nodes (7): additionalProperties, type, description, items, maxItems, type, nalezy

### Community 66 - "Tým: stav sběru"
Cohesion: 0.29
Nodes (7): bezStatistiky, chybi, ok, stav, description, enum, type

### Community 67 - "Tým: GitHub klient"
Cohesion: 0.38
Nodes (5): klient(), dotaz(), strankuj(), { spi }, spi()

### Community 68 - "iOS: úrovně textu"
Cohesion: 0.33
Nodes (5): Level, dim, full, muted, Sendable

### Community 69 - "Lovec: pole do"
Cohesion: 0.33
Nodes (6): description, pattern, type, do, null, string

### Community 70 - "Lovec: pole id"
Cohesion: 0.33
Nodes (6): description, maxLength, minLength, pattern, type, id

### Community 71 - "Lovec: pole zdroj"
Cohesion: 0.33
Nodes (6): properties, zdroj, description, enum, type, Hlídač státu

### Community 72 - "Lovec: pole url"
Cohesion: 0.33
Nodes (6): url, description, maxLength, minLength, pattern, type

### Community 73 - "Hledání v zakázkách"
Cohesion: 0.33
Nodes (5): cislo(), hledej(), popisZakazky(), pred(), predDny()

### Community 74 - "Tým: kořen schématu"
Cohesion: 0.33
Nodes (5): additionalProperties, description, $schema, title, type

### Community 75 - "Tým: pole issues"
Cohesion: 0.33
Nodes (6): description, maximum, maxItems, minimum, type, issues

### Community 76 - "Lovec: pole částka"
Cohesion: 0.40
Nodes (5): description, maximum, minimum, type, castka

### Community 77 - "Lovec: pole nadpis"
Cohesion: 0.40
Nodes (5): description, maxLength, minLength, type, nadpis

### Community 78 - "Lovec: pole věta"
Cohesion: 0.40
Nodes (5): veta, description, maxLength, minLength, type

### Community 79 - "Tým: pole commitů"
Cohesion: 0.40
Nodes (5): description, maximum, minimum, type, commitu

### Community 80 - "Tým: pole dnů práce"
Cohesion: 0.40
Nodes (5): description, maximum, minimum, type, dnuPrace

### Community 81 - "Tým: pole zavřených issues"
Cohesion: 0.40
Nodes (5): description, maximum, minimum, type, issuesZavrenych

### Community 82 - "Tým: pole lidí"
Cohesion: 0.40
Nodes (5): description, maximum, minimum, type, lidi

### Community 83 - "Tým: pole přidáno"
Cohesion: 0.40
Nodes (5): description, maximum, minimum, type, pridano

### Community 84 - "Tým: pole sloučených PR"
Cohesion: 0.40
Nodes (5): prSloucenych, description, maximum, minimum, type

### Community 85 - "Tým: pole zavřených PR"
Cohesion: 0.40
Nodes (5): prZavrenych, description, maximum, minimum, type

### Community 86 - "Tým: pole revizí"
Cohesion: 0.40
Nodes (5): revizi, description, maximum, minimum, type

### Community 87 - "Tým: pole souborů"
Cohesion: 0.40
Nodes (5): souboru, description, maximum, minimum, type

### Community 88 - "Tým: pole ubráno"
Cohesion: 0.40
Nodes (5): ubrano, description, maximum, minimum, type

### Community 89 - "Nasazení na Vercel"
Cohesion: 0.40
Nodes (4): cleanUrls, headers, $schema, trailingSlash

### Community 90 - "Tým: pole gh"
Cohesion: 0.50
Nodes (4): description, pattern, type, gh

### Community 91 - "Tým: pole id"
Cohesion: 0.50
Nodes (4): description, pattern, type, id

### Community 92 - "Tým: pole kdo"
Cohesion: 0.50
Nodes (4): description, pattern, type, kdo

### Community 93 - "Tým: pole kdy"
Cohesion: 0.50
Nodes (4): description, pattern, type, kdy

### Community 94 - "Tým: pole nadpis"
Cohesion: 0.50
Nodes (4): description, pattern, type, nadpis

### Community 95 - "Tým: pole od"
Cohesion: 0.50
Nodes (4): description, pattern, type, od

### Community 96 - "Tým: pole repo"
Cohesion: 0.50
Nodes (4): repo, description, pattern, type

### Community 97 - "Tým: pole revize"
Cohesion: 0.50
Nodes (4): revize, description, pattern, type

### Community 98 - "Tým: pole sloučené"
Cohesion: 0.50
Nodes (4): sloucene, description, maxItems, type

### Community 99 - "Tým: pole url"
Cohesion: 0.50
Nodes (4): url, description, pattern, type

### Community 100 - "Tým: pole větev"
Cohesion: 0.50
Nodes (4): vetev, description, pattern, type

## Knowledge Gaps
- **416 isolated node(s):** `PackageDescription`, `.radius`, `e1`, `e2`, `e3` (+411 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `dnes()` connect `Datum, fáze a nálezy` to `Datová vrstva: úložiště`, `Lovec: běh nasucho`, `Výpočty peněz a pipeline`, `Lidé a zakládání záznamů`, `Filtr a časové součty`, `Tým: běh nasucho`, `Výpočty nad zakázkami`?**
  _High betweenness centrality (0.157) - this node is a cross-community bridge._
- **Why does `stahni()` connect `Lovec: běh nasucho` to `Datum, fáze a nálezy`?**
  _High betweenness centrality (0.131) - this node is a cross-community bridge._
- **Why does `stahni()` connect `Tým: běh nasucho` to `Datum, fáze a nálezy`?**
  _High betweenness centrality (0.091) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `dnes()` (e.g. with `stahni()` and `stahni()`) actually correct?**
  _`dnes()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `PackageDescription`, `.radius`, `e1` to the rest of the system?**
  _416 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Jádro appky a router` be split into smaller, more focused modules?**
  _Cohesion score 0.05195968645016797 - nodes in this community are weakly interconnected._
- **Should `Modul Obchod` be split into smaller, more focused modules?**
  _Cohesion score 0.060240963855421686 - nodes in this community are weakly interconnected._