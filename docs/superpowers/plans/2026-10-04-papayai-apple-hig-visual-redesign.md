# Papayai Apple HIG Visual Redesign Implementation Plan

> **For agentic workers:** Use this plan with the approved visual redesign spec. Steps use checkbox syntax for tracking. Do not follow unrelated plans or task ledgers.

**Goal:** Redesign all 39 registered views and three live pull-up surfaces, including the hosted `faktura` template, to the approved Apple HIG based visual system while preserving app behavior, data contracts, and accessibility.

**Architecture:** Keep the static PWA, current view registry, CSS cascade, local SVG icon system, and existing chart renderers. Implement the approved Graphite & Marigold palette and Precision outline icons through current tokens and components, then update each screen in small tested waves. Apple native guidance is adapted to the web where needed; native-only APIs and assets do not enter shared PWA code.

**Tech Stack:** Static HTML fragments, vanilla JavaScript, CSS, Python build script, Node gates, Playwright.

**Spec:** `docs/superpowers/specs/2026-10-04-papayai-apple-hig-visual-redesign.md`

## Global constraints

- Scope is only the Apple HIG visual redesign. The approved spec and current Apple plans are the requirements.
- Apple plan files were last committed from 2026-09-28 through 2026-10-04. They are within seven days of this plan date. Ignore plans older than seven days and unrelated task plans.
- D60 and the approved spec are newer than conflicting statements in earlier Apple plan text. Use Graphite & Marigold, not the historical Liquid Glass default proposal (`docs/rebuild/decisions.md:1681-1700`).
- The live PWA is built from `preview/`; never hand edit generated `index.html`, `nahled/index.html`, or `sw.js` (`preview/build.py:2202-2215`).
- Preserve the fixed CSS and JavaScript build order (`preview/build.py:1473-1477`, `:1608-1629`, `:1593`). Do not add a parallel component or router layer.
- Keep business data in Supabase. Do not add local business-data storage or change data contracts (`preview/data.js:610-651`, `:1509`).
- UI copy stays in English. Match Czech comment style in the source being edited. Do not add Unicode dash characters U+2010 through U+2015 or U+2212.
- Do not weaken gates, edit ratchets by hand, or run gates concurrently. Build to an isolated `PAPAYAI_OUT` and give each gate isolated output paths. On macOS, hold `lockf -k /tmp/papayai.lock` across each build and gate sequence.
- Apply test-first changes. For a behavior or rendering contract, add an assertion, run it against the old source and observe the intended failure, implement the minimum change, then rerun it.
- Do not claim an OS or device accessibility result from Chromium alone. Record Safari, VoiceOver, physical touch, and other unavailable checks as unverified.

## Source map

- `preview/build.py`: 39 registered views and 2 pull-up surfaces, their build order, and gallery output.
- `preview/screens/*.html`: static markup for each view and surface.
- `preview/moduly/*.js`: view behavior and renderers.
- `preview/neu.css`, `preview/design-system.css`, `preview/etalon.css`, `preview/knihovna.css`, `preview/console.css`, `preview/crm-console.css`, `preview/premium.css`, `preview/chart-design.css`, and related CSS layers: theme, materials, controls, layout, and charts.
- `preview/ikony.js` and `preview/ikony-nasucho.js`: local icon paths and their regression checks.
- `preview/kresba.js`, `preview/kresby.js`, `preview/grafy.css`, and `preview/chart-design.css`: SVG chart renderer and styling.
- `preview/check.js`, `preview/projdi.js`, `preview/stul.js`, `preview/shoda.js`, `preview/mezery.js`, `preview/kompozice.js`, and Apple gate scripts: built UI and accessibility verification.

## Apple HIG coverage

Use the relevant evidence and recommendations from the current plans in `docs/apple-plans/`: `01-materials.md`, `02-layout.md`, `03-typography.md`, `04-color.md`, `05-accessibility.md`, `06-components.md`, `07-inputs.md`, `08-principles.md`, `09-patterns.md`, `10-technologies.md`, and `11-remaining-sections.md`. The approved spec links the official Apple sources and states which native-only guidance does not apply to the PWA.

The coverage inventory is derived from `OBRAZOVKY` and `PLACHTY`, not from stale prose:

