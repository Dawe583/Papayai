# Retarget spec: first five gates after D73 (build, fikce, vzhled, projdi, shoda)

READ ONLY. No repo file, build, gate or commit touched. Worktree: feature-apple-hig-legacy
(0700322). Output only to this scratchpad. Date 17 November 2026.

Authority: D73 `docs/rebuild/decisions.md:397-423`, especially `:415-419` (gates must be
re-aimed with equally strong claims; D68, D69, D70, D72 exceptions stay written but must be
re-evaluated against the new renderer, none carried over silently). GATES charter
`docs/33-react-agent-charters.md:149-160` (never lower thresholds, delete assertions or add
silent skips). Gate map `docs/34-gate-migration-map.md:53-57` and its top risks `:130-136`.

## 0. Source-of-truth corrections to docs/34 before any edit

The plan in docs/34 was written against `preview/ui/VisionApp.jsx`. The task assigns the
shipped DOM to `preview/ui/AppShell.jsx`, `preview/ui/components/*.jsx` and
`preview/ui/workspaces/*.jsx`. Four plan claims are stale and must not be copied into code:

1. docs/34:41-43 says no `data-p` exists in `preview/ui/`. FALSE today. `data-p` is on every
   workspace root and on most subparts, e.g. `workspaces/Clients.jsx:457,468`;
   `workspaces/Today.jsx:69,206,242,268,312,343`; `workspaces/JobDetail.jsx:112,193,276,326,341`;
   `workspaces/Data.jsx:96,214`; `workspaces/Pipeline.jsx:102`. The "HOOK" rows in docs/34
   for `data-p` are already satisfied by the workspaces tree. Keep the existing literal
   `data-p` names where they exist; do not invent new ones.
2. docs/34:55-57 planned selectors `vision-dashboard-layout` and `vision-navbar`
   (`VisionApp.jsx:529,402`) do not exist in `AppShell.jsx`. The AppShell equivalents are
   `[data-ui="app-content"]` (`AppShell.jsx:274`) and `[data-ui="app-topbar"]`
   (`AppShell.jsx:214`) plus `[data-ui="app-tabbar"]` (`AppShell.jsx:283`). Both trees share
   the root value `data-ui="vision-app-shell"` (`VisionApp.jsx:639`, `AppShell.jsx:155`), so
   the root selector is stable; the second level is not.
3. docs/34:56 planned `[data-ui="today-workspace"] R`. In the workspaces tree the Today root
   is `[data-view="prehled"][data-p="prehled"]` (`workspaces/Today.jsx:206`); it has no
   `data-ui`. `[data-ui="today-workspace"]` exists only in the parallel top-level
   `TodayWorkspace.jsx:194`, which is not the workspaces tree.
4. docs/34:91-92 and :86 mark `data-public-seo` and count hooks as absent; irrelevant to
   these five gates except as a warning that gate-specific hooks must be verified in the
   actual tree, not assumed from the plan.

State of the artifact today: `build.py:1453` calls `sestav_vision_ui()` (`build.py:1431-1449`)
which bundles only `preview/ui/entry.jsx`, a smoke test rendering one MUI button into
`#papayai-vision-shell-root` (`entry.jsx:9-15`, `build.py:1758`). The legacy
`<div class="view" data-view="...">` markup is still emitted at `build.py:1475-1477`.
`AppShell.jsx` and `workspaces/*.jsx` are not yet imported by any entry point. Therefore
every selector below is verified in current React source, and must be re-verified against
the finally assembled single-renderer artifact before a green result is claimed.

Also relevant: `AppShell.jsx:98-109` adds `papayai-vision-active` to html and body before
first paint (Wave 0 dual-render fix). Any gate that switches views must wait on that class
plus `[data-ui="vision-app-shell"][data-route]`, not on legacy `.view.on`.

## 1. Gate `build`

