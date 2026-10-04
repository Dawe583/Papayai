# Papayai Apple HIG Visual Redesign Implementation Plan

> **For agentic workers:** Use this plan with the approved visual redesign spec. Steps use checkbox syntax for tracking. Do not follow unrelated plans or task ledgers.

**Goal:** Redesign all 39 registered views and both pull-up surfaces to the approved Apple HIG based visual system while preserving app behavior, data contracts, and accessibility.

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
- Baseline caveat: `projdi` reports stale `klient` in its expected list and 13 current views omitted from the main traversal (`preview/projdi.js:4277-4281`). It also lists 5 weakened actions and 4 unmeasured cases (`preview/projdi.js:4291-4325`); exit 0 is not full view coverage.
- Baseline finding on 2026-10-04: `neu-nasucho.js` returned 1 at `preview/neu-nasucho.js:287` because its expected view count is 41 while the built registry contains 39. Do not change this pre-existing count. `PAPAYAI_TABLE_SURFACES_ONLY=1` bypasses the count assertion but still runs surface assertions.
- [ ] Capture current light and dark screenshots for 402, 768, 1440, and 1920 CSS px. Keep screenshots outside the repository.
- [ ] Confirm the browser console has no new runtime errors on all 39 views and both surfaces.

### Task 2: Implement the approved core palette through existing tokens

**Files:** `preview/neu.css`, `preview/neu-nasucho.js`; update `preview/design-system.css` only if a palette token currently lives there.

- [x] Add a failing browser assertion in `preview/neu-nasucho.js` for the approved day and night values in the spec: page, panel, main text, secondary text, accent text, accent fill, primary button text, focus outline, border, and selected surface. Read the base `skin-den` or `skin-noc` tokens before adding the `app` class, because `surface.css` deliberately remaps page and panel tokens to active materials in the app.
- [x] Build to `/tmp/papayai-apple-hig` and run `PAPAYAI_OUT=/tmp/papayai-apple-hig PAPAYAI_TABLE_SURFACES_ONLY=1 SKEU_OUT=/tmp/papayai-apple-hig-skeu node preview/neu-nasucho.js`. Confirm the new palette assertion fails on the existing teal values; this mode avoids the unrelated baseline view-count assertion.
- [x] Map the approved core values to the existing semantic variables in `preview/neu.css`. Keep text accent separate from fill accent. D60 preserves relief and hierarchy; secondary tones and shadow colors were handled in the first batch of Task 3.
- [ ] Rebuild to the same isolated path and rerun `neu-nasucho.js`; require exact token matches in both skins and no browser errors.
- Status on 2026-10-04: the isolated build returns 0. Core, relief, Liquid Glass, and standard material assertions pass; the focused run measures glass text at 15.26:1 and 7.30:1 by day, 15.27:1 and 10.60:1 by night. Standard material ink-3 minima are 5.40:1 by day and 9.06:1 by night; separator minima are 3.30:1 and 2.54:1. The focused run then stops at the existing physical-depth assertion at `preview/neu-nasucho.js:317`; the list rule still uses `box-shadow:none` at `preview/neu.css:262`. The final browser error check is not reached. Do not change this rule without a new decision.
- Follow-on surface test issue: `preview/neu-nasucho.js:329` navigates to `knihovna`, but the current 39-view registry in `preview/build.py:144-231` has no such view. Confirm the intended target before treating that assertion as a new design contract.
- [x] Run current D60 `check` through `node prime/brany.js check`; exit 0 across 40 gallery screens, with 0 text below 4.5:1, 0 final contrast-measurement errors, 0 text-compression findings, and no console errors. `forced-colors` and `prefers-contrast` each measured 96 samples with 0 final issues. The row-mask diagnostic still reported 8 of 135 elements in four passes while the final error counter stayed 0; keep this as a warning, not a clean row-mask result. Screenshots: `/tmp/papayai-apple-hig-check-d60`; log: `/var/folders/7x/j48g50ds3qb8vwhsfcbccl5c0000gn/T/prime-brany-6TMgs4/check.txt`.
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

- Chart color batch: `preview/chart-design.css` now derives night series 3 from D60 marigold and secondary ink instead of the retired D55 turquoise. `preview/grafy-test.js` now loads `neu.css` and checks the retired token in both skins. The targeted `node preview/grafy-test.js` gate passes (exit 0); this is a focused palette regression check, not full chart accessibility coverage.
- [ ] Inventory active color declarations in the CSS build order and connect each visible role to one semantic token: page, surface, separator, primary and secondary text, selection, focus, warning, success, error, and chart series.
- [ ] Add failing assertions for status text and icon meaning, focus visibility, selected rows, and chart series distinction in both skins.
- [ ] Replace conflicting hard-coded palette values in small layer-specific batches. Preserve the existing material roles and cascade order; do not add a new override layer.
- [ ] Measure rendered text contrast at 4.5:1 or higher and focus contrast at 3:1 or higher over actual surfaces, including material overlays and selected states.
- [ ] Run `check`, the material and layer Apple gates, and the applicable visual gates sequentially. Compare screenshots before and after.

### Task 4: Align typography, spacing, and responsive layout

**Files:** `preview/etalon.css`, `preview/app.css`, `preview/console.css`, `preview/console-design-test.js`, and the owning screen CSS blocks.

- [ ] Add or update assertions for hierarchy, line height, text scaling, table numerals, long labels, and truncation at 320, 390, 768, 1024, 1440, and 1920 CSS px.
- [ ] Use existing typography and spacing tokens. Keep the spacing ladder at 8, 16, 24, 40, 48, and 72 px (`preview/etalon.css:206-212`).
- [ ] Implement the approved adaptive workspace: persistent desktop navigation and compact narrow-screen navigation, with content clear of the dock and safe areas.
- [ ] Preserve keyboard, history, route alias, and resizing behavior. Do not add a router.
- [ ] Run `stul`, `mezery`, `kompozice`, and `shoda` sequentially. Fix measured source regressions without changing any ratchet.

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

### Task 9: Verify the two pull-up surfaces and accessibility behavior

**Files:** `preview/screens/14-kasa-rok.html`, `preview/screens/28-scenarios.html`, `preview/surface.css`, `preview/pohyb.css`, and owning view modules.

- [ ] Add failing checks for open, dismiss, keyboard focus, focus return, reduced motion, and content visibility on each surface.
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

The redesign is complete only when every registered view and both pull-up surfaces have been checked against the applicable Apple HIG guidance, the approved palette and icon family are used consistently, accessibility behavior is verified, all relevant gates pass, and any platform-only checks that could not be run are clearly named as remaining limits. A green build alone is not completion.
