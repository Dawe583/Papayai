# Graph Report - dsakapp  (2026-08-16)

## Corpus Check
- 98 files · ~315,337 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 2808 nodes · 5477 edges · 163 communities (154 shown, 9 thin omitted)
- Extraction: 92% EXTRACTED · 8% INFERRED · 0% AMBIGUOUS · INFERRED: 440 edges (avg confidence: 0.67)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `73f89406`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- app.js
- 40-obchod.js
- 50-system.js
- pohyb.js
- Typography.swift
- 10-cas.js
- smlouvy.js
- 30-zapis.js
- lovec/nasucho.js
- Seznam zakázek (modul Jobs)
- mozek.js
- 72-github.js
- 20-penize.js
- brief.js
- 85-scenarios.js
- lenis.min.js
- 75-report.js
- data.js
- 90-radar.js
- lovec/vzorek/odpovedi.js
- lovec/overit.js
- 78-ukony.js
- required
- tym/nasucho.js
- 70-board.js
- projdi.js
- dnes
- zDne
- gh.js
- properties
- psani.js
- lovec/sber.js
- build.py
- kc
- 60-vyhled.js
- 80-revize.js
- EtalonShadow
- mapa.js
- recenze.js
- 95-outreach.js
- EtalonSkin
- volej
- tym/sber.js
- EtalonDock
- 70-terminy.js
- Mezera na trhu je úzká
- rozdelovnik
- CGFloat
- Modul Výhled
- View
- qr.js
- sablony.js
- Lovec, agent A
- Smlouva modulu Revize
- 73-pripojeni.js
- tym/spolecne.js
- tym/vzorek/odpovedi.js
- posud.js
- tym/overit.js
- properties
- Etapa 5: nativní iOS
- Tokens.swift
- Mapa dvanácti modulů
- pisar.js
- sber
- tym.json, tvar souboru klíč po klíči
- Lenis, plynulé rolování na PC
- Agent Lovec
- Paušál u zakázek ve fázi péče
- Agent A, Lovec
- Pole kdo, majitel u záznamů
- lovec/mozek.js, jediné dveře k modelu
- Obrazovka Settings
- Promises (Sliby)
- Radar (nálezy Lovce)
- Swift Package EtalonUI
- dev.js
- Průzkum: trh a konkurence
- tym.json
- EtalonRule
- Práce brief (jediná s nástroji)
- Fakturoid
- navrhy
- mozek.js, jediné dveře k modelu
- Značka Etalonu (vektor SVG)
- Runway (Výhled)
- Medailon
- Jeden zdroj světla pod 145 stupni
- Design a pohyb: víc než text
- kFakturaci
- castka
- Doktrína vzduchu
- QuantX Brandmark (split leaf/shield glyph)
- Neevidovaný čas (43 200 Kč ročně)
- tym/schema.json
- Značky jistoty (ověřeno, pravděpodobné, odhad)
- lovec/schema.json
- icons.js
- Připojení k GitHubu
- Actions (Úkony)
- Data jen v telefonu (IndexedDB)
- QuantX
- Varianta 2: produkt na prodej
- required
- properties
- zvuk.js
- Offline first, data zůstávají moje
- items
- GitHub (snímek činnosti)
- stav
- github.js
- zdroj
- Oprava sw.js pro nalezy.json
- Pět zámků proti vstřikování promptu
- properties
- id
- url
- Tři brány: build.py, check.js, projdi.js
- Proposals (Nabídky)
- issues
- nadpis
- veta
- commitu
- dnuPrace
- issuesZavrenych
- lidi
- pridano
- prSloucenych
- prZavrenych
- revizi
- souboru
- ubrano
- vercel.json
- Cash (pokladna)
- gh
- id
- kdo
- kdy
- nadpis
- od
- repo
- revize
- lide
- url
- vetev
- Skeuomorfismus v čisté černobílé
- D. Registr smluv jako cílový seznam
- Capture (zápis gestem)
- Dubsado
- EARLY (dříve Timeular)
- Indy
- SuperFaktura
- Pozdě zaslaná faktura vědomě nulovaná
- Package.swift
- Zvuk a haptika
- Etapa 3: zápis
- Etapa 4: obchod
- CloudKit, privátní databáze
- Ekonomika stavby nevychází
- 09 Mozek
- Mění se jen to, co je vidět
- 05-graf.js
- Radar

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
- `volej()` --references--> `volej()`  [INFERRED]
  lovec/mozek.js → docs/13-prime-agent.md
- `kFakturaci()` --references--> `kFakturaci()`  [INFERRED]
  preview/data.js → docs/08-cim-nahradit-cas.md
- `rozpracovano()` --references--> `rozpracovano()`  [INFERRED]
  preview/data.js → docs/08-cim-nahradit-cas.md
- `predpoved()` --references--> `predpoved()`  [INFERRED]
  preview/data.js → docs/08-cim-nahradit-cas.md
- `hori()` --references--> `hori(), tři důvody k zazvonění`  [INFERRED]
  preview/data.js → docs/10-smlouva-revize.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Doktrína vzdušnosti jako jeden systém pravidel** — docs_03_design_vzduch, docs_03_design_test_vystoupeni, docs_03_design_rytmus_mezer, docs_03_design_rozpocet_plochy, docs_03_design_prazdno_je_stav [EXTRACTED 1.00]
