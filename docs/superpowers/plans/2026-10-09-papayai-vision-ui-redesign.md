# Papayai Vision UI Rebuild Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task by task. Steps use checkbox syntax for tracking.

**Goal:** Replace the Papayai presentation layer with a Vision UI React/MUI interface while preserving all current business capabilities, data, authentication, and PWA behavior.

**Architecture:** Build a React interface from the official Vision UI source patterns, connect it through a narrow adapter to the existing Papayai data and Supabase layers, and bundle it into the current self-contained static PWA output. Port capabilities in tested vertical slices; keep the current interface source until parity is verified.

**Tech Stack:** React 18, MUI 5, Emotion, esbuild, the existing Python app builder, existing Papayai JavaScript data/auth/sync code, Node and Playwright verification.

**Spec:** `docs/superpowers/specs/2026-10-09-papayai-vision-ui-redesign.md`

**Binding exact-fidelity amendment:** `docs/superpowers/specs/2026-10-10-papayai-vision-ui-exact-fidelity.md`

**Primary visual source:** https://www.figma.com/community/file/1060952013207459371/vision-ui-dashboard-react-mui-dashboard-free-version

## Global constraints

- The user-provided Figma file is the visual source of truth. The official Vision UI source and demo explain implementation only and cannot replace Figma frame inspection. Current Papayai source and tests define behavior. Do not use prior Papayai frontend documents as design requirements.
- Replace the entire visual frontend, not only the shell or theme. Preserve all functions and existing business records. Do not change Supabase schema or migrations.
- Every business write continues through `D.zmen()` and the existing Supabase queue. Do not add local business-data storage or fake production data.
- Preserve real Supabase Auth, sync, GitHub and automation integrations, device-preference rules, self-contained PWA output, and offline-shell behavior.
- Preserve the user's dirty changes on `main`; implement in the isolated `feature/vision-ui-rebuild` worktree.
- Keep MIT notices for substantial Vision UI code reuse. Do not import unrelated sample routes or demo data.
- Add tests before implementation for each behavior. Keep every current gate and never loosen a test or baseline.
- Push every verified commit to the feature branch immediately. Merge to main when the full task is complete and required reviews and checks pass. Deployment still needs separate explicit approval.

## Task 1: Build the Papayai feature parity matrix

**Description:** Inspect the exact Figma frames and current view/surface registries, module behavior, data APIs, auth, sync, and tests. Record every route, surface, user action, and visible UI element with its Figma replacement before changing that feature's presentation.

**Acceptance criteria:**
- [ ] Matrix includes all 40 registered views, all three interactive surfaces (`kasa-rok`, `scenarios`, and `faktura`), and actions reachable outside those registries.
- [ ] Every view and surface maps to an exact Figma frame or documented template composition, with its components, colors, typography, spacing, icons, controls, interaction states, responsive behavior, and screenshot fixture recorded. No guessed or unmapped route counts as complete.
- [ ] Matrix groups features into the approved capability map and records behavior owner, current source, actions, and covering tests.
- [ ] The pending subscription, order, and invoice behavior in the original checkout is represented without modifying those files.
- [ ] Any existing behavior without a clear test is marked for a new regression test, not assumed safe to remove.

**Progress checkpoint:** `docs/superpowers/specs/2026-10-09-papayai-vision-ui-parity-inventory.md` records a static pass over 28 modules, 108 literal action keys, direct data references, detected APIs, and exact test-source references. Manual behavior maps cover Home, the three interactive surfaces, Jobs, and Clients/sales. The source audit corrected CRM view aliases, test-scope claims, proposal status wording, promise swipe behavior, and Pipeline readout semantics (`docs/superpowers/specs/2026-10-09-papayai-vision-ui-parity-inventory.md:137-193`). The Figma frame-to-route map and full UI-element map are still open; this behavior inventory does not prove visual parity. Home regressions in `preview/projdi.js:2315-2394` verify unresolved Radar count, seven-day agenda and routes, and current team-file copy; `projdi` passed after correcting the event-marker selector. A read-only integration audit confirms that only three of 40 Vision destinations currently have content branches; auth actions, manual sync, all three surfaces, and gallery cutover remain unported (`docs/superpowers/specs/2026-10-09-papayai-vision-ui-parity-inventory.md:212-222`). Remaining maps and port work include the other views and reachable actions, dynamic handlers and tests, plus the original-checkout subscription, order, and invoice behavior. Keep Task 1 open until all matrix criteria are met.