| ID | View | ID | View | ID | View |
| --- | --- | --- | --- | --- | --- |
| `uvod` | First run | `prehled` | Overview | `nabidka` | Main menu |
| `zakazky` | Jobs | `zakazka` | Job detail | `nova` | New job |
| `vyhled` | Runway | `kasa` | Cash | `zapis` | Capture |
| `hromadka` | Inbox | `hledani` | Search | `klienti` | Clients |
| `nabidky` | Proposals | `sliby` | Promises | `terminy` | Deadlines |
| `kalendar` | Calendar | `seo` | SEO | `radar` | Radar |
| `outreach` | Outreach | `automation-leads` | Leads | `automation-sends` | Sends |
| `automation-accounts` | Accounts | `automation-replies` | Replies | `automation` | Automation |
| `board` | Board | `report` | Report | `ukony` | Actions |
| `github` | GitHub | `pripojeni` | GitHub connection | `prihlaseni` | Sign in |
| `data` | Data and backup | `nastaveni` | Settings | `soukromi` | Privacy policy |
| `cashflow` | Cashflow | `pipeline` | Pipeline | `klient-plus` | Client plus |
| `provoz` | Operations | `dokumenty` | Documents | `ridic` | Driver overview |

The two pull-up surfaces are `kasa-rok` (Cash, year and forecast) and `scenarios` (`preview/build.py:368-371`). Verify every listed view and surface in both skins, at the supported phone and desktop widths, and in applicable empty, populated, loading, error, disabled, and focused states. Do not invent business data; use the repository's structural fixtures.

---

### Task 1: Record a current source and browser baseline

**Files:** No source edits. Build output goes to `/tmp/papayai-apple-hig-baseline`.

- [x] Run `PAPAYAI_OUT=/tmp/papayai-apple-hig-baseline python3 preview/build.py`; the isolated build returned 0.
- [x] Run `PAPAYAI_OUT=/tmp/papayai-apple-hig-baseline ETALON_OUT=/tmp/papayai-apple-hig-check node preview/check.js`; exit 0. Final summary: 40 screens, 0 problematic, 0 text below 4.5:1, 0 contrast measurement errors, 0 text compression findings, and no console errors.
- Baseline caveat: the row masking check logged 8 of 135 elements still colored after injection in four passes (`preview/check.js:2391-2392`), though the final counter was 0 (`preview/check.js:2673-2754`). Track this measurement warning; do not report it as a clean row masking check.
- [x] Run `projdi` against the baseline build with isolated output; exit 0. The log reports 40 empty-app view checks, 46 empty-data calculations, and 27 screen rows with 64 actions, 0 failures, 0 errors, and 0 empty-app issues. Screenshots: `/tmp/papayai-apple-hig-projdi`.
- [x] Run `shoda` against the baseline build with isolated output; exit 0. It compared 2,604 samples across 39 screens, found 0 geometry differences, and reported no console errors. Output: `/var/folders/7x/j48g50ds3qb8vwhsfcbccl5c0000gn/T/prime-brany-6TXqvo/shoda.txt`.
- [x] Run `mezery` against the baseline build with isolated output; exit 0. At 402, 1440, and 1920 px it reports no overflow across 39 screens, matching day/night geometry, and no console errors (`preview/mezery.js:1032-1037`, `:1109-1161`). Output: `/var/folders/7x/j48g50ds3qb8vwhsfcbccl5c0000gn/T/prime-brany-3j0wdq/mezery.txt`.
- [x] Run `stul` against the baseline build with isolated output; exit 0. It reports 39 screens, 5 widths, 2 skins, 390 measurements, 0 problematic screens, 0 phone-to-desktop surface differences, and no console errors (`preview/stul.js:1025-1028`, `:1091-1092`). Output: `/var/folders/7x/j48g50ds3qb8vwhsfcbccl5c0000gn/T/prime-brany-iWI4Uk/stul.txt`.
- [x] Run the full `kompozice` gate under Node 24 with isolated output. The run completed all 39 views at 3 widths and 2 skins, with no console errors, but found 5 ratchet regressions: density on Overview/Jobs/Report/Cashflow and proximity on SEO (`preview/kompozice.js:1876-1928`). Its artifact `/tmp/papayai-apple-hig-baseline/index.html` still has the pre-D60 `#eef2f3` palette, so these are baseline findings, not results of the Graphite & Marigold change. Log: `/var/folders/7x/j48g50ds3qb8vwhsfcbccl5c0000gn/T/prime-brany-SdGNS4/kompozice.txt`. A prior Node 26 run crashed before measurements; use Node 24 for this gate.
- [x] Compare against clean committed `HEAD` `4e24755` under Node 24. Its 40-view run reports the exact same 5 findings and values, with no console errors; they predate both the current dirty changes and D60. Treat them as existing baseline findings. Do not change source or ratchets for this palette task. Log: `/var/folders/7x/j48g50ds3qb8vwhsfcbccl5c0000gn/T/prime-brany-oltBCT/kompozice.txt`.
- [x] Rebuild the current D60 source at `/tmp/papayai-apple-hig` and rerun `kompozice` under Node 24. Build syntax checks passed; the gate completed all 39 views and reports the same 5 baseline findings and values as clean `HEAD`, with no console errors or additional ratchet findings. Exit 1 is from those pre-existing findings. Log: `/var/folders/7x/j48g50ds3qb8vwhsfcbccl5c0000gn/T/prime-brany-MyXzME/kompozice.txt`.
- Coverage update (2026-10-05): `POHLEDY` matches the 39 `OBRAZOVKY` IDs in order (`preview/projdi.js:96-107`, `preview/build.py:144-231`). The earlier run found 40 DOM views because `build.py` appends the static `rejstrik` preview index (`preview/build.py:948-953`, `:1465`); that mismatch was only logged. The current test allows only this generated index, fails on missing registered IDs or other DOM extras, passes live IDs to both detail views in the three measurement sweeps, and asserts four stable hosts across the three live surfaces (`preview/projdi.js:109-110`, `:1756-1761`, `:1920-1927`, `:2051-2057`, `:3651-3675`). The strengthened gate passed on 2026-10-05 in 235.7 seconds: 39 data-backed views, 40 empty-DOM views, 46 empty-data calculations, 64 actions, and 0 failures, console errors, or empty-app issues. Screenshots: `/tmp/papayai-projdi-39-final`; log: `/var/folders/7x/j48g50ds3qb8vwhsfcbccl5c0000gn/T/prime-brany-okaJhB/projdi.txt`. Five weakened actions and four unmeasured cases remain (`preview/projdi.js:4311-4326`); this is not full HIG coverage.
- Runway regression update (2026-10-05): `preview/projdi.js:3362-3410` changes balance while Runway is active; `:3628-3655` advances a snoozed finding past 90 days, reopens it, and checks the displayed date and action. The test exposed stale empty-list HTML in `preview/moduly/80-revize.js:533-538`; the renderer now synchronizes the empty list before returning. Isolated build and targeted `node preview/projdi.js den vyhled` passed with 0 failures and 0 errors across 40 actions on the selected view. Log: `/tmp/papayai-projdi-runway-fixed-20261005.log`. The full `projdi` gate remains pending.
- Baseline finding on 2026-10-04: `neu-nasucho.js` returned 1 at `preview/neu-nasucho.js:287` because its expected view count is 41 while the built registry contains 39. Do not change this pre-existing count. `PAPAYAI_TABLE_SURFACES_ONLY=1` bypasses the count assertion but still runs surface assertions.
- [x] Capture current light and dark screenshots for 402, 768, 1440, and 1920 CSS px. Keep screenshots outside the repository. On 2026-10-05, a Playwright capture using the structural fixture from `preview/projdi.js:260-640` produced 312 screenshots across all 39 registered views, both skins, and four widths. No page errors or unfiltered console errors were reported; each requested view stayed active. Output: `/tmp/papayai-hig-matrix-20261005-pass1`. This records capture only; Task 8 still requires visual review and state coverage.
- [x] Confirm the browser console has no new runtime errors on all 39 views and all three live surfaces. The 2026-10-05 `projdi` run checked 39 data-backed views, 40 empty-DOM views, and all three surface hosts with 0 console errors; log: `/var/folders/7x/j48g50ds3qb8vwhsfcbccl5c0000gn/T/prime-brany-okaJhB/projdi.txt`.

