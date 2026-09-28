# Tři koše: co reálně zbývá, v jakém pořadí, a co je lidské

Čteno 27. září 2026 na main, čistý strom. Počítáno přes `**Stav:**`:
**108 úkolů, 21 planned, 38 in-progress, 24 implemented, 20 blocked, 5 verified,
0 activated** (`tasks/todo.md:166`). Manifest má **71 bran**
(`node prime/brany.js --list`). Zdroje: `tasks/todo.md`, `docs/16-backlog.md`,
`tasks/plan.md`, `docs/29-appstore.md`, `docs/48`, `README.md`,
`scratchpad/plan-1.0.1/`. Odhad velikosti jen tam, kde jde odvodit ze sloupce
`Zdroje` (počet souborů) a z `preview/screens/` (počet obrazovek), jinak
`neuvedeno`.

## Řetěz, který všechno drží (z `Závisí na`)

Dvě kaskády, obě začínají lidskou položkou.

- **Datová:** `SEC-01` → `DAT-03` → `SEC-02` → `SEC-03` → `SEC-05`/`SEC-06`/`SEC-07`/`QAL-05` (`tasks/todo.md:502,418,508,522`). `SEC-03` je uzel, blokují ho `SEC-05`, `SEC-06`, `SEC-07`, `DAT-07`, `PIP-06`, `QAL-05`.
- **Vizuální:** `PLN-02` → `VIS-01` → `VIS-02/03/04/05/06/07/08/09` → `VIS-10` → `UI-04/05/06/07/11` → `QAL-02` → `QAL-04/05/07` → `REL-02/03` → `REL-04/06` (`tasks/todo.md:361,712,718,746,760,776,796,810,824,838,988`). **`VIS-10` drží 5 ze 6 zbývajících `UI-*` a přes `QAL-02` i celé QA.** Jediná `UI-*` položka, kterou VIS-10 nepotřebuje, je `UI-03` (`tasks/todo.md:974` závisí jen na hotovém `UI-02`).

## Koš A. Jde udělat dnes bez člověka

| ID | název | soubor | co přesně zbývá | ověření | blokující důvod |
| --- | --- | --- | --- | --- | --- |
| UI-03 | Clients a obě varianty detailu | 3 obrazovky + `40-obchod.js` | role dvou detailů (12/13/37), source+built+server-ack/reload matice | `node prime/brany.js build projdi` | žádný, `UI-02` hotové |
| LI-20b | mrtvý odkaz po úklidu | `pomocnik/package.json:9` | smazat `lov-rizeni.test.js` ze skriptu `test` | `npm --prefix pomocnik test` | žádný; dnes potvrzeno, že soubor v repu není, ale jméno tam je |
| REL-01 | verze, copy, dokumentace | `README.md`, `docs/16-backlog.md` | srovnat README s fakty | diff proti `supabase/migrations/` | `README.md:100` tvrdí, že RLS vlastnictví nezná, a `LI-22` to právě mění |
| ledger | rozpory níže | `tasks/todo.md`, `tasks/plan.md` | 7 rozporných řádků z oddílu Rozpor | `grep` na stavové řádky | žádný |

## Koš B. Odemkne jiné věci

