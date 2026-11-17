# Apple HIG production rebuild plan

Status: approved for implementation in worktree `feature/apple-hig-legacy`.
Date: 17 November 2026.
Authority: D67 in `docs/rebuild/decisions.md`, which retires D65 as the source of
code and visual language and keeps D66 as the content model.

This is the execution plan for finishing the PWA to a production release
candidate. It is based on measured repository state and on a fresh scrape of
58 unique official Apple design pages. It does not invent business data,
frameworks or infrastructure.

## 1. Evidence base

| Item | Measured value | Source |
| --- | --- | --- |
| Gate manifest | 95 gates, not 92 | `grep -c '^  { klic:' prime/brany.js` |
| Old finish-line document | `tasks/cil-apple.md` absent from HEAD | removed by `7d60348` |
| Graphify index | 11482 nodes, 24820 edges, 632 communities at `3712f35` in the main checkout; the worktree snapshot is older at 11373/24462/636 | `graphify update .` run in the main checkout, 16 Nov 2026 |
| Understand index | 2845 nodes, 3809 edges, 912 files, deterministic only, 7 Nov 2026 | `.ua/analysis-status.json` |
| Apple scrape | 58 unique URLs, 61 raw files, 496-line requirement report | scrapling basic GET, 16 Nov 2026 |
| Views / sheets | 41 views in `OBRAZOVKY`, 2 sheets in `PLACHTY`, 42 frames in gallery | `preview/build.py:144-231`, `:369-372`, `:247-352` |
| Visual gate snapshot | 14 numbers x 3 widths x 41 screens in the `kompozice` ratchet; 42 is the gallery frame count; `pretek` ratchet empty | `preview/kompozice.js:466-508`, `preview/pretek-rohatka.json:11-19` |
| PGlite prerequisite | 4 SQL gates (`dat-cas`, `li-worker-contract`, `li-backend-discovery`, `li-backend-secrets`) fail without `@electric-sql/pglite`; preflight text still says "tyto tri" | `prime/brany.js:128-136`, `:355` |

The two indexes are maps, not proof. A gate output or a captured measurement
decides a claim.

## 2. Starting state and protected work

The main checkout has uncommitted work that belongs to another node:
`index.html`, `nahled/index.html`, `sw.js`, `preview/apple-components.css`,
`preview/ui/entry.jsx`, `preview/ui/shell.css`. The `feature/vision-ui-rebuild`
worktree is also dirty. Nothing in this plan touches either checkout.

All implementation happens in `.worktrees/feature-apple-hig-legacy` at clean
HEAD `3712f35`. The integrator commits and pushes, agents do not.

The shipping `index.html` currently contains both renderers. The legacy view
layer is assembled by Python; the React bundle is appended after `app.js`
(`preview/build.py:1619`) and its CSS after all legacy CSS (`:1657`).
`VisionApp.jsx` reuses the legacy router through `window.Etalon.app.jdi()`
and toggles `papayai-vision-active`. Most gates measure the legacy `.view.on`
DOM, which is why an uncommitted 50 ms inline `!important` guard was added to
keep the MUI drawer visible during `vzhled`. D67 removes this dual-renderer
conflict from the shipping artifact.

## 3. Decisions made and decisions still open

Made:

- Legacy `preview/` is the only renderer. React sources stay on disk, out of
  the build.
- Apple HIG is the normative visual source; `docs/design/apple-liquid-glass.md`
  is updated, not discarded.
- D66 product groups become the navigation and content model of the legacy app.

Open, require the owner before the relevant wave closes:

1. Appearance control. Apple says "Avoid offering an app-specific appearance
   setting" (`dark-mode.md`). The app offers System/Light/Dark plus a separate
   Liquid Glass toggle (`preview/moduly/50-system.js:539,616-627,672-705`,
   `preview/app.js:2305-2332`). Either keep as a written exception or remove
   and update `vzhled`, `liquid-zapnuti` and `docs/21-slovnik.md:188-203`.
   No gate may be loosened to clear this.
2. Glass vocabulary. Nineteen screens carry their own `--sk-*` tokens and six
   `.crm-toolbar` instances exist (`preview/liquid-vrstva.css:148-156`).
   Decide whether they migrate to `--mat-*` or remain as named exceptions.