### Task 2: Implement the approved core palette through existing tokens

**Files:** `preview/neu.css`, `preview/neu-nasucho.js`; update `preview/design-system.css` only if a palette token currently lives there.

- [x] Add a failing browser assertion in `preview/neu-nasucho.js` for the approved day and night values in the spec: page, panel, main text, secondary text, accent text, accent fill, primary button text, focus outline, border, and selected surface. Read the base `skin-den` or `skin-noc` tokens before adding the `app` class, because `surface.css` deliberately remaps page and panel tokens to active materials in the app.
- [x] Build to `/tmp/papayai-apple-hig` and run `PAPAYAI_OUT=/tmp/papayai-apple-hig PAPAYAI_TABLE_SURFACES_ONLY=1 SKEU_OUT=/tmp/papayai-apple-hig-skeu node preview/neu-nasucho.js`. Confirm the new palette assertion fails on the existing teal values; this mode avoids the unrelated baseline view-count assertion.
- [x] Map the approved core values to the existing semantic variables in `preview/neu.css`. Keep text accent separate from fill accent. D60 preserves relief and hierarchy; secondary tones and shadow colors were handled in the first batch of Task 3.
- [x] Rebuild to the same isolated path and rerun `PAPAYAI_TABLE_SURFACES_ONLY=1 node preview/neu-nasucho.js`; exact token assertions in both skins and browser checks passed. Exit 0 on 2026-10-05 after 56 real surface-owner checks across 402, 1024, 1440, and 1920 CSS px. This focused mode does not establish full-view coverage. Log: `/tmp/papayai-status-flat4-test.log`.
- Status on 2026-10-04: the isolated build returns 0. Core, relief, Liquid Glass, and standard material assertions pass; the focused run measures glass text at 15.26:1 and 7.30:1 by day, 15.27:1 and 10.60:1 by night. Standard material ink-3 minima are 5.40:1 by day and 9.06:1 by night; separator minima are 3.30:1 and 2.54:1. The focused run then stops at the existing physical-depth assertion at `preview/neu-nasucho.js:317`; the list rule still uses `box-shadow:none` at `preview/neu.css:262`. The final browser error check is not reached. Do not change this rule without a new decision.
- Follow-on surface test resolved on 2026-10-05: `knihovna` is not a registered runtime view. The focused test now adds a transient `.skupina` fixture to the active stage. It keeps joined-list surface checks, while table owners and table headings must remain flat and row separators visible, per the approved clean-tables plan (`docs/superpowers/plans/2026-09-15-premium-charts-clean-tables.md:3-10`). `neu-nasucho.js` is manual focused validation, not a registered `prime/brany.js` gate.
- [x] Run current D60 `check` through `node prime/brany.js check`; exit 0 across 40 gallery screens, with 0 text below 4.5:1, 0 final contrast-measurement errors, 0 text-compression findings, and no console errors. `forced-colors` and `prefers-contrast` each measured 96 samples with 0 final issues. The row-mask diagnostic still reported 8 of 135 elements in four passes while the final error counter stayed 0; keep this as a warning, not a clean row-mask result. Screenshots: `/tmp/papayai-apple-hig-check-d60`; log: `/var/folders/7x/j48g50ds3qb8vwhsfcbccl5c0000gn/T/prime-brany-6TMgs4/check.txt`.
- [x] Re-ran `check` after the 2026-10-05 state-contrast changes; exit 0 in 58.6 seconds against `/tmp/papayai-status-colors-build`. Gallery metrics remain clean; log: `/tmp/papayai-status-colors-check.log`.
- [x] Run current D60 `projdi` through `node prime/brany.js projdi` against `/tmp/papayai-apple-hig`; exit 0. It checked 40 empty-app views and 46 empty-data calculations, then 27 screen rows and 64 actions, with 0 failures, errors, or empty-app issues. Screenshots: `/tmp/papayai-apple-hig-projdi-d60`; log: `/var/folders/7x/j48g50ds3qb8vwhsfcbccl5c0000gn/T/prime-brany-e996rN/projdi.txt`.
- Coverage caveat remains: this is not full registered-view coverage. The expected list still names stale `klient`, 13 registered views are outside the main traversal, 5 actions are weakened, and 4 cases are unmeasured; see the baseline caveat above. Do not report the pass as complete HIG coverage.