- **Doporučené jádro místo modulu Čas** — docs_08_cim_nahradit_cas_terminovnik_povinnosti, docs_08_cim_nahradit_cas_oprava_predpovedi, docs_08_cim_nahradit_cas_modul_vyhled, docs_08_cim_nahradit_cas_stredni_cesta, docs_08_cim_nahradit_cas_zrychleni_startu [EXTRACTED 1.00]
- **Etapy vývoje QuantX, každá s vlastní zkouškou** — docs_07_dodelani_etapa_1_cas, docs_07_dodelani_etapa_2_penize, docs_07_dodelani_etapa_3_zapis, docs_07_dodelani_etapa_4_obchod, docs_07_dodelani_etapa_5_nativni_ios, docs_07_dodelani_etapa_6_zbytek_modulu [EXTRACTED 1.00]
- **Doktrína jediného vystouplého předmětu** — preview_screens_18_klient_karta_klienta, preview_screens_22_data_data_a_zaloha, preview_screens_27_outreach_appka_neodesila, preview_screens_28_scenarios_paky, preview_screens_30_report_papir, preview_screens_33_pripojeni_pripojeni [EXTRACTED 1.00]
- **Řetěz Lovce: šest prací, šest oprávnění** — _github_workflows_lovec_volba, _github_workflows_lovec_sber, _github_workflows_lovec_posud, _github_workflows_lovec_brief, _github_workflows_lovec_pisar, _github_workflows_lovec_zapis, lovec_readme_delba_opravneni [EXTRACTED 1.00]
- **Moduly MVP (fáze 1)** — docs_02_moduly_panel, docs_02_moduly_zakazky, docs_02_moduly_stopky, docs_02_moduly_kasa, docs_02_moduly_diktafon, docs_04_plan_faze_1 [EXTRACTED 1.00]
- **Vrstvená obrana proti vstřikování promptu** — docs_09_agent_obrana_proti_vstrikovani, docs_13_prime_agent_pravidlo_no_tools, docs_13_prime_agent_vyjimka_briefing, docs_13_prime_agent_podleschematu, docs_13_prime_agent_sber_js, docs_15_rozdelovnik_reporty_github_tym_yml [EXTRACTED 1.00]
- **Prázdné stavy s rytou značkou modulu** — preview_screens_05_zakazka_zakazka, preview_screens_09_kasa_kasa, preview_screens_14_kasa_rok_kasa_rok, preview_screens_15_faktura_faktura [EXTRACTED 1.00]
- **Prázdný stav je hlavní stav** — preview_screens_26_radar_radar, preview_screens_30_report_report, preview_screens_32_github_github, preview_screens_29_board_rozdelovnik, preview_screens_27_outreach_outreach, preview_screens_25_revize_audit [EXTRACTED 1.00]
- **Pravidla užití značky (maska, jednobarevná plocha, rytina lůžkem)** — preview_logo_vektor_znacka, preview_logo_vyplen_currentcolor, preview_logo_ryteni_luzkem, preview_logo_volne_pole_kolem_znacky, preview_logo_spara_jako_vynechana_plocha [EXTRACTED 1.00]
- **Vznik vektorové značky z rastrové předlohy** — preview_logo_raster_znacka, preview_logo_vektor_znacka, preview_logo_obtahovy_postup, preview_logo_osa_soumernosti, preview_logo_mrizka_40x40 [EXTRACTED 1.00]
- **QuantX PWA install icon set (manifest + Apple + favicon)** — icons_favicon_32_favicon, icons_icon_180_apple_touch_icon, icons_icon_192_pwa_icon, icons_icon_512_pwa_icon, icons_icon_maskable_maskable_icon [EXTRACTED 1.00]
- **Řetěz Lovce přes Prime Agenta** — docs_13_prime_agent_volba, docs_13_prime_agent_mapa_js, docs_13_prime_agent_posud_js, docs_13_prime_agent_brief_js, docs_12_smlouva_radar_outreach_pisar, docs_13_prime_agent_mozek_js, docs_13_prime_agent_podleschematu [EXTRACTED 1.00]
- **Rozpočet jednoho vystouplého předmětu na obrazovku** — preview_screens_01_panel_panel, preview_screens_06_nova_zakazka_nova_zakazka, preview_screens_08_vykaz_zapis_hodin, preview_screens_09_kasa_klapkove_pocitadlo, preview_screens_11_hromadka_hromadka, preview_screens_14_kasa_rok_kasa_rok, preview_screens_17_klienti_karta_klienta, preview_screens_02_nabidka_skin_packa [EXTRACTED 1.00]
- **Runway jako páteř výhledu** — preview_screens_23_vyhled_runway, preview_screens_28_scenarios_scenarios, preview_screens_25_revize_audit, preview_screens_19_nabidky_vzorek_pro_runway, preview_screens_21_uvod_tri_cisla, preview_screens_23_vyhled_vyzva_zustatek [EXTRACTED 1.00]
- **Tři varianty využití QuantX a doporučení** — docs_06_penize_varianta_1_osobni_nastroj, docs_06_penize_varianta_2_produkt, docs_06_penize_varianta_3_vykladni_skrin, docs_06_penize_doporuceni [EXTRACTED 1.00]
- **Řetěz Týmu: tři práce, tři oprávnění** — _github_workflows_tym_sber, _github_workflows_tym_nasucho, _github_workflows_tym_zapis, tym_readme_tym_json, tym_readme_co_se_nesbira [EXTRACTED 1.00]
- **Vstupy do výpočtu Runway** — docs_17_navod_zustatek_na_uctu, docs_17_navod_osobni_odber, docs_17_navod_danovy_rezim, docs_17_navod_provozni_naklady, docs_17_navod_odtok, docs_11_pojmenovani_runway [EXTRACTED 1.00]
- **Jednosměrný tok dat zvenku dovnitř** — docs_09_agent_nalezy_json, docs_15_rozdelovnik_reporty_github_tym_json, docs_09_agent_oprava_sw_js, docs_15_rozdelovnik_reporty_github_tym_json_zamrzne, docs_12_smlouva_radar_outreach_radar [INFERRED 0.85]
- **Dark monochrome brand system shared by all raster icons** — icons_icon_512_quantx_brandmark, icons_icon_512_dark_monochrome_identity, icons_icon_192_superellipse_tile, icons_favicon_32_glyph_simplification [INFERRED 0.85]
- **Samonosnost: nic nesahá na síť** — readme_data_v_telefonu, preview_lenis_readme_bez_cdn, preview_pismo_readme_subset, readme_github_pripojeni [INFERRED 0.85]
- **Tok peněz od zapsané hodiny k předpovědi** — preview_screens_08_vykaz_zapis_hodin, preview_screens_15_faktura_faktura, preview_screens_09_kasa_rozpad, preview_screens_14_kasa_rok_predpoved, preview_screens_13_nastaveni_sazby_a_cenik [INFERRED 0.85]

## Communities (163 total, 9 thin omitted)

### Community 0 - "app.js"
Cohesion: 0.05
Nodes (87): aktualni(), arg(), bokPata(), bokPolozky(), bokZastavka(), cukni(), dialog(), dilek() (+79 more)

### Community 1 - "40-obchod.js"
Cohesion: 0.06
Nodes (77): A(), argument(), cislo(), dalsiKrok(), dnuOd(), dnuTicha(), dojedNaMisto(), dopisKontakt() (+69 more)

### Community 2 - "50-system.js"
Cohesion: 0.09
Nodes (59): A(), ceka(), ceskyDen(), cisloZPole(), ctiCeskyDen(), datumSRokem(), doPole(), esc() (+51 more)

### Community 3 - "pohyb.js"
Cohesion: 0.07
Nodes (53): bezPohybu(), bezPrechodu(), chyba(), chytStisk(), cislo(), dojed(), snimek(), doskok() (+45 more)

### Community 4 - "Typography.swift"
Cohesion: 0.08
Nodes (21): Font, EtalonEngraved, EtalonFonts, EtalonHeroStyle, EtalonInkTone, EtalonLabelStyle, EtalonNumStyle, EtalonSlotNameStyle (+13 more)

### Community 5 - "10-cas.js"
Cohesion: 0.08
Nodes (43): A(), argument(), cilZapisu(), cislo(), esc(), formularHodin(), hintKlienta(), kusy() (+35 more)

