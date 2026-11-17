# GATES-MAP: exact gate migration map for Wave 5 (D73)

Scope: READ ONLY. No repo file, build, gate or commit touched. Scratchpad output only.
Authority: D73 `docs/rebuild/decisions.md:397-423`, Wave 5 `docs/32-react-mui-rebuild.md:94-101`,
GATES charter `docs/33-react-agent-charters.md:149-160`, coupling audit `docs/25-gate-coupling-audit.md`,
coupling detail `12-react-gate-coupling.md`, BRANY `prime/brany.js:67-219`, five rewrite docs
(`10-`, `11-`, `13-`, `14-`, `15-`), release evidence `docs/28-release-readiness.md`, decisions
D68 `:114-142`, D69 `:144-186`, D70 `:187-265`, D71 `:267-322`, D72 `:323-395`.

## Counts (measured, not from prose)

- Manifest: 95 gates, `grep -c '^  { klic:' prime/brany.js` (worktree AGENTS.md and `docs/25:17` agree).
- Browser gates that render the built app and read legacy view DOM: 39. These need selector retargeting.
- DOM-independent gates (source VM, source, Python, Deno, node:test, self-authored `setContent` fixtures): 56. No migration.
- The 55-row table below is 39 DOM-dependent gates plus 16 DOM-independent gates shown only to record their preserved thresholds; the remaining 40 DOM-independent gates are enumerated at the end. 39 + 56 = 95, no gate counted twice as needing migration.
- Previously retargeted after D67: 5 (`vzhled`, `projdi`, `ui02-vazby`, `ui02-ack`, `seo-public-browser`). Under D73 all five must be inverted again.
- No `ai02` key exists in the 95-gate manifest (grep over docs, preview, prime and scratchpad returns zero). The task's "ai02-style gates" are mapped here to the `apple-*` mutant gates (`apple-inputs-regression`, `apple-hit-role-regression`, `search-clear`), which are DOM-independent of the shipped artifact. Owner must confirm this interpretation.

## React selector vocabulary observed in `preview/ui/` (not invented)

`[data-ui="vision-app-shell"][data-route]` (`VisionApp.jsx:639`), `[data-ui="vision-sidenav"]` (`:239`),
`[data-ui="vision-navbar"]` (`:402`), `[data-ui="vision-navbar-title"]` (`:414`),
`[data-ui="vision-navbar-heading"]` (`:451`), `[data-ui="vision-account-icon"]` (`:482`),
`[data-ui="vision-dashboard-layout"]` (`:529`), `.papayai-vision-app` (`:639`).
Workspaces: `today-workspace` (`TodayWorkspace.jsx:194`), `people-workspace` (`PeopleWorkspace.jsx:699`),
`runway-workspace` (`RunwayWorkspace.jsx:111`), `cashflow-workspace` (`CashflowWorkspace.jsx:144`),
`cash-workspace` (`CashWorkspace.jsx:271`), `vision-jobs` (`JobsWorkspace.jsx:663`),
`vision-new-job` (`NewJobWorkspace.jsx:179`), `vision-job-detail` (`JobDetailWorkspace.jsx:225,259`),
`pipeline-workspace` (`PipelineWorkspace.jsx:148`), `capture-workspace` (`CaptureWorkspace.jsx:607`),
`driver-overview` (`DriverWorkspace.jsx:55`), `vision-actions` (`ActionsWorkspace.jsx:34`),
`seo-workspace` / `radar-workspace` / `outreach-workspace` / `automation-*-workspace` (`GrowthWorkspaces.jsx:76,173,227,271-452`),
`nastaveni-workspace` / `data-workspace` / `pripojeni-workspace` / `soukromi-workspace` /
`prihlaseni-workspace` / `uvod-workspace` (`SettingsWorkspaces.jsx:85,152,229,280,323,391`),
`provoz-workspace` / `board-workspace` / `report-workspace` / `github-workspace` (`OperationsWorkspaces.jsx:44,121,186,271`),
`calendar-workspace` (`CalendarWorkspace.jsx:116`), `deadlines-workspace` (`DeadlinesWorkspace.jsx:222`),
`documents-workspace` (`DocumentsWorkspace.jsx:380`), `proposals-workspace` (`ProposalsWorkspace.jsx:220`),
`promises-workspace` (`PromisesWorkspace.jsx:386`).
Stable specific attributes present: `data-new-job-field`, `data-job-action`, `data-job-id`, `data-drzeni`,
`data-destructive`, `data-people-client-id`, `data-people-selected-id`, `data-runway-month`,
`data-today-*`, `data-capture-*`, `data-crm-*`, `data-driver-kpi`, `data-akce`, `data-go`, `data-id`.
CRITICAL GAP: no `data-p` attribute exists anywhere in `preview/ui/` (grep returns zero). Every planned
`[data-p="..."]` target below is a REQUIRED NEW HOOK, not an observed selector. `data-public-seo`,
`data-public-score`, `data-public-refresh` and `public-seo-score-meter` are also absent from `preview/ui/`.