### 1.1 Current selectors and why they fail
No DOM selectors. `prime/brany.js:69-70` runs `python3 preview/build.py`. The build is a
gate by itself. Today the D73 work item is to assemble the React shell into the artifact;
the legacy legacy view markup at `build.py:1475-1477` and the smoke-only entry
(`preview/ui/entry.jsx:9-15`) mean the current green `build` result says nothing about the
React DOM. A green result is not a claim about Wave 5 until the shell is wired in.

### 1.2 Replacement selectors
None. The check is structural: `sestav_vision_ui()` at `build.py:1431-1449` must bundle the
real shell entry, and the emitted artifact must contain `data-ui="vision-app-shell"`
(`AppShell.jsx:155`) and workspace roots `[data-view]` (`workspaces/*.jsx`) without the
legacy `.view[data-view]` duplicates. This is a build assertion added to `build.py`, not a
gate-file threshold edit.

### 1.3 Must remain literally unchanged
- `node --check` on the assembled script, `build.py:1253,1270-1293`, exit 0.
- Dash ban U+2010 to U+2015 and U+2212 plus the 20 smuggled entities, `build.py:2348-2383`,
  hard `return 1` for both appka and galerie.
- Invented-data scan over both outputs using the single definition `VYMYSLENE_TVARY` and
  `POVOLENE` imported by `fikce.py:25`, `build.py:2385-2409`.
- Menu drift check, `build.py:544-570` and `:2340-2346`.
- `sw.js` cache stamp `sha256(app)[:12]` into `KES`, `build.py:2148-2151`, and `node --check`
  on `sw.js`, `build.py:2197,2206`.
- `sestav_vision_ui()` raises `RuntimeError` on any bundle failure, `build.py:1443-1446`.

### 1.4 Exception to re-evaluate
None of D68/D69/D70/D72 applies. D73 `:415-417` still applies: an old green `build` does
not transfer to the new artifact.

### 1.5 Evidence to paste after retarget
Commit hash, HEAD, artifact hash and byte count, `node --check` stdout line, the exact
`sestav_vision_ui()` bundle command output, a `grep -c` count of
`data-ui="vision-app-shell"` and `.view" data-view=` in the built `index.html`, and the
`build` gate exit code read from `echo $?` directly.

## 2. Gate `fikce`

### 2.1 Current selectors and why they fail
No DOM selectors. `prime/brany.js:71-72` runs `python3 preview/fikce.py`. The finder scans
source paths (`fikce.py:83-99`), never the rendered DOM. D73 adds new source files
(`preview/ui/*.jsx`) with English UI strings; a name that looks like a real client in a
React workspace would be a genuine finding, not a false positive to suppress.

### 2.2 Replacement selectors
None. Keep the source scan. Add no path to `PRESKOCIT` (`fikce.py:36`) and no entry to
`POVOLENE` (`build.py:104`) to make the React tree pass. `.jsx` must be added to the
extension tuple if the React sources are not yet covered: `fikce.py:30` currently lists
`.js, .py, .html, .css, .md, .json, .txt, .xml, .yml, .sql`; the default scan at
`fikce.py:91-95` filters `.js, .html, .py, .md, .json`. This is a coverage repair, not a
loosening.

### 2.3 Must remain literally unchanged
- Exit 0 when zero findings, 1 when any finding, 2 when a supplied path is missing,
  `fikce.py:96-99`.
- One definition of patterns and allowances imported from `build.py`, `fikce.py:7-10,25`.
- Missing or unreadable path and unreadable file are reported, never silently skipped,
  `fikce.py:53-54,64-70,87-88`.
- Zero invented records across index, gallery, preview, docs, hunter, tym, seo.

### 2.4 Exception to re-evaluate
None of D68/D69/D70/D72 applies.

### 2.5 Evidence to paste after retarget
Exact stdout `prohledano souboru: N` and `vymyslenych zaznamu celkem: 0`, the command line
used, the directory list scanned, and the exit code from `echo $?`.

## 3. Gate `vzhled`