**Verification:** Compare the matrix against every frame in the exact Figma file and against `preview/build.py`, `preview/data.js`, every `preview/moduly/*.js` file, `preview/ucet.js`, `preview/sklad.js`, and relevant `preview/*test*.js` tests. If the Figma frames cannot be inspected or exported, block visual implementation and request access rather than guessing.

**Dependencies:** None.

**Files likely touched:** `docs/superpowers/specs/2026-10-09-papayai-vision-ui-redesign.md`, `docs/superpowers/specs/2026-10-09-papayai-vision-ui-parity-inventory.md`.

**Estimated scope:** Large.

## Task 2: Add the licensed React bundle path to the PWA build

**Description:** Add the smallest build setup that bundles the UI locally and lets `preview/build.py` inline its JavaScript and styles. Preserve isolated output and generated service-worker behavior.

**Acceptance criteria:**
- [x] Add only dependencies required by implemented slices: React, MUI, Emotion, icon, bundler, and local font/theme support. Add chart dependencies with the chart slice if required.
- [x] Include the required Vision UI MIT notice for adapted source.
- [x] The normal Python build still produces a self-contained app, gallery, and root service worker.
- [x] `PAPAYAI_UI=vision` selects the isolated new build while default output remains unchanged during migration.
- [x] The generated app has no runtime CDN, remote font, remote image, or external JavaScript dependency.
- [x] A focused build test fails before the implementation and passes after it.

**Verification:** Run `PAPAYAI_UI=vision PAPAYAI_OUT=/tmp/papayai-vision-build python3 preview/build.py`, the focused builder test, and `node --check` on generated code where applicable.

**Dependencies:** Task 1.

**Files likely touched:** `package.json`, `package-lock.json`, `preview/build.py`, `preview/ui/build.mjs`, `preview/ui/theme.js`, `preview/ui/vendor/vision-ui/`, local font license, and focused build tests.

**Estimated scope:** Large.

## Task 3: Implement the Vision UI shell and navigation

**Description:** Rebuild the root layout from the exact Figma frames: sidenav, navbar, breadcrumbs, page frame, responsive navigation, configurator, and every shared card, table, button, input, alert, dialog, icon, and state. Do not use the old Papayai shell or legacy visual elements.

**Acceptance criteria:**
- [x] The partial shell uses the vendored official source component/token patterns and Papayai branding, without template marketing content; this does not mark its Figma frame match as verified.
- [ ] Navigation supports all destinations in the feature parity matrix and matches the mapped Figma structure.
- [x] Responsive behavior works at phone, tablet, and desktop sizes.
- [ ] Every shared shell element matches its exact Figma component, token, icon, typography, dimensions, and interaction states; use no legacy visual component.
- [ ] Keyboard focus, accessible names, reduced-motion behavior, and dialog focus return are tested.
- [ ] Empty, loading, offline, and error states do not show fabricated business data.

**Verification:** Add browser tests first. Compare shell and shared components to exact Figma reference frames at their frame sizes and at 390, 768, and 1440 CSS pixels wide. Check computed token values, icon identity, layout geometry, focus/interaction states, runtime console, and network requests. The demo is not a substitute for Figma.

**Dependencies:** Tasks 1-2.

**Files likely touched:** `preview/ui/App.jsx`, `preview/ui/entry.jsx`, `preview/ui/theme.js`, `preview/ui/components/`, vendored Vision UI components and focused shell tests.

**Estimated scope:** Large.

## Task 4: Connect React to existing data, authentication, and sync

**Description:** Add a tested adapter for current in-memory data, listener notifications, session state, sync progress, and business actions. Do not duplicate or persist business state in React.

**Progress:** The opt-in shell loads `esc.js`, `data.js`, `gh.js`, `ucet.js`, `sklad.js`, and the existing GitHub grid module. One React external-store adapter starts the data connection, refreshes an existing session, exposes only identity fields, observes data and account changes, polls sync status, and releases listeners. The Home model reads owner-derived values and calls the shared contribution-grid API without a parallel store (`preview/build.py:1760-1764`, `preview/ui/runtime.mjs:24-163`). `vision-runtime` passes. `vision-shell` now covers a temporary signed-in UI fixture but does not verify real Auth flows. Sign-in and recovery UI, account deletion, business actions, and offline/error behavior remain open.