3. Deployment credentials. `VERCEL_TOKEN` and the production promotion step
   are owned by the person. This plan ends at a reviewed release candidate.

## 4. Target architecture

One source set, one renderer, one design language:

```
preview/screens/*.html   -> static view fragments (D66 group order)
preview/moduly/*.js      -> behaviour, registered on window.Etalon.obrazovky
preview/*.css            -> ordered layers, Apple HIG tokens
preview/app.js           -> the only router (jdi, vykresli, zpet)
preview/build.py         -> index.html, nahled/index.html, sw.js stamp
```

The React bundle and its CSS are no longer appended by `build.py`. No new
runtime dependency enters root `package.json`; Playwright remains the only one
unless the owner decides otherwise. The four PGlite SQL gates are satisfied
by installing `@electric-sql/pglite` into `${TMPDIR}/papayai-li-db-test`, not
by changing the app dependency list.

## 5. Waves

Each wave names exclusive file owners. One agent writes one file per wave.
A change needed in a foreign file becomes a request in the scratchpad with a
file:line pointer.

### Wave 0: governance and baseline, 1 agent

Owner: `docs/23-apple-hig-production-plan.md`, `docs/rebuild/decisions.md`,
scratchpad evidence files. No source file.

- Confirm D67 is committed on this branch.
- Capture `git status`, `wt list`, HEAD hash and the 95-gate inventory into the
  scratchpad before any source change.
- Install PGlite into `${TMPDIR}/papayai-li-db-test` and rerun
  `node prime/brany.js --preflight` until the NENALEZENO line is gone. This is
  already done on 17 Nov 2026: `npm install --no-save --prefix
  ${TMPDIR}/papayai-li-db-test @electric-sql/pglite` exited 0 and preflight then
  printed the module path. The preflight message itself is stale and still
  says "tyto tri" although four gates declare the dependency.
- Run an isolated build and the cheapest structural gates under one lock:
  `flock /tmp/papayai.lock sh -c 'PAPAYAI_OUT=/tmp/... python3 preview/build.py && node preview/shoda.js vyhled --prisne'`.
- Acceptance: baseline log with exit codes, no source edit, no commit by agent.

### Wave 1: single renderer, 1 agent

Owner: `preview/build.py` only.

- Remove the `sestav_vision_ui()` call, the React script append (`:1619`), the
  React CSS append (`:1657`) and the shell root emission (`:1721`). Keep the
  source files and their build scripts untouched.
- Keep `OBRAZOVKY`, `PLACHTY`, `SEKCE`, menu drift checks, the invented-data
  guard, the dash ban and the `node --check` step intact.
- Rebuild isolated. Run `build`, `fikce`, `shoda --prisne`, `stul`, `prazdno`,
  `vzhled` and the six Apple component gates one at a time.
- Measured result on 17 Nov 2026: the isolated build exits 0, emits 3414666
  characters (down from 5889776), registers 41 views and 2 sheets, has 0
  React bundle markers (`papayai-vision-shell-root` and
  `papayai-vision-active`), and passes `node --check`. A later, broader audit
  corrected the wording: five active lines still contain React or Vision
  strings from two empty root divs, `preview/app.js:1203,1375` and
  `preview/moduly/78-ukony.js:578`; a wider sweep finds 88 such lines, many of
  them false positives inside a base64 font. Zero refers to the removed React
  bundle, not to every string in the artifact. Gates `build` and `fikce`
  exit 0. Gate `vzhled` exits 1 at `vzhled-test.js:740` waiting for
  `[data-ui="vision-app-shell"][data-route="vyhled"] [data-ui="runway-workspace"]`.
  The earlier claim that `vzhled` would pass on this artifact was wrong and is
  corrected here by measurement.
- Acceptance: `build` and `fikce` exit 0 and no React marker remains. The two
  React-coupled gates are retargeted in Wave 1b before any visual gate is
  trusted. No ratchet or exception changed.

### Wave 1b: retarget the React-coupled gates, 5 agents plus 1 auditor