### 3.1 Current selectors and why they fail
`prime/brany.js:160` runs `preview/vzhled-test.js`.
- Font-size sweep: `.view.on, .view.on *, #plocha, #plocha *, .hlaska`
  (`vzhled-test.js:76-91`). React AppShell has no `.view.on`, no `#plocha`, no `.hlaska`;
  the query returns an empty NodeList and a zero-length "finding" is a silent pass.
- Generic sweeps: `.view.on *` at `:318` and `:348`.
- Navigation: `Etalon.app.jdi()` at `:559,765,799,883,1001,1031,1068,1089,1117,1157,1173,1274`;
  view-state waits `.view.on` / `.view.on[data-view="..."]` at `:653-657,885,1002,1032,
  1069,1090,1118,1158,1174,1186,2383`.
- Dock/glass: `.view.on .dock .console-toolbar` at `:567,599,650,836,844,867,869,898,907,
  1043,1277,1304`; `.view.on .dock .slots .slot` at `:899`; `.view.on .dock .bok-znak` at
  `:920-921`.
- Settings cards: `.view.on .s-nastaveni #nast-vzhled`, `#nast-data`, `#nast-pristroj`,
  `#nast-pripojeni` at `:658,676,698,720`, plus `[data-p="ghPod"]` and
  `[data-go="pripojeni"]` at `:731-732`. React Settings is `workspaces/Settings.jsx:93`
  (`data-view="nastaveni" data-p="nastaveni"`) and `SettingsWorkspaces.jsx:85`
  (`data-ui="nastaveni-workspace"`); those ids do not exist.
- Wide layout: `.view.on .console-layout`, `.view.on .stage`, `.console-main` at
  `:766-781`.
- Liquid switch: `[data-akce="packa"][data-klic="liquid"]` at `:806,816`.

### 3.2 Exact replacement selectors verified in current React source
Use these as one-to-one replacements, keeping every assertion body unchanged.

| Legacy | Replacement | Verified at |
| --- | --- | --- |
| `.view.on, .view.on *` | `[data-ui="vision-app-shell"][data-route], [data-ui="vision-app-shell"][data-route] *` | `AppShell.jsx:155` |
| `#plocha, #plocha *` | `[data-ui^="ui-dialog"] [role="dialog"], [data-ui^="ui-dialog"] [role="dialog"] *` OR the real overlay root emitted by `components/Overlays.jsx:176,263,419,471,555`; must be pinned to one actual `data-ui` value after the overlay tree is assembled. Do not use a broad `[role="dialog"] *` sweep that can match nothing. | `components/Overlays.jsx:176,263,419,471,555` |
| `.hlaska` | `[data-ui="empty-state"], [data-p="toast"]` for workspace messages; source at `components/Data.jsx:385` and `workspaces/Inbox.jsx:399` | `components/Data.jsx:385`; `workspaces/Inbox.jsx:399` |
| `.view.on .dock .console-toolbar` (glass, backdropFilter, breadcrumb) | `[data-ui="app-topbar"]` for the AppBar glass and `[data-ui="app-tabbar"]` for the phone dock glass; breadcrumb/active route becomes `[data-ui="app-nav-link"][aria-current="page"]` | `AppShell.jsx:214,283,193` |
| `.view.on .dock .slots .slot` | `[data-ui="app-tab"]` | `AppShell.jsx:293` |
| `.view.on .dock .bok-znak` | `[data-ui="app-brand"]` | `AppShell.jsx:170` |
| `.view.on .stage` (wide measurement) | `[data-ui="app-content"]` | `AppShell.jsx:274` |
| `.view.on .console-layout` / `.console-main` (wide) | the two layout children inside `[data-ui="app-content"]` for the active `[data-view]` root; workspace roots at `workspaces/Cash.jsx:262`, `workspaces/Runway.jsx:146` | `AppShell.jsx:274`; `workspaces/Cash.jsx:262` |
| `.view.on .s-nastaveni #nast-vzhled` etc | `[data-ui="nastaveni-workspace"]` and `[data-view="nastaveni"][data-p="nastaveni"]`, with field hooks from `settings` markup | `SettingsWorkspaces.jsx:85`; `workspaces/Settings.jsx:93` |
| `[data-akce="packa"][data-klic="liquid"]` | the same appearance switch inside `[data-ui="nastaveni-workspace"]`; the old hook does not exist in the React tree | `SettingsWorkspaces.jsx:85` |
| `.view.on[data-view="*"]` state wait | `[data-ui="vision-app-shell"][data-route="<route>"] [data-ui="app-content"] [data-view="<route>"]` | `AppShell.jsx:155,274`; `workspaces/Today.jsx:206` |