### Task 3: Complete color, material, and state semantics

**Files:** `preview/design-system.css`, `preview/neu.css`, `preview/etalon.css`, `preview/knihovna.css`, `preview/console.css`, `preview/crm-console.css`, `preview/premium.css`, `preview/chart-design.css`, and the owning screen or module for any remaining hard-coded color.

- [x] First material batch in `preview/neu.css`: derive top, bottom, and well tones from D60; replace stale D55 ink-3, edge, and shadow colors. Assertions cover both skins, six-surface ink contrast, and relief colors. Measured minima: 4.58:1 by day and 6.65:1 by night.
- [x] Second batch in `preview/design-system.css`: map Liquid Glass fill, edge, text, and focus tokens to D60. The test checks both skins and measures primary and secondary text at 15.26:1 and 7.30:1 by day, 15.27:1 and 10.60:1 by night over the glass fill and page.
- [x] Third batch in `preview/design-system.css`: warm the four standard materials, D60 label inks, and separators. The day regular fill moved from 0.32 to 0.36 because the rendered 8-bit face matched thin at 0.28. Browser tests confirm four distinct surfaces in both skins, ink-3 minima of 5.40:1 and 9.06:1, and separator minima of 3.30:1 and 2.54:1.
- [x] Align the opaque material and document grounds in `preview/surface.css` with D60. A focused browser check measures root backgrounds `rgb(245, 243, 236)` by day and `rgb(23, 23, 19)` by night. The isolated `material` gate passed after this change (123.5 s).
- [x] Remove the legacy `@supports` alpha palette from `preview/surface.css:5-9`. It assigned fixed D55 values to seven `--sk-*` tokens; three night values were active in the PWA. The regression assertion in `preview/neu-nasucho.js:48-63` rejects both retired RGB families for all seven tokens in both skins. Isolated `check` passed in 54.9 s and `material` in 122.5 s; logs: `/var/folders/7x/j48g50ds3qb8vwhsfcbccl5c0000gn/T/prime-brany-2XK2OI/check.txt` and `material.txt`.
- The focused `neu-nasucho` run confirms the core palette, materials, Liquid Glass, document-root, and seven surface-token assertions, then stops at the existing view-count assertion at `preview/neu-nasucho.js:491`: the test expects 41 views but the current registry has 39. Do not change this stale expectation. The final browser error check is not reached.
- State fills remain unresolved. `--mat-fill-1/2/3` retain legacy D55 teal/lime values (`preview/design-system.css:120-122`, `:279-281`) but are overloaded as control fills, selected/content surfaces, graph wells, and status tints (`preview/surface.css:621-640`, `:760`; `preview/grafy.css:2734-2760`; `preview/etalon.css:586-609`; `preview/knihovna.css:474-476`, `:673-675`, `:1064-1066`). D60 approves selected surfaces but no status-specific tints (`docs/rebuild/decisions.md:1681-1700`). Keep them unchanged until each role is separated and measured. The material gate excludes enumerated status elements (`preview/apple-gate-material.cjs:73-91`, `:167-184`), so its pass does not cover those states.

