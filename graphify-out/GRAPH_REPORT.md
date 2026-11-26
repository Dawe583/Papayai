# Graph Report - Papayai  (2026-11-25)

## Corpus Check
- 315 files · ~259,727 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 21 file(s) not represented in the graph (top: .css 18, (none) 2, .csv 1)

## Summary
- 2262 nodes · 5279 edges · 192 communities (124 shown, 68 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 167 edges (avg confidence: 0.9)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `09f4a8dc`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Tasks.jsx
- qr.js
- MorningBriefCard.jsx
- report.js
- li-hunt-po-uctatech.cjs
- Growth.jsx
- main.jsx
- Dashboard.jsx
- records.js
- Cash.jsx
- vault.js
- themeData.js
- AppearanceStudio.jsx
- format.js
- CashForecastPanel.jsx
- supabaseSync.js
- records.test.js
- auth-test.cjs
- Trends.jsx
- li-delete-guard-policy-scope.cjs
- li-discovery/index.ts
- react
- App.jsx
- idb.js
- useMarkets
- useStore
- 0001_zaklad.sql
- client.js
- selftest.js
- metrics.js
- 0015_li_schema.sql
- components/index.js
- Markets.jsx
- Portfolio.jsx
- 20260907211436_quant_security_integrity_hardening.sql
- lead-na-zakazku.cjs
- localDate
- Settings.jsx
- ref_node_assert
- Screener.jsx
- Insights.jsx
- money
- Converter.jsx
- 20260919120000_li_worker_contract.sql
- migrace-pg.cjs
- vlastnictvi-dat.cjs
- store.js
- li-worker-contract.cjs
- ref_node_fs
- Activity.jsx
- ClientInspector.jsx
- writeAppearance
- IndicatorPanel.jsx
- pg-shim.sql
- ref_node_path
- faktury-workspace.cjs
- Papayai: produktový směr, architektura a roadmapa webové aplikace
- manifest.json
- downloadText
- 4. Plan finalniho napojeni na Supabase (az prijde na radu)
- Papayai
- scopedStorage
- WatchlistView.jsx
- views/index.js
- Compare.jsx
- 0008_business_provoz.sql
- harness.py
- build.mjs
- 20260927030000_gh_token_sync.sql
- MarketTable.jsx
- CompareChart.jsx
- streaks.test.js
- 0007_business_lide.sql
- 20260927092000_li_vykon.sql
- public.faktury
- li-backend-discovery.cjs
- 2. Konkretni napady pro dalsi rozvoj PWA ("Crazy Personal OS")
- Wave 3 - Immediate Execution (4 Parallel Graph Nodes, D104-D107)
- 0016_li_limity.sql
- 0002_prihlaseni.sql
- PaymentForm.jsx
- 0013_crm_seo.sql
- li-job-requeue.cjs
- vercel.json
- 2. Aktuální aplikace: ověřený stav
- 6. Realizační graf: ověřitelné etapy
- test_safety.py
- 20261122000000_faktury_workspace.sql
- FiatRates.jsx
- fixtures.js
- heatmap.js
- 20260919220000_li_backend_secrets.sql
- proposed-expand.sql
- main
- CommandPalette.jsx
- InvoiceForm.jsx
- PortfolioSummary.jsx
- public.aktivity
- 20260926180000_vlastnictvi_dat.sql
- Local workspace laboratory, SEC01/SEC02
- 5. Prioritizované moduly a funkce
- 20260927010000_li_targets_vlastnik.sql
- 20260919210000_li_backend_discovery.sql
- 20260927150000_li_rozpocet_serazene.sql
- worker-entry.mjs
- FakeElement
- 0003_doplnky.sql
- 20260919240000_li_nvidia_model.sql
- 20260927020000_li_rozpocet.sql
- platform-stubs.sql
- D87 - Kompletní přestavba podle Whoop a Fomo (19. listopadu 2026)
- D89 - Market v2 design
- Q: Why did legacy client deep links fail in the migrated Vision shell?
- public.li_nvidia_exchange
- 0010_dph_a_vazby.sql
- @mui/material
- ClientForm.jsx
- ShortcutsModal.jsx
- li-discovery/deno.json
- public.ukoly
- 20260926161000_li_delete_guard_policy_scope.sql
- 20260927093000_li_indexy.sql
- Lab
- SafetyTests
- 3. Architektura pro budouci nativni iPhone aplikaci ve Swiftu
- 4. Cílová architektura
- lovec-hunt/deno.json
- Lovec-hunt: vypnutá legacy Edge Function
- 0014_automation_local.sql
- public.li_set_outreach_mode
- 20260927090000_li_24_7.sql
- pg-dukaz.sql
- LinkedIn database contract
- 0005_tym_snimek.sql
- public.smaz_ucet
- li_jobs_pending_unique
- li_jobs_pending_unique
- public.li_nvidia_exchange
- public.li_actions
- { klic, hlavicky, chyba, SLOVNIK }
- public.firma
- public.firma
- public.platby
- public.ukoly
- public.li_accounts
- public.li_companies
- public.li_jobs
- public.li_leads
- public.li_search_usage
- public.li_settings
- public.li_targets
- public.firma
- public.platby
- public.zakazky
- public.li_companies
- public.li_hunt_state
- public.li_hunt_state
- public.povoleni
- public.li_search_usage

## God Nodes (most connected - your core abstractions)
1. `react` - 58 edges
2. `localDate()` - 53 edges
3. `useStore()` - 47 edges
4. `money()` - 46 edges
5. `lucide-react` - 45 edges
6. `StoreProvider()` - 37 edges
7. `orez()` - 33 edges
8. `scopedStorage()` - 29 edges
9. `CashForUser()` - 29 edges
10. `formatPrice()` - 27 edges

## Surprising Connections (you probably didn't know these)
- `D106 (Node G10) - Offline Receipt & Contract Vault + CRM Activity Timeline` --references--> `ClientInspector()`  [INFERRED]
  docs/33-master-upgrade-plan-d104-d110.md → src/components/ClientInspector.jsx
- `A. Time-Boxing, Deep Work Focus Timer a hodinova efektivita zakazek` --references--> `JobInspector()`  [INFERRED]
  docs/32-personal-os-and-swift-blueprint.md → src/components/JobInspector.jsx
- `17. E4 lokální forecast: feasibility audit (2026-11-22)` --references--> `updateRecord()`  [INFERRED]
  docs/34-product-architecture-and-roadmap.md → src/data/records.js
- `3.1 Proc soucasny navrh D95-D98 pasuje primo do Swiftu` --references--> `mergeCollection()`  [INFERRED]
  docs/32-personal-os-and-swift-blueprint.md → src/data/records.js
- `2.3 Supabase, synchronizace a bezpečnost` --references--> `mergeCollection()`  [INFERRED]
  docs/34-product-architecture-and-roadmap.md → src/data/records.js

## Import Cycles
- None detected.

## Communities (192 total, 68 thin omitted)

### Community 0 - "Tasks.jsx"
Cohesion: 0.06
Nodes (74): BigNumber(), formatValue(), TONE_CLASS, JobsKanban(), ProgressRing(), ratioOf(), checklistStats(), classifyDeadline() (+66 more)

### Community 1 - "qr.js"
Cohesion: 0.10
Nodes (47): CompanyProfileCardForUser(), toFormState(), InvoiceQrModalForUser(), readPref(), text(), writePref(), cleanText(), COMPANY_PROFILE_EVENT (+39 more)

### Community 2 - "MorningBriefCard.jsx"
Cohesion: 0.11
Nodes (47): browserLocalStorage(), browserLocks(), MorningBriefCard(), savePreference(), toggleEnabled(), updateTime(), MorningBriefScheduler(), readBrowserBriefPreference() (+39 more)

### Community 3 - "report.js"
Cohesion: 0.11
Nodes (47): aktivni(), castka(), castkaCzk(), clientFinancials(), datumPlatby(), datumSplatnosti(), diffCalendarDays(), invoiceAging() (+39 more)

### Community 4 - "li-hunt-po-uctatech.cjs"
Cohesion: 0.06
Nodes (44): assert, beh, behovani(), cte(), fs, kod(), lovniUcet(), migrations (+36 more)

### Community 5 - "Growth.jsx"
Cohesion: 0.15
Nodes (46): 18. E3: importované leady pouze pro čtení v Growth a Store (2026-11-22), addDays(), buildFollowUpQueue(), buildLeadConversion(), buildProposalConversion(), CONTRACT_CYCLES, CONTRACT_STATUSES, contractFields() (+38 more)

### Community 6 - "main.jsx"
Cohesion: 0.04
Nodes (43): dependencies, @emotion/react, @emotion/styled, lucide-react, @mui/material, react, react-dom, @supabase/supabase-js (+35 more)

### Community 7 - "Dashboard.jsx"
Cohesion: 0.10
Nodes (36): Gauge(), ratioOf(), recoveryColor(), BUCKET_LABELS, buildDashboardActions(), fetchFiatRates(), fetchHistoricalCzkRate(), validDay() (+28 more)

### Community 8 - "records.js"
Cohesion: 0.10
Nodes (41): FIELDS, JobForm(), text(), FIELDS, PromiseForm(), text(), FIELDS, SubscriptionForm() (+33 more)

### Community 9 - "Cash.jsx"
Cohesion: 0.11
Nodes (40): Společné hranice lokálního pokračování E5/E6 (2026-11-22), amount(), currency(), deduplicateImportedPayments(), isIncome(), key(), matchImportedPayments(), reference() (+32 more)

### Community 10 - "vault.js"
Cohesion: 0.16
Nodes (30): AttachmentTrayForAccount(), shortTypeLabel(), toBlob(), ACTIVITY_TYPES, newId(), ALLOWED_MIME_TYPES, cleanStr(), closeVaultDB() (+22 more)

### Community 11 - "themeData.js"
Cohesion: 0.11
Nodes (28): handleReset(), THEME_OPTIONS, { createTheme }, require, APPEARANCE_KEY, applyAppearanceToDom(), buildAppThemeOptions(), CORNER_OPTIONS (+20 more)

### Community 12 - "AppearanceStudio.jsx"
Cohesion: 0.15
Nodes (23): AppearanceStudio(), handleResetDock(), handleSelectDockScreen(), updateField(), isSameAppearance(), MODE_ICONS, DOCK_ICONS, renderDockTab() (+15 more)

### Community 13 - "format.js"
Cohesion: 0.14
Nodes (21): Dlazdice(), Zmena(), CoinCard(), PriceChange(), CHANGE_STYLE, GlobalStats(), MarketChange(), rawNumber() (+13 more)

### Community 14 - "CashForecastPanel.jsx"
Cohesion: 0.13
Nodes (24): cashAmount(), CashForecastPanel(), CURRENCIES, EMPTY_DRAFT, estimateSummary(), forecastWarningText(), WARNING_TEXT, addDays() (+16 more)

### Community 15 - "supabaseSync.js"
Cohesion: 0.16
Nodes (25): arrOrEmpty(), coalesceOutbox(), dateOrNull(), enqueueAndSaveOutbox(), enqueueOutbox(), fkOrNull(), flushOutbox(), fromDbRow() (+17 more)

### Community 16 - "records.test.js"
Cohesion: 0.16
Nodes (26): computeJobFinancials(), daySlice(), DEFAULT_PHASES, invoiceLabel(), isExpensePayment(), isInvoicePaid(), JobInspector(), paymentLabel() (+18 more)

### Community 17 - "auth-test.cjs"
Cohesion: 0.08
Nodes (22): prototypes_e5_client_portal_portal_model_allowed_fields, buildClientPreview(), prototypes_e5_client_portal_portal_model_demo_project, ref_node_crypto, ref_node_module, ref_node_url, ref_node_vm, { ALLOWED_FIELDS, DEMO_PROJECT, buildClientPreview } (+14 more)

### Community 18 - "Trends.jsx"
Cohesion: 0.13
Nodes (14): CategoryGrid(), FearGreedGauge(), valueOf(), TrendingList(), fetchCategories(), getJson(), fetchFearGreed(), getJson() (+6 more)

### Community 19 - "li-delete-guard-policy-scope.cjs"
Cohesion: 0.07
Nodes (22): accounts, accountsBranch, accountsRefusal, added, addedFn, after, ALLOWED, assert (+14 more)

### Community 20 - "li-discovery/index.ts"
Cohesion: 0.08
Nodes (19): SHELL, client(), request(), cors, env, required, sameSecret(), service (+11 more)

### Community 21 - "react"
Cohesion: 0.14
Nodes (18): react, AlertForm(), AlertRow(), MarketSearch(), NewsStrip(), STRIP_STYLE, amountLabel(), PnL() (+10 more)

### Community 22 - "App.jsx"
Cohesion: 0.09
Nodes (25): activeRows(), applyPrivacyToDom(), COMMAND_SCREENS, currentRoute(), G_NAV_MAP, isEditableTarget(), NAV_SECTIONS, readPrivacy() (+17 more)

### Community 23 - "idb.js"
Cohesion: 0.15
Nodes (20): clearWorkspaceIDB(), computeAttentionCount(), IDB_NAME, IDB_STORE, IDB_VERSION, jeDatumText(), otevritDb(), prazdnyProstor() (+12 more)

### Community 24 - "useMarkets"
Cohesion: 0.17
Nodes (20): D88 - Market tracker podle Fomo (19. listopadu 2026), Důsledky, Kontext, Rozhodnutí, fetchChart(), fetchCoin(), fetchCrypto(), fetchGlobal() (+12 more)

### Community 25 - "useStore"
Cohesion: 0.10
Nodes (24): 5. Navrh dalsich vyvojovych vln (Roadmapa po D95), Vlna D96 - IndexedDB uloziste, Storage Persistence a App Badging, Vlna D97 - Danova rezerva, Cashflow projekce a Multi-mena (CZK / EUR / USD), Vlna D98 - Detail zakazky a klienta (Master-Detail Inspector), Vlna D99 - Finalni zapojeni Supabase Sync, Auth Passkeys a Web Push, D. Sjednoceny Net Worth Engine (Hotovost + Pohledavky + Krypto Portfolio + Multi-mena), D107 (Node G11) - Executive Monthly PDF/Markdown Report, Company Profile & Portfolio Pro, 12. E2 follow-up: další lokální data účtu (2026-11-22) (+16 more)

### Community 26 - "0001_zaklad.sql"
Cohesion: 0.11
Nodes (23): klienti_zmeneno, nabidky_zmeneno, naklady_zmeneno, platby_zakazka, platby_zmeneno, public.firma, public.klienti, public.nabidky (+15 more)

### Community 27 - "client.js"
Cohesion: 0.18
Nodes (23): formatSyncTime(), SupabaseCloudPanel(), activeConfig, bezpecnyStorage(), clearSupabaseConfig(), createActiveClient(), currentUser(), DEFAULT_SUPABASE_KEY (+15 more)

### Community 28 - "selftest.js"
Cohesion: 0.21
Nodes (16): TrendLine(), BAND_COLORS, bandClass(), VolatilityBadge(), project(), rad(), trendLabel(), trendLine() (+8 more)

### Community 29 - "metrics.js"
Cohesion: 0.19
Nodes (23): aktivni(), castka(), castkaCzk(), cisloFaze(), datum(), deriveMetrics(), focusBand(), focusScore() (+15 more)

### Community 30 - "0015_li_schema.sql"
Cohesion: 0.17
Nodes (22): public, li_accounts_zmeneno, li_actions_budget_idx, li_actions_lead_idx, li_companies_zmeneno, li_jobs_lead_idx, li_jobs_zmeneno, li_leads_account_idx (+14 more)

### Community 31 - "components/index.js"
Cohesion: 0.14
Nodes (10): lucide-react, CashFlowChart(), cleanId(), CryptoRow(), EmptyState(), iconForType(), NotificationCenter(), renderRow() (+2 more)

### Community 32 - "Markets.jsx"
Cohesion: 0.15
Nodes (15): src_components_index_segmented, RankBadge(), TOP, Radek(), TopMovers(), cislo(), KEYS, rankLabel() (+7 more)

### Community 33 - "Portfolio.jsx"
Cohesion: 0.23
Nodes (17): addHolding(), cenovaMapa(), kladneCislo(), portfolioStats(), readHoldings(), removeHolding(), seznam(), writeHoldings() (+9 more)

### Community 34 - "20260907211436_quant_security_integrity_hardening.sql"
Cohesion: 0.10
Nodes (15): pg_constraint, pg_policies, public.kontakty, klienti_kontakt_active_lower, klienti_stav_active, klienti_zdroj_active, kontakty_mail_active_lower, kontakty_tel_active (+7 more)

### Community 35 - "lead-na-zakazku.cjs"
Cohesion: 0.16
Nodes (21): ref_node_os, assert, cena(), cti(), dvojnasobina(), fs, hlavni(), kdo() (+13 more)

### Community 36 - "localDate"
Cohesion: 0.25
Nodes (19): safeAmount(), TasksCalendar(), handleSelectDay(), handleToday(), text(), buildMonthGrid(), collectCalendarEvents(), ensureBucket() (+11 more)

### Community 37 - "Settings.jsx"
Cohesion: 0.18
Nodes (15): Card(), TONE_CLASS, readStorageStatus(), EMPTY_MARKET_STATE, MARKET_STORAGE_KEY, readMarketState(), writeMarketState(), MarketContext (+7 more)

### Community 38 - "ref_node_assert"
Cohesion: 0.17
Nodes (13): ref_node_assert, ref_node_test, coinloreRateLimit(), fetchCoinLoreMarkets(), num(), adresy, marketsSource(), num() (+5 more)

### Community 39 - "Screener.jsx"
Cohesion: 0.20
Nodes (12): NUMERIC_FIELDS, parsovat(), pocatecniRaw(), ScreenerForm(), zobrazit(), ScreenerResults(), activeFilterCount(), cislo() (+4 more)

### Community 40 - "Insights.jsx"
Cohesion: 0.21
Nodes (19): aktivni(), castka(), cisloFaze(), datum(), datumVzniku(), denKlic(), denniNoveJobs(), denniZustatek() (+11 more)

### Community 41 - "money"
Cohesion: 0.21
Nodes (15): AllocationChart(), PALETA, platneRady(), ExecutiveReportModalForUser(), readTaxMode(), NetWorthCard(), buildPolylinePath(), PAD (+7 more)

### Community 42 - "Converter.jsx"
Cohesion: 0.22
Nodes (14): Converter(), FIELD_STYLE, grouped(), PRICES_STYLE, ROOT_STYLE, ROW_STYLE, USD_OPTION, PortfolioForm() (+6 more)

### Community 43 - "20260919120000_li_worker_contract.sql"
Cohesion: 0.12
Nodes (5): li_accounts_client_guard, li_actions_client_guard, li_jobs_client_guard, li_leads_client_guard, public.li_guard_client_write

### Community 44 - "migrace-pg.cjs"
Cohesion: 0.12
Nodes (16): data, dukaz, dukazRozpoctu, { execFileSync, spawnSync, spawn }, fs, have, migrace, NOVE (+8 more)

### Community 45 - "vlastnictvi-dat.cjs"
Cohesion: 0.11
Nodes (17): assert, bloky, dropyPlne, dropySablony, fs, li, LI_UCETEM, LI_VLASTNIK (+9 more)

### Community 46 - "store.js"
Cohesion: 0.23
Nodes (17): configured, appendFocusSession(), createRecord(), iso(), softDeleteRecord(), softDeleteRecords(), updateRecord(), EMPTY (+9 more)

### Community 47 - "li-worker-contract.cjs"
Cohesion: 0.16
Nodes (16): admin(), assert, begin(), claim(), db, finish(), fs, job() (+8 more)

### Community 48 - "ref_node_fs"
Cohesion: 0.12
Nodes (15): ref_node_child_process, ref_node_fs, cwd, result, ADRESAR, assert, BUILD, fs (+7 more)

### Community 49 - "Activity.jsx"
Cohesion: 0.24
Nodes (15): cistyId(), Sparkline(), Activity(), aktivni(), casovaOsa(), cisloFaze(), den(), denniAktivita() (+7 more)

### Community 50 - "ClientInspector.jsx"
Cohesion: 0.29
Nodes (14): ClientInspector(), computeClientFinancials(), daySlice(), extractEmail(), extractIco(), extractPhone(), formatActivityWhen(), isInvoicePaid() (+6 more)

### Community 51 - "writeAppearance"
Cohesion: 0.20
Nodes (12): App(), MenuSheet(), applyPalette(), applyTheme(), navigate(), onSearchKeyDown(), TopBar(), handleThemeToggle() (+4 more)

### Community 52 - "IndicatorPanel.jsx"
Cohesion: 0.33
Nodes (11): IndicatorPanel(), PANEL_STYLE, rsiBand(), rsiText(), ema(), latest(), rsi(), rsiValue() (+3 more)

### Community 53 - "pg-shim.sql"
Cohesion: 0.15
Nodes (4): auth.users, vault.create_secret(), vault.decrypted_secrets, vault.secrets

### Community 54 - "ref_node_path"
Cohesion: 0.14
Nodes (12): ref_node_path, assert, db, fs, migration, path, { PGlite }, tables (+4 more)

### Community 55 - "faktury-workspace.cjs"
Cohesion: 0.15
Nodes (12): assert, baseMigration, db, fs, migration, migrationPath, path, { PGlite } (+4 more)

### Community 56 - "Papayai: produktový směr, architektura a roadmapa webové aplikace"
Cohesion: 0.17
Nodes (11): 10. E1: lokální implementační checkpoint (2026-11-22), 14. Sync pull parity test (2026-11-22), 15. E3 lokální implementace follow-upů (2026-11-22), 16. E3 paralelní statická review (2026-11-22), 17. E4 lokální forecast: feasibility audit (2026-11-22), 3. Produktový směr, 7. Doporučený první implementační krok, 8. Veřejné zdroje a relevance (+3 more)

### Community 57 - "manifest.json"
Cohesion: 0.17
Nodes (11): background_color, description, display, icons, lang, name, orientation, scope (+3 more)

### Community 58 - "downloadText"
Cohesion: 0.36
Nodes (9): ExportButtons(), exportCSV(), exportJSON(), WRAPPER_STYLE, csvCell(), downloadText(), SLOUPCE, toCSV() (+1 more)

### Community 59 - "4. Plan finalniho napojeni na Supabase (az prijde na radu)"
Cohesion: 0.18
Nodes (10): 1. Diagnoza vychoziho stavu a co resi vlna D95, 2. Pravidla Apple HIG pro mobilni a desktopovou navigaci v PWA, 3. Technicke limity a schopnosti WebKit / iOS PWA (podklad pro architekturu), 4. Plan finalniho napojeni na Supabase (az prijde na radu), D95 - Apple UI, architektura PWA a plan dalsiho vyvoje (19. listopadu 2026), Doporuceny synchronizacni protokol (Outbox + LWW nad `zmeneno`), Local-First Data Engine, load() (+2 more)

### Community 60 - "Papayai"
Cohesion: 0.18
Nodes (10): Build, Data, Design, Konfigurace, Konvence, Market tracker (D88 a D89), Nasazení, Obrazovky (+2 more)

### Community 61 - "scopedStorage"
Cohesion: 0.33
Nodes (9): FocusTimerBarForUser(), formatClock(), MODES, readTimerState(), targetSecondsForMode(), writeTimerState(), normalize(), Segmented() (+1 more)

### Community 62 - "WatchlistView.jsx"
Cohesion: 0.40
Nodes (8): cena(), checkAlerts(), seznam(), splneno(), summarizeAlerts(), validateAlert(), seznam(), WatchlistView()

### Community 63 - "views/index.js"
Cohesion: 0.25
Nodes (6): readStored(), useDebounced(), useLocalState(), GROUPS, Search(), textOf()

### Community 64 - "Compare.jsx"
Cohesion: 0.36
Nodes (8): pricePoints(), priceValues(), unwrap(), CoinSelect(), Compare(), pole(), prices(), symbol()

### Community 65 - "0008_business_provoz.sql"
Cohesion: 0.29
Nodes (10): majetek_zmeneno, objednavky_zmeneno, predplatne_dalsi, predplatne_zmeneno, public.majetek, public.objednavky, public.predplatne, public.smlouvy (+2 more)

### Community 66 - "harness.py"
Cohesion: 0.20
Nodes (8): argparse, hashlib, os, re, subprocess, Local-only PG17 laboratory. Never runs against Supabase or a TCP endpoint., validate(), sys

### Community 67 - "build.mjs"
Cohesion: 0.20
Nodes (9): buildHash, css, cssPath, dist, distSwPath, js, publicDir, root (+1 more)

### Community 68 - "20260927030000_gh_token_sync.sql"
Cohesion: 0.22
Nodes (5): public.gh_token_po_smazani_uctatu, gh_token_po_smazani_uctatu, gh_tokeny_vlastnik, public.gh_tokeny, auth.users

### Community 69 - "MarketTable.jsx"
Cohesion: 0.27
Nodes (6): cisla(), CoinSparkline(), klavesa(), MarketTable(), SLOUPCE, Zmena()

### Community 70 - "CompareChart.jsx"
Cohesion: 0.47
Nodes (7): CompareChart(), useky(), cislo(), compareStats(), normalizeSeries(), pctChange(), stats()

### Community 71 - "streaks.test.js"
Cohesion: 0.44
Nodes (8): dayKey(), daySet(), heatDays(), key(), noteStreak(), den(), posun(), poznamka()

### Community 72 - "0007_business_lide.sql"
Cohesion: 0.31
Nodes (9): cesty_zmeneno, kontakty_klient, kontakty_zmeneno, public.cesty, public.kontakty, public.ukoly, public.klienti, ukoly_deadline (+1 more)

### Community 73 - "20260927092000_li_vykon.sql"
Cohesion: 0.20
Nodes (6): public.li_vykon(), public.li_vykon_ucet(), public.li_accounts, public.li_companies, public.li_leads, public.li_targets

### Community 74 - "public.faktury"
Cohesion: 0.29
Nodes (9): dotkni_faktury, faktury_klient, faktury_stav, faktury_zakazka, faktury_zmeneno, public.faktury, public.dotkni_se, public.klienti (+1 more)

### Community 75 - "li-backend-discovery.cjs"
Cohesion: 0.20
Nodes (5): assert, db, fs, path, {PGlite}

### Community 76 - "2. Konkretni napady pro dalsi rozvoj PWA ("Crazy Personal OS")"
Cohesion: 0.22
Nodes (8): 1. Co prinasi vlna D96 az D98 primo v PWA, 2. Konkretni napady pro dalsi rozvoj PWA ("Crazy Personal OS"), A. Time-Boxing, Deep Work Focus Timer a hodinova efektivita zakazek, B. Okamzity generator PDF faktur, QR Platba (SPD) a cenove nabidky, C. Predplatne, fixni naklady a 12mesicni Monte-Carlo / scenarova Runway, D96-D98 - Masterplan: Crazy Personal OS v PWA a prechod do nativniho Swiftu (19. listopadu 2026), E. Propojeni existujicich prototypu `hunter/`, `seo/` a `tym/` jako "Growth Studio", F. Lokalni prilohy a uctenky pres OPFS / IndexedDB Blob Store

### Community 77 - "Wave 3 - Immediate Execution (4 Parallel Graph Nodes, D104-D107)"
Cohesion: 0.22
Nodes (8): Current Verified Baseline (`df9a6d95`, live on `https://dsakapp.vercel.app`), D104 (Node G8) - Growth Studio, Proposals & Contracts Hub, D105 (Node G9) - Apple Craftsmanship, Dock Customizer, Tasks Calendar & Shortcuts, D106 (Node G10) - Offline Receipt & Contract Vault + CRM Activity Timeline, Papayai Master Upgrade Plan (D104-D110), Wave 3 - Immediate Execution (4 Parallel Graph Nodes, D104-D107), Wave 4 - Next Horizon (D108-D110, before Native Swift iPhone Client), setAppBadge()

### Community 78 - "0016_li_limity.sql"
Cohesion: 0.22
Nodes (4): public.li_enforce_working_hours, li_actions_hours_guard, public.li_setting_int(), public.li_settings

### Community 79 - "0002_prihlaseni.sql"
Cohesion: 0.31
Nodes (8): public.profily, public.zaloz_profil, novy_ucet, public.je_nas(), public.mail_pro_prezdivku(), public.povoleni, public.zaloz_profil(), auth.users

### Community 80 - "PaymentForm.jsx"
Cohesion: 0.47
Nodes (8): FIELDS, PaymentForm(), text(), vychoziCastka(), vychoziDatum(), vychoziDruh(), vychoziPopis(), paymentFields()

### Community 81 - "0013_crm_seo.sql"
Cohesion: 0.36
Nodes (8): public.schuzky, public.sekvence, public.seodata, schuzky_den, schuzky_zmeneno, sekvence_klient, sekvence_zmeneno, seodata_zmeneno

### Community 82 - "li-job-requeue.cjs"
Cohesion: 0.22
Nodes (7): assert, expire, fn, fs, path, requeue, sql

### Community 83 - "vercel.json"
Cohesion: 0.22
Nodes (8): buildCommand, cleanUrls, framework, installCommand, outputDirectory, rewrites, $schema, trailingSlash

### Community 84 - "2. Aktuální aplikace: ověřený stav"
Cohesion: 0.25
Nodes (8): 11. E2: lokální UID scope (2026-11-22), 2.1 Obrazovky a hlavní toky, 2.2 Data a hranice úložiště, 2.3 Supabase, synchronizace a bezpečnost, 2.4 Již implementované funkce a mezery, 2.5 Testy a ověřovací běhy, 2. Aktuální aplikace: ověřený stav, AttachmentTray()

### Community 85 - "6. Realizační graf: ověřitelné etapy"
Cohesion: 0.25
Nodes (8): 6. Realizační graf: ověřitelné etapy, E0. Přijetí směrů a pravidla přenosu dat, E1. Izolace workspace v Supabase schématu a RLS, E2. Lokální cache, IDB a outbox svázané s účtem, E3. Growth Follow-up Queue (P1 vertikální řez), E4. 13týdenní forecast (P2), E5. Validace Client Portal bez sdílení dat, E6. CSV bankovní import/párování (P4)

### Community 86 - "test_safety.py"
Cohesion: 0.25
Nodes (7): importlib_util, json, pathlib, Safety routing tests, no PostgreSQL/network needed., types, unittest, unittest_mock

### Community 87 - "20261122000000_faktury_workspace.sql"
Cohesion: 0.29
Nodes (7): public.dopln_workspace, public.faktury, faktury_vlastnik, faktury_workspace, public.dopln_vlastnika, vlastnik_faktury, workspace_faktury

### Community 88 - "FiatRates.jsx"
Cohesion: 0.32
Nodes (7): CURRENCIES, FiatRates(), format(), GRID_STYLE, ITEM_STYLE, numberOrNull(), ROOT_STYLE

### Community 89 - "fixtures.js"
Cohesion: 0.25
Nodes (7): CATEGORY_FIELDS, CHART_FIELDS, FIAT_FIELDS, FNG_FIELDS, GLOBAL_FIELDS, MARKET_FIELDS, TRENDING_FIELDS

### Community 90 - "heatmap.js"
Cohesion: 0.46
Nodes (6): BARVA, buildHeatmap(), cislo(), heatColor(), PRAZDNE, trida()

### Community 91 - "20260919220000_li_backend_secrets.sql"
Cohesion: 0.29
Nodes (5): public.li_discovery_config_status(), public.li_discovery_server_config(), public.li_discovery_tick(), vault.decrypted_secrets, vault.secrets

### Community 92 - "proposed-expand.sql"
Cohesion: 0.36
Nodes (7): public.app_capabilities(), public.workspace_memberships, public.workspaces, auth.users, public.klienti, public.zakazky, zakazky_workspace_klient

### Community 93 - "main"
Cohesion: 0.29
Nodes (6): 13. Aktuální ověření plánu (2026-11-22), 1. Metoda a jistota tvrzení, D96-D103: Complete Apple PWA Personal OS, Live Supabase Sync & Multi-Theme Studio, Shipped Waves (7 Graph Nodes -> `main` -> GitHub -> Vercel `https://dsakapp.vercel.app`), Verification Baseline, main()

### Community 94 - "CommandPalette.jsx"
Cohesion: 0.52
Nodes (6): CommandPalette(), daySlice(), isInvoicePaid(), PHASE_LABELS, safeAmount(), text()

### Community 95 - "InvoiceForm.jsx"
Cohesion: 0.52
Nodes (6): FIELDS, InvoiceForm(), text(), vychoziCastka(), vychoziStav(), invoiceFields()

### Community 96 - "PortfolioSummary.jsx"
Cohesion: 0.38
Nodes (5): pnlHint(), PortfolioSummary(), TILES_STYLE, StatTile(), TONE_CLASS

### Community 97 - "public.aktivity"
Cohesion: 0.48
Nodes (6): aktivity_dalsikdy, aktivity_kdy, aktivity_klient, aktivity_zmeneno, public.aktivity, public.klienti

### Community 98 - "20260926180000_vlastnictvi_dat.sql"
Cohesion: 0.29
Nodes (4): li_targets_vlastnik, public.dopln_vlastnika, public.li_targets, vlastnik_li_targets

### Community 100 - "Local workspace laboratory, SEC01/SEC02"
Cohesion: 0.29
Nodes (6): Commands, Exact rollback effect, Local workspace laboratory, SEC01/SEC02, Proposed expand, not cutover, Read-only catalog and remaining authorization, What is real, what is stubbed

### Community 101 - "5. Prioritizované moduly a funkce"
Cohesion: 0.33
Nodes (6): 5. Prioritizované moduly a funkce, P0. Izolace účtu/workspace, P1. Growth Follow-up Queue, P2. Krátkodobý cash forecast, P3. Client Delivery Portal, P4. Import výpisu a párování plateb

### Community 102 - "20260927010000_li_targets_vlastnik.sql"
Cohesion: 0.33
Nodes (4): public.dopln_vlastnika_cile, li_targets_vlastnik, public.li_targets, vlastnik_cilu_pred_vlozenim

### Community 105 - "worker-entry.mjs"
Cohesion: 0.33
Nodes (5): ref_lihunt_beh_js, ref_lihunt_klic_js, ref_lihunt_profile_research_js, proved, researchPerson

### Community 107 - "0003_doplnky.sql"
Cohesion: 0.40
Nodes (4): checklisty_zmeneno, dotkni_checklisty, public.checklisty, public.dotkni_se

### Community 109 - "20260927020000_li_rozpocet.sql"
Cohesion: 0.40
Nodes (5): public.li_record_search_usage(), public.li_remaining_search_budget(), public.li_search_credit_limit(), public.li_search_usage, public.li_settings

### Community 111 - "D87 - Kompletní přestavba podle Whoop a Fomo (19. listopadu 2026)"
Cohesion: 0.40
Nodes (4): D87 - Kompletní přestavba podle Whoop a Fomo (19. listopadu 2026), Důsledky, Kontext, Rozhodnutí

### Community 112 - "D89 - Market v2 design"
Cohesion: 0.40
Nodes (4): D89 - Market v2 design, Dusledky, Kontext, Rozhodnuti

### Community 113 - "Q: Why did legacy client deep links fail in the migrated Vision shell?"
Cohesion: 0.40
Nodes (4): Answer, Outcome, Q: Why did legacy client deep links fail in the migrated Vision shell?, Source Nodes

### Community 114 - "public.li_nvidia_exchange"
Cohesion: 0.40
Nodes (3): net.http_request_queue, public.li_nvidia_exchange(), vault.decrypted_secrets

### Community 115 - "0010_dph_a_vazby.sql"
Cohesion: 0.40
Nodes (4): public.naklady, naklady_zakazka, public.ukoly, ukoly_splneno

### Community 116 - "@mui/material"
Cohesion: 0.40
Nodes (4): @mui/material, lightTheme, theme, DEFAULT_APPEARANCE

### Community 117 - "ClientForm.jsx"
Cohesion: 0.70
Nodes (4): ClientForm(), text(), clientFields(), validateClient()

### Community 118 - "ShortcutsModal.jsx"
Cohesion: 0.50
Nodes (4): GLOBAL_SHORTCUTS, NAV_SHORTCUTS, renderKeys(), ShortcutsModal()

### Community 119 - "li-discovery/deno.json"
Cohesion: 0.40
Nodes (4): compilerOptions, lib, //imports, //lib

### Community 120 - "public.ukoly"
Cohesion: 0.50
Nodes (4): public.klienti, public.ukoly, ukoly_klient, ukoly_zakazka

### Community 121 - "20260926161000_li_delete_guard_policy_scope.sql"
Cohesion: 0.50
Nodes (3): li_accounts_client_guard, li_leads_client_guard, public.li_guard_client_write

### Community 122 - "20260927093000_li_indexy.sql"
Cohesion: 0.60
Nodes (4): li_leads_plan_idx, li_leads_schvaleni_idx, li_leads_udrzba_idx, public.li_leads

### Community 126 - "3. Architektura pro budouci nativni iPhone aplikaci ve Swiftu"
Cohesion: 0.50
Nodes (4): 3.1 Proc soucasny navrh D95-D98 pasuje primo do Swiftu, 3.2 Doporuceny nativni stack (az prijde cas na iOS klient), 3.3 Doporucene poradi kroku az do finale, 3. Architektura pro budouci nativni iPhone aplikaci ve Swiftu

### Community 127 - "4. Cílová architektura"
Cohesion: 0.50
Nodes (4): 4.1 Moduly a odpovědnosti, 4.2 Sdílená data, offline a konflikty, 4.3 Oprávnění a bezpečnost, 4. Cílová architektura

### Community 128 - "lovec-hunt/deno.json"
Cohesion: 0.50
Nodes (3): compilerOptions, lib, tasks

### Community 129 - "Lovec-hunt: vypnutá legacy Edge Function"
Cohesion: 0.50
Nodes (3): Lovec-hunt: vypnutá legacy Edge Function, Ověření bez sítě a credentials, Zdroj není důkaz nasazení

### Community 130 - "0014_automation_local.sql"
Cohesion: 0.50
Nodes (3): automation_accounts, automation_actions, automation_leads

### Community 131 - "public.li_set_outreach_mode"
Cohesion: 0.50
Nodes (3): public.li_set_outreach_mode(), public.li_accounts, public.li_settings

### Community 135 - "LinkedIn database contract"
Cohesion: 0.50
Nodes (3): Deployment contract, LinkedIn database contract, Which tests need PGlite

## Knowledge Gaps
- **416 isolated node(s):** `root`, `dist`, `cssPath`, `css`, `js` (+411 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 780 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **68 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `Tasks.jsx`, `qr.js`, `MorningBriefCard.jsx`, `Growth.jsx`, `main.jsx`, `Dashboard.jsx`, `records.js`, `Cash.jsx`, `vault.js`, `themeData.js`, `AppearanceStudio.jsx`, `CashForecastPanel.jsx`, `records.test.js`, `Trends.jsx`, `App.jsx`, `useMarkets`, `client.js`, `components/index.js`, `Markets.jsx`, `Portfolio.jsx`, `localDate`, `Settings.jsx`, `Screener.jsx`, `Insights.jsx`, `money`, `Converter.jsx`, `store.js`, `Activity.jsx`, `ClientInspector.jsx`, `scopedStorage`, `WatchlistView.jsx`, `views/index.js`, `Compare.jsx`, `PaymentForm.jsx`, `CommandPalette.jsx`, `InvoiceForm.jsx`, `ClientForm.jsx`, `ShortcutsModal.jsx`?**
  _High betweenness centrality (0.071) - this node is a cross-community bridge._
- **Why does `main()` connect `main` to `useStore`, `harness.py`, `Lab`, `Growth.jsx`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._
- **Why does `localDate()` connect `localDate` to `Tasks.jsx`, `Portfolio.jsx`, `MorningBriefCard.jsx`, `report.js`, `Growth.jsx`, `Settings.jsx`, `records.js`, `money`, `Cash.jsx`, `CashForecastPanel.jsx`, `store.js`, `records.test.js`, `PaymentForm.jsx`, `ClientInspector.jsx`, `idb.js`, `InvoiceForm.jsx`?**
  _High betweenness centrality (0.022) - this node is a cross-community bridge._
- **What connects `root`, `dist`, `cssPath` to the rest of the system?**
  _416 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Tasks.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06134453781512605 - nodes in this community are weakly interconnected._
- **Should `qr.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09898989898989899 - nodes in this community are weakly interconnected._
- **Should `MorningBriefCard.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.10774410774410774 - nodes in this community are weakly interconnected._