The one-to-many dock mapping is intentional: the legacy `.dock` was a single composite; the
React shell splits it into topbar (desktop navigation and controls), tabbar (phone dock)
and nav links (active route). The gate must keep measuring glass on both shell bars and the
active route marker, not drop one of the three properties.

### 3.3 Must remain literally unchanged
- 11 pt minimum visible text, `vzhled-test.js:61-91`, including both skins and the message
  surface. No empty sweep accepted.
- 4.5:1 glyph pixel contrast, `vzhled-test.js:117-123,441,553-556`. The pixel method, darkest
  well stop and composited backdrop assertion stay as written.
- Five widths `[320, 390, 768, 1024, 1440]` at `:1339-1340` plus the 3008 px wide check at
  `:764-792`, with overflow <= 2, centerOffset <= 2, bounded column match <= 2 and both
  content columns non-zero.
- Phase guard on the composited ink-3 well stop at `:548-556`.
- Four allowed localStorage keys `['liquid','plochy','skin','uvidel']` at `:1356-1358`;
  all other device keys are a failure (`:761-763`).
- D71 pins exactly as measured today: settings cards `rgb(21, 21, 22)` at `:735`, the old
  glass gradient literal at `:629,673,693,715,737`, `radius 20px` at `:739`, and the dark
  navbar pin at `:567-571`. The D71 change `rgb(3,12,29)` to `rgb(21,21,22)` is history for
  settings cards only; both dock/topbar pins stay at the old value until a new decision.

### 3.4 Exception to re-evaluate (D71, recorded in docs/34:55)
D71 moved settings card fill to `rgb(21,21,22)` while the dock pins stayed at the old
glass value. The React shell now has two glass bars (`app-topbar`, `app-tabbar`) and no
legacy dock. Re-evaluate by measuring both bars and the settings surface separately on the
final build; do not paste the old pin onto a different element to force green. If a surface
no longer exists, that is a property to re-express in the theme, not a silent deletion.

### 3.5 Evidence to paste after retarget
Exact output of the 11 pt sweep (zero findings plus the selector count measured), the
4.5:1 minimum ratio with the failing label if any, all five widths plus 3008 with
`overflow`, `centerOffset`, `layout` and `main` numbers, both bars' computed
`backgroundColor`, `backgroundImage` and `backdropFilter`, the four-key localStorage dump,
and the gate exit code. Quote labels and ratios, never a remembered set of four numbers;
`vzhled` was measured non-deterministic historically.

## 4. Gate `projdi`

### 4.1 Current selectors and why they fail
`prime/brany.js:143-144` runs `preview/projdi.js`.
- People list: `.view.on[data-view="klienti"]` at `:746,750,770,775,2005`; rows
  `[data-p="seznam"] .q-karta[data-id]` at `:747,756,775,1999,2006`; load more
  `[data-p="clVice"][data-akce="viceKlientu"]` at `:768`; status `[data-p="clViceStav"]`
  at `:771-776`. MUI renders `[data-people-client-id]` buttons, not `.q-karta`.
- Today: `.view.on[data-view="prehled"]` and `.dock button` at `:1920-1921`; same view
  state waits at `:1836-1839,2381-2383`.