- [x] Rendered status contrast (2026-10-05): the red browser run measured white night glyphs at 1.48-2.02:1 and black day badge/step text at 2.49-2.58:1. `knihovna.css` now uses existing quiet status pairs for banner, callout, and toast glyphs, and maps full-fill text tokens to adaptive `--neu-akcent-tuz`. The green focused run measured at least 7.08:1 for rendered glyphs and 8.15:1 for full-fill text in both skins; the same run passed 56 surface checks. Logs: `/tmp/papayai-status-pairs-red.log`, `/tmp/papayai-status-green-test.log`. This manual check is not a registered gate and does not cover every status component.
- Chart color batch: `preview/chart-design.css` now derives night series 3 from D60 marigold and secondary ink instead of the retired D55 turquoise. `preview/grafy-test.js` now loads `neu.css` and checks the retired token in both skins. The targeted `node preview/grafy-test.js` gate passes (exit 0); this is a focused palette regression check, not full chart accessibility coverage.
- [x] Inventory of active colour declarations, measured 2026-10-06. Comments stripped, only live declarations counted: 143 hex literals across the fifteen layers, down from the 600-plus that a naive `grep` reports (the rest are inside Czech measured-history comments). Every remaining literal is either a mask/gradient stop, a fixed dark plaque, a palette definition, or one defect. The three real D55 offenders were the desktop rail in `preview/surface.css`, the material fills in `preview/design-system.css`, and three accent-ink rules in `preview/knihovna.css`; all three are fixed below.
- [x] Desktop rail on warm graphite, 2026-10-06. `preview/surface.css` gave the rail D55 teal (`#101c21`, `#1b2b32`, `#24363e`, `#0a1418`, inks `#e6f0f2`/`#c2d3da`/`#a2b8c2`) in both skins. It now uses D60 graphite: ground `#25241D`, hover `#313029`, selected `#37321E`, hairline `#171713`, inks `#F5F2E8`/`#D0CCB8`/`#BFBBA8`. Measured: ink 13.90:1, ink-2 9.65:1, ink-3 8.07:1 on the ground, 11.45:1 for the selected label, and the rail against the night page rose from 1.04:1 to 1.15:1, so it no longer nearly disappears.
- [x] Accent ink is a token, not a literal, 2026-10-06. `.q-chat-radek.moje .q-chat-bublina` (`preview/knihovna.css:4583`) and the selected vertical tab count (`:5115`) painted `#fff` on `var(--akcent)`. In the D60 night skin the accent is `#F1CC59` and white measures **1.55:1**. Both now take `var(--akcent-tuz)`, which is `#FFFFFF` by day and `#231E0C` by night (7.70:1 and 10.71:1). Regression guard added to the registered `soucastky` gate as a source scan over eight CSS layers; it walks 2 659 declaration blocks and was proved non-vacuous by injecting a violating rule and seeing it reported.
- [x] Material fills are ink tints, 2026-10-06. `--mat-fill-1/2/3` still carried D55 teal by day and lime by night. They are now tints of the ink itself, `rgba(34,33,26, .06/.04/.02)` and `rgba(245,242,232, .07/.045/.025)`. Three distinct faces are preserved, and label-3 contrast rises in both skins: 4.65:1 to 4.76:1 by day, 7.43:1 to 7.85:1 by night. No D55 value remains in any CSS declaration.
- [x] Status, focus, selected, and primary-button assertions in both skins, 2026-10-06. New registered gate `d60` (`preview/apple-gate-d60.cjs`, row in `prime/brany.js`) checks eight things over the composed app in Den and Noc: the core palette has the approved values, each status pair holds at least 7:1, each rendered status glyph uses its own pair and holds 4.5:1, the focus outline holds 3:1 against page, panel, selected surface, control fill and material, the selected surface holds 3:1 against the panel and 4.5:1 for its text, the primary button holds 7:1, and the desktop rail carries the D60 graphite. It carries a negative control and a non-vacuity guard, and it also rejects every retired D55 literal in a CSS declaration while permitting the ones that comments legitimately cite.
- [x] Sequential gate run over the isolated build on 2026-10-06, in build order and one at a time: `grafy` 0, `ikony` 0, `undo` 0, `vstupy` 0, `soucastky` 0, `role` 0, `check` 0, `material` 0, `prominence` 0, `layer` 0.
- Stale plan prose, corrected against the code: line 107 above cites `preview/surface.css:760` (the file has 751 lines), `preview/knihovna.css:474-476`/`:673-675`/`:1064-1066` (real anchors are `:469-473`, `:669-672`, `:1061-1070`, and those already used the status tokens, so that clause read as pending when it was done), `preview/etalon.css:586-609` (the status aliases are `:586-595`), and `preview/grafy.css:2734-2760` (correct, the well fill is at `:2759`).

