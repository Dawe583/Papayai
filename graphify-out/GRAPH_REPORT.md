# Graph Report - Papayai  (2026-11-19)

## Corpus Check
- 378 files · ~417,582 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 21 file(s) not represented in the graph (top: .css 17, (none) 2, .jsonl 2)

## Summary
- 2161 nodes · 4842 edges · 174 communities (110 shown, 64 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 185 edges (avg confidence: 0.91)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `6b76b479`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- records.js
- ref_node_assert
- Tasks.jsx
- Growth.jsx
- ua-arch-analyze.js
- harness.py
- lead-na-zakazku.cjs
- Trends.jsx
- li-delete-guard-policy-scope.cjs
- li-discovery/index.ts
- streaks.test.js
- formatPercent
- 0001_zaklad.sql
- App.jsx
- main.jsx
- li-worker-contract.cjs
- 0015_li_schema.sql
- react
- 2.2 Data layer (src/data/)
- 20260907211436_quant_security_integrity_hardening.sql
- Screener.jsx
- Cash.jsx
- li-hunt-po-uctatech.cjs
- li-rozpocet.cjs
- Converter.jsx
- Markets
- 20260919120000_li_worker_contract.sql
- migrace-pg.cjs
- vlastnictvi-dat.cjs
- ref_node_fs
- R1 – Codebase report – Papayai (Papayai PWA)
- Search.jsx
- formatPrice
- components/index.js
- ref_node_test
- auth-test.cjs
- gen-batch-1.mjs
- scenarios.js
- pg-shim.sql
- Dashboard.jsx
- Insights.jsx
- Activity.jsx
- AppearanceStudio.jsx
- manifest.json
- R2 – Papayai produktová & roadmapová analýza
- Papayai
- Markets.jsx
- 0008_business_provoz.sql
- 20260927030000_gh_token_sync.sql
- format.js
- 0007_business_lide.sql
- 20260927092000_li_vykon.sql
- li-backend-discovery.cjs
- qr.js
- 0016_li_limity.sql
- 0002_prihlaseni.sql
- 0013_crm_seo.sql
- li-job-requeue.cjs
- R3: ověření a brány - stav v hlavním strome (Papayai @ main, f2260ab0)
- gen-batch3.cjs
- vercel.json
- build.mjs
- FiatRates.jsx
- AppearanceStudio
- fixtures.js
- 20260919220000_li_backend_secrets.sql
- ref_node_path
- proposed-expand.sql
- ua-inline-validate.cjs
- 20260926180000_vlastnictvi_dat.sql
- NotificationToggle.jsx
- public.aktivity
- 20260927010000_li_targets_vlastnik.sql
- 0003_doplnky.sql
- 20260919210000_li_backend_discovery.sql
- 20260927150000_li_rozpocet_serazene.sql
- worker-entry.mjs
- vault.js
- 20260919240000_li_nvidia_model.sql
- 20260927020000_li_rozpocet.sql
- platform-stubs.sql
- D89 - Market v2 design
- Q: Why did legacy client deep links fail in the migrated Vision shell?
- public.li_nvidia_exchange
- 0010_dph_a_vazby.sql
- ref_fs
- li-discovery/deno.json
- public.ukoly
- 20260926161000_li_delete_guard_policy_scope.sql
- 20260927093000_li_indexy.sql
- D88 - Market tracker podle Fomo (19. listopadu 2026)
- client.js
- lovec-hunt/deno.json
- Lovec-hunt: vypnutá legacy Edge Function
- 0014_automation_local.sql
- public.li_set_outreach_mode
- 20260927090000_li_24_7.sql
- pg-dukaz.sql
- LinkedIn database contract
- supabaseSync.js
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
- idb.js
- store.js
- IndicatorPanel.jsx
- writeAppearance
- D95 - Apple UI, architektura PWA a plan dalsiho vyvoje (19. listopadu 2026)
- records.test.js
- Compare.jsx
- CompareChart.jsx
- public.faktury
- TasksCalendar.jsx
- localDate
- ClientInspector.jsx
- Local workspace laboratory, SEC01/SEC02
- MarketTable.jsx
- InvoiceForm.jsx
- PaymentForm.jsx

## God Nodes (most connected - your core abstractions)
1. `react` - 56 edges
2. `localDate()` - 53 edges
3. `money()` - 46 edges
4. `lucide-react` - 44 edges
5. `2.2 Data layer (src/data/)` - 39 edges
6. `StoreProvider()` - 34 edges
7. `orez()` - 33 edges
8. `useStore()` - 30 edges
9. `Cash()` - 30 edges
10. `formatPrice()` - 28 edges

## Surprising Connections (you probably didn't know these)
- `D106 (Node G10) - Offline Receipt & Contract Vault + CRM Activity Timeline` --references--> `ClientInspector()`  [INFERRED]
  docs/33-master-upgrade-plan-d104-d110.md → src/components/ClientInspector.jsx
- `A. Time-Boxing, Deep Work Focus Timer a hodinova efektivita zakazek` --references--> `JobInspector()`  [INFERRED]
  docs/32-personal-os-and-swift-blueprint.md → src/components/JobInspector.jsx
- `2.5 Data flow` --references--> `load()`  [INFERRED]
  .ua/research/R1-codebase.md → src/data/client.js
- `2.2 Data layer (src/data/)` --references--> `useStableCallback()`  [INFERRED]
  .ua/research/R1-codebase.md → src/data/hooks.js
- `3.1 Proc soucasny navrh D95-D98 pasuje primo do Swiftu` --references--> `mergeCollection()`  [INFERRED]
  docs/32-personal-os-and-swift-blueprint.md → src/data/records.js

## Import Cycles
- None detected.

## Communities (174 total, 64 thin omitted)

### Community 0 - "records.js"
Cohesion: 0.12
Nodes (34): ClientForm(), text(), FIELDS, JobForm(), text(), ACTIVITY_TYPES, activityFields(), activityTimestamp() (+26 more)

### Community 1 - "ref_node_assert"
Cohesion: 0.19
Nodes (17): ref_node_assert, TrendLine(), BAND_COLORS, bandClass(), VolatilityBadge(), project(), rad(), trendLabel() (+9 more)

### Community 2 - "Tasks.jsx"
Cohesion: 0.05
Nodes (81): BigNumber(), formatValue(), TONE_CLASS, FocusTimerBar(), formatClock(), MODES, readTimerState(), targetSecondsForMode() (+73 more)

### Community 3 - "Growth.jsx"
Cohesion: 0.17
Nodes (39): addDays(), buildLeadConversion(), buildProposalConversion(), CONTRACT_CYCLES, CONTRACT_STATUSES, contractFields(), contractMetrics(), copyObj() (+31 more)

### Community 4 - "ua-arch-analyze.js"
Cohesion: 0.05
Nodes (34): allPaths, args, crossCategory, crossCategoryEdges, dataPipeline, dependencyDirection, deploymentTopology, directoryGroups (+26 more)

### Community 5 - "harness.py"
Cohesion: 0.09
Nodes (18): argparse, hashlib, importlib_util, json, os, pathlib, re, subprocess (+10 more)

### Community 6 - "lead-na-zakazku.cjs"
Cohesion: 0.16
Nodes (21): ref_node_os, assert, cena(), cti(), dvojnasobina(), fs, hlavni(), kdo() (+13 more)

### Community 7 - "Trends.jsx"
Cohesion: 0.13
Nodes (14): CategoryGrid(), FearGreedGauge(), valueOf(), TrendingList(), fetchCategories(), getJson(), fetchFearGreed(), getJson() (+6 more)

### Community 8 - "li-delete-guard-policy-scope.cjs"
Cohesion: 0.07
Nodes (22): accounts, accountsBranch, accountsRefusal, added, addedFn, after, ALLOWED, assert (+14 more)

### Community 9 - "li-discovery/index.ts"
Cohesion: 0.08
Nodes (19): SHELL, client(), request(), cors, env, required, sameSecret(), service (+11 more)

### Community 10 - "streaks.test.js"
Cohesion: 0.38
Nodes (9): 4. Plan finalniho napojeni na Supabase (az prijde na radu), dayKey(), daySet(), heatDays(), key(), noteStreak(), den(), posun() (+1 more)

### Community 11 - "formatPercent"
Cohesion: 0.17
Nodes (16): Dlazdice(), Zmena(), CoinCard(), PriceChange(), CHANGE_STYLE, GlobalStats(), MarketChange(), rawNumber() (+8 more)

### Community 12 - "0001_zaklad.sql"
Cohesion: 0.11
Nodes (23): klienti_zmeneno, nabidky_zmeneno, naklady_zmeneno, platby_zakazka, platby_zmeneno, public.firma, public.klienti, public.nabidky (+15 more)

### Community 13 - "App.jsx"
Cohesion: 0.09
Nodes (26): activeRows(), applyPrivacyToDom(), COMMAND_SCREENS, currentRoute(), G_NAV_MAP, isEditableTarget(), NAV_SECTIONS, readPrivacy() (+18 more)

### Community 14 - "main.jsx"
Cohesion: 0.04
Nodes (43): dependencies, @emotion/react, @emotion/styled, lucide-react, @mui/material, react, react-dom, @supabase/supabase-js (+35 more)

### Community 15 - "li-worker-contract.cjs"
Cohesion: 0.12
Nodes (20): D87 - Kompletní přestavba podle Whoop a Fomo (19. listopadu 2026), Důsledky, Kontext, Rozhodnutí, admin(), assert, begin(), claim() (+12 more)

### Community 16 - "0015_li_schema.sql"
Cohesion: 0.17
Nodes (22): public, li_accounts_zmeneno, li_actions_budget_idx, li_actions_lead_idx, li_companies_zmeneno, li_jobs_lead_idx, li_jobs_zmeneno, li_leads_account_idx (+14 more)

### Community 17 - "react"
Cohesion: 0.19
Nodes (19): react, AlertForm(), cena(), checkAlerts(), seznam(), splneno(), summarizeAlerts(), validateAlert() (+11 more)

### Community 18 - "2.2 Data layer (src/data/)"
Cohesion: 0.24
Nodes (17): Rozhodnutí, fetchChart(), fetchCoin(), fetchCrypto(), fetchGlobal(), fetchMarkets(), getJson(), MAP (+9 more)

### Community 19 - "20260907211436_quant_security_integrity_hardening.sql"
Cohesion: 0.10
Nodes (15): pg_constraint, pg_policies, public.kontakty, klienti_kontakt_active_lower, klienti_stav_active, klienti_zdroj_active, kontakty_mail_active_lower, kontakty_tel_active (+7 more)

### Community 20 - "Screener.jsx"
Cohesion: 0.19
Nodes (13): NUMERIC_FIELDS, parsovat(), pocatecniRaw(), ScreenerForm(), zobrazit(), ScreenerResults(), activeFilterCount(), cislo() (+5 more)

### Community 21 - "Cash.jsx"
Cohesion: 0.07
Nodes (58): Current Verified Baseline (`df9a6d95`, live on `https://dsakapp.vercel.app`), D104 (Node G8) - Growth Studio, Proposals & Contracts Hub, D105 (Node G9) - Apple Craftsmanship, Dock Customizer, Tasks Calendar & Shortcuts, D106 (Node G10) - Offline Receipt & Contract Vault + CRM Activity Timeline, D107 (Node G11) - Executive Monthly PDF/Markdown Report, Company Profile & Portfolio Pro, Papayai Master Upgrade Plan (D104-D110), Wave 3 - Immediate Execution (4 Parallel Graph Nodes, D104-D107), Wave 4 - Next Horizon (D108-D110, before Native Swift iPhone Client) (+50 more)

### Community 22 - "li-hunt-po-uctatech.cjs"
Cohesion: 0.12
Nodes (28): assert, beh, behovani(), cte(), fs, kod(), lovniUcet(), migrations (+20 more)

### Community 23 - "li-rozpocet.cjs"
Cohesion: 0.13
Nodes (16): assert, chovani(), fs, kod(), migrations, MUTACE, ok(), os (+8 more)

### Community 24 - "Converter.jsx"
Cohesion: 0.22
Nodes (14): Converter(), FIELD_STYLE, grouped(), PRICES_STYLE, ROOT_STYLE, ROW_STYLE, USD_OPTION, PortfolioForm() (+6 more)

### Community 25 - "Markets"
Cohesion: 0.14
Nodes (15): Visual & Navigation System, RankBadge(), TOP, Radek(), TopMovers(), Watchlist(), cislo(), KEYS (+7 more)

### Community 26 - "20260919120000_li_worker_contract.sql"
Cohesion: 0.12
Nodes (5): li_accounts_client_guard, li_actions_client_guard, li_jobs_client_guard, li_leads_client_guard, public.li_guard_client_write

### Community 27 - "migrace-pg.cjs"
Cohesion: 0.12
Nodes (16): data, dukaz, dukazRozpoctu, { execFileSync, spawnSync, spawn }, fs, have, migrace, NOVE (+8 more)

### Community 28 - "vlastnictvi-dat.cjs"
Cohesion: 0.11
Nodes (17): assert, bloky, dropyPlne, dropySablony, fs, li, LI_UCETEM, LI_VLASTNIK (+9 more)

### Community 29 - "ref_node_fs"
Cohesion: 0.12
Nodes (16): ref_node_child_process, ref_node_fs, ref_node_url, cwd, result, ADRESAR, assert, BUILD (+8 more)

### Community 30 - "R1 – Codebase report – Papayai (Papayai PWA)"
Cohesion: 0.13
Nodes (15): usePolling(), 1. Executive summary, 2.3 Views (13, src/views/), 2.4 Stylování & build, 2.5 Data flow, 2. Architecture map, 3. What exists today (facts from files), 4.1 Termíny – existují v DB (+7 more)

### Community 31 - "Search.jsx"
Cohesion: 0.33
Nodes (7): readStored(), useDebounced(), useLocalState(), useStableCallback(), GROUPS, Search(), textOf()

### Community 32 - "formatPrice"
Cohesion: 0.17
Nodes (11): AlertRow(), MarketSearch(), amountLabel(), PnL(), PortfolioRow(), pnlHint(), PortfolioSummary(), TILES_STYLE (+3 more)

### Community 33 - "components/index.js"
Cohesion: 0.11
Nodes (13): lucide-react, CashFlowChart(), cleanId(), EmptyState(), iconForType(), NotificationCenter(), GLOBAL_SHORTCUTS, NAV_SHORTCUTS (+5 more)

### Community 34 - "ref_node_test"
Cohesion: 0.19
Nodes (12): ref_node_test, coinloreRateLimit(), fetchCoinLoreMarkets(), num(), adresy, marketsSource(), num(), safeFetchGlobal() (+4 more)

### Community 35 - "auth-test.cjs"
Cohesion: 0.14
Nodes (12): ref_node_crypto, ref_node_module, ref_node_vm, assert, fs, MUTACE, source, {stripTypeScriptTypes} (+4 more)

### Community 36 - "gen-batch-1.mjs"
Cohesion: 0.13
Nodes (12): ref_path, batch, batches, chunkSize, d, edges, extractorTableSum, groupFiles (+4 more)

### Community 37 - "scenarios.js"
Cohesion: 0.17
Nodes (27): D96-D103: Complete Apple PWA Personal OS, Live Supabase Sync & Multi-Theme Studio, Shipped Waves (7 Graph Nodes -> `main` -> GitHub -> Vercel `https://dsakapp.vercel.app`), Verification Baseline, buildPolylinePath(), PAD, RunwaySimulator(), SCENARIOS, signedMoney() (+19 more)

### Community 38 - "pg-shim.sql"
Cohesion: 0.15
Nodes (4): auth.users, vault.create_secret(), vault.decrypted_secrets, vault.secrets

### Community 39 - "Dashboard.jsx"
Cohesion: 0.08
Nodes (54): CryptoRow(), Gauge(), ratioOf(), recoveryColor(), fetchFiatRates(), aktivni(), castka(), cisloFaze() (+46 more)

### Community 40 - "Insights.jsx"
Cohesion: 0.07
Nodes (72): D95 - Apple Titanium/Cobalt UI & Local-First Work OS, Devin Multi-Agent Configuration, Next Roadmap Waves, CommandPalette(), daySlice(), isInvoicePaid(), PHASE_LABELS, safeAmount() (+64 more)

### Community 41 - "Activity.jsx"
Cohesion: 0.24
Nodes (15): cistyId(), Sparkline(), Activity(), aktivni(), casovaOsa(), cisloFaze(), den(), denniAktivita() (+7 more)

### Community 42 - "AppearanceStudio.jsx"
Cohesion: 0.11
Nodes (30): isSameAppearance(), MODE_ICONS, createAppTheme(), lightTheme, { createTheme }, require, theme, APPEARANCE_KEY (+22 more)

### Community 43 - "manifest.json"
Cohesion: 0.17
Nodes (11): background_color, description, display, icons, lang, name, orientation, scope (+3 more)

### Community 44 - "R2 – Papayai produktová & roadmapová analýza"
Cohesion: 0.17
Nodes (11): 1. Produktová vize (současná), 2. Současný stav vs. vize – propast, 3. Roadmapové návrhy – 12 položek, 4. Struktura priorit – vlny + rationale, 5. Nekonvenční nápady z branch (evidence: branch archaeology, 20. listopadu 2026), 6. Uncommitted/untracked – obsazená, 7. Důkaz a limity (honesty – evidence-based), R2 – Papayai produktová & roadmapová analýza (+3 more)

### Community 45 - "Papayai"
Cohesion: 0.18
Nodes (10): Build, Data, Design, Konfigurace, Konvence, Market tracker (D88 a D89), Nasazení, Obrazovky (+2 more)

### Community 46 - "Markets.jsx"
Cohesion: 0.25
Nodes (10): Heatmap(), jmena(), src_components_index_segmented, BARVA, buildHeatmap(), cislo(), heatColor(), PRAZDNE (+2 more)

### Community 47 - "0008_business_provoz.sql"
Cohesion: 0.29
Nodes (10): majetek_zmeneno, objednavky_zmeneno, predplatne_dalsi, predplatne_zmeneno, public.majetek, public.objednavky, public.predplatne, public.smlouvy (+2 more)

### Community 48 - "20260927030000_gh_token_sync.sql"
Cohesion: 0.22
Nodes (5): public.gh_token_po_smazani_uctatu, gh_token_po_smazani_uctatu, gh_tokeny_vlastnik, public.gh_tokeny, auth.users

### Community 49 - "format.js"
Cohesion: 0.18
Nodes (13): AllocationChart(), PALETA, platneRady(), NewsStrip(), STRIP_STYLE, cistyId(), PriceChart(), compact() (+5 more)

### Community 50 - "0007_business_lide.sql"
Cohesion: 0.31
Nodes (9): cesty_zmeneno, kontakty_klient, kontakty_zmeneno, public.cesty, public.kontakty, public.ukoly, public.klienti, ukoly_deadline (+1 more)

### Community 51 - "20260927092000_li_vykon.sql"
Cohesion: 0.20
Nodes (6): public.li_vykon(), public.li_vykon_ucet(), public.li_accounts, public.li_companies, public.li_leads, public.li_targets

### Community 52 - "li-backend-discovery.cjs"
Cohesion: 0.20
Nodes (5): assert, db, fs, path, {PGlite}

### Community 53 - "qr.js"
Cohesion: 0.08
Nodes (56): @mui/material, Card(), TONE_CLASS, CompanyProfileCard(), toFormState(), InvoiceQrModal(), readPref(), text() (+48 more)

### Community 54 - "0016_li_limity.sql"
Cohesion: 0.22
Nodes (4): public.li_enforce_working_hours, li_actions_hours_guard, public.li_setting_int(), public.li_settings

### Community 55 - "0002_prihlaseni.sql"
Cohesion: 0.31
Nodes (8): public.profily, public.zaloz_profil, novy_ucet, public.je_nas(), public.mail_pro_prezdivku(), public.povoleni, public.zaloz_profil(), auth.users

### Community 56 - "0013_crm_seo.sql"
Cohesion: 0.36
Nodes (8): public.schuzky, public.sekvence, public.seodata, schuzky_den, schuzky_zmeneno, sekvence_klient, sekvence_zmeneno, seodata_zmeneno

### Community 57 - "li-job-requeue.cjs"
Cohesion: 0.22
Nodes (7): assert, expire, fn, fs, path, requeue, sql

### Community 58 - "R3: ověření a brány - stav v hlavním strome (Papayai @ main, f2260ab0)"
Cohesion: 0.22
Nodes (8): 1. Aktuální stav ověření v hlavním strome, 2. Brány - kde žijí a co měří, 3. Stav buildu a dist, 4. Stav datových adresářů (hunter, seo, tym), 5. GAPS - chybějící brány/testy pro nové functionality, 6. Doporučení budoucí strategie verifikace, 7. Evidence (příkazy a výstupy, změřené dnes), R3: ověření a brány - stav v hlavním strome (Papayai @ main, f2260ab0)

### Community 59 - "gen-batch3.cjs"
Cohesion: 0.22
Nodes (8): batches, catMap, edges, entry, fileInfo, fs, nodes, resultsParsed

### Community 60 - "vercel.json"
Cohesion: 0.22
Nodes (8): buildCommand, cleanUrls, framework, installCommand, outputDirectory, rewrites, $schema, trailingSlash

### Community 61 - "build.mjs"
Cohesion: 0.20
Nodes (9): buildHash, css, cssPath, dist, distSwPath, js, publicDir, root (+1 more)

### Community 62 - "FiatRates.jsx"
Cohesion: 0.10
Nodes (20): 1. Co prinasi vlna D96 az D98 primo v PWA, 2. Konkretni napady pro dalsi rozvoj PWA ("Crazy Personal OS"), 3.1 Proc soucasny navrh D95-D98 pasuje primo do Swiftu, 3.2 Doporuceny nativni stack (az prijde cas na iOS klient), 3.3 Doporucene poradi kroku az do finale, 3. Architektura pro budouci nativni iPhone aplikaci ve Swiftu, A. Time-Boxing, Deep Work Focus Timer a hodinova efektivita zakazek, B. Okamzity generator PDF faktur, QR Platba (SPD) a cenove nabidky (+12 more)

### Community 63 - "AppearanceStudio"
Cohesion: 0.16
Nodes (20): AppearanceStudio(), handleResetDock(), handleSelectDockScreen(), DOCK_ICONS, renderDockTab(), TabBar(), DEFAULT_DOCK, DOCK_EVENT (+12 more)

### Community 64 - "fixtures.js"
Cohesion: 0.25
Nodes (7): CATEGORY_FIELDS, CHART_FIELDS, FIAT_FIELDS, FNG_FIELDS, GLOBAL_FIELDS, MARKET_FIELDS, TRENDING_FIELDS

### Community 65 - "20260919220000_li_backend_secrets.sql"
Cohesion: 0.29
Nodes (5): public.li_discovery_config_status(), public.li_discovery_server_config(), public.li_discovery_tick(), vault.decrypted_secrets, vault.secrets

### Community 66 - "ref_node_path"
Cohesion: 0.14
Nodes (12): ref_node_path, assert, db, fs, migration, path, { PGlite }, tables (+4 more)

### Community 67 - "proposed-expand.sql"
Cohesion: 0.36
Nodes (7): public.app_capabilities(), public.workspace_memberships, public.workspaces, auth.users, public.klienti, public.zakazky, zakazky_workspace_klient

### Community 68 - "ua-inline-validate.cjs"
Cohesion: 0.25
Nodes (7): assigned, fs, graph, issues, nodeIds, stats, warnings

### Community 69 - "20260926180000_vlastnictvi_dat.sql"
Cohesion: 0.29
Nodes (4): public.dopln_vlastnika, li_targets_vlastnik, public.li_targets, vlastnik_li_targets

### Community 70 - "NotificationToggle.jsx"
Cohesion: 0.62
Nodes (5): NotificationToggle(), statusText(), notificationsSupported(), requestNotificationPermission(), showNotification()

### Community 71 - "public.aktivity"
Cohesion: 0.48
Nodes (6): aktivity_dalsikdy, aktivity_kdy, aktivity_klient, aktivity_zmeneno, public.aktivity, public.klienti

### Community 73 - "20260927010000_li_targets_vlastnik.sql"
Cohesion: 0.33
Nodes (4): public.dopln_vlastnika_cile, li_targets_vlastnik, public.li_targets, vlastnik_cilu_pred_vlozenim

### Community 74 - "0003_doplnky.sql"
Cohesion: 0.40
Nodes (4): checklisty_zmeneno, dotkni_checklisty, public.checklisty, public.dotkni_se

### Community 77 - "worker-entry.mjs"
Cohesion: 0.33
Nodes (5): ref_lihunt_beh_js, ref_lihunt_klic_js, ref_lihunt_profile_research_js, proved, researchPerson

### Community 78 - "vault.js"
Cohesion: 0.18
Nodes (27): AttachmentTray(), shortTypeLabel(), toBlob(), ALLOWED_MIME_TYPES, cleanStr(), closeVaultDB(), DEFAULT_MEMORY_VAULT, deleteAttachment() (+19 more)

### Community 80 - "20260927020000_li_rozpocet.sql"
Cohesion: 0.40
Nodes (5): public.li_record_search_usage(), public.li_remaining_search_budget(), public.li_search_credit_limit(), public.li_search_usage, public.li_settings

### Community 82 - "D89 - Market v2 design"
Cohesion: 0.40
Nodes (4): D89 - Market v2 design, Dusledky, Kontext, Rozhodnuti

### Community 83 - "Q: Why did legacy client deep links fail in the migrated Vision shell?"
Cohesion: 0.40
Nodes (4): Answer, Outcome, Q: Why did legacy client deep links fail in the migrated Vision shell?, Source Nodes

### Community 84 - "public.li_nvidia_exchange"
Cohesion: 0.40
Nodes (3): net.http_request_queue, public.li_nvidia_exchange(), vault.decrypted_secrets

### Community 85 - "0010_dph_a_vazby.sql"
Cohesion: 0.40
Nodes (4): public.naklady, naklady_zakazka, public.ukoly, ukoly_splneno

### Community 86 - "ref_fs"
Cohesion: 0.50
Nodes (4): ref_fs, fail(), fs, main()

### Community 87 - "li-discovery/deno.json"
Cohesion: 0.40
Nodes (4): compilerOptions, lib, //imports, //lib

### Community 88 - "public.ukoly"
Cohesion: 0.50
Nodes (4): public.klienti, public.ukoly, ukoly_klient, ukoly_zakazka

### Community 89 - "20260926161000_li_delete_guard_policy_scope.sql"
Cohesion: 0.50
Nodes (3): li_accounts_client_guard, li_leads_client_guard, public.li_guard_client_write

### Community 90 - "20260927093000_li_indexy.sql"
Cohesion: 0.60
Nodes (4): li_leads_plan_idx, li_leads_schvaleni_idx, li_leads_udrzba_idx, public.li_leads

### Community 92 - "D88 - Market tracker podle Fomo (19. listopadu 2026)"
Cohesion: 0.50
Nodes (3): D88 - Market tracker podle Fomo (19. listopadu 2026), Důsledky, Kontext

### Community 93 - "client.js"
Cohesion: 0.18
Nodes (23): formatSyncTime(), SupabaseCloudPanel(), activeConfig, bezpecnyStorage(), clearSupabaseConfig(), createActiveClient(), currentUser(), DEFAULT_SUPABASE_KEY (+15 more)

### Community 94 - "lovec-hunt/deno.json"
Cohesion: 0.50
Nodes (3): compilerOptions, lib, tasks

### Community 95 - "Lovec-hunt: vypnutá legacy Edge Function"
Cohesion: 0.50
Nodes (3): Lovec-hunt: vypnutá legacy Edge Function, Ověření bez sítě a credentials, Zdroj není důkaz nasazení

### Community 96 - "0014_automation_local.sql"
Cohesion: 0.50
Nodes (3): automation_accounts, automation_actions, automation_leads

### Community 97 - "public.li_set_outreach_mode"
Cohesion: 0.50
Nodes (3): public.li_set_outreach_mode(), public.li_accounts, public.li_settings

### Community 101 - "LinkedIn database contract"
Cohesion: 0.50
Nodes (3): Deployment contract, LinkedIn database contract, Which tests need PGlite

### Community 102 - "supabaseSync.js"
Cohesion: 0.16
Nodes (25): arrOrEmpty(), coalesceOutbox(), dateOrNull(), enqueueAndSaveOutbox(), enqueueOutbox(), fkOrNull(), flushOutbox(), fromDbRow() (+17 more)

### Community 158 - "idb.js"
Cohesion: 0.19
Nodes (17): clearWorkspaceIDB(), computeAttentionCount(), IDB_NAME, IDB_STORE, IDB_VERSION, jeDatumText(), otevritDb(), prazdnyProstor() (+9 more)

### Community 159 - "store.js"
Cohesion: 0.17
Nodes (19): Doporuceny synchronizacni protokol (Outbox + LWW nad `zmeneno`), configured, appendFocusSession(), casZmeny(), createRecord(), iso(), mergeCollection(), softDeleteRecord() (+11 more)

### Community 160 - "IndicatorPanel.jsx"
Cohesion: 0.33
Nodes (11): IndicatorPanel(), PANEL_STYLE, rsiBand(), rsiText(), ema(), latest(), rsi(), rsiValue() (+3 more)

### Community 161 - "writeAppearance"
Cohesion: 0.18
Nodes (16): App(), handleReset(), updateField(), MenuSheet(), applyPalette(), applyTheme(), navigate(), onSearchKeyDown() (+8 more)

### Community 162 - "D95 - Apple UI, architektura PWA a plan dalsiho vyvoje (19. listopadu 2026)"
Cohesion: 0.15
Nodes (12): 1. Diagnoza vychoziho stavu a co resi vlna D95, 2. Pravidla Apple HIG pro mobilni a desktopovou navigaci v PWA, 3. Technicke limity a schopnosti WebKit / iOS PWA (podklad pro architekturu), 5. Navrh dalsich vyvojovych vln (Roadmapa po D95), D95 - Apple UI, architektura PWA a plan dalsiho vyvoje (19. listopadu 2026), Vlna D96 - IndexedDB uloziste, Storage Persistence a App Badging, Vlna D97 - Danova rezerva, Cashflow projekce a Multi-mena (CZK / EUR / USD), Vlna D98 - Detail zakazky a klienta (Master-Detail Inspector) (+4 more)

### Community 163 - "records.test.js"
Cohesion: 0.15
Nodes (27): computeJobFinancials(), daySlice(), DEFAULT_PHASES, invoiceLabel(), isExpensePayment(), isInvoicePaid(), JobInspector(), paymentLabel() (+19 more)

### Community 164 - "Compare.jsx"
Cohesion: 0.36
Nodes (8): pricePoints(), priceValues(), unwrap(), CoinSelect(), Compare(), pole(), prices(), symbol()

### Community 165 - "CompareChart.jsx"
Cohesion: 0.47
Nodes (7): CompareChart(), useky(), cislo(), compareStats(), normalizeSeries(), pctChange(), stats()

### Community 166 - "public.faktury"
Cohesion: 0.29
Nodes (9): dotkni_faktury, faktury_klient, faktury_stav, faktury_zakazka, faktury_zmeneno, public.faktury, public.dotkni_se, public.klienti (+1 more)

### Community 167 - "TasksCalendar.jsx"
Cohesion: 0.25
Nodes (18): safeAmount(), TasksCalendar(), handleSelectDay(), handleToday(), text(), buildMonthGrid(), collectCalendarEvents(), ensureBucket() (+10 more)

### Community 168 - "localDate"
Cohesion: 0.23
Nodes (13): FIELDS, PromiseForm(), text(), FIELDS, SubscriptionForm(), text(), advanceSubscriptionDate(), jeDatum() (+5 more)

### Community 169 - "ClientInspector.jsx"
Cohesion: 0.35
Nodes (12): ClientInspector(), computeClientFinancials(), daySlice(), extractEmail(), extractIco(), extractPhone(), formatActivityWhen(), isInvoicePaid() (+4 more)

### Community 170 - "Local workspace laboratory, SEC01/SEC02"
Cohesion: 0.29
Nodes (6): Commands, Exact rollback effect, Local workspace laboratory, SEC01/SEC02, Proposed expand, not cutover, Read-only catalog and remaining authorization, What is real, what is stubbed

### Community 171 - "MarketTable.jsx"
Cohesion: 0.27
Nodes (6): cisla(), CoinSparkline(), klavesa(), MarketTable(), SLOUPCE, Zmena()

### Community 172 - "InvoiceForm.jsx"
Cohesion: 0.39
Nodes (8): FIELDS, InvoiceForm(), text(), vychoziCastka(), vychoziStav(), invoiceFields(), kladneCisloText(), validateInvoice()

### Community 173 - "PaymentForm.jsx"
Cohesion: 0.47
Nodes (8): FIELDS, PaymentForm(), text(), vychoziCastka(), vychoziDatum(), vychoziDruh(), vychoziPopis(), validatePayment()

## Knowledge Gaps
- **446 isolated node(s):** `d`, `batches`, `batch`, `results`, `nodes` (+441 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 796 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **64 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `records.js`, `Tasks.jsx`, `Growth.jsx`, `Trends.jsx`, `App.jsx`, `main.jsx`, `2.2 Data layer (src/data/)`, `Screener.jsx`, `Cash.jsx`, `Converter.jsx`, `Search.jsx`, `formatPrice`, `components/index.js`, `writeAppearance`, `records.test.js`, `store.js`, `scenarios.js`, `Compare.jsx`, `TasksCalendar.jsx`, `Insights.jsx`, `ClientInspector.jsx`, `AppearanceStudio.jsx`, `localDate`, `InvoiceForm.jsx`, `PaymentForm.jsx`, `Activity.jsx`, `Dashboard.jsx`, `Markets.jsx`, `format.js`, `qr.js`, `AppearanceStudio`, `NotificationToggle.jsx`, `vault.js`, `client.js`?**
  _High betweenness centrality (0.047) - this node is a cross-community bridge._
- **Why does `localDate()` connect `localDate` to `records.js`, `Tasks.jsx`, `records.test.js`, `Growth.jsx`, `scenarios.js`, `TasksCalendar.jsx`, `Insights.jsx`, `ClientInspector.jsx`, `InvoiceForm.jsx`, `PaymentForm.jsx`, `Cash.jsx`, `qr.js`, `idb.js`, `store.js`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Why does `client()` connect `li-discovery/index.ts` to `Insights.jsx`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `money()` (e.g. with `Rozhodnutí` and `crypto.test.js`) actually correct?**
  _`money()` has 3 INFERRED edges - model-reasoned connections that need verification._
- **What connects `d`, `batches`, `batch` to the rest of the system?**
  _446 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `records.js` be split into smaller, more focused modules?**
  _Cohesion score 0.12012012012012012 - nodes in this community are weakly interconnected._
- **Should `Tasks.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.05467856325783574 - nodes in this community are weakly interconnected._