# Papayai Vision UI Rebuild Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task by task. Steps use checkbox syntax for tracking.

**Goal:** Replace the complete Papayai frontend, including its PWA app shell, service worker, install/update setup, and offline layer, with a Vision UI React/MUI application sourced from the full pinned official Vision UI React repository. Preserve Papayai identity, business capabilities, real data, Auth, sync, privacy, and observable PWA behavior. Do not change backend or Supabase contracts.

**Architecture:** Use the full official Vision UI React repository at commit `78762699ec3de2882dda9ee9ea3bec164fc94f88` as the only UI/template source. Adapt its code, layouts, themes, components, icons, and assets to Papayai, then rebuild the PWA shell, service worker, manifest/install path, and offline app shell around the new frontend. Keep existing Papayai data/Auth/sync APIs and observable contracts unchanged. Port routes and surfaces in tested vertical slices; retain legacy sources only until replacement parity is proven.

**Tech Stack:** Full upstream Vision UI React source at commit `78762699ec3de2882dda9ee9ea3bec164fc94f88`, React 18, MUI 5, Emotion, esbuild, the existing Python builder, rebuilt Web App Manifest and service worker, existing Papayai data/Auth/sync APIs, Node and Playwright verification.

**Spec:** `docs/superpowers/specs/2026-10-09-papayai-vision-ui-redesign.md`

**Binding exact-fidelity amendment:** `docs/superpowers/specs/2026-10-10-papayai-vision-ui-exact-fidelity.md` (Papayai behavior, interaction, coverage, accessibility, PWA, and regression requirements remain binding. D63-D64 and the latest user instruction supersede its Figma-based visual-source requirements.)