## Migration table (55 gates)

Legend: R = observed in `preview/ui/`; HOOK = stable attribute must be emitted by COMP/SHELL before the
gate can be retargeted; OPEN = no honest React equivalent yet, owner decision required. No threshold is
lowered anywhere in this table.

| Gate key | Current legacy selector (D67 artifact) | Planned React selector (D73) | Threshold that must stay | Exception to re-evaluate | Verifying evidence |
| --- | --- | --- | --- | --- | --- |
| build | DOM-independent build-time checks | n/a, D73 work is restore of `sestav_vision_ui()` call and MUI CSS append | node --check exit 0, dash ban U+2010..U+2015/U+2212 hard fail, invented-data scan, menu drift | none | `prime/brany.js:69-70`; `83-wave0-prep.md:9-24`; AGENTS "Text" |
| fikce | DOM-independent source scan | n/a | 0 invented records across index, gallery, preview, docs, hunter, tym | none | `prime/brany.js:71-72`; `preview/fikce.py:1-15`; `docs/28:41` |
| vzhled | `.view.on, .view.on *, #plocha, #plocha *, .hlaska`; `.view.on .dock .console-toolbar`; `Etalon.app.jdi()` | `[data-ui="vision-app-shell"] [data-ui="vision-dashboard-layout"]` R; `.view.on *` sweep to `[data-ui="vision-app-shell"] *` R; dock to `[data-ui="vision-navbar"]` R | 11 pt visible text, 4.5:1 glyph pixel contrast, 5 widths + 3008 px, overflow <= 2 px, phase guard, 4 allowed localStorage keys | D71 pin change `rgb(3,12,29)` -> `rgb(21,21,22)` on settings cards, both dock pins stay at old value | `10-vzhled-rewrite.md:15-24,97`; `docs/rebuild/decisions.md:267-322`; `docs/25:25` |
| projdi | `.view.on[data-view="klienti"] [data-p="seznam"] .q-karta[data-id]`; `.view.on[data-view="prehled"] .dock button`; `Etalon.app.jdi()` | `[data-ui="people-workspace"] [data-people-client-id]` R; `[data-ui="today-workspace"]` R; `[data-ui="vision-app-shell"][data-route]` R; `.dock button` to `[data-ui="vision-navbar"] button` R | 0 to repair, 0 console errors, 44 px touch targets (881 targets/20 kinds), 30/60/1000 clients, 500 ms, 12 months, 91-day snooze, 6 KPIs, 420 ms hold | D68 three keyed contrast exceptions `den/noc|radar|...|1.02`, `noc|terminy|...|1.10` in `VYJIMKY_PLOCHA`; D70 surface-pair fix `|Actions#1` | `prime/brany.js:143-144`; `13-projdi-rewrite.md:30-41,56`; `decisions.md:114-142,194-214`; `docs/25:26` |
| shoda | `.view.on[data-view]` 402 and 1440, `data-p="..."` counts | `[data-ui="vision-app-shell"][data-route]` plus workspace `data-ui` R; count hooks HOOK | `TOL_VYSKA = 1`, `TOL_RADIUS = 0.5`, 41 screens at 402/1440, strict `process.exit`, no count difference | D69 six keys `Main menu\|tlačítka`, `Main menu\|štítky`, `Main menu\|řádky seznamu`, `Search\|tlačítka`, `Search\|štítky`, `Search\|řádky seznamu` in `VYJIMKY_POCET` | `preview/shoda.js:283-284,350-351,883`; `decisions.md:144-186`; `docs/28:70` |
| stul | `.view.on[data-view]`, 5 widths 1024 to 1920 | `[data-ui="vision-app-shell"][data-route]` plus workspace root R; full-screen moment hooks HOOK | 40 px right-empty bar, 0 surface difference, 0 horizontal overflow, 5 widths | D70 `celoobrazovkovy-okamzik` selector `.view.on[data-view="uvod"], .view.on[data-view="prihlaseni"]` width 680; `centrovany-konzolovy-obal` selector `.console-layout,.crm-shell,...` width 1440; both measured 556 and 51 px | `prime/brany.js:213-214`; `preview/stul.js:360,714`; `decisions.md:187-257`; `docs/28:37,93` |
| pretek | `.view.on[data-view]`, 402/768/1440, both skins, Surface Den/Noc | `[data-ui="vision-app-shell"][data-route]` plus workspace root R; input hooks HOOK | 3:1 contrast, classes A to F, hard zero controls, 4 combinations, empty ratchet, no hand edit | D72 three keys `nastaveni\|E deska\|psaci hodnota` (9 px), `nastaveni\|E deska\|rucne tab` (13 px), `nastaveni\|E deska\|klic` (13 px); existing `vyhled\|E deska\|3`; `PRETEK_ZNOVU` only once at end of Wave 5 | `prime/brany.js:168-169`; `preview/pretek.js:145,189,461`; `decisions.md:323-395`; `docs/32:99-101` |
| kompozice | `.view.on`, `.view[data-view]` | `[data-ui="vision-app-shell"][data-route] [data-ui]` R | 10 rules vs rohatka, `KOMPOZICE_ZNOVU` only as end-of-wave act | none of the exceptions, but the recorded rohatka values were measured on legacy DOM and must be re-measured, not hand-raised | `prime/brany.js:217-218`; `preview/kompozice.js:22,267`; AGENTS "Never" ratchet rule |
| mezery | `.view[data-view]`, snapshot | `[data-ui="vision-app-shell"][data-route]` R | vertical holes and horizontal use vs recorded snapshot, `MEZERY_ZNOVU` two runs | none; snapshot is legacy-measured and must be re-measured | `prime/brany.js:215-216`; `preview/mezery.js:284,1093` |
| kompozice-motion | built scroll-linked reveal, 1 px negative controls | `[data-ui="vision-app-shell"]` scroll containers R | real 1 px negative controls, reveal on scroll | none | `prime/brany.js:163` |
| prazdno | built empty states via `.view.on`, `Etalon.app.jdi()` | `[data-ui="vision-app-shell"][data-route]` plus workspace `data-empty` R | 4.5:1 action contrast, non-zero states/actions/contrasts | `VYJIMKY_KONTRAST` in `preview/check.js:131-145` must be re-keyed if reused here | `prime/brany.js:149-150`; `preview/prazdno.cjs:266-268,280`; `docs/28:40` |
| vstupy | `preview/screens/*.html`, `preview/moduly/*.js` and built index | React TextField components in `preview/ui/`, label/error association R; `data-p` HOOK | visible label at every field, `inputmode` on money and hand-typed date, both skins, rohatka row alive, negative control | ratchet rows keyed to legacy field names must be re-keyed, not deleted | `prime/brany.js:151-152`; `preview/vstupy.cjs:64-70,110,116-117` |
| typo | `.view.on` 9 refs, `.view.on .stage` | `[data-ui="vision-app-shell"] [data-ui]` R | hierarchy, line height 1.15 to 1.6, tabular numerals, adaptive space, 60 measurements 0 failures | none | `prime/brany.js:166`; `preview/typo-nasucho.js:149,256`; `docs/28:67` |
| accessibility | built `.view.on .stage`, meta viewport | `[data-ui="vision-app-shell"] [data-ui]` R | reduced motion, no `user-scalable=no`, browser keeps text zoom, wheel handler count under reduced motion; separate 44x44 measurement remains unmet and unwritten | none; do not raise the 28x28 `hit` gate to close the 44x44 gap | `prime/brany.js:75`; `preview/accessibility-nasucho.cjs:41,43,51,83,123`; `docs/28:40,97` |
| role | `.view[data-view]` via apple journey helper | `[data-ui="vision-app-shell"] [data-ui]` R; MUI native roles R | every control has role and name, destructive dialog has cancel next to delete, name computation matches browser | none | `prime/brany.js:190-191`; `preview/apple-gate-journey.cjs:171`; `apple-hit-role-test.cjs` fixtures |
| hit | `.view[data-view]` via apple journey helper | `[data-ui="vision-app-shell"] [data-ui]` R | 28x28 minimum on the real target including clickable pseudo element; 44 is measured elsewhere | D72 three 44 px exceptions must be re-evaluated here too | `prime/brany.js:188-189`; `preview/apple-gate-hit.cjs:1,63-65`; `decisions.md:353-371` |
| layer | `.view[data-view]` via apple journey helper | `[data-ui="vision-app-shell"] [data-ui]` R; glass only on `[data-ui="vision-navbar"]`, `[data-ui="vision-sidenav"]` R | glass only in functional layer, no glass in content outside switches and sliders, no inactive glass | none | `prime/brany.js:180-181`; `preview/apple-gate-journey.cjs:171` |
| sklo-na-skle | `.view[data-view]` via apple journey helper | `[data-ui="vision-app-shell"]` R | no glass without glass ancestor, including closed menu; negative control must still fail | none | `prime/brany.js:182-183` |
| material | `.view[data-view]` via apple journey helper | `[data-ui="vision-app-shell"] [data-ui]` R; MUI theme tokens R | four distinct material fills in content layer, fill from `MATERIALY`/`UI_MATERIALY` only, no inset shadow | D71 moved content fill to `var(--ui-page)` and changed six settings pins to `rgb(21,21,22)`; four `bezPloch` findings on Overview were a React-root defect, not a gate edit | `prime/brany.js:184-185`; `preview/apple-gate-material.cjs:67,83,246`; `decisions.md:267-322` |
| prominence | `.view[data-view]` via apple journey helper | `[data-ui="vision-app-shell"] [data-ui]` R | button count vs rohatka, empty ratchet fails, catalogue and gallery excluded | rohatka values were measured on legacy DOM, re-measure only with owner act | `prime/brany.js:186-187` |
| d61 | `.view.on .dock`, `.view.on .neu-card`, `.view.on .q-karta`, `.view.on .console-main`, `.view.on pre.ascii` | `[data-ui="vision-navbar"]` R, `[data-ui="vision-app-shell"] [data-ui]` R, content-surface hook HOOK | glass on navigation only, content without blur, ASCII drawings not rendered, reduced transparency uses opaque fill | none | `prime/brany.js:194-195`; `preview/apple-gate-d61.cjs:28,29,55,87` |
| check | built gallery, `VYJIMKY_KONTRAST` | built gallery unchanged, no legacy view selector | 0 problematic screens, 0 text under contrast bar | `VYJIMKY_KONTRAST` entries `preview/check.js:131-145` need re-key if React changes glyphs | `prime/brany.js:147-148`; `docs/28` criterion table |
| elevace | built CSS layer measurements | MUI theme shadows, token model R | shadows off the ladder fail | none | `prime/brany.js:145-146` |
| grafy | built chart geometry | MUI chart surfaces after Wave 4 R | chart regression bars unchanged | none | `prime/brany.js:158`; `docs/28:72` |
| soucastky | built component geometry | MUI equivalents of Button/Field/List R | component regression bars unchanged | none | `prime/brany.js:159`; `docs/28:73` |
| shoda-skeu | `.view[data-view]` skeu variant | `[data-ui="vision-app-shell"][data-route]` R | strict skeuomorphic drawing match | none | `prime/brany.js:155-156` |
| skeu | skeuomorphic geometry and states | MUI token theme must preserve skeu geometry or declared exception | skeu geometry bars unchanged | none | `prime/brany.js:157` |
| shoda-test | synthetic measurement fixtures | source fixtures, no built DOM | measurement precision bars unchanged | none | `prime/brany.js:161` |
| kompozice-test | synthetic measurement fixtures | source fixtures, no built DOM | regression bars unchanged | none | `prime/brany.js:162` |
| control-states | built control states | MUI component state cycles R | state bars unchanged | none | `prime/brany.js:164` |
| console-design | built console design | `[data-ui="vision-app-shell"]` R | design bars unchanged | none | `prime/brany.js:165`; `preview/console-design-test.js:358` |
| ux-states | built UX states | `[data-ui="vision-app-shell"]` R | UX bars unchanged | none | `prime/brany.js:167` |
| liquid-zapnuti | `.view.on .dock`, `[data-klic="liquid"]` | appearance control in `[data-ui="nastaveni-workspace"]` R; dock glass on `[data-ui="vision-navbar"]` R | toggle changes backdrop and dock blur, survives reload, one-direction only | D71 dock pin stays `rgb(3,12,29)` while settings cards move to `rgb(21,21,22)` | `prime/brany.js:131-132`; `preview/liquid-zapnuti.cjs:32,90,106` |
| seo-public-browser | `.view.on section.public-seo[data-public-seo]`, `.public-seo-score-meter`, `.view.on [data-public-seo] *` | `[data-ui="seo-workspace"]` R plus NEW `data-public-seo`/`data-public-score`/`data-public-refresh`/`public-seo-score-meter` HOOK; overflow sweep bounded to the report | 16 pass 0 fail, meter width 240 to 650, height 15 to 17, refresh >= 44 px, no overflow, focus retained, canonical `seo-public.json` | D67 rewrite replaced React 170 to 200 px ring with measured meter geometry, documented as stricter not lower; D73 must re-measure, not restore the ring bar | `prime/brany.js:112`; `preview/public-seo-browser-test.cjs:23,75,80,97,110`; `11-public-seo-rewrite.md:52-75`; `docs/25:29` |
| seo-public-bootstrap | Python build public input, strict JSON boundary | n/a, source tmp | strict JSON boundary, no artifact writes | none | `prime/brany.js:107` |
| seo-public | source projection and allowlist | n/a | allowlist unchanged | none | `prime/brany.js:108` |
| seo-public-feed | source feed and last-good | n/a | last-good rejection of `measured_at: null` unchanged | canonical `seo-public.json` fixture must stay | `prime/brany.js:109`; `11-public-seo-rewrite.md:79-92` |
| seo-public-view | source view model | n/a | view model bars unchanged | none | `prime/brany.js:110` |
| seo-public-artifact | source builder in memory, asserts `data-public-seo` present | positive check must survive in React artifact via new HOOK | presence assertion unchanged | none | `prime/brany.js:111`; `12-react-gate-coupling.md:210` |
| seo-public-publisher | source tmp atomic publisher | n/a | atomicity bars unchanged | none | `prime/brany.js:113` |
| pipeline | `.view.on [data-p="crmKanban"]`, `[data-p="crmCelkem"]` | `[data-ui="pipeline-workspace"]` R; `data-crm-*` R, money hooks HOOK | Pipeline geometry bars unchanged; 4 findings at 390 px previously fixed in CSS | none | `prime/brany.js:88`; `preview/pipeline-design-test.cjs:83-84`; `docs/28:68` |
| pipeline-zdroj | source-injected fragment and CRM anchor | same source injection, React workspace insertion point HOOK | CRM CSS anchor must be observed, not skipped | none | `prime/brany.js:95`; `83-wave0-prep.md` note on source injection |
| pipeline-navigation | built scope, stage union, finance | `[data-ui="pipeline-workspace"]` R; `data-crm-scope`, `data-crm-stage-filter` R | scope/stage union/finance bars unchanged | none | `prime/brany.js:96` |
| pipeline-responsive | built 20 responsive Pipeline states | `[data-ui="pipeline-workspace"]` R | 20 states unchanged | none | `prime/brany.js:97` |
| shoda-pipeline | built All/List and exact negative control | `[data-ui="pipeline-workspace"]` R | negative control must still fail | none | `prime/brany.js:98` |
| ui02-ack | `.view.on[data-view="nova"]`, `#nz-klient`, `#nz-nazev`, `#nz-cena`, `[data-akce="zaloz"]`, `.view.on[data-view="zakazka"] [data-p="potvrzeni"]` | `[data-ui="vision-new-job"] [data-new-job-field="client\|name\|price"]` R; submit HOOK; `[data-ui="vision-job-detail"] [data-job-action]` R, `[data-drzeni]` R | create/edit/delete/undo via ack and reload, 420 ms hold, 0 console errors | none | `prime/brany.js:99`; `preview/ui02-acceptance-test.cjs:196,205,278,322`; `15-ui02-ack-rewrite.md:18-27,63` |
| ui02-vazby | `.view.on[data-view="zakazka"] [data-pole="nazev"]`, `.view.on[data-view="klienti"] [data-p="seznam"]`, `[data-p="zaplacenoLbl"]` | `[data-ui="vision-job-detail"]` R; `[data-ui="people-workspace"] [data-people-client-id]` R; finance and invoice hooks HOOK | 33 assertions preserved, 71-char name, overflow > 1 px at 320/390/1440, title <= 40 chars and <= 1 line, delete hold 420 | none | `prime/brany.js:100`; `preview/ui02-vazby-test.cjs:188,390,410`; `14-ui02-vazby-rewrite.md:66,74,92,94` |
| undo | source VM with hand-rolled `uzel()` mock, no real browser | n/a, DOM-independent | undo restores deleted job, unpaid payment to original order, detached offer and promise, paid invoice, two sequential deletes, Inbox binding | none | `prime/brany.js:79-80`; `preview/undo-test.cjs:132-162` |
| apple-inputs-regression | source VM, one escape selection, URL guard, day name | n/a, DOM-independent | escaping and URL guard bars unchanged | none | `prime/brany.js:81-82` |
| apple-hit-role-regression | self-authored `page.setContent` fixtures with `.view.on` as a local wrapper | n/a, DOM-independent | AX role/name, hidden/inert, 1 px negative mutant, 20x20 and 40x24 fail while 40x40 and 44x44 pass | none | `prime/brany.js:83-84`; `preview/apple-hit-role-test.cjs:34,63-65,221` |
| search-clear | standalone `file://knihovna.html` fixture | n/a, DOM-independent | clear, keyboard, focus return, input/change, 44 px target, idempotence, readonly/disabled | none | `prime/brany.js:85-86`; `preview/search-clear-test.cjs:13` |
| dat-cas | isolated PostgreSQL in PGlite | n/a, DOM-independent | repeatable DAT-03 migration, version for old clients, stale CAS write rejected | none | `prime/brany.js:128` |
| li-worker-contract | isolated PostgreSQL in PGlite | n/a, DOM-independent | ownership, RLS, queue uniqueness, reservation before click, idempotent completion, weekly cadence, 99 checks | none | `prime/brany.js:129-130`; `docs/28:77` |
| li-backend-discovery | isolated PostgreSQL in PGlite | n/a, DOM-independent | reverse lookup and derived outreach from source, 52 checks, account ownership | none | `prime/brany.js:133-134`; `docs/28:75` |
| li-backend-secrets | isolated PostgreSQL in PGlite | n/a, DOM-independent | secret writes only by owner, browser reads nothing, empty value does not overwrite | none | `prime/brany.js:135-136`; `docs/28:76` |