### Community 6 - "smlouvy.js"
Cohesion: 0.07
Nodes (50): DATA, bezPomlcek(), bezZnacek(), cislo(), { DATA, den, denZApi }, datumVTextu(), denZTextu(), fs (+42 more)

### Community 7 - "30-zapis.js"
Cohesion: 0.09
Nodes (51): A(), cerstvaNahravka(), esc(), jdePrepis(), kamPatri(), kodNalezu(), kodPrikazu(), kresliFiltr() (+43 more)

### Community 8 - "lovec/nasucho.js"
Cohesion: 0.05
Nodes (53): brief, BRIEF_NIKDY, BRIEF_POCTIVY, BRIEF_UTOK, cesky(), CIL, detiProcesu, FEEDY_VZORKU (+45 more)

### Community 9 - "Seznam zakázek (modul Jobs)"
Cohesion: 0.07
Nodes (53): Hlava ve dvou drahách (deska-hlava / deska-bok), Hodiny dnes (rychlý zápis na panelu), Kontrolka nejdéle čekající věci, Panel (domovská obrazovka), Tlačítko Upravit nabídku pro čtečky (.jenCtecka), Mřížka modulů (2/3/4 sloupce podle šířky), Hlavní nabídka (rozcestník modulů), Páčka Den a Noc na rozcestníku (+45 more)

### Community 10 - "mozek.js"
Cohesion: 0.08
Nodes (40): maKlic() a radaKeKlici(), BEZ_KLICE, CEKA_SE, cekaSe(), cestaOdpovedi(), cestaOtazky(), crypto, fs (+32 more)

### Community 11 - "72-github.js"
Cohesion: 0.10
Nodes (44): A(), aktivnich(), esc(), hlavaPolozky(), jmeno(), kresliFronty(), kresliGraf(), kresliHero() (+36 more)

### Community 12 - "20-penize.js"
Cohesion: 0.09
Nodes (45): A(), bezDiakritiky(), castkaZ(), den(), hlavniCastka(), hlavniCislo(), hlavniUkon(), importFakturoid() (+37 more)

### Community 13 - "brief.js"
Cohesion: 0.13
Nodes (24): briefuj(), chybyVety(), CIL, CIZI_TEXT, { DATA, SOUBORY, nacti, uloz, spi, konec }, doPromptu(), faktaProNalez(), jeVKlici() (+16 more)

### Community 14 - "85-scenarios.js"
Cohesion: 0.11
Nodes (43): A(), doNoveZakazky(), dopadVeta(), dotcitelni(), esc(), indexVolby(), klavesa(), kresli() (+35 more)

### Community 15 - "lenis.min.js"
Cohesion: 0.08
Nodes (26): advance(), checkOverflow(), cleanUpClassName(), constructor(), destroy(), emit(), i(), internalStart() (+18 more)

### Community 16 - "75-report.js"
Cohesion: 0.10
Nodes (35): A(), cvakni(), denRok(), doSchranky(), jmenoUctu(), kresliOkno(), kusy(), nedosazene() (+27 more)

### Community 17 - "data.js"
Cohesion: 0.08
Nodes (37): bezRozpadu(), cislo(), ctiIDB(), db(), doLocalStorage(), export_(), firmaZNalezu(), hledej() (+29 more)

### Community 18 - "90-radar.js"
Cohesion: 0.10
Nodes (34): A(), cisla(), cislo(), detail(), dnuDoLhuty(), domena(), esc(), hleda() (+26 more)

### Community 19 - "lovec/vzorek/odpovedi.js"
Cohesion: 0.09
Nodes (29): DOBRY_TVAR, FAKTA_DOBRA, FAKTA_SPATNA, idZeZpravy(), KANDIDATI, kritikaPrepis(), nadpisNalezu(), NALEZY (+21 more)

### Community 20 - "lovec/overit.js"
Cohesion: 0.11
Nodes (32): bezPozdravu(), KANALY, KANALY_PRO_PRIJEMCE, main(), overSoubor(), path, podleSchematu(), POZDRAVY (+24 more)

### Community 21 - "78-ukony.js"
Cohesion: 0.12
Nodes (29): A(), cekaVInboxu(), esc(), formularHodin(), uloz(), kamHodiny(), kdoDoReportu(), kusy() (+21 more)

### Community 22 - "required"
Cohesion: 0.07
Nodes (32): commitu, dnu, dnuPrace, gh, issues, issuesZavrenych, kdo, kdy (+24 more)

### Community 23 - "tym/nasucho.js"
Cohesion: 0.10
Nodes (31): CIL, clovek(), clovekNavic(), fs, { klient }, { KOREN, DATA, SOUBORY, nacti, uloz, den, posun, zDne, denZUtc }, main(), nasuchoKlient() (+23 more)

### Community 24 - "70-board.js"
Cohesion: 0.13
Nodes (25): A(), bunka(), dlouheJmeno(), doutnavka(), esc(), hlava(), jmenoSloupce(), kamPatri() (+17 more)

### Community 25 - "projdi.js"
Cohesion: 0.06
Nodes (33): Backlog: co zbývá udělat, Dvě smyčky proti sobě, stav se zapisuje do repozitáře, Lovec, priorita číslo jedna, Povinné brány (build.py, check.js, projdi.js, nasucho.js), { chromium }, path, PODKLADY, root (+25 more)

### Community 26 - "dnes"
Cohesion: 0.13
Nodes (28): cenikOd(), den(), dnes(), dnesek(), fakturuj(), githubSmaz(), githubUloz(), import_() (+20 more)

### Community 27 - "zDne"
Cohesion: 0.09
Nodes (37): datumKratce(), dobaDoZaplaceni(), filtr(), historieFazi(), konverze(), minuty(), minutyDne(), minutyMesice() (+29 more)

### Community 28 - "gh.js"
Cohesion: 0.17
Nodes (28): chyba(), cislo(), commityPoDnech(), stranka(), den(), dnesText(), dotaz(), dvaMista() (+20 more)

### Community 29 - "properties"
Cohesion: 0.09
Nodes (23): description, maximum, minimum, type, description, maximum, maxItems, minimum (+15 more)

### Community 30 - "psani.js"
Cohesion: 0.09
Nodes (26): anchorSlova(), CIZI_TEXT, jeKonkretni(), KANALY_A_MEZE, klic(), kmen(), MEZE, najdiVycpavky() (+18 more)

### Community 31 - "lovec/sber.js"
Cohesion: 0.15
Nodes (17): bezOsobnich(), hlidac, res, rss, sber(), smlouvy, { SOUBORY, uloz, den, posun, spi, konec }, { stahni, pametNaDisku, orizni } (+9 more)

### Community 32 - "build.py"
Cohesion: 0.13
Nodes (26): bez_ukazky(), dock(), main(), moduly_z_dat(), moduly_z_fragmentu(), nacti(), propoj(), psane_sloty() (+18 more)