- Client detail: `.view.on[data-view="klient"]` at `:1868`; `.q-karta.otevrena[data-id]`
  at `:2011`.
- Radar and other legacy view selectors: `.view[data-view="radar"] [data-p="bokSeo"]` at
  `:1288`, `[data-p="rdSeo"] ...` at `:1292`, `.view.on[data-view="terminy"] .q-polozka` at
  `:2727,2733`, `[data-p="seznam"] .prazdno` / `.q-polozka` at `:1985-1986,2684`.
- Navigation throughout: `window.Etalon.app.jdi()` at `:739,808,1285,1372,1535,1583,
  1653,1836,1913,1979,1997,2381,2438,2453,2675,2698,2725,2754` and the `.view.on`
  toggling at `:218,807,822,1284`. AppShell still routes through `jdi()`
  (`AppShell.jsx:88-93`), so navigation itself survives; only the DOM waits break.

### 4.2 Exact replacement selectors verified in current React source
| Legacy | Replacement | Verified at |
| --- | --- | --- |
| `.view.on[data-view="klienti"]` | `[data-ui="people-workspace"][data-view="klienti"][data-p="prehled-klientu"]` | `workspaces/Clients.jsx:457` |
| `[data-p="seznam"] .q-karta[data-id]` | `[data-ui="people-workspace"] [data-p="seznam"] [data-people-client-id]` | `workspaces/Clients.jsx:468,482` |
| `[data-p="clVice"][data-akce="viceKlientu"]` | `[data-people-load-more]` (text `Load 30 more clients`) | `workspaces/Clients.jsx:499-502` |
| `[data-p="clViceStav"]` and the "Showing N of 1000 clients" text | `[data-ui="people-workspace"] .work-grow`; the literal `Showing 30 of 1000 clients` and `Showing 60 of 1000 clients` are produced from `:469` | `workspaces/Clients.jsx:469` |
| `.view.on[data-view="klient"]`, `.q-karta.otevrena[data-id]` | `[data-view="klient"][data-p="detail-klienta"][data-people-selected-id="<id>"]` | `workspaces/Clients.jsx:254` |
| `.view.on[data-view="prehled"]` | `[data-ui="vision-app-shell"][data-route="prehled"] [data-view="prehled"][data-p="prehled"]` | `AppShell.jsx:155`; `workspaces/Today.jsx:206` |
| `.dock button` on Today | `[data-ui="app-tabbar"] button, [data-ui="app-topbar"] button` | `AppShell.jsx:214,283` |
| `.view[data-view="radar"] [data-p="bokSeo"]` | `[data-view="radar"][data-p="radar"]` root plus `[data-p="seznam"]` | `workspaces/Radar.jsx:39,61` |
| `.view.on[data-view="terminy"] .q-polozka` | `[data-view="terminy"]` root in the workspaces tree plus its row hook | legacy screen `terminy` has no workspace file in `preview/ui/workspaces/`; this is an OPEN item, report it rather than invent a selector |
| `[data-p="seznam"] .prazdno` on sliby | `[data-view="sliby"][data-p="prehled-slibu"] [data-p="prazdno"]` | `workspaces/Promises.jsx:127,163` |
| `Etalon.app.jdi(x, id)` | keep the call (`AppShell.jsx:88-93`), replace only the readiness wait with `[data-ui="vision-app-shell"][data-route="<x>"]` | `AppShell.jsx:88-93,155` |

Note `[data-people-client-id]` also exists in the parallel top-level `PeopleWorkspace.jsx:148`;
the workspaces-tree occurrence at `Clients.jsx:482` is the one to use because it carries the
`data-view`, `data-p` and load-more context the gate asserts.

### 4.3 Must remain literally unchanged
- Zero items to repair and zero console errors (`prime/brany.js:143-144`, fixture injected via
  `vyrobData()` at `projdi.js:250`, `CASTKA = 10000` at `:356`).