## DOM-independent gates needing no migration (56)

No selector retargeting. Source VM, source, source tmp, source mock, Python, Deno, node:test or
self-authored `setContent` fixtures that never read the shipped legacy views:

`runner`, `build`, `fikce`, `session`, `storage-privacy`, `gh-session`, `odkaz-guard`, `undo`,
`apple-inputs-regression`, `apple-hit-role-regression`, `search-clear`, `fixture`,
`gsc-scope`, `gsc-ui`, `lautomation`, `lautomation-browser`, `automation-ui`, `automation-profile-ui`,
`seo-public-bootstrap`, `seo-public`, `seo-public-feed`, `seo-public-view`, `seo-public-artifact`,
`seo-public-publisher`, `sw`, `vercel-config`, `install-node`, `helper`, `helper-testy`,
`retired-opener`, `li-discovery-auth`, `li-job-requeue`, `li-delete-guard`, `vlastnictvi-dat`,
`li-hunt-uctaty`, `lead-na-zakazku`, `li-rozpocet`, `migrace-pg`, `dat-cas`, `li-worker-contract`,
`li-backend-discovery`, `li-backend-secrets`, `li-discovery-sestaveni`, `workspace-guard-safety`,
`retired-edge`, `hunter`, `mozek`, `outreach`, `install`, `lihunt`, `lihunt-testy`, `tym`, `seo`,
`ios`, `store`, `ikony`.