| ID | název | soubor | co přesně zbývá | ověření | blokující důvod |
| --- | --- | --- | --- | --- | --- |
| LI-14 | tři SQL testy mimo manifest | `prime/brany.js`, `supabase/tests/*` | `npm install --prefix $liTestRuntime @electric-sql/pglite` podle `supabase/tests/README.md:11`, pak tři brány v manifestu | tři testy, pak manifest | chybí závislost, **ne** lidské rozhodnutí |
| SEC-01 | hranice workspace | `supabase/migrations/`, `preview/sklad.js` | PK/FK/UNIQUE/producer/Realtime/Storage/ownership kontrakt | read-only introspekce proti kanonické platformě | **částí přístup** |
| DAT-03 | CAS a konflikty | 3 soubory + `supabase/migrations/` | serverová verze, konflikt, retry, conflict UX | dvě session na stejný atribut, edit/delete race | závisí na `SEC-01` |
| SEC-02 | expand-only migrace a backfill | `supabase/migrations/` | celá implementace a backfill (dnes prototyp 35 tabulek) | `migrace-pg` na skutečném PG | závisí na `DAT-03` |
| SEC-03 | RLS hranice | `supabase/migrations/`, `preview/sklad.js` | RLS/RPC/FK lokálně, pak dvě identity, Realtime, Storage | `migrace-pg`, negativní SQL/API testy | závisí na `SEC-02`; signup zůstává vypnutý |
| DAT-01 | pending/ack do UI | `data.js`, `sklad.js`, `app.js`, `ucet.js` | per-command pending/ack, unknown recovery | řízené fetch odpovědi, 401, druhá session | poslední část chce skutečný server, ne mock |
| PLN-02 | vizuální smlouva | `docs/03-design.md`, `docs/20-upgrade.md` | schválit smlouvu všech 43 ploch | review proti `docs/48` a bránám | **viz otázka 1** |
| VIS-10 | živá knihovna | 4 soubory, 1 obrazovka | sjednotit vzorník s komponentami, odstranit rozporná pravidla | build galerie, `source refs` | závisí na `VIS-01` až `VIS-09` |
| OPS-05/06 | canary runner a alerty | 8 souborů v `hunter/` | bounded workset, resume, budget, run summary, stale alert | restart po krocích, quota race | OPS-05 závisí na `OPS-03` (`blocked`) |

## Koš C. Lidské rozhodnutí nebo přístup

| ID | název | soubor | co přesně zbývá | ověření | blokující důvod |
| --- | --- | --- | --- | --- | --- |
| OPS-01 | provozní přístup | `hunter/README.md`, `hunter/systemd/` | vlastník, alert kanál, canary limit, okno, nulový budget | read-only inventář, `systemd-analyze verify` | **přístup + schválení**, Pi scope nikdo nepotvrdil |
| OPS-02 | readiness modelu a DB | `hunter/mapa.js`, `mozek.js`, `databaze.js` | platné NVIDIA/DB/Hlídač credentials a bounded inference | jeden skutečný 200 + zapsaný řádek | **chybějící přístup**, minulé sondy timeout a 401 |
| OPS-03 | RPC a grants v cíli | `0022_hunter_outreach.sql`, `hunter/databaze.js` | read-only ověřit cílový backend | izolované negativní role testy | **přístup** ke kanonickému Supabase |
| OPS-07/08 | canary a 72h | `hunter/systemd/` | jeden schválený canary, pak 48/72h | read-before/write/read-after | **okno a souhlas**, `OPS-01` až `OPS-06` před tím |
| NAT-01/02 | distribuční identita, origin | `ios/Papayai/*` | Apple team, bundle ID, Xcode 26+, scheme a auth kontrakt | `xcodebuild -list`, `-version` | **účet a toolchain**; NEVÍM, zda Xcode 26+ zde je |
| NAT-06/07 | archive a zařízení | `ios/Papayai.xcodeproj` | podepsaný archive, TestFlight, iPhone/iPad, VoiceOver | ASC processing, device checklist | **podpis a fyzická zařízení** |
| QAL-06 | pilot 5 lidí | `docs/rebuild/` | 5 pilotů, před/po scénář, 4/5 bez pomoci | počet kroků, čas, chybovost | **lidé**, automatizace to nenahradí |
| QAL-07 | neměnný kandidát | `preview/build.py`, `prime/brany.js` | finální běh na koncovém hashi, 0 P0 | celý manifest, jeden artefakt | závisí na QAL-03/04/05/06 a OPS-09 |
| REL-03/04 | release a pozorování | `docs/rebuild/`, `README.md` | staged deploy, smoke, promote, pak 24/48h a rollback drill | produkční smoke | **po schválení kandidáta** |
| REL-05 | App Store | `ios/Papayai/README.md` | odeslání, metadata, review notes | ASC processing | **souhlas + NAT-07** |
| SEC-05 | nový účet | 4 soubory, 2 obrazovky | provisioning solo workspace | dva nové účty v izolaci | závisí na `SEC-03`; signup fail-closed |
| LI-06 | otočení secretu | `20260919220000:53`, `li-discovery/README.md:157` | ruční `vault.update_secret` se stejným `id` | tvar proti `^[0-9a-f]{64}$`, ruční tick | **ruční operace nad produkční DB** |
| LI-07 | zapnutí plánovače | `20260919220000:78`-`:90` | zavolat `li_schedule_discovery(project_url)` s `service_role` | `li_discovery_tick()` vrací non-null | **ruční krok**, jinak Lov tiše vrací `null` |
| LI-10 | `worker.js` gitignorovaný | `.gitignore`, `build.mjs`, `supabase/config.toml` | viz otázka 5 | čistý klon + nasazení | dvě chybějící věci, obě volba |
| LI-11 | produkční nasazení | `supabase/migrations/*_li_*.sql` | migrace, TestFlight, tokeny na Pi, pilot | proti přesnému commitu | **vnější kanály** |
| LI-22 | oddělení dat | `20260926180000_vlastnictvi_dat.sql` | aplikovat a zavolat `prirad_vlastnika('<mail>')` | dva lidé, dvě sady řádků | **`service_role` nesmí do chatu ani repa** |
| VIS-13 | medailon v kůži Surface | `etalon.css:3126`, `pohyb.css:3206`, `console.css:74`/`:210` | viz otázka 2 | měření na 402, obě kůže, `:hover` potvrzený | **volba vlastníka** |
| ridic | obrazovka mimo nabídku | `preview/build.py:256`, `:371` | viz otázka 3 | `build` + klik v prohlížeči | **záměr není nikde napsaný** |