- 30 clients rendered, 500 ms first batch limit at `:767`, then 60 after Load more at
  `:771-778`; 1000 total.
- 44 px touch targets, including the GitHub check at `:1602-1616` (`r.width < 44 ||
  r.height < 44`). The 881 targets across 20 kinds figure in docs/34:56 is a measured
  count and must be re-measured on React, not lowered.
- 420 ms hold timings at `:1373,1536,1584,1712`; 12 months of finance data (`:407`),
  91-day snooze (`:4068-4099`), six KPI check (`:4429-4459`).
- 3:1 non-text contrast bar at `:3434` (`if (n.kontrast < 3)`), hard edge check
  (`n.hranice`), `PLOCHE_MERENI` sampler, `PLOCHE_POVINNE` at `:3144-3145`, and the six-item
  `potize.slice(0,6)` report.
- Negative controls: a dead exception still fails (`:3460-3464`) and a new finding on an
  excepted element still fails (D68 `:128-140`).

### 4.4 Exception to re-evaluate (D68, docs/rebuild/decisions.md:114-142)
Three keys in `VYJIMKY_PLOCHA` (`projdi.js:3132-3139`):
`den|radar|přístroj|instrument v radar, 124 na 124|1.02`,
`noc|radar|...|1.02`,
`noc|terminy|zaškrtávátko|box v chk done zvednuto, 15 na 15|1.10`.
The keys name legacy component shapes (124 by 124 instrument, 15 by 15 checkbox) and legacy
screen ids. Re-measure the radar instrument and the terminy checkbox on the React build;
if the shape or ratio differs, the old key is dead and per D73 `:418-419` must not be kept
as a silent pass. Write a new narrowly keyed exception with a measured reason, or fix the
drawing. Do not weaken the 3:1 bar or `n.hranice`.
D70 `|Actions#1` is a `stul` pairing exception (decisions `:194-214`), not a `projdi` map
entry; it is listed in docs/34:56 as a coupling note. It must be re-checked when `stul` is
retargeted, not carried into `projdi`.

### 4.5 Evidence to paste after retarget
Exact strings `Showing 30 of 1000 clients` and `Showing 60 of 1000 clients` with measured
milliseconds, the count of `[data-people-client-id]` before and after clicking
`[data-people-load-more]`, the 44 px target count and every failing target with route and
`data-ui`, the full printed `VYJIMKY_PLOCHA` exception list with reasons and the count of
dead exceptions, console error list, and the gate exit code.

## 5. Gate `shoda`

### 5.1 Current selectors and why they fail
`prime/brany.js:153` runs `preview/shoda.js --prisne`.
- Screen list: `.view[data-view]` at `shoda.js:660-663` (excluding `rejstrik`) with
  `data-nazev` for the display name. React workspaces carry `data-view` but no `data-nazev`;
  names must come from `TITLES` (`AppShell.jsx:43-58`) or `ROUTES` (`:39`), otherwise the D69
  signature keys silently change.
- Measurement scope: `ZMER` hard-codes `.view.on` and `.view.on .stage` at
  `shoda.js:412-416`; a missing view returns `null` and produces a "screen did not render"
  error, or an empty inventory if another tree matches.
- Component kinds: `DRUHY` at `:310-341` names legacy classes (`.q-btn`, `.q-chip`,
  `.q-karta`, `.q-polozka`, `.lbl`, `.tab`) plus native `button`, `li`, `tr`, `input`. Native
  tags survive MUI; the `.q-*` and `.lbl` classes do not, so labels and cards would fall to
  zero counts and the D69 count exceptions would never match.
- Viewport pair fixed at 402 by 874 and 1440 by 900 at `:283-284`.
- Navigation `window.Etalon.app.jdi()` at `:710` still valid (`AppShell.jsx:88-93`).