An exhaustive audit of all 95 gate scripts found five coupled gates, all with
hard failures, plus one silent weakening inside the fifth. Ninety gates are
clean. The shared `apple-gate-journey.cjs` helper has no React marker, so the
six Apple component gates are unaffected.

| Gate | File | Coupling |
| --- | --- | --- |
| `vzhled` | `preview/vzhled-test.js` | about 130 MUI and Vision UI references, measured red at `:740` |
| `projdi` | `preview/projdi.js` | about 15 hard failures, `DOTYKOVE_POVINNE` at `:3334-3454`, slow timeouts |
| `ui02-vazby` | `preview/ui02-vazby-test.cjs` | 9 direct throws at `:146`, `:248`, `:371`, `:415` |
| `ui02-ack` | `preview/ui02-acceptance-test.cjs` | 8 direct throws at `:180`, `:219`, `:280` |
| `seo-public-browser` | `preview/public-seo-browser-test.cjs` | hard failure at `:49`, silent vacuous overflow at `:56`, React ring size 170-200 px at `:71`; the legacy `.public-seo-gauge` rule in `seo-public.css:27` is dead because the view draws a `<meter class="public-seo-score-meter">` |

Every one must measure the legacy UI with the same threshold strength. This is
a rewrite of the target, never a weakening of the claim. For the SEO score, the
legacy `.public-seo-gauge` rule is dead and the rendered element is
`<meter class="public-seo-score-meter">`. Measured on the isolated artifact at
320/390/768/1440 widths it is 246/316/646/646 px wide and 16 px high, so the
gate now asserts width 240 to 650 and height 15 to 17 on the real element. That
is a replacement for the React 170-200 px circle, with a written reason, not a
lowered bar.

Agent H owns `preview/vzhled-test.js`. It replaces React navigation clicks with
`window.Etalon.app.jdi()`, React workspace roots with `.view.on[data-view]`,
and the MUI drawer with the legacy dock and sidebar under `body.liquid`. All
thresholds stay: 11pt minimum visible text, 4.5:1 contrast over real content,
appearance preference lifecycle, no business data on disk, responsive
navigation and metadata.

Agent I owns `preview/public-seo-browser-test.cjs`. It retargets the report
card, score ring geometry and overflow check to the legacy `data-public-seo`
section built by `preview/build.py`, with a measured replacement for the ring
size.

Agent K owns `preview/projdi.js`. It replaces React navigation and touch-target
requirements with `window.Etalon.app.jdi()`, `.view.on[data-view]` and
`.dock button/a`, while keeping the runtime fixture, console-error check and
all counts.

Agent L owns `preview/ui02-vazby-test.cjs`. It retargets long names, client
links and traceable finances to the legacy views.

Agent M owns `preview/ui02-acceptance-test.cjs`. It retargets job create, edit
and delete through the acknowledgement flow and reload to the legacy form
ids and action attributes.

Auditor J owns no gate file. It scanned all 95 gate scripts, classified every
React marker and produced `12-react-gate-coupling.md`. Its three additional
hard failures became agents K, L and M before any full manifest run.

- Acceptance: all five gates exit 0 on the isolated single-renderer artifact,
  the coupling audit has zero unclassified React markers, and no threshold was
  lowered.

### Wave 2: foundations, 2 agents in parallel

Agent A owns `preview/design-system.css`, `preview/neu.css`,
`preview/apple-liquid.css`. Agent B owns `preview/etalon.css`,
`preview/console.css`, `preview/chart-design.css`, `preview/pohyb.css`.

- Color: system-aware light/dark/Increased Contrast variants, one meaning per
  color, status never by color alone. Keep `--mat-*` standard materials in the
  content layer, Liquid Glass only on dock, menu, toolbar, popover and
  transient activated controls.
- Typography: one measured scale, no light weights, tabular numerals for money,
  browser zoom and 200 percent text enlargement preserved.
- Layout: spacing ladder from `--u: 8px`, safe-area via `viewport-fit=cover`,
  readable measure, responsive collapse without changing task order.
- Motion: purpose-only animation, cancellation, Reduce Motion path already in
  `preview/pohyb.css:3593-3606` kept and extended where measured.