### Task 4: Align typography, spacing, and responsive layout

**Files:** `preview/etalon.css`, `preview/app.css`, `preview/console.css`, `preview/console-design-test.js`, and the owning screen CSS blocks.

- [x] Add or update assertions for hierarchy, line height, text scaling, table numerals, long labels, and truncation at 320, 390, 768, 1024, 1440, and 1920 CSS px.
- [x] Use existing typography and spacing tokens. Keep the spacing ladder at 8, 16, 24, 40, 48, and 72 px (`preview/etalon.css:206-212`).
- [x] Implement the approved adaptive workspace: persistent desktop navigation and compact narrow-screen navigation, with content clear of the dock and safe areas.
- [x] Preserve keyboard, history, route alias, and resizing behavior. Do not add a router.
- [x] Run `stul`, `mezery`, `kompozice`, and `shoda` sequentially. Fix measured source regressions without changing any ratchet.

- Typography, spacing, and workspace assertions (2026-10-06). `preview/console-design-test.js` now seeds the structural fixture from `vyrobData()` (`preview/projdi.js:260`) like `preview/stul.js:393`, then asserts four previously unchecked rules: each visible heading sits above the average body size on `prehled`, `zakazky`, `kasa`, and `report`; body line-height ratios stay inside 1.2 to 1.7; visible money-like cells (`.num`, `.v`, `strong` in content) carry `font-variant-numeric: tabular-nums`; and no viewport-wide horizontal scroll plus nothing leaves the stage at 125% root text size. A wide-label pass re-runs the clipped-text scan at 1024, 1440, and 1920 with fixture data on `prehled`, `zakazky`, `klienti`, `kasa`, `report`, and `ukony`. The clipped-text scan itself was corrected: it now measures the real text rectangle of each element, because the old `scrollWidth` method flagged `.q-strana` (`preview/knihovna.css:2251`) and every touch-target pseudo whose `::after` expands to 44×44 past the control's edge (`preview/knihovna.css:2300`). Inline elements are exempt (their `clientWidth` is 0), `.sr-only` is exempt, and a scroller ancestor exempts its descendants. Build, then the test, exit 0; `shoda`, `mezery`, and `stul` all returned 0 in the same isolated sequence (stul: 400 measurements, 0 problems, 0 phone-desktop differences). The assertion surfaced one real semantic defect: `preview/screens/04-zakazky.html` had no `h1` at all, so the screen now opens with `<h1 class="sr-only">Jobs</h1>`; visible hierarchy is unchanged. `kompozice` remains at its five pre-existing baseline findings.

- Truncation and small-type progress (2026-10-06). `preview/console-design-test.js`
  now measures text clipping on five views with the longest labels, at 320, 390,
  and 768 CSS px, in both skins: text clipped without ellipsis, text cut off by
  a fixed height, any element outside the stage, page-wide horizontal scroll,
  and the smallest rendered font size. `pretek` and `mezery` measure 402, 1440,
  and 1920; `stul` starts at 1024, so 320 and 768 were previously unmeasured.
  The assertion is non-vacuous: injecting a 900 px block into the stage is
  reported, and so is every `.pr-day` once `.pr-week` loses its `overflow-x`.
- Two real defects found and fixed (2026-10-06). On `radar` at 320 the
  `poloha` segmented control cut "Deadlines" by 3 px with no ellipsis, because
  `repeat(4,minmax(0,1fr))` leaves a 58 px column and the word needs 51 px of
  text after 10 px of padding. `preview/console.css` now sizes the group to its
  content below 360 px with a horizontal-scroll fallback, so the label can
  never be cut; the grid still holds from 360 px, where the measured slack is
  6 px. The Overview finding was not a defect: `.pr-week` is a declared
  horizontal scroller (`preview/console.css:246`, 338 px of content in a 234 px
  box) that scrolls at 320, 375, 390, and 402 alike, and
  `preview/neu-nasucho.js:788` requires each day to keep its own 44 by 44
  target "in the horizontal scroller". The assertion was corrected instead: an
  element is exempt only when a measured ancestor actually scrolls.