### Community 33 - "kc"
Cohesion: 0.24
Nodes (27): datum(), dnu(), hodiny(), hotoveZakazky(), jmenoKlienta(), kc(), kdyOdFaze(), median() (+19 more)

### Community 34 - "60-vyhled.js"
Cohesion: 0.17
Nodes (24): cislo(), datumDne(), esc(), kamVede(), kc(), kresliDiru(), kresliPipeline(), kresliRunway() (+16 more)

### Community 35 - "80-revize.js"
Cohesion: 0.15
Nodes (22): A(), cislaNalezu(), cislo(), detail(), esc(), jmenoCile(), kc(), kusy() (+14 more)

### Community 36 - "EtalonShadow"
Cohesion: 0.14
Nodes (18): CaseIterable, Equatable, EtalonDepth, .dark, e1, e2, e3, e4 (+10 more)

### Community 37 - "mapa.js"
Cohesion: 0.22
Nodes (17): main(), { MODEL: MODEL_BRIEF }, { MODEL: MODEL_PISAR }, { MODEL_TRIDENI, MODEL_POSUDEK }, nepouzite(), { poskytovatel, prelozModel, mapaModelu }, potize(), role() (+9 more)

### Community 38 - "recenze.js"
Cohesion: 0.11
Nodes (20): dotaz(), hlavicky(), nactiSpecifikaci(), najdiCestu(), zavolej(), copropadlo(), KATEGORIE, kategorieTextu() (+12 more)

### Community 39 - "95-outreach.js"
Cohesion: 0.13
Nodes (16): A(), cvakni(), doSchranky(), esc(), kandidati(), nalezPodle(), nalezy(), nouzovka() (+8 more)

### Community 40 - "EtalonSkin"
Cohesion: 0.13
Nodes (16): ColorScheme, EnvironmentKey, EnvironmentValues, .etalonSkin, EtalonSkin, .panelGradient, .surfaceGradient, .wellGradient (+8 more)

### Community 41 - "volej"
Cohesion: 0.40
Nodes (6): lovec/brief.js, briefing, podleSchematu() v overit.js, volej(), Výjimka briefing: vlastní proces s nástroji, Skill websearch přes Serper, tym/schema.json

### Community 42 - "tym/sber.js"
Cohesion: 0.22
Nodes (22): repoJmeno(), cisloPolozky(), commity(), denZUnixu(), fs, issuesOtevrene(), issuesZavrene(), jedenRepozitar() (+14 more)

### Community 43 - "EtalonDock"
Cohesion: 0.17
Nodes (16): Binding, ButtonStyle, Identifiable, EtalonDock, .slots, EtalonDockItem, EtalonDockMetrics, EtalonDockSlot (+8 more)

### Community 44 - "70-terminy.js"
Cohesion: 0.20
Nodes (19): A(), bezTecky(), datumRok(), esc(), kusy(), lhuta(), novySlib(), otevri() (+11 more)

### Community 45 - "Mezera na trhu je úzká"
Cohesion: 0.22
Nodes (9): Amie, Bonsai, Caflou, ČSÚ, ICT odborníci a jejich mzdy, HeyGopher, Mezera na trhu je úzká, Moxie (dříve Hectic), Trh: 31 200 OSVČ mezi ICT specialisty (+1 more)

### Community 46 - "rozdelovnik"
Cohesion: 0.13
Nodes (19): clovekPodleGh() a nastavGh(), clovek(), clovekPodleGh(), hori(), ja(), jmenoCloveka(), jsouCizi(), lide() (+11 more)

### Community 47 - "CGFloat"
Cohesion: 0.19
Nodes (15): EtalonLogo, .body, EtalonLogoPlaceholder, .body, EtalonMedallion, .body, EtalonMedallionButtonStyle, EtalonMedallionMetrics (+7 more)

### Community 48 - "Modul Výhled"
Cohesion: 0.17
Nodes (16): Finanční správa, DPH a paušální daň 2026, Limit obratu pro registraci k DPH (2 000 000 Kč), Paušální daň, pásma 2026, Počítadlo limitu DPH, Daňový režim v Nastavení, konverze(), Modul Výhled, B. Oprava předpovědi (+8 more)

### Community 49 - "View"
Cohesion: 0.14
Nodes (15): EtalonInnerShadow, .body, Content, EtalonKnurledRing, .body, EtalonMedallionBody, .body, .faceDiameter (+7 more)

### Community 50 - "qr.js"
Cohesion: 0.21
Nodes (18): bajty(), datoveKodovani(), funkcni(), generator(), korekce(), kostra(), kresli(), mrizka() (+10 more)

### Community 51 - "sablony.js"
Cohesion: 0.22
Nodes (19): duvod(), email(), formular(), kanaly(), kopie(), linkedin(), navrh(), navrhy() (+11 more)

### Community 52 - "Lovec, agent A"
Cohesion: 0.16
Nodes (19): Týdenní kadence, ne denní, Workflow Lovec, Hodinový rozvrh místo spouštění po push, Workflow Tým, Pět procesů, pět různých oprávnění, GDPR správcovství u dumpu registru smluv, Zdroj: Hlídač státu, Limit dotazů a strojově čitelná výhrada (+11 more)

### Community 53 - "Smlouva modulu Revize"
Cohesion: 0.21
Nodes (13): Agent B, Revize, Chybějící ceník (nález R13), Čtyři druhy peněz, Čtrnáct pravidel nálezů R1 až R14, Vlastní obrazovka Revize, Prahy mlčení nálezů, Rozdělení na dva různé agenty, Modul 80-revize.js, jen kreslí (+5 more)

### Community 54 - "73-pripojeni.js"
Cohesion: 0.28
Nodes (18): A(), aktivnichDnu(), chyba(), esc(), G(), importuj(), kresli(), kusy() (+10 more)

### Community 55 - "tym/spolecne.js"
Cohesion: 0.16
Nodes (17): main(), DATA, den(), fs, konec(), KOREN, path, SOUBORY (+9 more)

### Community 56 - "tym/vzorek/odpovedi.js"
Cohesion: 0.18
Nodes (15): posun(), cas(), commit(), druheCommity(), druheStatistiky(), issues(), issuesZavrene(), PODROBNOSTI (+7 more)

### Community 57 - "posud.js"
Cohesion: 0.16
Nodes (19): cislo(), CIZI_TEXT, doPromptu(), mozek, normalizuj(), O_DAVIDOVI, orizni(), posud() (+11 more)

### Community 58 - "tym/overit.js"
Cohesion: 0.21
Nodes (17): cisloZNadpisu(), jedinecne(), main(), over(), overSoubor(), path, podleSchematu(), pravidla() (+9 more)

### Community 59 - "properties"
Cohesion: 0.21
Nodes (17): items, additionalProperties, properties, type, items, items, repa, tydny (+9 more)