- Acceptance per agent: `vzhled`, `check`, `prazdno`, `typo`, `elevace`,
  `kompozice-motion` exit 0; measured contrast numbers in the log.

### Wave 3: shared components, 3 agents in parallel

Agent A owns `preview/knihovna.css` and `preview/soucastky.js`: buttons,
switches, segmented controls, fields, validation, press/focus/disabled states,
one prominent action per view, 44x44 targets.

Agent B owns `preview/tabulka.css` and `preview/grafy.css`: scannable tables,
aligned numeric columns, restrained separators, chart labels, units, text
alternative, no status by color alone.

Agent C owns `preview/app.js` and `preview/liquid-vrstva.css`: router title,
menu grouping, sheet dismissal by visible control plus Escape, no gesture as
sole exit, glass only in the functional layer. This agent also handles the
appearance decision once the owner answers.

- Acceptance: `vstupy`, `hit`, `role`, `apple-hit-role-regression`, `search-clear`,
  `control-states`, `prominence`, `ux-states`, `grafy`, `layer`,
  `sklo-na-skle`, `material`, `d61`, `liquid-zapnuti`, `undo` exit 0.
- Coverage gap to close without weakening anything: `hit` measures 28x28
  (`prime/brany.js:188-189`). Add a separate 44-target measurement for the
  button/switch/checkbox/radio/segment families, owned by agent A in a new
  test file, instead of raising the 28 gate finding threshold.

### Wave 4: the 41 views and 2 sheets, 4 agents in parallel

Split by D66 groups, each agent owning only its own `preview/screens/*.html`
and `preview/moduly/*.js` files:

| Agent | D66 groups | Representative views |
| --- | --- | --- |
| D | Today, Capture | `36-prehled`, `11-hromadka`, `12-hledani`, `10-zapis` |
| E | Work, People | `04-zakazky`, `05-zakazka`, `06-nova-zakazka`, `17-klienti`, `46-klient`, `45-pipeline`, `37-kalendar` |
| F | Money | `09-kasa`, `14-kasa-rok`, `23-vyhled`, `44-cashflow`, `30-report`, `28-scenarios` |
| G | Growth, Operations, Settings, Frame | `26-radar`, `50-seo`, `32-github`, `49-ridic`, `13-nastaveni`, `22-data`, `21-uvod`, `34-prihlaseni` |

Declared shared-module traps, measured in the repo: `preview/moduly/50-system.js`
draws both the main menu and Settings, and `70-terminy.js` draws two screens.
Their owner measures both surfaces after each change.

- Each screen gets: visible title, HIG-compliant hierarchy, English labels from
  `docs/21-slovnik.md`, empty state with a clear sentence and optional action,
  accessible names, focus order, both skins, 402/768/1440 widths.
- `50-seo` stays out of the gallery: it overflows the frame by 1810 points and
  no exception is granted (`preview/build.py:236-246`).
- Acceptance per screen: `shoda.js <screen>` has zero differences. Per group:
  `projdi`, `ui02-ack`, `ui02-vazby`, `prazdno`, `pretek`, `mezery`,
  `kompozice`, `stul`, `ux-states` exit 0.

### Wave 5: PWA shell and release candidate, 2 agents

Agent A owns `manifest.webmanifest`, `ios/Papayai/` wrapper docs and install or
offline documentation. Agent B owns only new release-evidence documentation.

- Verify installability, icons, start URL, offline shell and service-worker
  stamp produced by `python3 preview/build.py`. Never hand-edit `sw.js`,
  `index.html` or `nahled/index.html`.
- Keep the WKWebView wrapper as a host of the built shell. Native HIG items
  that do not transfer are listed as N/A with reason in section 7.
- Produce a release-evidence document with build hash, gate logs, browser
  captures and the exact Vercel dry-run file list.
- Acceptance: dry-run contains only the reviewed static allowlist; no raw
  `seo.json`, source, scratchpad or secrets. Deployment remains pending owner
  action.

### Wave 6: verification and hand-off, integrator only

- Run the full 95-gate manifest twice on the same build, with no `*_ZNOVU`
  and no hand-edited ratchet. One full run exceeds 250 s, so run in small
  batches and record after each. Never run two gates at once.