- Typography and workspace gate (2026-10-06, this session): new registered gate `typo`
  (`preview/typo-nasucho.js`, row in `prime/brany.js`) verifies, at 1024/1440/1920 in
  both skins, the long-label clipping rule on the same five views; at 200% root font
  size it re-runs the clipping rule at 320/390/1024/1440; it then asserts hierarchy
  (at least three distinct text sizes and a >=24 px heading on prehled, zakazky,
  kasa, klienti), line-height ratio 1.15..1.6 in every visible text element,
  `tabular-nums` on digit table cells, and the adaptive workspace (floating dock
  below 900 px, 240 px rail and stage offset from 900 px, both skins). It found one
  real defect: `.crm-section-head h2 span` painted 14 px on an inherited 28 px
  line-height; `preview/crm-console.css` now gives it 20 px. `report` is exempt
  from the heading-size check with a declared reason (document-prima scale, to be
  reworked in Task 8). The focused run passed: 60 measurements, 0 failures,
  0 page errors (`scratchpad/apple-hig-redesign/typo.txt`).
- Geometry wave after the crm-console.css fix (2026-10-06): isolated build
  `/tmp/papayai-typo-wave`, then one at a time `shoda` 0, `mezery` 0, `stul` 0,
  `kompozice` 1. The kompozice exit 1 is the same ratchet row list as the other
  session's `/tmp/pw-fix` wave (density Overview 1440 and Jobs 1440 and Cashflow
  1440; Client detail spacing/letter-spacing/margin rows on 402/1440/1920); the
  lists are byte-identical, so the fix regressed nothing and those rows are the
  open baseline to reconcile, not a new wave finding. Logs:
  `/tmp/papayai-typo-wave/{shoda,mezery,stul,kompozice}.log`, results also in
  `scratchpad/apple-hig-redesign/lane-2026-10-06.md`.

### Task 5: Align components, input, and navigation patterns

**Files:** `preview/soucastky.js`, `preview/knihovna.css`, `preview/knihovna.html`, `preview/app.js`, `preview/povel.js`, `preview/console.css`, and relevant screen fragments.

- [ ] Add failing checks for visible focus, accessible names, button priority, menu dismissal, sheet Cancel/Done behavior, search entry, and form error feedback.
- [ ] Update the shared component source first, then migrate affected views to the same components. Keep each change inside the component or screen owner.
- [ ] Keep touch targets at least 44 by 44 CSS px where the layout allows. Do not shrink targets to make dense layouts fit.
- [ ] Verify keyboard operation, Escape behavior, input focus, screen reader names, and English UI text.
- [ ] Run the component, input, navigation, and built-gallery gates sequentially.

### Task 6: Complete the Precision outline icon family

**Files:** `preview/ikony.js`, `preview/ikony-nasucho.js`, `preview/knihovna.html`, and the view or module that owns each icon use.

- [ ] Inventory every visible icon across all 39 views, two sheets, and shared controls. Record action, state, accessible name, and current source.
- [ ] Add failing regression assertions for missing names, inconsistent icon paths, decorative double announcement, and icon-only controls without an accessible name.
- [ ] Update only required local SVG paths. Keep the 24-unit grid, outline geometry, local assets, and license constraints. Do not import SF Symbols files or an external CDN.
- [ ] Keep labels beside navigation and actions. Use fill only when it communicates state.
- [ ] Run `ikony-nasucho`, the accessibility gate, and a screenshot comparison in both skins.

### Task 7: Make charts and data displays accessible

**Files:** `preview/kresba.js`, `preview/kresby.js`, `preview/grafy.css`, `preview/chart-design.css`, and owning modules.