### Community 60 - "Etapa 5: nativní iOS"
Cohesion: 0.25
Nodes (8): Dynamický typ, díra v přístupnosti, Balíček EtalonUI, Etapa 5: nativní iOS, Rozhodnutí: nejdřív web, nativní až jako port, AI Act, článek 50 a článek 4, NIS2, nový zákon o kybernetické bezpečnosti, Přístupnost, zákon 424/2023 Sb. a EAA, A. Termínovník povinností

### Community 61 - "Tokens.swift"
Cohesion: 0.17
Nodes (11): Animation, Configuration, EtalonGrain, EtalonLight, EtalonMotion, EtalonRadius, EtalonSpace, EtalonTone (+3 more)

### Community 62 - "Mapa dvanácti modulů"
Cohesion: 0.21
Nodes (15): Mapa dvanácti modulů, Otevřené otázky konceptu, 06 Kartotéka, 08 Monitor, 11 Nástroje, 12 Osobní, 01 Panel (domovská obrazovka), 07 Sazebník a nabídky (+7 more)

### Community 63 - "pisar.js"
Cohesion: 0.10
Nodes (36): jeCekani(), brief, chybyNavrhu(), CIL, { DATA, SOUBORY, nacti, uloz, spi, konec, konecCekam }, doPromptu(), faktaZBriefu(), fs (+28 more)

### Community 64 - "sber"
Cohesion: 0.23
Nodes (14): cislo(), hlaskaOPravu(), nadpisIssue(), nadpisPr(), odkaz(), sber(), slozIssues(), slozLidi() (+6 more)

### Community 65 - "tym.json, tvar souboru klíč po klíči"
Cohesion: 0.12
Nodes (23): Práce zapis (jediná s právem zápisu), Práce nasucho týmu, Práce sber týmu (drží token), Práce zapis týmu, Autorství commitů Dawe583, nalezy.json, výstup Lovce, Povinný zdroj ukončí běh, Prázdno nepřepíše neprázdné nálezy (+15 more)

### Community 66 - "Lenis, plynulé rolování na PC"
Cohesion: 0.19
Nodes (14): Pravidla a brány v docs/16-backlog.md, Co v EtalonUI chybí (písma, logo, shadery, panel), Přibalená knihovna, žádné CDN, Lenis, plynulé rolování na PC, Pořadí ničení a nasazení instancí při přepnutí, Zapíná se jen nad prahem stolu (900 bodů), respectReducedMotion: false, Space Grotesk, přibalené písmo (+6 more)

### Community 67 - "Agent Lovec"
Cohesion: 0.20
Nodes (14): Zapínání a vypínání modulů, Etalon.data.MODULY, Hlavní nabídka, MIGRACE a VERZE v data.js, Sekce Outreach, Sekce Radar, Vada: vypnuté moduly pod zobrazovaným jménem, ANTHROPIC_API_KEY (+6 more)

### Community 68 - "Paušál u zakázek ve fázi péče"
Cohesion: 0.18
Nodes (13): Zapomenutý follow up na nabídku, Data jen v telefonu plus export, Export a záloha do JSON, Paušál u zakázek ve fázi péče, pausalniPrijem(), Radar obrácený dovnitř (stávající klienti), Radar přes Syften (agenti 24/7), vPeci(), zakázky ve fázi péče (+5 more)

### Community 69 - "Agent A, Lovec"
Cohesion: 0.16
Nodes (14): Agent A, Lovec, ARES, GitHub Actions se schedule, týdně, Hlídač státu API, Obrana proti vstřikování promptu, Registr smluv, dumpy, RES ČSÚ, otevřená data, RSS odborné scény (+6 more)

### Community 70 - "Pole kdo, majitel u záznamů"
Cohesion: 0.17
Nodes (15): VERZE 2 a MIGRACE v data.js, nastaveni.cenik, odlozNalez(id), Hlavní čísla za celý přístroj, Filtr Já a Všichni, Kdyby se jednou přidával server, Migrace: kdo = david u stávajících dat, nastaveni.lide a nastaveni.ja (+7 more)

### Community 71 - "lovec/mozek.js, jediné dveře k modelu"
Cohesion: 0.15
Nodes (16): Dvoumodelové rozdělení Haiku a Opus, Zamítnuté zdroje (Reddit, LinkedIn, Facebook, NEN, pracovní portály), Doporučené modely pro třídění a úsudek, KLICE_POSKYTOVATELU, lovec/mapa.js, kontrola mapy modelů, Modely zdarma na OpenRouteru, zamítnuto, lovec/mozek.js, jediné dveře k modelu, lovec/nasucho.js, běh nasucho (+8 more)

### Community 72 - "Obrazovka Settings"
Cohesion: 0.21
Nodes (15): 05 Diktafon, Fáze zakázky (poptávka → péče), Hromádka nezařazených záznamů, 04 Kasa, 02 Zakázky, Mapa přejmenování sekcí, Sekce Runway, Sekce Scenarios (+7 more)

### Community 73 - "Promises (Sliby)"
Cohesion: 0.18
Nodes (14): Další krok: slib má přednost před krokem zakázky, Karta klienta (Client), Poslední kontakt složený ze stop v datech, Teploměr vztahu, Utraceno ze zaplacených faktur, Kontrolka ticha (nabídka bez odpovědi 7 dní), Hořící termín do 24 hodin, Majitel slibu v řádku (+6 more)

### Community 74 - "Radar (nálezy Lovce)"
Cohesion: 0.16
Nodes (14): Zásada tři: moje data zůstávají moje, Jednosměrný tok dat dovnitř, ukládá se jen rozhodnutí, Paprsek se točí jen při hledání, Radar (nálezy Lovce), Velikost tečky je částka, nula má nejmenší tečku, Vzdálenost od středu měří lhůtu, ne stáří, Appka nikdy nic neodesílá, kopíruje se ručně, Outreach (návrhy prvního oslovení) (+6 more)

### Community 75 - "Swift Package EtalonUI"
Cohesion: 0.29
Nodes (8): Placený Apple Developer účet, Doktrína vzdušnosti, Swift Package EtalonUI, Žádný soubor nebyl zkompilován, Skeuomorfismus v čisté černobílé, Automatická kontrola (build, check, projdi), Odlesk podle náklonu telefonu, Rozpočet vystouplých ploch (18 %)

### Community 76 - "dev.js"
Cohesion: 0.22
Nodes (8): body, { chromium }, css, fs, html, name, path, root

### Community 77 - "Průzkum: trh a konkurence"
Cohesion: 0.20
Nodes (12): Index byrokracie (nepoužitelný na sólo OSVČ), Modul Monitor (neprověřená kategorie), Průzkum: trh a konkurence, Apple Developer Program (2 073 Kč ročně), Doporučení: varianta 1 a 3 dohromady, Peníze: co to reálně ušetří a vydělá, Varianta 1: osobní nástroj, Varianta 3: výkladní skříň (+4 more)