### 5.2 Exact replacement selectors verified in current React source
| Legacy | Replacement | Verified at |
| --- | --- | --- |
| `.view[data-view]` screen list | `[data-ui="vision-app-shell"][data-route] [data-ui="app-content"] [data-view]`, names from `TITLES` | `AppShell.jsx:155,274,43-58`; `workspaces/Today.jsx:206` |
| `.view.on` in `ZMER` | `[data-ui="vision-app-shell"][data-route]` | `AppShell.jsx:155` |
| `.stage` in `ZMER` | `[data-ui="app-content"]` | `AppShell.jsx:274` |
| `button, [role="button"]` for tlačítka | keep native selectors, add `[data-ui]` on MUI controls: `[data-ui="app-nav-link"]`, `[data-ui="app-tab"]`, `[data-ui="app-search"]`, `[data-ui="app-actions"]`, `[data-ui="app-capture"]` | `AppShell.jsx:190,293`; `Controls.jsx:91` with `dataUi` at `AppShell.jsx:220,241,252,261` |
| `.lbl, .tab, .chip, .q-chip, .q-odznak` for štítky | `[data-ui="label"*]` is not a hook; use `data-ui` values that exist: `[data-ui="metric-card-label"]`, `[data-ui="chart-frame-series"]`, `[data-ui="data-table-head-cell"]`, and the MUI generated `.MuiChip-root` for `<Chip>` instances | `components/Data.jsx:89,104,331,530`; `<Chip>` e.g. `workspaces/Clients.jsx:488` |
| `.q-karta, .q-papir, .card` for karty | `data-ui="metric-card"`, `data-p="seznam"`, and workspace root `[data-view]` | `components/Data.jsx:327`; `workspaces/Clients.jsx:457,468` |
| `.q-polozka, li, [role="listitem"]` for řádky seznamu | keep `li, tr, [role="listitem"]`, add `[data-ui="data-table-row"]`, `[data-ui="data-list-item"]`, `[data-people-client-id]` | `components/Data.jsx:120,283`; `workspaces/Clients.jsx:482` |
| per-part hooks used by count assertions | existing `data-p` names in each workspace, e.g. `[data-p="prehled-klientu"]`, `[data-p="seznam"]`, `[data-p="prehled-pipeline"]` | `workspaces/Clients.jsx:457,468`; `workspaces/Pipeline.jsx:102` |

The MUI `.Mui*` classes are generated at runtime by MUI 5.18 and are not literal strings in
the JSX; every `data-ui` value in the table above is literal in the cited source. Prefer
the `data-ui`/`data-p` hooks for the retarget and use `.MuiChip-root` only where no hook
exists, verifying it in the built artifact.

### 5.3 Must remain literally unchanged
- `TOL_VYSKA = 1` and `TOL_RADIUS = 0.5` at `shoda.js:350-351`.
- 41 screens compared at 402 by 874 and 1440 by 900 (`:283-284`), both skins, and the
  strict `process.exit` path under `--prisne` (`:1021`).
- Zero count differences outside declared exceptions (`:765-768`), zero shape differences
  beyond the two tolerances (`:789,600`), no silent "not assessed" growth.
- The D69 dead-exception rule at `:899-904` and the printed reason list at `:905-908`.
- No hand edit of any rohatka; `shoda` has none, but the general rule from AGENTS.md
  "Never" applies.

### 5.4 Exception to re-evaluate (D69, decisions.md:144-186)
Six keys in `VYJIMKY_POCET` (`shoda.js:883-890`):
`Main menu|tlačítka||`, `Main menu|štítky||`, `Main menu|řádky seznamu||`,
`Search|tlačítka||`, `Search|štítky||`, `Search|řádky seznamu||`.
The signature is `nazev|druh|kdo|co` (`:858`), and `nazev` came from legacy `data-nazev`.
React has no `data-nazev`; names come from `TITLES`. `Search` maps to route `hledani`
(`AppShell.jsx:50`), but `Main menu` has no route in `D66_GROUPS` (`AppShell.jsx:26-35`):
the legacy menu screen is gone in the shell. If those three keys no longer match a real
finding, they are dead and per D73 `:418-419` and `shoda.js:899-904` the gate will fail
until they are removed by an owner decision. Re-measure all six on the React build; do not
re-key them to a different screen merely to keep the count at six. The HIG rationale
(`decisions.md:166-172`) still applies to dock-versus-sidebar differences and must be
re-verified against the actual AppShell breakpoints.