**Acceptance criteria:**
- [ ] React receives data updates from the current data layer and releases subscriptions safely.
- [ ] All mutations call existing Papayai actions or `D.zmen()`; no component writes business data to browser storage.
- [ ] Sign-in, session expiry, recovery, sign-out, account deletion, sync, and offline states retain their behavior.
- [ ] Existing Supabase schema and current data contract remain unchanged.

**Verification:** Test adapter updates and teardown, create/edit/delete flows, session transitions, sync queue outcomes, and offline shell behavior using current fixtures and browser gates.

**Dependencies:** Tasks 1-3.

**Files likely touched:** `preview/ui/runtime.mjs` as the shared lifecycle-safe adapter, focused adapter tests, and only the minimal current API files needed for a safe subscription contract.

**Estimated scope:** Large.

## Task 5: Port work, client, and planning capabilities

**Description:** Implement all mapped Vision UI pages for overview, jobs, client records, proposals, pipeline, promises, tasks, board, calendar, deadlines, capture, inbox, and search. Each page uses its exact Figma frame or approved template composition and replaces all legacy UI/UX elements.

**Progress checkpoint:** The partial Home renders owner-derived metrics, income and forecast bars, a seven-day agenda, the shared GitHub contribution grid, team summary status, Capture, and routed quick actions (`preview/ui/runtime.mjs:24-163`, `preview/ui/components/PreviewDashboard.jsx:195-317`). Clients now has a partial responsive directory plus a read-only detail route. The runtime projects CRM owner summaries, delegates signed-in creation to `D.novyKlient()`, and reads selected-client fields, profile, and timeline through `D.klient()`, `D.profilKlienta()`, and `D.osaKlienta()`; source labels use the existing CRM vocabulary (`preview/ui/runtime.mjs:261-348`). `AppShell` retains the selected client ID and maps the legacy client route aliases; a directory row opens the detail, which displays contact fields, profile values, activity, and an explicit return to the directory (`preview/ui/App.jsx:18-67`, `preview/ui/components/PreviewDashboard.jsx:329-399`, `preview/ui/features/clients/ClientsWorkspace.jsx:108-128`, `:150-248`, `:296-337`). Runtime tests cover owner-summary projection, signed-in creation, frozen detail fields, source translation, and unknown IDs (`preview/ui-runtime-test.cjs:223-378`). The browser test covers search, status filters, create/cancel, row-to-detail ID/name/email, return, pagination, phone layout, and 44px targets (`preview/ui-shell-test.cjs:104-176`). Isolated `build`, `vision-runtime`, and `vision-shell` checks pass for this slice. Full CRM interaction parity remains open; the source inventory lists client workspace, Diary and People, promises, email, retainers, confirmed deletion, and Undo (`docs/superpowers/specs/2026-10-09-papayai-vision-ui-parity-inventory.md:177-178`). The detail route is a read-only foundation, not a completed CRM implementation. The current CRM shared-helper, runtime, and client-detail diff remains unverified; earlier green checks do not validate these later changes. Rerun focused build, runtime, and shell tests before relying on this slice. Jobs reads active and care work plus the paid archive through existing data owners, with Mine/Everyone and view-only phase filters (`preview/ui/runtime.mjs:220-259`, `preview/ui/features/work/JobsWorkspace.jsx:228-328`). Opening a row reads a fresh detail projection through `D.zakazka()` and shows client, phase, owner, deadline, price, estimated scope, and next step (`preview/ui/runtime.mjs:166-218`, `preview/ui/features/work/JobsWorkspace.jsx:123-226`, `preview/ui/App.jsx:54`). The five legacy editable fields save through `D.zmen()`: names cannot be blank, amount inputs parse digits only, deadlines can be cleared, and next-step text is trimmed (`preview/ui/runtime.mjs:197-218`, `preview/moduly/10-cas.js:1042-1059`). Text fields commit on blur only when changed since focus, so a newer data-owner update is not overwritten; the date commits on change to match the native date control (`preview/ui/features/work/JobsWorkspace.jsx:123-183`). Runtime fixtures check the field rules and that only allowed fields call `D.zmen()` (`preview/ui-runtime-test.cjs:112-222`). Browser tests verify signed-out and empty states, detail edits, sync-race safety, filters, archive, mobile layout, and 44px field targets (`preview/ui-shell-test.cjs:58-62`, `:168-329`). Job creation, assignment, phase changes, checklist, repeat, invoice, and delete/Undo remain unported (`preview/ui/features/work/JobsWorkspace.jsx:211-213`, `:261-262`, `docs/superpowers/specs/2026-10-09-papayai-vision-ui-parity-inventory.md:167-168`). Focused `build`, `vision-build`, `vision-runtime`, and `vision-shell` checks passed after the sync-race fix, phone touch-target assertions, and client directory coverage. These checks do not complete parity. Full Home assertions and the remaining view parity are open (`preview/ui-shell-test.cjs:13-93`, `preview/ui/components/PreviewDashboard.jsx:363-393`, `docs/superpowers/specs/2026-10-09-papayai-vision-ui-parity-inventory.md:11-61`, `docs/superpowers/specs/2026-10-09-papayai-vision-ui-parity-inventory.md:137-193`); Clients now adds a read-only detail foundation; the CRM action matrix remains open (`preview/ui/features/clients/ClientsWorkspace.jsx:150-248`, `docs/superpowers/specs/2026-10-09-papayai-vision-ui-parity-inventory.md:177-178`).