> **Oprava 28. 9. 2026 k LI-22:** „aplikovat a zavolat `prirad_vlastnika('<mail>')`“
> nestačí. Funkce (`supabase/migrations/20260926180000_vlastnictvi_dat.sql:497-531`)
> doplňuje vlastníka na řádku 19 osobních tabulek, `li_accounts` a
> `li_targets` (`:524-531`) a `li_leads.account` ani `li_companies.target`
> neplní. Po migraci proto zůstanou nevidět 490 z 502 leadů (filtr je
> `exists` přes `li_accounts`, `:612-626`, a 490 má `account is null`,
> `produkcni-audit.md:20`) a všech 515 firem (filtr je `exists` přes
> `li_targets`, `:634-647`, všech 515 má `target = null` a `li_targets` má
> 0 řádků, `produkcni-audit.md:22` a `:43`), a funkce je neobnoví. Chybí tu
> třetí lidský krok: co s 490 leady bez účtu a 515 firmami bez cíle. Počty
> jsou zaznamenaný snímek auditu, ne živý dotaz. Viz `tasks/plan-1.0.2.md`,
> Vlna 2 bod 2.5.

## Kandidáti z backlogu, které ledger nezná

Všichni mají oporu v `docs/16-backlog.md`; žádný není vymyšlený. Většina je
navíc psaná jako „jen David“ nebo „samostatná práce s vlastním zadáním“.