**Primary UI/template source:** [Official Vision UI Dashboard React at pinned commit `78762699ec3de2882dda9ee9ea3bec164fc94f88`](https://github.com/creativetimofficial/vision-ui-dashboard-react/tree/78762699ec3de2882dda9ee9ea3bec164fc94f88) (D63, `docs/rebuild/decisions.md:59-66`).

## Global constraints

- D63 (`docs/rebuild/decisions.md:59-66`) makes the full pinned Vision UI React repository the only source for frontend template code and design. Use its React pages, components, layouts, tokens, icons, and assets; compare Papayai screens against corresponding upstream source and rendered examples. Do not use Figma, request Figma access, or treat Figma parity as a blocker. Papayai source and tests define behavior. Never use upstream demo data, demo authentication, or unrelated product routes.
- Replace the complete legacy frontend, including the PWA shell and lifecycle, not only the shell or theme. Preserve all Papayai functions and real business records. Do not change Supabase schema or migrations.
- Every business write continues through `D.zmen()` and the existing Supabase queue. Do not add local business-data storage or fake production data.
- Preserve real Supabase Auth, sync, GitHub and automation integrations, device-preference rules, self-contained PWA output, installability, manifest identity and shortcuts, service-worker update behavior, and the offline app-shell contract.
- User correction (2026-10-11), recorded by D64 (`docs/rebuild/decisions.md:68-74`): Rebuilding the PWA internals is mandatory as part of the complete frontend replacement. Replace the legacy app shell, service worker, manifest/install setup, update lifecycle, and offline path; do not leave them as an unchanged legacy layer.
- Preserve existing PWA behavior while rebuilding: precache `/`, `/manifest.webmanifest`, and the five declared icons; keep network-first navigation with cached-shell fallback, cache versioning derived from the built app, and exclude external data endpoints from Cache Storage. Preserve the business/data/Auth/sync contracts. No backend, schema, Supabase, Auth, or sync changes are authorized.
- Preserve the user's dirty changes on `main`; implement in the isolated `feature/vision-ui-rebuild` worktree.
- Keep MIT notices for substantial Vision UI code reuse. Do not import unrelated sample routes or demo data.
- Add tests before implementation for each behavior. Keep every current gate and never loosen a test or baseline.
- Push every verified commit to the feature branch immediately. Merge to main when the full task is complete and required reviews and checks pass. Deployment still needs separate explicit approval.

## Task 1: Build the Papayai feature parity matrix

**Description:** Inspect the full pinned upstream Vision UI repository and current view/surface registries, module behavior, data APIs, auth, sync, PWA behavior, and tests. Record every route, surface, user action, visible state, and applicable upstream source file/component/token/icon before changing implementation.

**Acceptance criteria:**
- [ ] Matrix includes all 40 registered views, all three interactive surfaces (`kasa-rok`, `scenarios`, and `faktura`), and actions reachable outside those registries.
- [ ] Every view and surface maps to exact upstream source files and applicable page/component compositions, with tokens, colors, typography, spacing, icons, controls, interaction states, responsive behavior, and screenshot fixtures recorded. Where no whole-page equivalent exists, document the upstream primitives and adaptation. No guessed or unmapped route counts as complete.
- [ ] Matrix groups features into the approved capability map and records behavior owner, current source, actions, and covering tests.
- [ ] The pending subscription, order, and invoice behavior in the original checkout is represented without modifying those files.
- [ ] Any existing behavior without a clear test is marked for a new regression test, not assumed safe to remove.

**Progress checkpoint:** `docs/superpowers/specs/2026-10-09-papayai-vision-ui-parity-inventory.md` records a static pass over 28 modules, literal action keys, direct data references, detected APIs, and test-source references. This behavior inventory does not prove pinned-template parity. Home regressions in `preview/projdi.js:2315-2394` cover unresolved Radar count, seven-day agenda/routes, and current team-file copy; that run predates current shared changes and is historical. The current route registry has 40 entries: 29 partial pages (including Search, Capture, and Inbox), 3 flow entries, and 8 unavailable routes (`preview/ui/route-registry.mjs:1-42`, `preview/ui-shell-test.cjs:24-34`). Route counts are not feature-completion evidence. Auth actions, manual sync, Inbox, all three interactive surfaces, pinned-source mapping, gallery cutover, and full responsive/screenshot evidence remain open. Search is integrated but partial and has no Actions callbacks (`docs/superpowers/specs/2026-10-09-papayai-vision-ui-parity-inventory.md:69,270-276`).

**Verification:** Compare the matrix against the full pinned upstream repository and its rendered page/component examples, and against `preview/build.py`, `preview/data.js`, every `preview/moduly/*.js` file, `preview/ucet.js`, `preview/sklad.js`, `preview/sw.js`, `manifest.webmanifest`, and relevant tests. If required upstream source cannot be inspected or rendered, block that mapping and report the access issue rather than guessing.

**Dependencies:** None.

**Files likely touched:** `docs/superpowers/specs/2026-10-09-papayai-vision-ui-redesign.md`, `docs/superpowers/specs/2026-10-09-papayai-vision-ui-parity-inventory.md`.

**Estimated scope:** Large.

## Task 2: Rebuild the PWA shell and lifecycle around the full upstream React template

**Description:** Adopt the full pinned upstream React template as the only UI source, then replace the legacy PWA shell, service worker, manifest/install setup, update lifecycle, and offline app-shell path around it. Keep migration isolated until parity is proved. Preserve current Papayai PWA behavior and data/Auth/sync integrations; make no backend or Supabase changes.

**Acceptance criteria:**
- [x] Add only dependencies required by implemented slices: React, MUI, Emotion, icon, bundler, and local font/theme support. Add chart dependencies with the chart slice if required.
- [x] Include the required Vision UI MIT notice for adapted source.
- [x] The normal Python build still produces a self-contained app, gallery, and root service worker.
- [x] `PAPAYAI_UI=vision` selects the isolated new build while default output remains unchanged during migration.
- [x] The generated app has no runtime CDN, remote font, remote image, or external JavaScript dependency.
- [x] A focused build test fails before the implementation and passes after it.
- [ ] Integrate the complete official upstream template source at the pinned commit as the only frontend UI source, not only a partial set of vendored components.
- [ ] Rebuild the app shell, service worker, Web App Manifest/install setup, cache/update lifecycle, and offline app-shell path while preserving current PWA behavior.
- [x] Tests cover manifest identity, five icons and shortcuts, service-worker registration and cache-version updates, offline shell fallback, and uncached external data endpoints.

**Verification:** Run the isolated build and focused builder/PWA tests one at a time. Verify service-worker registration and update behavior, cache invalidation from the built-app hash, manifest installability and shortcuts, offline shell fallback, and that external data endpoints remain uncached. Run `node --check` on generated code where applicable.

**Dependencies:** Task 1.

**Files likely touched:** `package.json`, `package-lock.json`, `preview/build.py`, `preview/ui/build.mjs`, `preview/ui/theme.js`, the full pinned upstream source, `preview/sw.js`, `manifest.webmanifest`, service-worker registration, and focused build/PWA tests.

**Estimated scope:** Large.

**Historical verification and current status:** The PWA test was previously reported passing 13/13 and the build test 2/2; those runs predate current changes in `preview/build.py`, `preview/sw.js`, and UI registration, so they are not current verification. The tests specify manifest identity/shortcuts, app-hash cache invalidation, registration, `file:` startup, offline fallback, uncached external feeds/Supabase calls, update activation, and build variants (`preview/ui-pwa-test.cjs:35-120,160-217,262-350,419-511`, `preview/ui-build-test.cjs:12-44`). The current test implementation was rerun on 2026-10-12 after the latest shared edits and passes 15/15; the builder test passes 2/2. The isolated PWA test log is `/tmp/vision-pwa-test-20261012.log`; the build test log is `/tmp/vision-build-test-20261012.log`. This verifies current tested contracts, not Task 2 completion. Task 2 remains open: full upstream-template integration, default-build cutover, and complete install/offline UX are incomplete. Vision is still opt-in; `/#zapis` opens partial typed Capture, while voice and Inbox behavior remain unported (`preview/build.py:2279-2283`, `preview/ui/App.jsx:20-40,146`, `preview/ui/route-registry.mjs:10-12`).

## Task 3: Implement the Vision UI shell and navigation

**Description:** Rebuild the root layout from the pinned upstream Vision UI React source: sidenav, navbar, breadcrumbs, page frame, responsive navigation, configurator, and every shared card, table, button, input, alert, dialog, icon, and state. Do not use the old Papayai shell or legacy visual elements.

**Acceptance criteria:**
- [x] The partial shell uses the vendored official source component/token patterns and Papayai branding, without template marketing content; this does not mark its upstream comparison as verified.
- [ ] Navigation supports all destinations in the feature parity matrix and follows the mapped upstream structure.
- [x] Responsive behavior works at phone, tablet, and desktop sizes.
- [ ] Every shared shell element uses the mapped upstream component, token, icon, typography, dimensions, and interaction states; use no legacy visual component.
- [ ] Keyboard focus, accessible names, reduced-motion behavior, and dialog focus return are tested.
- [ ] Empty, loading, offline, and error states do not show fabricated business data.

**Verification:** Add browser tests first. Compare shell and shared components to corresponding upstream source and rendered examples at 390, 768, and 1440 CSS pixels wide. Check computed token values, icon identity, layout geometry, focus/interaction states, runtime console, and network requests. The pinned upstream repository is the only template comparison source.

**Dependencies:** Tasks 1-2.

**Files likely touched:** `preview/ui/App.jsx`, `preview/ui/entry.jsx`, `preview/ui/theme.js`, `preview/ui/components/`, vendored Vision UI components and focused shell tests.

**Estimated scope:** Large.

**Historical verification:** `node --test preview/ui-shell-test.cjs` was reported passing 1/1 after the sorted expected route IDs were corrected. The test source covers route states and desktop/phone/tablet viewports (`preview/ui-shell-test.cjs:13-70,157-208`). This recorded result predates current shared shell/test edits and is not a current-worktree pass.

## Task 4: Connect React to existing data, authentication, and sync

**Description:** Add a tested adapter for current in-memory data, listener notifications, session state, sync progress, and business actions. Do not duplicate or persist business state in React.

**Progress:** The opt-in Vision bundle reuses existing Papayai data, Auth, and sync owners; React does not keep a parallel business store (`preview/build.py:1765-1772`, `preview/ui/runtime.mjs:24-163`). The signed-out browser smoke confirms business routes stay gated, maps invalid credentials to safe copy, clears submitted passwords, and sends recovery through the existing Auth adapter; recovery shows a non-enumerating notice without a password input (`preview/ui-shell-test.cjs:238-260`, `preview/ui/features/auth/AuthWorkspace.jsx:93-119`, `preview/ui/features/auth/SignInWorkspace.jsx:59-84`). A separate mocked recovery flow verifies a reset-token password update clears the field before completion, then uses that session as the signed-in account; expired links offer recovery without rendering a password field (`preview/ui-shell-test.cjs:263-343`). The shell browser test passed 1/1 against mocked Auth, not live Supabase. Live Supabase sign-in/password update, session expiry, account deletion, sync/offline/error transitions, and remaining data actions remain open.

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

**Description:** Implement all mapped Vision UI pages for overview, jobs, client records, proposals, pipeline, promises, tasks, board, calendar, deadlines, capture, inbox, and search. Each page uses its corresponding upstream page/component composition and replaces all legacy UI/UX elements.

**Current route snapshot:** The current registry has 40 entries: 29 partial pages, 3 flow entries, and 8 unavailable routes (`preview/ui/route-registry.mjs:1-42`, `preview/ui-shell-test.cjs:24-34`). Inbox, Search, and Capture are partial. Flow aliases do not add independent pages. The snapshot describes route status only; it is not parity completion. Individual capability evidence and unresolved work follow.

**Verification status:** Test and gate results quoted in this checkpoint are historical reports from earlier slices. The shared runtime, app shell, dashboard, route registry, and tests have changed since those runs, so none of the counts below verifies the current dirty worktree. No claim of present verification is intended.

**Progress checkpoint:** The partial Home renders owner-derived metrics, income and forecast bars, a seven-day agenda, the shared GitHub contribution grid, team summary status, Capture, and routed quick actions (`preview/ui/runtime.mjs:24-163`, `preview/ui/components/PreviewDashboard.jsx:195-317`). Clients now has a partial responsive directory plus a read-only detail route. The runtime projects CRM owner summaries, delegates signed-in creation to `D.novyKlient()`, and reads selected-client fields, profile, and timeline through `D.klient()`, `D.profilKlienta()`, and `D.osaKlienta()`; source labels use the existing CRM vocabulary (`preview/ui/runtime.mjs:261-348`). `AppShell` retains the selected client ID and maps the legacy client route aliases; a directory row opens the detail, which displays contact fields, profile values, activity, and an explicit return to the directory (`preview/ui/App.jsx:18-67`, `preview/ui/components/PreviewDashboard.jsx:329-399`, `preview/ui/features/clients/ClientsWorkspace.jsx:108-128`, `:150-248`, `:296-337`). Runtime tests cover owner-summary projection, signed-in creation, frozen detail fields, source translation, and unknown IDs (`preview/ui-runtime-test.cjs:223-378`). The browser test covers search, status filters, create/cancel, row-to-detail ID/name/email, return, pagination, phone layout, and 44px targets (`preview/ui-shell-test.cjs:104-176`). Isolated `build`, `vision-runtime`, and `vision-shell` checks pass for this slice. Full CRM interaction parity remains open; the source inventory lists client workspace, Diary and People, promises, email, retainers, confirmed deletion, and Undo (`docs/superpowers/specs/2026-10-09-papayai-vision-ui-parity-inventory.md:177-178`). The detail route is a read-only foundation, not a completed CRM implementation. The current CRM shared-helper, runtime, and client-detail diff remains unverified; earlier green checks do not validate these later changes. Rerun focused build, runtime, and shell tests before relying on this slice. Jobs reads active and care work plus the paid archive through existing data owners, with Mine/Everyone and view-only phase filters (`preview/ui/runtime.mjs:220-259`, `preview/ui/features/work/JobsWorkspace.jsx:228-328`). Opening a row reads a fresh detail projection through `D.zakazka()` and shows client, phase, owner, deadline, price, estimated scope, and next step (`preview/ui/runtime.mjs:166-218`, `preview/ui/features/work/JobsWorkspace.jsx:123-226`, `preview/ui/App.jsx:54`). The five legacy editable fields save through `D.zmen()`: names cannot be blank, amount inputs parse digits only, deadlines can be cleared, and next-step text is trimmed (`preview/ui/runtime.mjs:197-218`, `preview/moduly/10-cas.js:1042-1059`). Text fields commit on blur only when changed since focus, so a newer data-owner update is not overwritten; the date commits on change to match the native date control (`preview/ui/features/work/JobsWorkspace.jsx:123-183`). Runtime fixtures check the field rules and that only allowed fields call `D.zmen()` (`preview/ui-runtime-test.cjs:112-222`). Browser tests verify signed-out and empty states, detail edits, sync-race safety, filters, archive, mobile layout, and 44px field targets (`preview/ui-shell-test.cjs:58-62`, `:168-329`). Job creation now has a guarded Vision form that requires an existing client, validates the fields, keeps the canonical `typ` key, and delegates through `D.novaZakazka()` (`preview/ui/features/work/JobsWorkspace.jsx:192-408`, `preview/ui/runtime.mjs:375-381`). Its eight legacy kinds and labels are mapped in `JOB_KIND_OPTIONS`; the focused test asserts exact order and that Automation submits `Automatizace` (`preview/ui/features/work/JobsWorkspace.jsx:192-201`, `preview/ui-jobs-workspace-test.cjs:155-209`). Jobs parity remains open: owner selection must use real records from `D.lide()` and labels from `D.jmenoCloveka()`, with the empty ID for Anyone; the current Vision runtime exposes only owner labels, excludes `kdo` from editable fields, and passes create fields through without an owner adapter, so do not derive choices from the external team summary (`preview/data.js:419-447`, `:471-480`, `preview/ui/runtime.mjs:183-218`, `:375-380`, `:127-145`, `preview/moduly/10-cas.js:1084-1091`, `:1340-1343`, `preview/kokonut.js:681-699`). If creation exposes owner selection, create through `D.novaZakazka()` and preserve the selected owner only by calling `D.prirad("zakazky", id, kdo)` after creation; `D.novaZakazka()` defaults the owner to `D.ja()`, and `D.prirad()` validates nonempty IDs and stores Anyone as an empty string (`preview/data.js:5815-5838`, `:578-585`, `:6389-6391`); the client detail needs a New job action that passes its selected client ID (`preview/moduly/40-obchod.js:1145`, `:1448-1455`); the What we do catalog and type-prefill action must remain available in Vision UI (`preview/screens/04-zakazky.html:524-583`, `preview/moduly/10-cas.js:2234-2236`); phase changes, checklist, Repeat, Invoice, and safe delete/Undo still need their canonical handlers and tests (`preview/moduly/10-cas.js:849`, `:1169`, `:1220`, `:1347`, `:1706`, `:1227-1279`, `:923`). Do not mark Jobs complete until these actions are ported and tested. The prop-driven `JobKindCatalog` is now integrated into Jobs: Browse services opens the catalog, and choosing a service opens New Job with its canonical type prefilled without creating a record (`preview/ui/features/work/JobsWorkspace.jsx:193-201`, `:479-488`, `:503-515`, `:571-591`). The focused Jobs test passes 1/1 after integration; the full nine-file UI suite still needs a post-integration rerun (`preview/ui-jobs-workspace-test.cjs:155-166`). Latest focused checks pass: Jobs 1/1 (`preview/ui-jobs-workspace-test.cjs:92-211`), runtime 8/8 (`preview/ui-runtime-test.cjs:13-574`), Runway/Calendar 2/2 (`preview/ui-workspaces-test.cjs:77-117`), Capture 2/2 (`preview/ui-capture-workspace-test.cjs:70-121`), and catalog 1/1 (`preview/ui-job-kind-catalog-test.cjs:71-92`). The Capture test waits for React to commit updated recent notes before checking the DOM (`preview/ui-capture-workspace-test.cjs:89-95`). Focused `build`, `vision-build`, `vision-runtime`, and `vision-shell` checks passed after the sync-race fix, phone touch-target assertions, and client directory coverage. These checks do not complete parity. Full Home assertions and the remaining view parity are open (`preview/ui-shell-test.cjs:13-93`, `preview/ui/components/PreviewDashboard.jsx:363-393`, `docs/superpowers/specs/2026-10-09-papayai-vision-ui-parity-inventory.md:11-61`, `docs/superpowers/specs/2026-10-09-papayai-vision-ui-parity-inventory.md:137-193`); Clients now adds a read-only detail foundation; the CRM action matrix remains open (`preview/ui/features/clients/ClientsWorkspace.jsx:150-248`, `docs/superpowers/specs/2026-10-09-papayai-vision-ui-parity-inventory.md:177-178`).
**Home composition update:** Home now leads with one cash/runway hero, groups five operating signals into a single work queue, and removes the old seven-card metric grid. Six supporting sections use a flat editorial canvas rather than repeated gradient-card surfaces (`preview/ui/components/PreviewDashboard.jsx:48-61,185-302,304-409`). The browser regression checks those surfaces, preserves owner-derived values and routes, and passes across desktop, tablet, and phone (`preview/ui-shell-test.cjs:1191-1209`). This is a differentiated Papayai composition, not proof of exact upstream-template parity.

**Promises checkpoint:** Promises remains a partial, authenticated Vision route. Its snapshot keeps promise records separate from the mixed client follow-up queue; filters, assignment, completion, and creation use the existing data owners (`preview/ui/runtime.mjs:501-597`). The component, runtime, and integrated route tests were reported passing in an earlier slice (`preview/ui-promises-workspace-test.cjs:122-197`, `preview/ui-runtime-test.cjs:569-693`, `preview/ui-shell-test.cjs:405-410`). These results predate the current dirty shared runtime and shell files and are historical, not verification of the current worktree. Visual parity and pinned-source mapping remain open.


**Proposals checkpoint:** The `nabidky` route is partial and authenticated. It projects proposal rows, filters, metrics, and Runway confidence. Draft creation and sent/accepted/declined changes use guarded runtime APIs and canonical `D.zmen()` writes; marking sent stores a date only. An accepted proposal with an existing client opens New Job with transient client, amount, source, and owner values; opening does not write. Save uses `D.novaZakazka()` and `D.prirad()` for a different valid owner. Earlier tests were reported passing: runtime 13/13, Proposals and Jobs component tests 1/1 each, and signed-in desktop/tablet/phone shell flow 1/1 (`preview/ui-runtime-test.cjs:533-568,732-844`, `preview/ui-proposals-workspace-test.cjs:111-167`, `preview/ui-jobs-workspace-test.cjs:153-365`, `preview/ui-shell-test.cjs:400-438,503-669`). These results predate later changes in the same shared runtime, shell test, route integration, and Jobs component, so they do not establish current-tree verification. The current route inventory is 40 entries: 29 partial pages, 3 flow entries, and 8 unavailable pages; Inbox is partial (`preview/ui/route-registry.mjs:1-42`, `preview/ui-shell-test.cjs:24-34`). Upstream composition mapping, proposal detail/follow-up, outcome summaries, and visual parity remain open (`docs/superpowers/specs/2026-10-09-papayai-vision-ui-parity-inventory.md:72`).

**Capture checkpoint:** The `zapis` route is partial and authenticated. Runtime projects four newest full notes and typed saves call `D.novyZapis()`; voice capture remains unavailable and Inbox handoff is not mounted (`preview/ui/route-registry.mjs:10-12`, `preview/ui/runtime.mjs:878-902,1038-1048`, `preview/ui/features/capture/CaptureWorkspace.jsx:86-88,114-118`, `preview/ui/components/PreviewDashboard.jsx:473-480`). Runtime and shell tests were reported passing in an earlier slice, covering projection, signed-out refusal, `#zapis`, typed save, status, and rendered note (`preview/ui-runtime-test.cjs:581-716`, `preview/ui-shell-test.cjs:149-153,413-423`). Those results predate the current shared runtime and shell changes; they are historical, not verification of the current worktree. Voice and Inbox parity, responsive state evidence, and visual screenshot comparison remain open.

**Inbox composition update:** Inbox remains a partial authenticated route, not an unported feature. Its runtime projects current entries and supports capture, assignment, filtering, filing, clearing, confirmation, and undo (`preview/ui/inbox-runtime.mjs:91-172,175-345`). The entry surface now follows the pinned Vision Tables card composition on screens at least 1440 px wide; phones, tablets, and narrower desktops retain a compact list rather than squeezing four table columns beside the Inbox details (`preview/ui/features/inbox/InboxWorkspace.jsx:77-155,338-509`). Component coverage checks list/table breakpoints at 320, 768, 1024, and 1440 px, accessible table fields, and keyboard filtering (`preview/ui-inbox-workspace-test.cjs:165-273`); the signed-in route test covers owner assignment and filtering against live data (`preview/ui-shell-test.cjs:1075-1147`). Both tests pass on the current worktree. The earlier Capture note saying Inbox handoff is not mounted is stale: the shell now routes Capture to Inbox. Exact upstream-page parity and Inbox's remaining capability parity stay open.
**Pipeline checkpoint:** Pipeline remains partial, with open-job and stage tables plus unanswered proposal follow-ups. Automatic seven-day reminders or manual dates and accepted/rejected outcomes write through `D.zmen()`; rejection requires a trimmed reason capped at 200 characters, and each outcome records today, clears follow-up, and leaves the unanswered queue. The outcome summary reads accepted/rejected proposal records, totals their counts and values, and ranks the five most common loss reasons using the legacy CRM rules (`preview/ui/pipeline-runtime.mjs`, `preview/moduly/40-obchod.js:3742-3778`). Runtime/component tests pass 7/7 and signed-in shell coverage passes 1/1, including mutation persistence, queue removal, totals, and loss reasons (`preview/ui-pipeline-followup-test.cjs`, `preview/ui-shell-test.cjs`). Screenshots were inspected in dark and light appearance. Templates, referral commissions, responsive/state screenshot comparison, and full pinned-source parity remain open (`docs/superpowers/specs/2026-10-09-papayai-vision-ui-parity-inventory.md:94`).
**Pipeline template checkpoint:** The follow-up card now offers the three canonical Website, Agent, and Audit templates. Selecting a real client and positive safe-integer amount creates one draft through the guarded proposal writer and `D.zmen()`, with canonical item text/amount, template ID, empty follow-up, and current owner; no second write path was added (`preview/ui/pipeline-runtime.mjs`, `preview/ui/runtime.mjs`, `preview/ui/features/work/PipelineWorkspace.jsx`, legacy definitions `preview/moduly/40-obchod.js:3663-3688`). Component/runtime tests pass 10/10 and 37/37; the signed-in shell test passes 1/1 and verifies the persisted draft fields. The form refuses missing clients, fractional/invalid amounts, unknown template IDs, and signed-out writes, and fits at 320px. The isolated Vision build passes with 40 screens, 2 surfaces, 20 menu modules, and no invented data. Referral commissions, screenshot comparisons, and pinned-source parity remain open.
**Pipeline commission checkpoint:** Pipeline now calculates the canonical CRM commission readout from real job records: jobs at phase 5 and later with a referrer and positive percentage, per-job rounded share, aggregation by referrer, descending amount order, and a visible total. The panel is read-only; no commission payment state or business write was added (`preview/ui/pipeline-runtime.mjs:137-151,198-206`, legacy `preview/moduly/40-obchod.js:3812-3824`). Focused runtime/component coverage passes 12/12, including phase boundaries, grouping, tie order, empty state, and 320px fit. The signed-in shell test passes 1/1 and verifies a phase-7 job shows 1,200 CZK. Isolated Vision build passes with 40 screens, 2 surfaces, 20 menu modules, and no invented data. Lead-source counts, screenshot comparisons, and full pinned-source parity remain open.

**Pipeline overview checkpoint:** Pipeline now uses the pinned two-card Tables composition: the primary card contains live open-job count, unbilled value, and weighted forecast above the jobs and stage tables; proposal follow-ups occupy the second card. The three metrics come from the existing pipeline projection (`preview/ui/features/work/PipelineWorkspace.jsx:40-69,751-764`, `preview/ui/pipeline-runtime.mjs:251-255`). The focused component/browser test passes 1/1 and verifies the two-card layout, all values, and 320px page fit (`preview/ui-pipeline-followup-test.cjs:359-368`). The signed-in route, lead attribution writes, proposal outcomes, and 390px layout smoke passes 1/1 (`preview/ui-shell-test.cjs:13-76,1662-1728`). Exact pinned-source visual comparison remains open.

**Client contact actions:** Client detail now exposes safe native email, phone, and website links only for valid values. Email links accept only a plain address and encode its URI value; phone links normalize to digits and one optional leading `+`; websites require an absolute HTTP(S) URL. Invalid values remain visible as text and never become links (`preview/ui/features/clients/ClientsWorkspace.jsx:60-87,282-292`). The shell regression checks exact `mailto:`, normalized `tel:`, canonical HTTP URL, and 44px targets; `node --test preview/ui-shell-test.cjs` passes 1/1. Isolated Vision build passes at `/tmp/papayai-client-contact` with 40 screens, 2 surfaces, 20 menu modules, and no invented data. Client editing, actions, and comparison against the pinned Vision source remain partial.

**Client related-jobs checkpoint:** Client detail now derives active, care, and archived jobs from Papayai's canonical data projections, filtered by the selected client's ID. Each row opens that existing job through the current Jobs detail route; it adds no duplicate state or writes (`preview/ui/runtime.mjs`, `preview/ui/features/clients/ClientsWorkspace.jsx`, `preview/ui/components/PreviewDashboard.jsx`). Runtime coverage checks client ownership and immutable projections, and the signed-in shell regression opens the linked job detail and returns to the client (`preview/ui-runtime-test.cjs`, `preview/ui-shell-test.cjs`); both pass. The isolated Vision build passes with 40 screens, 2 surfaces, 20 menu modules, and no invented data. Client Diary, People, retainer, deletion/Undo, and pinned-source visual parity remain open.
**Client tags checkpoint:** The existing profile editor now edits comma-separated tags. The signed-in runtime writer validates array values, trims and truncates each tag to 30 characters, removes empty and duplicate values, clears tags on an empty list, and writes only through `D.zmen()` to preserve the canonical record (`preview/ui/features/clients/ClientsWorkspace.jsx`, `preview/ui/runtime.mjs`). Runtime normalization/auth-guard coverage and the signed-in browser edit regression pass; the isolated Vision build passes with 40 screens, 2 surfaces, 20 menu modules, and no invented data (`preview/ui-runtime-test.cjs`, `preview/ui-shell-test.cjs`).

**Client activity note checkpoint:** Signed-in Client detail now logs a required, trimmed note through the guarded runtime action and the existing `D.novaAktivita()` owner; notes are limited to 500 characters and appear in the canonical activity timeline without a second business-data write path (`preview/ui/features/clients/ClientsWorkspace.jsx`, `preview/ui/runtime.mjs`). Runtime tests cover blank, overlong, unknown-client, and signed-out rejection. The browser regression logs a note and verifies its timeline entry; the integrated shell flow passes, and the isolated Vision build passes with 40 screens, 2 surfaces, 20 menu modules, and no invented data. Full Diary, full People management, retainer, deletion/Undo, and pinned-source visual parity remain open.

**Client People checkpoint:** Client detail now reads contact people directly from the canonical `D.db.kontakty` records, filters strictly by the selected client ID, freezes the projected values, and renders a truthful empty state plus safe email/phone actions (`preview/ui/runtime.mjs`, `preview/ui/features/clients/ClientsWorkspace.jsx`). The signed-in browser regression proves empty-to-populated updates, role and email display, and exclusion of another client's contact; the focused runtime and integrated shell tests pass. The isolated Vision build passes with 40 screens, 2 surfaces, 20 menu modules, and no invented data. Contact-person create, edit, and delete and agreement save now have authenticated partial Vision coverage. Agreement error feedback and pinned-source visual parity remain open.

**Client contact-creation checkpoint:** Client detail can now add a named contact person with optional role, email, and phone. The runtime rejects signed-out callers, unknown clients, missing/overlong names, and malformed field objects, then delegates to canonical `D.novyKontakt()`, which generates the existing People ID format and persists through `D.zmen()` (`preview/data.js`, `preview/ui/runtime.mjs`, `preview/ui/features/clients/ClientsWorkspace.jsx`). Focused runtime and authenticated browser tests pass, including immediate re-projection of the created record; isolated Vision build passes with 40 screens, 2 surfaces, 20 menu modules, and no invented data. Contact editing and confirmed removal are covered by dedicated checkpoints; agreement controls, full Diary behavior, and pinned-source visual parity remain open.

**Client contact-edit checkpoint:** Each People row now edits its own contact in place. The signed-in runtime rejects unknown clients, contacts owned by another client, malformed fields, overlong values, and signed-out calls; canonical `D.ulozKontakt()` updates only the existing contact fields through `D.zmen()` without changing its ID or client owner (`preview/data.js:5159-5180,6475`, `preview/ui/runtime.mjs:549-570,1723`, `preview/ui/features/clients/ClientsWorkspace.jsx:232-250,421-482`). Runtime coverage proves rejected cross-client edits leave both records unchanged; authenticated browser coverage saves all contact fields and verifies identity and ownership (`preview/ui-runtime-test.cjs:765-807`, `preview/ui-shell-test.cjs:815-836`). The isolated Vision build and integrated desktop/tablet/phone shell test pass. Contact removal is covered by its own checkpoint; agreement controls, full Diary behavior, and pinned-source visual parity remain open.

**Client contact-deletion checkpoint:** People rows now offer explicit removal behind an accessible confirmation dialog. The runtime requires a signed-in user and a contact owned by the selected client; canonical `D.smazKontakt()` rechecks both IDs and removes only that record through `D.zmen()` (`preview/data.js:5182-5191,6488`; `preview/ui/runtime.mjs:572-581,1724`; `preview/ui/features/clients/ClientsWorkspace.jsx:205-230,428-437,602-624`). Focused runtime coverage rejects cross-client, missing, and signed-out attempts; the authenticated browser verifies cancel preserves the contact, confirmation removes it, and a different client's contact remains unchanged (`preview/ui-runtime-test.cjs:809-846`, `preview/ui-shell-test.cjs:847-866`). The isolated Vision build and integrated desktop/tablet/phone shell test pass. Agreement controls, full Diary behavior, and pinned-source visual parity remain open.

**Client agreement checkpoint:** Client detail projects and edits service-level and 0-to-5 rating fields together through the authenticated runtime and canonical `D.zmen()` path (`preview/ui/runtime.mjs:446-449,522-545,1749`; `preview/ui/features/clients/ClientsWorkspace.jsx:259-269,399-426`). Runtime coverage checks one atomic write, trimming, the 120-character bound, rating boundaries, malformed values, unknown clients, empty SLA, unrated zero, and signed-out rejection (`preview/ui-runtime-test.cjs:677-715`). The authenticated browser saves both fields and verifies status/tags remain unchanged (`preview/ui-shell-test.cjs:785-807`). The integrated desktop/tablet/phone shell test and isolated Vision build pass; agreement error states and pinned-source visual parity remain open.










**Acceptance criteria:**
- [ ] Every corresponding matrix action is available, including create, edit, status changes, linking records, search, and deletion where currently supported.
- [ ] Every implemented page, detail, and state matches its mapped upstream source for composition, components, iconography, typography, color, spacing, and responsive behavior; no old Papayai visual component remains.
- [ ] Existing calculations and cross-links remain correct.
- [ ] Empty states expose existing create actions; lists and details work with real and empty datasets.
- [ ] Keyboard and mobile workflows are tested.

**Verification:** Add or port one behavior test before each vertical slice; run focused tests and the matching current browser gates after each slice.

**Dependencies:** Tasks 1-4.

**Files likely touched:** `preview/ui/features/work/*`, `preview/ui/features/clients/*`, `preview/ui/features/calendar/*`, tests.

**Estimated scope:** Large.

## Task 6: Port finance, documents, and operations

**Description:** Implement cash, runway, cashflow, annual forecast, expenses, subscriptions, invoices, orders, documents, reports, operations, assets, travel, and driver overview using their mapped upstream Vision UI compositions. Replace every old visual control, chart, table, icon, and surface.

**Acceptance criteria:**
- [ ] Existing financial formulas and their empty/loaded states are preserved.
- [x] Invoice creation, loading, issue, payment, cancellation, sharing, PDF print output, keyboard focus, and focus return are covered.
- [ ] Empty subscription and order states retain their create actions.
- [ ] No invented balances, prices, estimates, or accounting behavior is introduced.
- [ ] All finance and operations pages and all three interactive surfaces match their mapped upstream components, icons, tokens, and states; no legacy presentation is reused.

**Verification:** Run calculation fixtures and browser flows against empty and populated structural data. Exercise invoice, subscription, and order states.

**Invoice workflow evidence:** The invoice scenario in `node --test preview/ui-finance-workspaces-test.cjs` covers an existing invoice, a handed-over job, an unavailable server-number RPC with no local fallback, manual and job issue, payment, copied details, permanent-delete confirmation, QR rendering, focus return, and modal/form fit at 320, 390, 402, 768, and 1440px (`preview/ui-finance-workspaces-test.cjs:27-51,809-1027`). Print media verifies the PDF view shows the white invoice document and hides app chrome and controls. The RPC is a test fixture; this does not prove persistence to Supabase or reload from the live database.
**Documents/Orders evidence:** The Documents route appears in Work navigation and renders the existing Vision composition. Browser coverage verifies its single 4.5:1 title, empty Orders state, canonical `Etalon.dokumenty` creation and `OBJ YYYY/NNN` numbering, rejection of blank suppliers and zero/infinite amounts without changing orders or the counter, archive search, JSON export, and no horizontal overflow at 390px (`preview/ui-finance-workspaces-test.cjs:1028-1104`). The browser uses in-memory structural data and does not prove live Supabase acknowledgement/reload or pinned-template parity.
**Driver overview evidence:** Driver overview uses `Etalon.ridic`, `Etalon.ukoly`, and `Etalon.zazemi`; the browser fixture verifies six canonical metrics, a contract alert, the weekly report, today's task, a single 4.5:1 route heading, and compact mobile navigation without horizontal overflow (`preview/ui-finance-workspaces-test.cjs:1105-1161`). Desktop and mobile captures were visually checked; the browser reports no page errors. The in-memory fixture does not prove live Supabase acknowledgement/reload.

**Cash/Runway composition evidence:** Cash uses the invoice-ledger/Billing composition with receivables, issued-invoice actions, ready-to-invoice items, calendar-year turnover, and the annual sheet (`preview/ui/features/finance/CashWorkspace.jsx:314-455`, `preview/ui-finance-workspaces-test.cjs:404-500`). Runway is a distinct Dashboard composition with outlook, four stats, balance/scenario actions, a 7/12 `Monthly cash path` and 5/12 `Income confidence` chart row, a full-width 12-month table with semantic month rowheaders, and monthly outflow (`preview/ui/features/finance/RunwayWorkspace.jsx:183-265`, `preview/ui-finance-workspaces-test.cjs:502-675`). Route copy and its browser check distinguish Cash and Runway (`preview/ui/components/PreviewDashboard.jsx:421-437`, `preview/ui-finance-workspaces-test.cjs:404-441`); contrast coverage is at `preview/ui-finance-workspaces-test.cjs:677-811`. The canonical fixture shows 9,984 CZK monthly outflow and a two-week owner projection; these are fixture values, not production data or proof of live Supabase behavior. The targeted contrast test caught 1.48:1 on the input's white surface; Runway now fills that root with the dark surface token and the test passes in both schemes (`preview/ui/features/finance/RunwayWorkspace.jsx:126-141`, `preview/ui-finance-workspaces-test.cjs:782-807`). The latest focused Cash/Runway route and contrast selection passed 4/4.
**Runway hierarchy update:** The four balance/income facts now appear as one semantic ledger rather than four identical summary cards; `Not recorded`, true zero values, and the canonical 9,984 CZK monthly outflow remain intact. The complete finance workspace test file passed 16/16, including the desktop/mobile Runway chart, scenario, table, and 390px overflow checks (`preview/ui/features/finance/RunwayWorkspace.jsx:17-56,237-263`, `preview/ui-finance-workspaces-test.cjs:511-676`). Source-template parity remains open.

**Runway dark-scheme contrast fix:** The pinned dark theme retains a light `palette.mode`, so the financial-position ledger previously used dark foregrounds on the dark canvas. The ledger now distinguishes the light surface by its body token; the browser regression caught 1.02:1 before the fix and passed in both schemes after (`preview/ui/theme.js:107-134`, `preview/ui/features/finance/RunwayWorkspace.jsx:7,31,45,48`, `preview/ui-finance-workspaces-test.cjs:841-857`). Screenshot parity remains open.


**Cashflow safety and empty state:** Canceling subscription removal keeps the canonical record and dismisses the confirmation; confirming removes it. With no subscriptions, the explicit empty state and Add subscription action remain available. The focused Cashflow browser scenario passed 1/1 (`preview/ui-finance-workspaces-test.cjs:78-234`).

**Operations accessibility evidence:** The Operations browser regression now measures New contract, Delete Name, the Contracts heading, the Tasks empty state, and Supplier metadata in both light and dark system schemes. On the light canvas (`rgb(244, 246, 251)`), New contract and the heading use `rgb(52, 71, 103)` at 8.66:1, Delete Name uses `rgb(158, 18, 18)` at 7.62:1, and empty-state/metadata use `rgb(71, 84, 103)` at 7.11:1. On the dark canvas (`rgb(3, 12, 29)`), New contract and the heading use `rgb(233, 236, 239)` at 16.49:1, Delete Name uses `rgb(238, 93, 80)` at 5.88:1, and empty-state/metadata use `rgb(160, 174, 192)` at 8.67:1. Screenshots were inspected at 1440x900 and 390x844: `/tmp/papayai-operations-final-light-desktop.png`, `/tmp/papayai-operations-final-light-mobile.png`, `/tmp/papayai-operations-final-dark-desktop.png`, `/tmp/papayai-operations-final-dark-mobile.png`. No horizontal overflow, page errors, or console errors were observed. The checks use an offline structural fixture; no live Supabase acknowledgement or reload verification was performed (`preview/ui-finance-workspaces-test.cjs:1220-1251,1252-1332,1334-1371,1374-1490,1492-1542`).

- **Workspace and runtime test results:** `node --test preview/ui-finance-workspaces-test.cjs` passed 16/16; `node --test preview/ui-runtime-test.cjs` passed 23/23; `node --test preview/ui-shell-test.cjs` passed 1/1. `PAPAYAI_UI=vision PAPAYAI_OUT=/tmp/papayai-vision-finance-final-verified python3 preview/build.py` passed: build and service-worker syntax checks passed, with 40 screens, 2 surfaces, 20 menu modules, and no invented data in the app or gallery.



**Dependencies:** Tasks 1-4.

**Files likely touched:** `preview/ui/features/finance/*`, `preview/ui/features/documents/*`, `preview/ui/features/operations/*`, tests.

**Estimated scope:** Large.

- **Task 6 status:** IN PROGRESS. This Cash/Runway evidence covers a subtask only. Other finance, subscription/order parity, pinned-template parity, and live Supabase acknowledgement/reload remain open.

## Task 7: Port growth tools and external integrations

**Description:** Implement SEO, radar, outreach, leads, sends, accounts, replies, automations, GitHub connection/import, and existing external service views using their mapped upstream Vision UI compositions. Replace all legacy visual elements while preserving current service behavior.

**Acceptance criteria:**
- [ ] Existing integrations, permissions, limits, and error states continue to use their current services.
- [ ] Secrets remain outside business records and exports.
- [ ] Read-only external data remains distinct from owner decisions and local business records.
- [ ] Tests cover authorized, unavailable, empty, loading, and error states.
- [ ] Every growth and integration page, state, and control matches its mapped upstream source composition; no legacy styles, icons, or components remain.

**Verification:** Run focused integration contract tests and browser flows with deterministic stubs; do not call production services from fixtures.

**Dependencies:** Tasks 1-4.

**Files likely touched:** `preview/ui/features/growth/*`, `preview/ui/features/integrations/*`, tests.

**Estimated scope:** Large.
- **Task 7 status:** IN PROGRESS. Accounts now uses responsive per-account status cards; Automation retains the seven-column authorization/health evidence table, so their layouts and purposes differ (`preview/ui/features/growth/AutomationWorkspaces.jsx:92-199,287-303,314-377`). The integrated shell test passed 1/1 with card field/sanitization, 320px fit, and separate Automation table assertions (`preview/ui-shell-test.cjs:1615-1665,1712-1731`). SEO loads canonical modules, projects the existing owner API, renders six distinct tabs, and retains the selected tab after saving a keyword (`preview/build.py:1765-1772`, `preview/ui/growth-runtime.mjs:409-427,538-549`, `preview/ui/features/growth/GrowthWorkspaces.jsx:581,608`, `preview/ui/features/growth/SEOWorkspace.jsx:276-353`). Five focused SEO runtime tests passed (`preview/ui-runtime-test.cjs:2131-2174,2401-2447,2467-2484,2599-2632`). These fixture checks do not prove pinned-source parity or live integration; Accounts/Automation source composition remains open. Radar, Leads, Sends, Replies, GitHub/Connections, and full source parity remain open.

## Task 8: Port account, setup, settings, data controls, and privacy

**Description:** Implement first-run setup, authentication screens, account and device settings, data export/import/backup, privacy, and appearance controls inside the mapped upstream Vision UI compositions. Preserve account behavior but replace the legacy UI completely.

**Acceptance criteria:**
- [ ] Real account flows remain functional; no sample or demo identity is introduced.
- [ ] Data export/import and backup preserve existing formats and safety checks.
- [ ] Device-only preferences remain device-only; business data remains server-backed.
- [ ] Privacy and destructive actions remain reachable and safely cancellable.
- [ ] Account, setup, settings, privacy, and data-control views use mapped upstream components, tokens, and icons, with no legacy UI component or skin.

**Verification:** Test setup, sign-in, recovery, settings persistence, export/import, and account deletion in isolated test fixtures.

**Dependencies:** Tasks 1-4.

**Files likely touched:** `preview/ui/features/account/*`, `preview/ui/features/settings/*`, tests.

**Estimated scope:** Large.

## Task 9: Replace the complete legacy frontend and PWA, update the preview gallery

**Description:** After behavior and upstream-template parity are proven, make Vision UI the default production output at `/`, rebuild `/nahled` around the complete new interface, and permanently remove the old visual and PWA layers. Retain only Papayai domain, data, Auth, and sync code that remains necessary.

**Acceptance criteria:**
- [ ] Every behavior and visual matrix item has a tested replacement before its old implementation is removed.
- [ ] Delete all obsolete legacy presentation source: screen markup, shell and page components, CSS/skin rules, icons, fonts, chart/table/form styling, surface templates, and old interaction visuals. Replace the legacy PWA shell, service worker, manifest/install setup, update lifecycle, and offline path after tested parity; preserve only proven Papayai domain/data/Auth/sync logic and current PWA behavior.
- [ ] The normal build defaults to Vision UI at `/` and `/nahled`; no opt-in flag is required for the released app.
- [ ] Generated app and gallery contain no legacy presentation markup, styles, icons, fonts, or components.
- [ ] Gallery previews represent all mapped views and surfaces and contain no production business data.

**Verification:** Build to isolated output. Run behavior, upstream-template comparison, PWA, route coverage, and gallery tests. Search generated outputs and source for legacy presentation and PWA fragments/assets. Verify all 40 views and three interactive surfaces are mapped, rendered, and captured; inspect every comparison against the upstream source and rendered examples. A non-masked discrepancy blocks release unless the user approves a named exception.

**Dependencies:** Tasks 2-8.

**Files likely touched:** `preview/build.py`, `preview/ui/*`, `preview/screens/*`, retired presentation files after audit, gallery tests.

**Estimated scope:** Large.
**Cash workspace progress:** Cash no longer repeats the generic receivables card grid. It leads with four semantic receivables figures, followed by a flat invoice ledger and a distinct billing queue; desktop gives invoices the dominant column, while mobile stacks the sections without page overflow (`preview/ui/features/finance/CashWorkspace.jsx:31-98,354-459`; `preview/ui-finance-workspaces-test.cjs:452-529`). The focused finance regression suite passed 16/16, the invoice flow passed 1/1, and the three-width navigation scenario passed 1/1.
**Cash Billing-grid progress:** The invoice ledger and ready-to-bill queue now follow the pinned Billing page's primary split: `lg=7/5`, `xl=8/4` at the pinned `lg=1024` and `xl=1440` breakpoints (`preview/ui/features/finance/CashWorkspace.jsx:354-417`; upstream `src/layouts/billing/index.js:42-55,66-73`; `preview/ui/vendor/vision-ui/src/assets/theme/base/breakpoints.js:25-33`). A browser regression failed before the change at 1024 px, then the full finance workspace test passed 16/16, including the grid fractions and the existing mobile stack. This changes only layout; pinned Card-surface parity, other states, screenshot comparison, and live-server acknowledgement/reload remain open.
**Cash Billing Card progress:** The issued-invoice ledger, ready-to-bill queue, and annual panels now use the pinned MUI `Card` surface: gradient, 20px radius, 22px padding, `blur(120px)`, and the source elevation token; card content and invoice status use white foregrounds (`preview/ui/features/finance/CashWorkspace.jsx:31-43,159-217,340-470`; upstream `src/layouts/billing/components/Invoices/index.js` and `src/assets/theme/components/card/index.js`). Browser assertions measure these computed styles and preserve invoice detail/paid actions and explicit status (`preview/ui-finance-workspaces-test.cjs:506-607`). Reviewed 1440px and 390px fixture screenshots; the full finance suite passed 16/16. This is a source-composition match, not full page parity; receivables strip, source screenshot comparison, other states, and live-server acknowledgement/reload remain open.
**Cash Billing sidebar progress:** The Cash grid now follows the pinned Billing reading and visual order: Ready to invoice occupies the left primary column, and the issued-invoice list occupies the right sidebar at `lg=7/5`, `xl=8/4`; DOM order also stacks the primary content before invoices on phones (`preview/ui/features/finance/CashWorkspace.jsx:347-449`). A browser assertion failed on the previous reversed placement, then passed at 1440px, 1024px, and 390px; desktop and phone fixture screenshots were reviewed. The finance browser suite passed 16/16. This only matches the major column order, not the full Billing composition or page.

**Cashflow workspace progress:** The recurring-cost, subscription, overdue-invoice, and VAT workflow no longer uses dark gradient cards. It now uses flat, transparent ledger sections, dark readable actions, and a page-specific recurring-obligations heading; subscription creation/removal, reminder recording, VAT toggling, and six responsive widths remain covered (`preview/ui/features/finance/CashflowWorkspace.jsx:6-32,84-175`; `preview/ui-finance-workspaces-test.cjs:78-283`). The full finance workflow suite passed 16/16 after this redesign.


**Jobs and CRM progress:** Active/paid jobs, job detail, and the New Job dialog now use flat, readable surfaces; editable job fields and proposal-prefilled creation remain wired to existing actions. The client directory/profile and its search field use matching light surfaces with dark search text, while search, status filtering, profile navigation, timeline limits, and responsive shell flows remain covered (`preview/ui/features/work/JobsWorkspace.jsx:26-54,174-233,250-312,637-724`; `preview/ui/features/clients/ClientsWorkspace.jsx:40-57,329-349`; `preview/ui-shell-test.cjs:675-707,735-757,1354-1371`). The three-width shell scenario passed 1/1 after these changes. Checklist, repeat, invoice, and delete/undo job actions and the rest of the mapped routes remain incomplete; this is not full Task 9 completion.

**Proposal desk progress:** Portfolio signals now use a semantic three-measure definition strip, responsive to a single column on phones, instead of another nested set of metric cards (`preview/ui/features/work/ProposalsWorkspace.jsx:41-66,606-610`). The proposal action/browser test passed 1/1 after confirming all three labels and values (`preview/ui-proposals-workspace-test.cjs:111-127`); the integrated shell navigation scenario also passed 1/1 at phone/tablet/desktop widths (`preview/ui-shell-test.cjs:13-70`). Isolated build passed with 40 routes/screens, 2 surfaces, and no invented data; proposal template parity remains unverified.

**Proposal dialogs progress:** Create and decline forms now share a white paper, dark text, and visible input boundaries while retaining existing status writes and validation (`preview/ui/features/work/ProposalsWorkspace.jsx:19-32,375-438,478-511`). The focused browser workflow passed 1/1, including measured paper/input contrast and existing create/reject actions (`preview/ui-proposals-workspace-test.cjs:144-180`); the integrated shell scenario passed 1/1. The isolated PWA build passed with 40 screens, 2 surfaces, and no invented data. The proposal test still emits the upstream duplicate-`backgroundColor` warning in `VuiInputRoot.js:160-164`; no template-source edit was made.

**PWA shell progress:** Vision listens to actual online/offline transitions and exposes an offline warning; reconnect removes it (`preview/ui/App.jsx:46-53,205-209`). When the browser grants installability, the shell captures `beforeinstallprompt`, waits for an explicit Install Papayai action, invokes the native prompt once, and clears the consumed event (`preview/ui/App.jsx:35-37,55-72,121-135,210-224`). Service-worker cache names now use the `papayai-<app hash>` namespace, and activation removes obsolete Papayai and legacy `etalon-` caches while preserving unrelated caches (`preview/sw.js:14,55`, `preview/build.py:2137-2139`). The focused migration checks passed 2/2 and the complete PWA test file passed 17/17 (`preview/ui-pwa-test.cjs:136-142,315-327`). The D64 replacement of the legacy service worker and the full manifest/install/gallery architecture remains open.

**Runway forecast progress:** The monthly cash path and committed/weighted income now use the pinned ReactApexChart area composition with Papayai's existing forecast data; the balance zero line, uncertainty warning color, table, starting-balance actions, and scenarios remain. Browser regression covers the two chart series and colors, saved/cleared balance behavior, scenario no-write behavior, and the 1440px and 390px chart layouts with no page overflow (`preview/ui/features/finance/RunwayWorkspace.jsx:61-141,235-315`; `preview/ui-finance-workspaces-test.cjs:291-325,331-398,571-692`). Full upstream screenshot/state comparison remains open.

**Runway layout progress:** The Runway KPI row now maps the pinned Dashboard's four `MiniStatisticsCard`s to owner-backed balance, committed income, weighted income, and outflow values. It uses the pinned `xs=12`, `md=6`, `xl=3` layout and card hierarchy without copying sample percentages or data; icons are local SVGs (`preview/ui/features/finance/RunwayWorkspace.jsx:18-68`; upstream `src/layouts/dashboard/index.js:59-83` and `src/examples/Cards/StatisticsCards/MiniStatisticsCard/index.js`). The chart row follows `lg=6/6`, `xl=7/5`; the lower `Projects`/`OrderOverview` row follows `md=6/6`, `lg=8/4` at pinned breakpoints `md=768`, `lg=1024`, `xl=1440` (`preview/ui/features/finance/RunwayWorkspace.jsx:266-315`; upstream `src/layouts/dashboard/index.js:116-162,285-291`; `preview/ui/vendor/vision-ui/src/assets/theme/base/breakpoints.js:25-33`). Browser tests measure equal-width four-up at 1440, two-up at 768/1024, stacked at 390, and canonical values, vector icons, and both system color schemes (`preview/ui-finance-workspaces-test.cjs:585-804,809-960`). Focused browser checks passed; 1440 and 390 px fixture screenshots were reviewed. Full upstream screenshot comparison, other states, and server acknowledgement/reload remain open.


**Cashflow due-ledger progress:** Monthly commitments now sit beside one date-ordered Due ledger combining existing subscription next dates and overdue invoice due dates, with VAT and recorded deposits below. The route keeps current owner-backed create/advance/remove, explicit reminder confirmation, and VAT actions; date advance does not create a payment (`preview/ui/features/finance/CashflowWorkspace.jsx:79-203`; `preview/ui/finance-runtime.mjs:77-88`). Browser coverage checks ordering, those existing actions, and no horizontal page overflow at 320, 390, 402, 768, 1440, and 1920px (`preview/ui-finance-workspaces-test.cjs:192-300,282-285`). This is an application-specific adaptation, not upstream Cashflow parity; screenshot/state comparison and server acknowledgement/reload remain open.


## Task 10: Full regression, accessibility, and release review

**Description:** Run the complete available verification set on one final build and review feature parity, visual fidelity, license notices, PWA behavior, accessibility, and the diff.

**Acceptance criteria:**
- [ ] All applicable current gates pass twice on the same build; existing failing external-service gates are reported precisely, not skipped.
- [ ] Browser checks cover each mapped upstream composition at 390, 768, and 1440 CSS-pixel widths, plus authenticated and signed-out states where supported.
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