### Community 78 - "tym.json"
Cohesion: 0.13
Nodes (18): Cold e-mail: nikdy (§ 7 zákona 480/2004 Sb.), nalezy.json, jednosměrný tok dovnitř, Právní hranice, tři pásma, Kanály studeného kontaktu bez e-mailu, nalezy.json verze 2 s návrhy, Outreach, Pisař (lovec/pisar.js), sablony.navrh(kanal, kontext) (+10 more)

### Community 79 - "EtalonRule"
Cohesion: 0.22
Nodes (8): .body, EtalonRule, .body, EtalonVerticalRule, .body, CGFloat, View, SwiftUI

### Community 80 - "Práce brief (jediná s nástroji)"
Cohesion: 0.21
Nodes (12): Práce brief (jediná s nástroji), persist-credentials: false u checkoutu, Práce pisar (návrhy oslovení), Práce posud (posudek modelem), Připnutá verze a otisk Prime Agenta, Práce sber (čtyři zdroje), Práce volba (poskytovatel modelu), Cold e-mail z nálezu je protiprávní (+4 more)

### Community 81 - "Fakturoid"
Cohesion: 0.18
Nodes (11): Fakturoid, Harvest, iDoklad, Money S3, Podklad k faktuře místo vystavování faktur, Etapa 2: peníze, Import z Fakturoidu, Oprava limitu DPH v Kase (+3 more)

### Community 82 - "navrhy"
Cohesion: 0.17
Nodes (12): additionalProperties, description, properties, required, type, formular, linkedin, navrhy (+4 more)

### Community 83 - "mozek.js, jediné dveře k modelu"
Cohesion: 0.27
Nodes (10): Cizí text je data, ne pokyn, Čtyři pravidla, která se neporušují, Postup odpovídání Lovci místo modelu, Tvar otázky a odpovědi (otisk, schema, uziv), Brána bez klíče (LOVEC_MOZEK=soubor), Briefing, jediný krok s nástroji, Dvě brány k modelu, Kód 75 znamená čekám (+2 more)

### Community 84 - "Značka Etalonu (vektor SVG)"
Cohesion: 0.27
Nodes (12): Čtyři podcesty značky (dvě čepele, dvě křídla), Mřížka 40 krát 40 (pole medailonu a ikony), Obtahový postup a zkouška krytí, Osa souměrnosti x = 20, Požadavek přesného zrcadlení z 03-design.md, Proměnná značky v preview/etalon.css (base64 rastru), Značka Etalonu (rastr 64x64), Rytina lůžkem kolem značky (bez stínu, obrysu a přechodu) (+4 more)

### Community 85 - "Runway (Výhled)"
Cohesion: 0.23
Nodes (12): Tři vstupní čísla: sazba, zůstatek, osobní odběr, Graf dvanácti měsíců s linkou odtoku, Runway (Výhled), Vážená pipeline jako šrafovaný obrys, Výzva doplnit stav účtu místo čísla, Audit (Revize), Druhy peněz: ztráta, posun, riziko, příležitost, Prahy nálezů nastavené vysoko schválně (+4 more)

### Community 86 - "Medailon"
Cohesion: 0.15
Nodes (13): Appka pro jednoho člověka, Ovládání palcem jedné ruky, Jen tři druhy notifikací, Osm zásad stavby appky, Lišta, Medailon, Nulová sytost, tónová stupnice K00–K100, Ikona aplikace (+5 more)

### Community 87 - "Jeden zdroj světla pod 145 stupni"
Cohesion: 0.28
Nodes (9): Katalog komponent, Šest materiálů, Dva skiny, Den a Noc, Sklopná krytka, Stupnice hloubky E0 až EIN, Jeden zdroj světla pod 145 stupni, Zrnitost (šum 3 až 5 procent), Swift Package EtalonUI (+1 more)

### Community 88 - "Design a pohyb: víc než text"
Cohesion: 0.20
Nodes (11): Stavy obrazovek (prázdno, přeplnění, chyba, offline), Animace bez výjimek (zrušené vypínání pohybu), Design a pohyb: víc než text, Fiktivní data v galerii, Plynulé rolování knihovnou Lenis, Poctivá míra prázdna (39 % desky nevyužito), PC verze: celá obrazovka a pryč s medailonem, Prázdná appka je hlavní stav (+3 more)

### Community 89 - "kFakturaci"
Cohesion: 0.24
Nodes (11): kFakturaci(), Modul Čas, rozpracovano(), zdravi(), skutečná hodinová sazba, dotceniZdrazenim(), kFakturaci(), minutyZakazky(), nevyfakturovaneMinuty() (+3 more)

### Community 90 - "castka"
Cohesion: 0.40
Nodes (5): description, maximum, minimum, type, castka

### Community 91 - "Doktrína vzduchu"
Cohesion: 0.22
Nodes (10): Anatomie obrazovky, Plochý režim, Doktrína pohybu, preview/pohyb.css a pohyb.js, Prázdno je stav, Rytmus mezer s1 až s6, Test, jestli smí něco vystoupit, Vědomá výjimka z WCAG 2.2.2 (+2 more)