**Acceptance criteria:**
- [ ] Every corresponding matrix action is available, including create, edit, status changes, linking records, search, and deletion where currently supported.
- [ ] Every implemented page, detail, and state matches its Figma map for composition, components, iconography, typography, color, spacing, and responsive behavior; no old Papayai visual component remains.
- [ ] Existing calculations and cross-links remain correct.
- [ ] Empty states expose existing create actions; lists and details work with real and empty datasets.
- [ ] Keyboard and mobile workflows are tested.

**Verification:** Add or port one behavior test before each vertical slice; run focused tests and the matching current browser gates after each slice.

**Dependencies:** Tasks 1-4.

**Files likely touched:** `preview/ui/features/work/*`, `preview/ui/features/clients/*`, `preview/ui/features/calendar/*`, tests.

**Estimated scope:** Large.

## Task 6: Port finance, documents, and operations

**Description:** Implement cash, runway, cashflow, annual forecast, expenses, subscriptions, invoices, orders, documents, reports, operations, assets, travel, and driver overview using their mapped Figma compositions. Replace every old visual control, chart, table, icon, and surface.

**Acceptance criteria:**
- [ ] Existing financial formulas and their empty/loaded states are preserved.
- [ ] Invoice creation, loading, issue, payment, cancellation, sharing, keyboard focus, and focus return are covered.
- [ ] Empty subscription and order states retain their create actions.
- [ ] No invented balances, prices, estimates, or accounting behavior is introduced.
- [ ] All finance and operations pages and all three interactive surfaces match their mapped Figma components, icons, tokens, and states; no legacy presentation is reused.

**Verification:** Run calculation fixtures and browser flows against empty and populated structural data. Exercise invoice, subscription, and order states.

**Dependencies:** Tasks 1-4.

**Files likely touched:** `preview/ui/features/finance/*`, `preview/ui/features/documents/*`, `preview/ui/features/operations/*`, tests.

**Estimated scope:** Large.

## Task 7: Port growth tools and external integrations

**Description:** Implement SEO, radar, outreach, leads, sends, accounts, replies, automations, GitHub connection/import, and existing external service views using their mapped Figma compositions. Replace all legacy visual elements while preserving current service behavior.

**Acceptance criteria:**
- [ ] Existing integrations, permissions, limits, and error states continue to use their current services.
- [ ] Secrets remain outside business records and exports.
- [ ] Read-only external data remains distinct from owner decisions and local business records.
- [ ] Tests cover authorized, unavailable, empty, loading, and error states.
- [ ] Every growth and integration page, state, and control matches its exact Figma map; no legacy styles, icons, or components remain.

**Verification:** Run focused integration contract tests and browser flows with deterministic stubs; do not call production services from fixtures.

**Dependencies:** Tasks 1-4.