- **Sloučení obrazovek na 11**, bod 4, OTEVŘENÉ (`:742`): 33 obrazovek proti Davidovu „nejvýš 15“ (`:753`), mapa provedená jedním krokem (`:1520`, `:1540`). Ledger nemá jediný úkol; `tasks/todo.md:181` naopak píše „žádná obrazovka nechybí“.
- **Nastavení má moc obrazovek**, oddíl 2, OTEVŘENÉ (`:1101`): zkrácení se změřilo jen ~10 % (`:1133`-`:1135`), 4 šuplíky zůstaly 4. `UI-12` řeší Settings jako plochu, kritérium zkrácení nepokrývá.
- **`20260922000000_povoleni_rls.sql`** a **`20260922010000_li_search_usage_places.sql`** (`:29`-`:34`): „připravené, produkce je zatím neaplikovala“. `grep` v `tasks/todo.md` na obě jména nevrací nic; `LI-19` řeší jinou migraci (`tasks/todo.md:1766`).
- **`0004_bez_sazby.sql` a `0005_tym_snimek.sql`** (`:894`-`:908`): obojí „chybí dva kroky, které jsou jen Davidovy“, včetně `TYM_SUPABASE_URL` a `TYM_SUPABASE_KLIC` do Actions. V ledgeru ani jedno jméno nevystupuje.
- **Vypnout veřejnou registraci** (`:909`-`:911`) a **potvrzovací mail na `david@dsak.tech`** (`:886`, `:817`, `mailer_autoconfirm` vypnutý). V ledgeru jen jako pravidlo `tasks/todo.md:14`, ne jako práce.
- **31 rolovacích výjimek z 33 obrazovek** (`:1574`, `:1585`). Dnes ověřeno: `VYJIMKY` je v `preview/check.js:146`-`:640` (backlog uvádí staré `:123`-`:478`). Backlog výslovně píše, že to má být „samostatná práce s vlastním zadáním“.
- **Bod 8, pět podmínek okruhu 2** (`:870`-`:876`): čas změny a příznak smazání, faktury na sekvenci v DB, doplnit vlastníka (dnes ho nese 5 z 11 tabulek), první běh jednosměrný push s ručním potvrzením. Sekvence faktur ani jednosměrný push nemají ID.
- **Akordeonový detail člověka na obrazovce GitHub** (`:1211`): data už čtečka čte, nekreslí se. `UI-10` pracuje s plochou jako celek.
- **Export dat před migracemi 9 a 10** (`:887`-`:893`), hledané případy B, C, D. `grep` v ledgeru bez výsledku.
- **`HLIDAC_TOKEN`** (`:884`) pokryto `OPS-02`, ale jako tajemství, ne jako backlogová položka.

## Rozpor: stav v ledgeru vs důkazy v repu

1. **`VIS-11` je `implemented`, ale řádek `Zbývá` říká „Nepraveno“** (`tasks/todo.md:1816` proti `:1826`), přestože pod ním `:1828`-`:1834` popisuje opravu a její změření.
2. **`LI-20` je `implemented` a nedodělaný**: `pomocnik/package.json:9` stále obsahuje `lov-rizeni.test.js`, soubor v repu není. Dnes potvrzeno, ledger to přiznává na `tasks/todo.md:1786`.
3. **`LI-08` tvrdí „v tomto prostředí není žádná databáze“** (`tasks/todo.md:1630`), což je stav před opravou; `migrace-pg` dnes běží na PostgreSQL 17.11 (`:106`-`:119`) a migrace je v produkci.
4. **`QAL-07` a `QAL-03` stále citují full55 FAIL** (`:1428`, `:1372`), přestože poslední záznam je 71 bran, 71 exit 0 (`:101`-`:104`).
5. **`tasks/plan.md:605` počítá 107 úkolů** proti 108 v `tasks/todo.md:166`; odkazy `tasks/plan.md:613`-`:615` míří na posunuté řádky (LI-08 je na 1613, DAT-04 na 429, UI-06 na 1013).
6. **`tasks/plan.md:602`-`:603` říká „migrace neaplikovaná“** pro B2 a B1, ale obě jsou v produkci (`tasks/todo.md:56`-`:70`).
7. **`tasks/plan.md:497` říká, že `prime/brany.js` „není úplná release autorita“**, přestože `QAL-01` je `verified` a manifest má 71 bran.

`in-progress` položky samy se nerozporují: všech 38 má řádek `Zbývá` odpovídající stavu. Jediné místo, kde je napsané „hotovo 1.0.1“, je `§14` v `tasks/plan.md:552`-`:563`, a tam je **neodsškrtnutých všech 12 položek**.

## Otázky vlastníkovi

Odhad je v repu chyba, proto jsou tyto otázky, ne doporučení.

**1. Vizuální smlouva (`PLN-02`, `tasks/todo.md:361`, §14 `tasks/plan.md:552`).** Smlouva všech 43 ploch není schválená a `VIS-01` visí na „lidské vizuální akceptaci“ (`tasks/todo.md:712`). Zákaz mobilního zoomu je už zapsaný jako výslovný požadavek (`:808`, `:185`-`:190`).
- (a) Schválit `docs/48` pro všechny plochy → odemyká `VIS-01`→`VIS-10`→šest `UI-*`.
- (b) Schválit jen Scope a Pipeline, zbytek po jedné ploše → `VIS-10` a `UI-04/05/06/07/11` se posunou o nejméně týden.
- (c) Nechat otevřené, pracovat jen na `UI-03` → největší část vizuálního řetězu stojí.