- Check browser flows in Chromium and WebKit at 402/768/1440, both skins,
  increased contrast, reduced transparency, reduced motion, 200 percent text,
  keyboard only and screen-reader names.
- Compare before/after captures. A visual claim without a capture or gate
  number is not accepted.

## 6. Agent operating contract

At least three subagents stay active for the duration of the rebuild. Current
standing roster is the five research agents of 16/17 November plus the wave
owners above. Each node has an owner, goal, inputs, allowed paths, verifier,
budget and stop rule. Routing happens only on observed gate evidence.

- One writer per shared path. Agents do not commit, push, deploy or weaken a
  gate. The integrator does.
- Hand-off goes through `/private/var/folders/.../opencode/papayai-apple-rebuild/`:
  changed files, exact gate outputs with exit codes, what remains unverified,
  and named requests for foreign files.
- Build and gate share one `flock`. Use `PAPAYAI_OUT`, `ETALON_OUT`,
  `SKEU_OUT` and `PRETEK_OUT` so no gate measures another agent's run.
- Read the exit code directly, never through a pipe. The full output of each
  gate sits in its own file under the temp dir printed on the first line.
- Stop a node after one targeted repair of the same failed check. Record the
  blocker and move to an independent ready node.
- Do not take over `feature/vision-ui-rebuild` or the dirty main checkout.

## 7. HIG applicability decisions

Transfers directly: contrast ratios, one color per meaning, hierarchy, hit
regions and spacing, loading and empty states, error copy, modal dismissal,
undo, reduce-motion behavior, accessible names, roles and headings.

Needs a web equivalent: Dynamic Type becomes relative units plus browser zoom;
safe area becomes `viewport-fit=cover` and CSS layout; system materials become
CSS materials gated as approximations; SF Symbols become a local 24-unit
outline SVG set; VoiceOver rotor becomes ARIA names, roles and headings;
haptics stay optional vibration with duration only.

Does not transfer, with reason: widgets, Live Activities, Share extensions,
native edit-menu undo gestures, visionOS and watchOS metrics, native app icon
variants, and the web-view rule about not building a browser. The iOS wrapper
hosts one built shell, not a browsing session.

## 7a. Component sourcing

Reading this as a dense single-user work dashboard for its owner, with an Apple
HIG functional-layer language, leaning toward native CSS tokens and the Apple
and Linear reference systems already installed locally. This is not a landing
page, so the landing-specific rules of `taste-skill` do not apply wholesale.
Its anti-slop rules do: one accent, no AI purple, readable button and form
contrast, full loading, empty, error and disabled state cycles, labels above
inputs, and no invented numbers or copy.

The owner named seven component sources: shadcn, Framer Marketplace, Highcharts
Node.js, untitleduico/react, kibo-ui, React Aria and Material UI. Three
read-only agents are scraping their official pages with `scrapling` basic GET
and recording exact URLs and licence text. Two constraints bind the result:

1. This repository must not gain new runtime dependencies. The shipped artifact
   is one self-contained HTML file built by `preview/build.py`, and the gate
   manifest checks that build path. The libraries are therefore sources of
   component anatomy, accessibility behaviour and state machines, which are
   reimplemented in `preview/knihovna.css`, `preview/soucastky.js`,
   `preview/tabulka.css`, `preview/grafy.css` and the screen fragments.
2. Nothing is copied until its official licence permits it. Measured verdict
   from 17 November: the fetched Highcharts Standard License Agreement says
   "Software is licensed, not sold", "any use of the Software on a Public
   Website requires the purchase of a SaaS License", and adds an explicit AI
   clause stating that code generated by AI tools or agents which incorporates
   the licensed software remains subject to the agreement. Highcharts is
   therefore excluded from pasted code. Framer Marketplace states no reuse
   terms outside Framer and lists many paid items, so its status is unclear and
   it is also excluded. Only behaviour patterns enter our own SVG and CSS,
   with Czech comments. "Behaviour we can reimplement" and "code we may paste"
   are separate decisions.

From `awesome-design-md`, the two selected references are `apple` and
`linear.app`. Only principles transfer: information hierarchy, restrained
color, clear focus and wayfinding. No logo, copy or proprietary asset is
reproduced. The gstack `design-review` skill is deferred until the worktree is
clean and the gate rewrites are verified; it requires a clean tree and a real
visual pass, which would be misleading during an in-progress rebuild.