**Files likely touched:** `preview/ui/features/growth/*`, `preview/ui/features/integrations/*`, tests.

**Estimated scope:** Large.

## Task 8: Port account, setup, settings, data controls, and privacy

**Description:** Implement first-run setup, authentication screens, account and device settings, data export/import/backup, privacy, and appearance controls inside the exact mapped Figma compositions. Preserve account behavior but replace the legacy UI completely.

**Acceptance criteria:**
- [ ] Real account flows remain functional; no sample or demo identity is introduced.
- [ ] Data export/import and backup preserve existing formats and safety checks.
- [ ] Device-only preferences remain device-only; business data remains server-backed.
- [ ] Privacy and destructive actions remain reachable and safely cancellable.
- [ ] Account, setup, settings, privacy, and data-control views use exact Figma visuals and icons, with no legacy UI component or skin.

**Verification:** Test setup, sign-in, recovery, settings persistence, export/import, and account deletion in isolated test fixtures.

**Dependencies:** Tasks 1-4.

**Files likely touched:** `preview/ui/features/account/*`, `preview/ui/features/settings/*`, tests.

**Estimated scope:** Large.

## Task 9: Replace the old presentation layer and update the preview gallery

**Description:** After behavior and visual parity are proven, make Vision UI the default production output at `/`, rebuild `/nahled` around the complete new interface, and permanently remove the old visual system. Retain only domain, data, auth, sync, and PWA code that remains necessary.

**Acceptance criteria:**
- [ ] Every behavior and visual matrix item has a tested replacement before its old implementation is removed.
- [ ] Delete all obsolete legacy presentation source: screen markup, shell and page components, CSS/skin rules, icons, fonts, chart/table/form styling, surface templates, and old interaction visuals. Preserve only proven business/data/auth/sync/PWA logic.
- [ ] The normal build defaults to Vision UI at `/` and `/nahled`; no opt-in flag is required for the released app.
- [ ] Generated app and gallery contain no legacy presentation markup, styles, icons, fonts, or components.
- [ ] Gallery previews represent all mapped views and surfaces and contain no production business data.

**Verification:** Build to isolated output. Run behavior and visual parity tests, route coverage, and gallery checks. Search generated outputs and source for legacy presentation fragments/assets. Verify all 40 views and three interactive surfaces are mapped, rendered, and captured; inspect every Figma screenshot difference. A non-masked visual discrepancy blocks release unless the user approves a named exception.

**Dependencies:** Tasks 2-8.

**Files likely touched:** `preview/build.py`, `preview/ui/*`, `preview/screens/*`, retired presentation files after audit, gallery tests.

**Estimated scope:** Large.

## Task 10: Full regression, accessibility, and release review

**Description:** Run the complete available verification set on one final build and review feature parity, visual fidelity, license notices, PWA behavior, accessibility, and the diff.

**Acceptance criteria:**
- [ ] All applicable current gates pass twice on the same build; existing failing external-service gates are reported precisely, not skipped.
- [ ] Browser checks cover each Figma frame size and 390, 768, and 1440 CSS-pixel widths, plus authenticated and signed-out states where supported.
- [ ] Visual tests cover every mapped view and interactive surface in all required states. Design-token values and icon identity match exactly; geometry is within 1 CSS pixel except documented responsive reflow. Mask only dynamic business text/values and renderer antialiasing. Fix all other diffs or record an explicitly user-approved exception.
- [ ] The released `/` and `/nahled` outputs default to Vision UI and contain no legacy presentation source or assets.
- [ ] No business data is written to device storage and no remote runtime resource is required.
- [ ] Diff review confirms no unrelated root changes were copied, lost, or overwritten.
- [ ] Push every verified commit to the feature branch immediately; merge only after the full plan is complete, all open repository issues are resolved, and required reviews and checks pass. Deployment requires separate explicit approval.
- [ ] Recheck the repository's open issues before merge and close each with fix and verification evidence. The current open set is #7, #8, #11, #13, #16, #17, and redesign epic #19.

**Verification:** Run `python3 preview/build.py` in the isolated worktree, focused behavior tests, selected browser gates, then the full manifest in measured batches. Read each exit code directly.

**Dependencies:** Tasks 1-9.

**Files likely touched:** Tests and any fixes found during verification.

**Estimated scope:** Large.