- [ ] Add a failing check that every informational chart has a title, units where applicable, understandable axes, visible labels, a short text summary, and a text alternative for the data.
- Histogram progress (2026-10-05): `preview/kresba.js` now supplies its bin labels and formatted values to the existing expandable data table when callers do not provide one. `preview/grafy-test.js` checks its title, summary, zero, and missing-value row. This is partial coverage; the full chart inventory and per-view checks remain open.
- Gauge progress (2026-10-05): the shared chart description adds the formatted value, maximum, and normalized percentage while preserving any caller summary (`preview/kresba.js:4290-4296`, `:4370`). The rendered SVG label assertion is `preview/grafy-test.js:83`; the latest isolated `build` and `grafy` run passed (`/tmp/papayai-chart-line-final.log`). This is partial coverage; sparkline and ring alternatives and calendar semantics remain open.
- Live chart audit update (2026-10-05): `K.cara` now supplies a data table when a caller does not provide one, covering Search Console and SEO Studio. Regression assertions cover title, summary, units, period, two series, every point, missing values, and stale-table removal (`preview/kresba.js:3464-3488`, `preview/grafy-test.js:98-117`). Remaining chart gaps are the Radar rank-history sparkline and the promise/client-segment rings (`preview/moduly/90-radar.js:1688-1703`, `preview/moduly/40-obchod.js:3201-3218`, `:4306-4313`). Calendar cells still expose day numbers rather than full dates and event details, and weekday labels lack grid headers (`preview/moduly/65-kalendar.js:362-416`). Keep Task 7 open.
- [ ] Keep the existing SVG renderer. Do not add Swift Charts or a runtime chart dependency.
- [ ] Use a palette that distinguishes series by color and also by labels, shape, or pattern. Verify contrast for both skins and common color-vision deficiencies.
- [ ] Use only structural fixture data. Do not add invented business values to source or gallery output.
- [ ] Run chart, build, console, and overflow checks on all chart-owning views.

### Task 8: Redesign each registered view in bounded waves

**Files:** Each affected `preview/screens/NN-name.html` and its owning `preview/moduly/NN-name.js`. Shared module ownership remains exclusive; do not edit another wave's files.

- [ ] Group the 39 views by the registry in the source map. For each view, capture the baseline, identify the Apple HIG rules that apply, and list its functional states before editing.
- [ ] Add or update one focused regression check before each behavior or markup change. Keep the source edit within the owning view or module.
- [ ] Rework hierarchy, density, grouping, labels, focus, action priority, materials, and responsive layout to match the approved direction and palette.
- [ ] Verify the view at 402, 768, 1440, and 1920 CSS px in both skins and applicable states. Record any native-only HIG guidance as not applicable with a reason.
- [ ] Run the relevant screen gates before moving to the next view. Do not leave any registered view or surface unmeasured.

### Task 9: Verify all three pull-up surfaces and accessibility behavior

**Files:** `preview/screens/14-kasa-rok.html`, `preview/screens/28-scenarios.html`, `preview/screens/05-zakazka.html`, `preview/moduly/20-penize.js`, `preview/surface.css`, `preview/pohyb.css`, and owning view modules.

- [ ] Add failing checks for open, dismiss, keyboard focus, focus return, reduced motion, and content visibility on each surface.
- [ ] Verify the hosted `faktura` surface through `plachta()`, including its loading, issued, and empty states.

- Surface state coverage is partly measured (2026-10-06): `preview/ux-states-test.js:145-178` asserts the grabber is visible, the sheet dismisses on a dragged handle, the dismissed sheet returns focus to the view, and `#plocha` carries `inert` when closed (`preview/ux-states-test.js:167-173`). `preview/check.js:2180-2187` runs both `forced-colors` and `prefers-contrast` sweeps over the gallery; `preview/accessibility-nasucho.cjs` holds the reduced-motion gate. Missing measured checks: a deterministic keyboard-focus-return on the two pull-up surfaces, the hosted `faktura` loading/issued/empty states, and a 200% zoom sweep. Do not claim more than this list without a new measurement.
- [ ] Implement only the approved surface and motion behavior using existing templates and tokens.
- [ ] Verify desktop 200 percent zoom, increased text where supported, keyboard navigation, forced colors, reduced motion, focus indicators, and 44 CSS px targets.
- [ ] Record physical Safari, VoiceOver, and iPhone touch checks separately. Do not claim them from Playwright results.
- [ ] Run the surface, motion, and accessibility gates sequentially.

### Task 10: Final HIG and regression review

**Files:** All source files changed by this plan. Do not include pre-existing unrelated dirty files or generated outputs.

- [ ] Recheck every applicable requirement in the eleven current Apple plans against the implemented views, shared components, both skins, and two surfaces.
- [ ] Run the isolated build, every relevant Apple visual gate, icon/input/chart tests, `git diff --check`, and `python3 preview/_pomlcky.py` sequentially. Preserve each command's real exit code.
- [ ] Review the full source diff for behavior changes, unlicensed assets, external requests, new local business-data storage, hidden focus, color-only status, and gate weakening.
- [ ] Compare final screenshots to the approved spec at phone and desktop sizes; list any known blocker instead of claiming complete HIG compliance.
- [ ] Commit and push only a coherent verified redesign wave after reviewing the local commits ahead of `origin/main` and excluding unrelated dirty files. Never force-push. If the remote difference cannot be safely isolated, stop before push and report the blocker.

## Completion criteria

The redesign is complete only when every registered view and all three live pull-up surfaces have been checked against the applicable Apple HIG guidance, the approved palette and icon family are used consistently, accessibility behavior is verified, all relevant gates pass, and any platform-only checks that could not be run are clearly named as remaining limits. A green build alone is not completion.