### 5.5 Evidence to paste after retarget
The screen count and the exact list of `data-view` ids from the built artifact, the six
printed D69 exception keys with reasons and the dead-exception list, total compared samples
and differences at both widths, each `TOL_VYSKA` and `TOL_RADIUS` failure with signature,
and the strict gate exit code.

## 6. Condensed final selector sets

- build: no selectors. Assert React bundle in `sestav_vision_ui()` (`build.py:1431-1449`),
  root `[data-ui="vision-app-shell"]` (`AppShell.jsx:155`) and workspace `[data-view]`;
  keep node --check, dash ban, invented-data scan, menu drift, KES stamp.
- fikce: no selectors. Keep exit 0/1/2, single pattern definition, no new allowance,
  add `.jsx` to coverage.
- vzhled: `[data-ui="vision-app-shell"][data-route]` and its `*`; overlay root from
  `components/Overlays.jsx:176,263,419,471,555` plus `[data-ui="empty-state"]` and
  `[data-p="toast"]`; glass and breadcrumb on `[data-ui="app-topbar"]`,
  `[data-ui="app-tabbar"]`, `[data-ui="app-nav-link"][aria-current="page"]`; dock tabs
  `[data-ui="app-tab"]`; brand `[data-ui="app-brand"]`; stage `[data-ui="app-content"]`;
  settings `[data-ui="nastaveni-workspace"]` and `[data-view="nastaveni"][data-p="nastaveni"]`.
- projdi: `[data-ui="people-workspace"][data-view="klienti"][data-p="prehled-klientu"]`;
  rows `[data-ui="people-workspace"] [data-p="seznam"] [data-people-client-id]`; load more
  `[data-people-load-more]`; status `[data-ui="people-workspace"] .work-grow`; detail
  `[data-view="klient"][data-p="detail-klienta"][data-people-selected-id]`; Today
  `[data-ui="vision-app-shell"][data-route="prehled"] [data-view="prehled"][data-p="prehled"]`
  with `[data-ui="app-tabbar"] button, [data-ui="app-topbar"] button`; radar
  `[data-view="radar"][data-p="radar"]`; promises empty
  `[data-view="sliby"][data-p="prehled-slibu"] [data-p="prazdno"]`; keep
  `Etalon.app.jdi()` and replace only the `.view.on` readiness waits. OPEN: `terminy` has no
  workspace file in `preview/ui/workspaces/`, so no honest selector exists yet.
- shoda: screen list `[data-ui="vision-app-shell"][data-route] [data-ui="app-content"] [data-view]`
  with names from `TITLES`; scope `[data-ui="vision-app-shell"][data-route]` and
  `[data-ui="app-content"]`; kinds native `button, li, tr, input, [role="button"],
  [role="listitem"]` plus `[data-ui="app-nav-link"]`, `[data-ui="app-tab"]`,
  `[data-ui="app-search"]`, `[data-ui="app-actions"]`, `[data-ui="app-capture"]`,
  `[data-ui="metric-card-label"]`, `[data-ui="chart-frame-series"]`,
  `[data-ui="data-table-head-cell"]`, `[data-ui="data-table-row"]`,
  `[data-ui="data-list-item"]`, `[data-people-client-id]`, `.MuiChip-root` verified in the
  artifact.

No threshold, ratchet, negative control or assertion count is proposed for lowering. Every
"re-measure" means a new measurement on the final single-renderer React build followed by
two consecutive green full-manifest runs with no `*_ZNOVU` and no hand-edited ratchet.