**2. Medailon doku v kůži Surface (`VIS-13`, `tasks/todo.md:1855`-`:1865`).** Změřeno: klidový i hoverový `box-shadow` shodné, `translate` v obou `0px` (`:1859`). Smlouva materiálu to nepřekáčí, zakazuje jen *přecházet* stín.
- (a) Nereagovat, nic neměnit → úkol se zavírá jako „v kůži Surface hover není smlouva“.
- (b) Měnit jen stín, `translate:0 0` zůstává kvůli centrování → drobná změna v `console.css:74`.
- (c) Měnit stín i posun → nutné zrušit `translate:0 0 !important` na `console.css:210` a přepočítat geometrii mimo dnešní měření na 402.

**3. Obrazovka `ridic` (`VIS-12`, `tasks/todo.md:1847`, `tasks/plan.md:989`-`:992`).** Dnes ověřeno: je v `OBRAZOVKY` na `preview/build.py:256` a v `SEKCE` na `:371`, není v `MODULY`, a na rozdíl od `soukromi` a `knihovna` není napsané proč. Ledger v `tasks/todo.md:1847` uvádí staré `:238` a `:353`.
- (a) Patří do hlavní nabídky → přidat do `MODULY` i `MENU_SKUPINY`, vzor je z `VIS-12` (`tasks/todo.md:1841`).
- (b) Zůstane jen přes Index a `data-go` → dopsat důvod komentářem do `build.py`, jako u `soukromi` (`build.py:222`-`:225`).
- (c) Je to pracoviště pro víc lidí a nabídka má být užší → záměr se zapíše do `docs/16-backlog.md`.

**4. Migrace, co v repu leží a v ledgeru nejsou.** `20260922000000_povoleni_rls.sql` a `20260922010000_li_search_usage_places.sql` (45 souborů v `supabase/migrations/`) backlog píše jako neaplikované (`docs/16-backlog.md:29`-`:34`); repo neprokazuje dnešní stav produkce.
- (a) Ověřit read-only a nasadit obě → zavře RLS mezery mimo ledger.
- (b) Nechat ležet, protože `SEC-03` je stejně `blocked` → zbytečné migrace, které nikdo neodnese.
- (c) Nasadit jen `povoleni_rls` → poloviční stav, který je těžší vysvětlit.

**5. `worker.js` a chybějící `supabase/config.toml` (`LI-10`, `tasks/todo.md:1645`-`:1656`).** Dnes potvrzeno: `supabase/` obsahuje jen `functions`, `migrations`, `tests`; `worker.js` je gitignorovaný artefakt.
- (a) Zrušit gitignorování a commitnout `worker.js` → čistý klon je nasaditelný, ale generátor a artefakt žijí vedle sebe.
- (b) Nechat generátor a přidat bránu, která spadne bez `worker.js` → chyba je jasná, čistý klon pořád nenasaditelný.
- (c) Přestat generovat a psát ho rovnou v `index.ts` → nejméně kroků, ale je to změna cizího kódu Edge Function.

**6. Počet pracovišť automatizace (`LI-03`, `tasks/todo.md:1559`).** Ledger sám píše „zapsané, ne schválené Davidem“.
- (a) Pět obrazovek zůstane → `LI-03` se zavírá.
- (b) Sloučit na méně → `UI-09` a `VIS-12` se vracejí do práce.
- (c) Nechat otevřené a `UI-09` neposuzovat jako hotový → `QAL-02` zůstane otevřený.

**7. Kam patří `mezery` a `kompozice` u obrazovky bez záznamu (`tasks/todo.md:1891`).** Dnes je to tichá mezera: obrazovka bez záznamu se přeskočí jako `novych`.
- (a) Doplnit výjimku na `PLACHTY` a přepnout na pád → začne padat i při otevření plochy jako `.view[data-view]`.
- (b) Nechat varováním v souhrnu → tichá mezera zůstává, ale je vidět.
- (c) Nechat, protože 41 z 43 je v pořádku → mezera zůstává nezapsaná.