Notes on three of them:
- `build` and `fikce` are DOM-independent but have D73 work items (restore bundle assembly; keep invented-data scan). `83-wave0-prep.md:9-24`.
- `fixture` hashes the built `index.html` and checks RAM-only persistence; no legacy view selector. Its recorded hash/char count must not reuse the D67 value (`83-wave0-prep.md:111-117`).
- The four SQL gates declare `@electric-sql/pglite` and refuse to skip; they are green only when that module is installed (`prime/brany.js:128-136`, worktree AGENTS.md).

## Top five risks

1. Dual-renderer invisibility affects 39 browser gates. `preview/ui/shell.css:24-35` hides legacy `.view` when `papayai-vision-active` is set, and re-shows only `.view.on[data-view="nastaveni"]`; without that class both trees paint into one viewport with duplicate ids, hidden-but-hittable controls and ambiguous `elementFromPoint`. Either way every `.view.on` gate measures the wrong tree. `83-wave0-prep.md:119-135`.
2. Public SEO has the only proven silent-vacuity hazard. The D67 overflow sweep at `public-seo-browser-test.cjs:80` could pass on an empty set; the real marker lives in a legacy fragment and no React component emits `data-public-seo`, `data-public-score`, `data-public-refresh` or the meter. `docs/25:29`, `11-public-seo-rewrite.md:36-75`, `83-wave0-prep.md:137-140`.
3. D68, D69, D70 and D72 exceptions are keyed to legacy strings, CSS selectors and exact measured numbers. D73 `:418-419` says none carries over automatically; a stale key fails the gate as a dead exception. Concrete cases: D70 `centrovany-konzolovy-obal` lists legacy class names React may not emit; D69 keys name `Main menu`/`Search` counts that D66 regroups; D68 keys `radar` and `terminy` component names; D72 keys `nastaveni` input classes.
4. Pixel bars were calibrated on legacy geometry. `shoda` 1 px / 0.5 px, `stul` 40 px plus 680/1440 widths, `pretek` 3:1 and empty ratchet, `prazdno` and `vzhled` 4.5:1, `hit` 28x28, `material` token dictionary plus D71 pins. MUI emits different radii, shadows and spacing. Fix the theme or CSS; never lower a bar. `pretek` ratchet may be rebased only once, at the end of Wave 5, with owner approval (`docs/32:99-101`).
5. No stable hook contract is published yet. `preview/ui/` has zero `data-p` attributes while legacy gates depend on `potvrzeni`, `toastSmaz`, `crmKanban`, `sloupce` and others, and the new components expose a different `data-*` vocabulary. Without one written contract from COMP/SHELL, Wave 5 will invent selectors gate by gate and recreate the vacuity this map is meant to prevent. Also `ai02` is not a gate key; confirm the intended family before Wave 5 starts.

## Discipline statement

No threshold, ratchet, negative control or assertion count is proposed for lowering. Every "re-measure" above
means a new measurement with a written reason on the final single-renderer React build, followed by two
consecutive green full-manifest runs with no `*_ZNOVU` and no hand-edited ratchet (`docs/32:112-116`).