## 7b. Dead layers after D67

A read-only audit on 17 November found what remains on disk but no longer
ships. Full evidence is in the orchestrator scratchpad `26-dead-layers.md`.

- `preview/screens/36-prehled.html:6` and `preview/screens/49-ridic.html:9`
  hold empty React root divs in the built artifact. The first carries the live
  `data-public-seo-first-run` marker read by `preview/app.js:3423,3495`, so it
  cannot be deleted before that marker is migrated.
- `preview/build.py:1431-1453` keeps the now uncalled `sestav_vision_ui()`
  helper, and `:1671` silently loads a nonexistent `components.css` through
  the empty-returning `cti()` helper. Both are safe to clean in a build-owned
  wave, not during a gate repair.
- `preview/seo-public.css:27-33,54` styles a `.public-seo-gauge` that the view
  never renders; the real element is a meter. `preview/design-system.css`
  contains unused `.lg-*` component rules while its tokens remain live.
  `preview/spolehlivost.css` is not included in the build at all.
- Vision rules in `preview/apple-components.css:315,331,499` are NOT dead:
  `preview/app.js:349,553` still draws those classes. Do not remove them.
- The 47 vision-ui and 216 third-party graph nodes are source files on disk,
  not shipped code. D67 explicitly keeps the sources, so deletion is an owner
  decision, not a renderer cleanup.

## 8. Acceptance criteria

1. One renderer in the shipping artifact, no React bundle or React CSS in
   `index.html`, React sources preserved on disk.
2. Every HIG requirement group in `05-hig-screen-matrix.md` is implemented,
   verified by a gate or capture, or marked N/A with a technical reason.
3. All 95 gates pass twice on one build with no `*_ZNOVU` and no hand-edited
   baseline.
4. Text contrast at least 4.5:1 (target 7:1 for small text), non-text contrast
   at least 3:1, focus visible, 44x44 reported separately from the 28x28 gate.
5. No invented business data, no new local business storage, all writes go
   through `zmen()` into Supabase.
6. No U+2010 to U+2015 and no U+2212 anywhere; English UI, Czech code comments.
7. Release candidate documented; deployment pending the owner's credential
   and explicit approval.

## 9. Evidence log

| Date | Evidence | Outcome |
| --- | --- | --- |
| 16 Nov 2026 | `graphify update .`: 11482 nodes, 24820 edges, 632 communities | Index refreshed at HEAD `3712f35` |
| 16 Nov 2026 | 58 Apple URLs scraped, 61 raw files, 1 recorded HTTP 300 failure | HIG requirement report written |
| 16 Nov 2026 | UI architecture map, gate audit, tooling inventory, HIG matrix | Five read-only agent reports in scratchpad |
| 17 Nov 2026 | Owner selected legacy `preview/` renderer | D67 written, worktree created |
| 17 Nov 2026 | `grep -c '^  { klic:' prime/brany.js` = 95; `tasks/cil-apple.md` missing | Stale AGENTS.md figures named, not trusted |
| 17 Nov 2026 | Wave 0 baseline: preflight fixed by installing PGlite to `${TMPDIR}/papayai-li-db-test`, repo package.json untouched | Four SQL gates now have their prerequisite |
| 17 Nov 2026 | CI uses Python 3.12 (`.github/workflows/web.yml:24`); a foreign formatter introduced bare `except A, B` valid only in 3.14 | Three expressions restored to parenthesized form, `ast.parse(feature_version=(3,12))` OK |
| 17 Nov 2026 | Isolated single-renderer build exit 0, 3414666 chars, 0 React bundle markers, 41 views, 2 sheets | React bundle removed from the shipped artifact; five inert React strings remain, one carrying the live `data-public-seo-first-run` marker |
| 17 Nov 2026 | Gates `build` and `fikce` exit 0; gate `vzhled` exit 1 at `vzhled-test.js:740` | React coupling confirmed by measurement, Wave 1b added |

No production deployment has been performed or authorized. The full 95-gate
manifest has not been run on this branch.