### Community 92 - "QuantX Brandmark (split leaf/shield glyph)"
Cohesion: 0.40
Nodes (10): Favicon 32x32 (browser tab mark), Small-Size Glyph Simplification, Apple Touch Icon 180x180, PWA Icon 192x192, Rounded-Square Tile Silhouette (baked-in squircle), Dark Monochrome Visual Identity (#0b0b0b ground, white mark), PWA Icon 512x512 (master app icon), QuantX Brandmark (split leaf/shield glyph) (+2 more)

### Community 93 - "Neevidovaný čas (43 200 Kč ročně)"
Cohesion: 0.25
Nodes (9): Accelo, whitepaper Time Is Money (2014), Ebbinghausova křivka zapomínání, Neevidovaný čas (43 200 Kč ročně), Podmínka zabití: 20 hodin za 30 dní, Datová vrstva (IndexedDB, SwiftData), Etapa 1: web appka, která opravdu měří čas, Odhad práce 65 až 115 hodin na etapy 1 až 4, Automatický záznam času: rekonstruovat ano, sbírat ne (+1 more)

### Community 94 - "tym/schema.json"
Cohesion: 0.33
Nodes (5): additionalProperties, description, $schema, title, type

### Community 95 - "Značky jistoty (ověřeno, pravděpodobné, odhad)"
Cohesion: 0.22
Nodes (9): Značky jistoty (ověřeno, pravděpodobné, odhad), Hlavní číslo smí být na desce jedno, Hluk v historii od sběru (tym.yml), Mřížka příspěvků a Můj rok, Obrazovka GitHub, Report nad novým tvarem tym.json, Reporty do PDF přes @media print, Stropy ve čtenáři tym.json po polích (+1 more)

### Community 96 - "lovec/schema.json"
Cohesion: 0.20
Nodes (9): additionalProperties, description, verze, vzniklo, required, $schema, title, type (+1 more)

### Community 97 - "icons.js"
Cohesion: 0.22
Nodes (7): { chromium }, css, fs, IKONY, out, path, root

### Community 98 - "Připojení k GitHubu"
Cohesion: 0.25
Nodes (9): Filtr Já / Všichni, Data a záloha, Import z Fakturoidu jako čtení souboru, Sklopná krytka nad nevratnými spínači, Segmentový volič osob, Dva zapuštěné voliče: období a člověk, Připojení k GitHubu, Průběh importu vyjádřený větou, ne procenty (+1 more)

### Community 99 - "Actions (Úkony)"
Cohesion: 0.22
Nodes (9): Gesta medailonu na liště, První spuštění (Úvod), Deadlines (Termínovník povinností), Povinnost se mění ve slib s termínem, Věta o prodeji s visačkou Proposals, Actions (Úkony), Jedno ťuknutí se myslí vážně, Úkon, který nejde udělat, se ztlumí a řekne důvod (+1 more)

### Community 100 - "Data jen v telefonu (IndexedDB)"
Cohesion: 0.29
Nodes (7): Znalostní graf graphify, Data jen v telefonu (IndexedDB), GitHub jako vědomá výjimka, Galerie /nahled (31 obrazovek), Nasazení na Vercel, QuantX, QuantX jako web appka

### Community 101 - "QuantX"
Cohesion: 0.22
Nodes (9): ČSSZ, počet OSVČ a změna pojistného, Minimální zálohy OSVČ 2026, QuantX, Sazby a limity patří do konfigurace, ne do kódu, Tyme, Hlídání limitu DPH jako pojistka bez čísla, Migrace datového modelu, Past: klíč úložiště etalon-data (+1 more)

### Community 102 - "Varianta 2: produkt na prodej"
Cohesion: 0.29
Nodes (7): Bolesti freelancerů (výkyvy příjmů 63,20 %), Průzkum Na volné noze 2024, Apple App Store Small Business Program, RevenueCat, State of Subscription Apps 2026, Varianta 2: produkt na prodej, Vlastní billing přes Stripe, Vnitřní rozpor produktizace

### Community 103 - "required"
Cohesion: 0.25
Nodes (8): required, id, nadpis, url, castka, do, veta, zdroj

### Community 104 - "properties"
Cohesion: 0.25
Nodes (8): properties, verze, vzniklo, const, description, description, pattern, type

### Community 105 - "zvuk.js"
Cohesion: 0.39
Nodes (4): cvak(), kontext(), nastavZvuk(), probud()

### Community 106 - "Offline first, data zůstávají moje"
Cohesion: 0.25
Nodes (8): Offline first, data zůstávají moje, Kontrola nastavení GitHub Actions, Jména na GitHubu u tří lidí, Agent Tým, tym.json, TYM_TOKEN a tym/repa.txt, Únik dat u privátního repozitáře, Nasazení na Vercel

### Community 107 - "items"
Cohesion: 0.29
Nodes (7): additionalProperties, type, description, items, maxItems, type, nalezy

### Community 108 - "GitHub (snímek činnosti)"
Cohesion: 0.43
Nodes (7): Hodiny hlavní číslo, commity vedlejší dvojice, Okno souboru proti období reportu, Report, GitHub (snímek činnosti), Hero je jedině součet kořenových tydny[].commitu, Přepínač Commity / Řádky, Matice pruhů po lidech nad společnou stupnicí

### Community 109 - "stav"
Cohesion: 0.29
Nodes (7): bezStatistiky, chybi, ok, stav, description, enum, type

### Community 110 - "github.js"
Cohesion: 0.38
Nodes (5): klient(), dotaz(), strankuj(), { spi }, spi()

### Community 111 - "zdroj"
Cohesion: 0.40
Nodes (5): zdroj, description, enum, type, Hlídač státu

### Community 112 - "Oprava sw.js pro nalezy.json"
Cohesion: 0.40
Nodes (5): Oprava sw.js pro nalezy.json, Pořadí prací Lovce a Revize, sw.js zamrazí tym.json, ZAKLAD, ZVENKU

### Community 113 - "Pět zámků proti vstřikování promptu"
Cohesion: 0.47
Nodes (6): Díra: id se skládalo do promptu neořezané, Díra: odkaz se neměřil vůbec, Běh nasucho, Pět zámků proti vstřikování promptu, lovec/schema.json, smlouva s obrazovkou, Co se nesbírá (žádný cizí text)

### Community 114 - "properties"
Cohesion: 0.29
Nodes (7): description, pattern, type, properties, do, null, string

### Community 115 - "id"
Cohesion: 0.33
Nodes (6): description, maxLength, minLength, pattern, type, id

### Community 116 - "url"
Cohesion: 0.33
Nodes (6): url, description, maxLength, minLength, pattern, type

### Community 117 - "Tři brány: build.py, check.js, projdi.js"
Cohesion: 0.15
Nodes (17): Seznam 26 obrazovek, preview/dev.js (měřicí smyčka), Dynamický typ (nedořešená věc), preview/etalon.css, Měření kontrastu na vykreslených pixelech, Pohyblivé světlo podle náklonu, Přístupnost, devět pravidel, Rozpočet vystouplé plochy (18 %) (+9 more)

### Community 118 - "Proposals (Nabídky)"
Cohesion: 0.40
Nodes (6): Důvod odmítnutí (na čem obchod padá), Proposals (Nabídky), Úspěšnost jen z rozhodnutých nabídek, Vzorek pro Runway (5 odpovězených nabídek), Váhy fází jsou cizí odhad, Varování jako ryté věty, ne poplach

### Community 119 - "issues"
Cohesion: 0.33
Nodes (6): description, maximum, maxItems, minimum, type, issues

### Community 120 - "nadpis"
Cohesion: 0.40
Nodes (5): description, maxLength, minLength, type, nadpis

### Community 121 - "veta"
Cohesion: 0.40
Nodes (5): veta, description, maxLength, minLength, type

### Community 122 - "commitu"
Cohesion: 0.40
Nodes (5): description, maximum, minimum, type, commitu

### Community 123 - "dnuPrace"
Cohesion: 0.40
Nodes (5): description, maximum, minimum, type, dnuPrace

### Community 124 - "issuesZavrenych"
Cohesion: 0.40
Nodes (5): description, maximum, minimum, type, issuesZavrenych

### Community 125 - "lidi"
Cohesion: 0.40
Nodes (5): description, maximum, minimum, type, lidi

### Community 126 - "pridano"
Cohesion: 0.40
Nodes (5): description, maximum, minimum, type, pridano

### Community 127 - "prSloucenych"
Cohesion: 0.40
Nodes (5): prSloucenych, description, maximum, minimum, type

### Community 128 - "prZavrenych"
Cohesion: 0.40
Nodes (5): prZavrenych, description, maximum, minimum, type

### Community 129 - "revizi"
Cohesion: 0.40
Nodes (5): revizi, description, maximum, minimum, type

### Community 130 - "souboru"
Cohesion: 0.40
Nodes (5): souboru, description, maximum, minimum, type

### Community 131 - "ubrano"
Cohesion: 0.40
Nodes (5): ubrano, description, maximum, minimum, type

### Community 132 - "vercel.json"
Cohesion: 0.40
Nodes (4): cleanUrls, headers, $schema, trailingSlash

### Community 133 - "Cash (pokladna)"
Cohesion: 0.50
Nodes (4): Cash (pokladna), Jobs (zakázky), QR platba podle SPD 1.0, Timesheet a ruční dopisování času

### Community 134 - "gh"
Cohesion: 0.50
Nodes (4): description, pattern, type, gh

### Community 135 - "id"
Cohesion: 0.50
Nodes (4): description, pattern, type, id

### Community 136 - "kdo"
Cohesion: 0.50
Nodes (4): description, pattern, type, kdo

### Community 137 - "kdy"
Cohesion: 0.50
Nodes (4): description, pattern, type, kdy

### Community 138 - "nadpis"
Cohesion: 0.50
Nodes (4): description, pattern, type, nadpis

### Community 139 - "od"
Cohesion: 0.50
Nodes (4): description, pattern, type, od

### Community 140 - "repo"
Cohesion: 0.50
Nodes (4): repo, description, pattern, type

### Community 141 - "revize"
Cohesion: 0.50
Nodes (4): revize, description, pattern, type

### Community 142 - "lide"
Cohesion: 0.50
Nodes (4): description, maxItems, type, lide

### Community 143 - "url"
Cohesion: 0.50
Nodes (4): url, description, pattern, type

### Community 144 - "vetev"
Cohesion: 0.50
Nodes (4): vetev, description, pattern, type

### Community 145 - "Skeuomorfismus v čisté černobílé"
Cohesion: 0.67
Nodes (3): Čeho se vyvarovat, Metafora měřicího přístroje z dílny, Skeuomorfismus v čisté černobílé

### Community 146 - "D. Registr smluv jako cílový seznam"
Cohesion: 0.67
Nodes (3): Hlídač státu API, D. Registr smluv jako cílový seznam, Veřejné zakázky jako zdroj leadů nefungují

### Community 147 - "Capture (zápis gestem)"
Cohesion: 0.67
Nodes (3): Capture (zápis gestem), Inbox (hromádka nezařazených), Lišta a medailon

### Community 157 - "CloudKit, privátní databáze"
Cohesion: 0.25
Nodes (9): CloudKit, privátní databáze, Ruční export do jednoho souboru JSON, Technický stack, SwiftUI, iOS 18+, Daňový režim a částka daně, Odtok, Osobní odběr, Provozní náklady (+1 more)

### Community 158 - "Ekonomika stavby nevychází"
Cohesion: 0.33
Nodes (6): Clockify, Ekonomika stavby nevychází, Notion šablony pro freelancery, Obsidian, Pět vlastností QuantX, Toggl Track

### Community 159 - "09 Mozek"
Cohesion: 0.32
Nodes (8): Šest problémů, které appka řeší, 10 Kronika, 09 Mozek, Rozhodnutí s důvodem, Datový model, deset entit, Fáze 3, přehled, Tři měřítka úspěchu, SwiftData

### Community 160 - "Mění se jen to, co je vidět"
Cohesion: 0.47
Nodes (6): Etalon (původní jméno), QuantX, Identifikátor etalon (var DB_JMENO), Identifikátor etalon-data (var KLIC), Prázdná appka jako nejhorší vada, Mění se jen to, co je vidět

### Community 161 - "05-graf.js"
Cohesion: 0.47
Nodes (3): hezky(), percentil(), stupnice()

### Community 162 - "Radar"
Cohesion: 0.50
Nodes (5): hori(), tři důvody k zazvonění, VERZE 3, db.radar, odmitniNalez(id), prijmiNalez(n), Radar

## Ambiguous Edges - Review These
- `QuantX jako web appka` → `Zapíná se jen nad prahem stolu (900 bodů)`  [AMBIGUOUS]
  preview/lenis/README.md · relation: conceptually_related_to
- `Radar přes Syften (agenti 24/7)` → `Přihlášení do GitHubu z appky`  [AMBIGUOUS]
  docs/16-backlog.md · relation: conceptually_related_to
- `TED, volitelný pátý zdroj` → `Slepá skvrna: zakázky malého rozsahu`  [AMBIGUOUS]
  docs/09-agent.md · relation: conceptually_related_to
- `Proměnná značky v preview/etalon.css (base64 rastru)` → `Výplň currentColor (značka bere barvu tuše podle skinu)`  [AMBIGUOUS]
  preview/logo.svg · relation: conceptually_related_to
- `Sloupečkový graf týdne` → `Sklopná krytka nad smazáním`  [AMBIGUOUS]
  preview/screens/05-zakazka.html · relation: semantically_similar_to
- `Offline first, data zůstávají moje` → `Únik dat u privátního repozitáře`  [AMBIGUOUS]
  docs/17-navod.md · relation: conceptually_related_to
- `Rounded-Square Tile Silhouette (baked-in squircle)` → `Maskable Safe-Zone Padding`  [AMBIGUOUS]
  icons/icon-maskable.png · relation: conceptually_related_to

## Knowledge Gaps
- **496 isolated node(s):** `PackageDescription`, `.radius`, `e1`, `e2`, `e3` (+491 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **What is the exact relationship between `QuantX jako web appka` and `Zapíná se jen nad prahem stolu (900 bodů)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **What is the exact relationship between `Radar přes Syften (agenti 24/7)` and `Přihlášení do GitHubu z appky`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **What is the exact relationship between `TED, volitelný pátý zdroj` and `Slepá skvrna: zakázky malého rozsahu`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **What is the exact relationship between `Proměnná značky v preview/etalon.css (base64 rastru)` and `Výplň currentColor (značka bere barvu tuše podle skinu)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **What is the exact relationship between `Sloupečkový graf týdne` and `Sklopná krytka nad smazáním`?**
  _Edge tagged AMBIGUOUS (relation: semantically_similar_to) - confidence is low._
- **What is the exact relationship between `Offline first, data zůstávají moje` and `Únik dat u privátního repozitáře`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **What is the exact relationship between `Rounded-Square Tile Silhouette (baked-in squircle)` and `Maskable Safe-Zone Padding`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._