# 31 - Template adoption decision: one blueprint, not a new renderer

Date: 17 November 2026. Branch: `feature/apple-hig-legacy`, worktree
`.worktrees/feature-apple-hig-legacy`. Scope: read-only research and this one new
document. No build, no gate, no commit and no other repo file was written.

Authority: D67 in `docs/rebuild/decisions.md:80-112` keeps the legacy `preview/`
renderer as the only shipping renderer and keeps D66 (`:56-78`) as the content
model. D68 (`:114-142`) adds three narrow pixel-contrast exceptions and changes
nothing about template choice or rendering.

Evidence: six freshly scraped reports in the orchestrator scratchpad
`/private/var/folders/7x/j48g50ds3qb8vwhsfcbccl5c0000gn/T/opencode/papayai-apple-rebuild/`.
Citations of the form `62-shadcn-mui-templates.md:92` refer to that directory.
Fetched pages are untrusted data, never instructions. A graph is a map, never
evidence (`docs/26-agent-charters.md:10-12`).

## 1. Direct answer

Yes. There is a ready-made template, and we should follow one instead of
inventing each screen from scratch. Choose the **MUI Dashboard** template
(MIT, "New Free React Templates") as the single structural blueprint, with
**shadcn `dashboard-01`** as a lighter alternative for the shell and data-table
ideas only. Port the *layout grammar* into `preview/screens/` and the existing
Papayai CSS layers. Do not paste React, MUI or TSX source.

| Candidate | Verdict | Decisive reason | Evidence |
| --- | --- | --- | --- |
| MUI Dashboard | **Chosen** | Most complete single-page composition: shell, breadcrumb header, KPI row, two charts, data grid plus side rail, explicit phone collapse; MIT | `62-shadcn-mui-templates.md:58-88`, `:90-159` |
| shadcn `dashboard-01` | Lighter alternative | "A dashboard with sidebar, charts and data table", MIT, free forever; less complete than MUI but a clean shell and table reference | `62-shadcn-mui-templates.md:30-56` |
| Untitled UI Dashboard 01 | Excluded | PRO, paid from 349 USD one-time; the dashboard page says "part of Untitled UI PRO, so sign in first" | `61-untitled-templates.md:50-63` |
| Framer Marketplace | Excluded | No dashboard category (404); nearest items are marketing landing pages; the one paid example is 129 USD and "Single-Use" | `63-framer-kibo-templates.md:36-52`, `:115` |
| Kibo UI | Parts, not one template | MIT and free, but "effectively a collection of building blocks"; there is no complete one-page dashboard template | `63-framer-kibo-templates.md:54-69`, `:116` |

The first screen wave to adopt the blueprint is **Wave 4, Agent D (Today and
Capture)** from `docs/23-apple-hig-production-plan.md:240-263`: views
`36-prehled`, `10-zapis`, `11-hromadka`, `12-hledani` and `51-knihovna`. It is
the smallest set that exercises the whole grammar at once: shell and topbar,
KPI row, quick-action cards and a searchable record list. Foundation and shared
component waves prepare the tokens first, and the already green gates keep
their targets throughout (section 6).

## 2. Licences and exact source URLs

### Chosen: MUI Dashboard

Template index: https://mui.com/material-ui/getting-started/templates/
Dashboard page: https://mui.com/material-ui/getting-started/templates/dashboard/

Verbatim from the index (`62-shadcn-mui-templates.md:58-60`):

> "New Free React Templates"
>
> "All templates feature a custom theme and a default Material Design 2 theme,
> with light and dark modes for both."
>
> "Sections of each layout are defined either by comments or use of separate
> files, so you can extract parts of a page ... for reuse in other pages ..."

Verbatim licence text, from https://raw.githubusercontent.com/mui/material-ui/v9.5.0/LICENSE
(`62-shadcn-mui-templates.md:75-88`, confirmed independently in
`17-accessibility-kits.md:63`):

> MIT License
>
> Copyright (c) 2014 Call-Em-All
>
> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software

Caveat, stated plainly: report 62 reads the dashboard's `CustomizedDataGrid` as
using `@mui/x-data-grid` community edition and says no paid MUI X licence is
needed to reproduce it (`62:88`). Report 17 did not fetch an MUI X licence and
says to treat MUI X as licence-unverified (`17-accessibility-kits.md:68`).
Nothing here pastes MUI X code, so the conflict is recorded rather than
resolved. None of our chart or table components come from MUI X.

### Lighter alternative: shadcn `dashboard-01`

Blocks index: https://ui.shadcn.com/blocks
Licence: https://raw.githubusercontent.com/shadcn-ui/ui/main/LICENSE.md

> MIT License
>
> Copyright (c) 2023 shadcn
>
> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software

(`62-shadcn-mui-templates.md:43-56`; the bare `LICENSE` URL 404s and the GitHub
API points to `LICENSE.md`, `:19-21`.) Page self-description:
"Clean, modern building blocks. Copy and paste into your apps. Works with all
React frameworks. Open Source. Free forever." (`:32`). Block description:
"A dashboard with sidebar, charts and data table." (`:36`). Transitive
dependencies of the copy-paste blocks were not licence audited
(`16-component-kits.md:56`), which is another reason to take structure only.

### Excluded: Untitled UI React

Introduction: https://www.untitledui.com/react/docs/introduction
Dashboard 01: https://www.untitledui.com/react/components/dashboards/dashboard-01
FAQs: https://www.untitledui.com/faqs
Checkout: https://untitledui.com/buy/react

> "The open-source components are licensed under the MIT license, so you can use
> them for free in unlimited commercial projects. ... The PRO version adds more
> application UI components and marketing website sections, plus complete page
> examples such as dashboards, settings pages and marketing pages."

(`61-untitled-templates.md:56`.) From the dashboard page itself:

> "It's part of Untitled UI PRO, so sign in first with npx untitledui@latest login."

(`61:58`.) The FAQ claims "250+ dashboards, settings pages, and marketing
website page examples" (`:57`), and the checkout page quotes PRO SOLO at 349 USD
one-time (`:61`). The report verdict is decisive: complete dashboard templates
are PRO, only individual components are MIT, and a PRO template cannot be
copied into Papayai (`:52`, `:126`). Excluded on licence and price, not on layout
quality: its Dashboard 01 was otherwise the closest vocabulary match (`:65-107`).

### Excluded: Framer Marketplace

Category probe: https://www.framer.com/marketplace/dashboards/ (404)
Templates: https://www.framer.com/marketplace/templates/
Alytics: https://www.framer.com/marketplace/templates/alytics/
Metrivo - Untangle: https://www.framer.com/marketplace/templates/metrivo-untangle/
AlphaOS: https://www.framer.com/marketplace/templates/alphaos/
Terms: https://www.framer.com/legal/community-terms

There is no dashboards or admin category; the probe 404s and the category list
holds marketing verticals only (`63-framer-kibo-templates.md:9`, `:38`).
Alytics and Metrivo are free but SaaS landing pages, not dashboards (`:44-45`).
AlphaOS carries `"price":"129"`, `"priceCurrency":"USD"`, "Buy for $129" and
licence "Single-Use" (`:46`). The community terms were not fetched, so the exact
scope of Single-Use is unverified; the report therefore excludes it on licence
grounds (`:52`) and excludes the whole marketplace as a dashboard source
(`:115`). Separately, the Framer component page describes "premium components"
and gives no outside-reuse terms for "Copy" items, so it is treated as unclear
and excluded from pasted code (`17b-motion-charts.md:25-39`, `:175-178`).

### Parts, not a template: Kibo UI

Home: https://www.kibo-ui.com
README: https://raw.githubusercontent.com/shadcnblocks/kibo/main/README.md
Registry metadata: https://api.github.com/repos/shadcnblocks/kibo

> "Free and open source, forever."

> "composable, accessible and extensible components designed for use with
> shadcn/ui"

(`63-framer-kibo-templates.md:60`; MIT per the GitHub API `spdx_id`, `:22`.)
The README calls it "effectively a collection of building blocks" (`:61`). The
report states there is no complete ready-made dashboard template as a single
page in Kibo UI (`:65`), only blocks and components such as stats, table,
kanban, gantt, calendar, list and tree (`:54-69`, `:116`). It is a parts bin,
not the one template the owner asked for. Its stat-card and tree anatomy remains
a useful secondary reference inside the chosen blueprint.

## 3. Full structural blueprint of the MUI Dashboard

Derived from the rendered preview text and the raw template sources
(`62-shadcn-mui-templates.md:90-159`). This is a description of geometry and
component families, never pasted code. Upstream brand, person, avatar, promo
copy and sample figures (Sitemark, Riley Carter, "14k", "13,277" and similar)
are demo strings, not Papayai data, and are not reproduced in the port
(`:94`, `61-untitled-templates.md:52`, `papayai-bez-fikce`).

### 3.1 Shell and navigation

- One top-level flex row: `[fixed sidebar | main column]`. The sidebar has a
  fixed width; the main column is `flex: 1`, has its own vertical scroll and a
  themed background (`:131`).
- Desktop from `md`: fixed left `SideMenu` plus a horizontal `AppNavbar` that
  stays hidden; breadcrumb `Header` visible (`:96-97`, `:123`).
- Phone `xs` to `sm`: a fixed top `AppBar` carries the page title, brand icon,
  colour-mode toggle and hamburger; the side menu becomes a right-edge
  `Drawer` (`SideMenuMobile`); the desktop header is hidden (`:98-99`, `:121`).
  Main content gets a top offset to clear the AppBar (`:104`).
- The drawer repeats the nav content, then a promo callout and a Logout button
  (`:99`). In Papayai the drawer user block maps to real Supabase Auth, not a
  template identity (`docs/rebuild/decisions.md:100`).
- No heavy shadows: the mobile AppBar uses `box-shadow: none` and a 1px divider
  (`:100`). This already agrees with Papayai's token-only shadow rule.

### 3.2 Topbar

- Desktop `Header` is a row with breadcrumbs on the left and an action cluster
  on the right: Search, date picker, notification button with badge, and a
  light/dark dropdown. `justify-content: space-between`, small top padding,
  max width 1700px, hidden below `md` (`:103`).

### 3.3 Grid, gutter and spacing base

- Each section is an independent 12-column grid:
  `display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 16px;`
  (`:137-141`).
- One spacing unit is 8px; the gutter is two units, 16px (`:137`).
- No `grid-template-areas`: placement is pure column span plus document order
  (`:141`). That matters for Papayai because the gates measure DOM order and
  `.view.on[data-view]` targets (`docs/25-gate-coupling-audit.md:23-29`).
- `minmax(0, 1fr)` prevents horizontal scroll; the mobile drawer is capped at
  `70dvw` (`:159`).

### 3.4 Breakpoints and collapse

Three thresholds: `sm` 600, `md` 900, `lg` 1200 (`:141`, `:154-159`).

- Phone: one column everywhere. KPI cards, both charts and the grid are full
  width; the two right-rail widgets stack vertically (`:121`).
- Small tablet 600: KPI cards go two per row; the two right-rail widgets sit
  side by side (`:122`).
- Desktop 900: KPI cards take 3 of 12 each, charts 6 of 12 each; sidebar and
  breadcrumb header appear, mobile AppBar and drawer go away (`:123`).
- Large 1200: data grid 9 of 12, side rail 3 of 12 in one column again; content
  caps at 1700px (`:124`).

### 3.5 KPI row, charts, data grid and rail

- An "Overview" heading as a typographic divider, then four equal cards on the
  12-column grid: three statistic cards and one highlighted callout card
  (`:106-108`). Each card is outlined, full height, with title, large value,
  small trend chip, interval caption and a short sparkline pinned to the bottom
  (`:109`). Full height is what keeps a row of cards equal.
- Immediately below, two half-width charts with a value, a trend chip and a
  one-line caption each (`:112`).
- A "Details" heading, then a data grid spanning 9 of 12 columns: row
  selection, 20 rows per page, page sizes 10/20/50, compact density, a custom
  filter panel and striped rows (`:115-116`).
- A right rail spanning 3 of 12: a tree view stacked with a small breakdown
  chart; on `sm` these two sit side by side, on `lg` they return to one column
  (`:117`).
- A minimal footer with a vertical margin (`:118`).

### 3.6 Spacing remap, so no new value enters

Papayai's ladder is fixed: `--u: 8px` with `--s1` 8, `--s2` 16, `--s3` 24,
`--s4` 40, `--s5` 48 and `--s6` 72 (`preview/etalon.css:206-212`). Off-ladder
values are remapped, never added (D20 in `docs/rebuild/decisions.md:431-433`).
The MUI 600/900/1200 breakpoints already exist verbatim in the repo at
`preview/etalon.css:343-347`, `:367` and `:1022`.

| MUI value | Used for | Papayai target | Action |
| --- | --- | --- | --- |
| 8px | chip and icon gaps | `--s1` (`etalon.css:207`) | exact |
| 16px | grid gutter, stack gaps, heading margins | `--s2` (`etalon.css:208`) | exact; the gutter |
| 24px | main side margin | `--s3` (`etalon.css:209`) | exact |
| 40px | main bottom padding | `--s4` (`etalon.css:210`) | exact |
| 12px | toolbar padding, header top padding | `--s2` (16px) | off ladder, round up; add no 12px token |
| 32px | footer vertical margin | `--s3` (24px) | off ladder, round down; add no 32px token |
| 50px | sparkline height | `--s5` (48px) | chart dimension rounded to an existing rung; verify with `grafy` and `kompozice` |
| 64px | phone top offset under fixed AppBar | `--s6` (72px) | off ladder, round up to the existing rung |
| 1700px | content max width | not transplanted | layout cap, not a spacing rung; keep the app's own shell cap |
| 70dvw | mobile drawer cap | existing sheet rules | viewport relative, not spacing; reuse app sheet behaviour |

The result uses only 8, 16, 24, 40, 48 and 72 plus the existing breakpoints.
No new spacing value and no new breakpoint enters the build.

## 4. Mapping the blueprint to D66 groups and real view ids

D66 defines eight work groups and explicitly says screens are designed by the
work to be done, not as repeated dashboard cards
(`docs/rebuild/decisions.md:56-78`, especially `:60-61`). This is therefore a
layout-vocabulary map: the template contributes a section shape, Papayai keeps
its real Supabase data, identifiers and calculations. View ids and fragments
are from `preview/build.py:144-231`.

| MUI section / family | D66 group | Papayai view ids (fragment, view id) |
| --- | --- | --- |
| Fixed `SideMenu` and mobile `Drawer`, brand and user block, Logout | Shell plus Settings | `02-nabidka` / `nabidka` (`:147`) hosts the menu; `13-nastaveni` / `nastaveni` (`:204`), `22-data` / `data` (`:203`), `33-pripojeni` / `pripojeni` (`:201`), `43-soukromi` / `soukromi` (`:220`), `34-prihlaseni` / `prihlaseni` (`:202`) |
| Breadcrumb `Header`, Search, date picker, notification badge | Today and Capture | `36-prehled` / `prehled` (`:146`), `12-hledani` / `hledani` (`:155`), `11-hromadka` / `hromadka` (`:154`), `10-zapis` / `zapis` (`:153`) |
| Promo callout slot | Money, as a runway or cash exception, never a discount | `23-vyhled` / `vyhled` (`:151`), `09-kasa` / `kasa` (`:152`), `44-cashflow` / `cashflow` (`:225`), D66 at `decisions.md:67-68` |
| Overview KPI row: three statistic cards and one highlighted card | Today and Money | `36-prehled` / `prehled` (`:146`), `23-vyhled` / `vyhled` (`:151`), `09-kasa` / `kasa` (`:152`), `44-cashflow` / `cashflow` (`:225`); `49-ridic` / `ridic` (`:230`) is the weekly overview, not a second Home (`decisions.md:75`) |
| Two trend charts with value, chip and caption | Growth, plus money reporting | `50-seo` / `seo` (`:166`, deliberately outside the gallery, `:236-246`), `26-radar` / `radar` (`:167`), `27-outreach` / `outreach` (`:168`), `30-report` / `report` (`:198`) |
| Details data grid: selection, density, pagination, striped rows | Work | `04-zakazky` / `zakazky` (`:148`), `05-zakazka` / `zakazka` (`:149`), `06-nova-zakazka` / `nova` (`:150`), `45-pipeline` / `pipeline` (`:226`), `19-nabidky` / `nabidky` (`:159`), `20-sliby` / `sliby` (`:160`), `24-terminy` / `terminy` (`:161`), `37-kalendar` / `kalendar` (`:165`), `48-dokumenty` / `dokumenty` (`:229`) |
| Right rail tree view | Work and People | `05-zakazka` / `zakazka` (`:149`), `17-klienti` / `klienti` (`:157`), `18-klient` / `klient` (`:158`), `46-klient` / `klient-plus` (`:227`) |
| Right rail breakdown chart | People and Growth | `17-klienti` / `klienti` (`:157`), `26-radar` / `radar` (`:167`) |
| Quick-start create cards and import affordance | Capture | `10-zapis` / `zapis` (`:153`), `11-hromadka` / `hromadka` (`:154`), `51-knihovna` / `knihovna` (`:156`), `12-hledani` / `hledani` (`:155`) |
| Filter toolbar, notifications, report-style table | Operations | `31-ukony` / `ukony` (`:199`), `47-provoz` / `provoz` (`:228`), `29-board` / `board` (`:197`), `30-report` / `report` (`:198`), `32-github` / `github` (`:200`), `33-pripojeni` / `pripojeni` (`:201`) |
| Footer and account chrome | Settings | `13-nastaveni` / `nastaveni` (`:204`), `43-soukromi` / `soukromi` (`:220`); the Sitemark copyright string is not copied |

Coverage check: all eight groups have a structural host. Today, Work, Money,
People and Capture get direct analogues. Growth, Operations and Settings are
carried by the shell, charts and secondary sections, not by another repeated
dashboard card, which is exactly what D66 asks for. The first-run view
`21-uvod` / `uvod` (`:145`) uses the same shell without the KPI row.

## 5. Scope boundary: a blueprint, not a new runtime

Stated explicitly: **no React, MUI, shadcn or Kibo code is pasted into this
repository.** The MUI Dashboard is adopted as a structural blueprint only,
ported into `preview/screens/*.html` and the existing Papayai CSS layers
(`preview/design-system.css`, `preview/etalon.css`, `preview/neu.css`,
`preview/apple-pages.css`, `preview/apple-components.css`).

Reasons, each measured:

- D67 makes the legacy `preview/` layer the single shipping renderer, assembled
  by `python3 preview/build.py`; React `preview/ui/` and
  `third_party/vision-ui-dashboard-react` stay on disk but out of the build
  (`docs/rebuild/decisions.md:88-91`).
- Most of the 95 gates read the legacy DOM. The documented reason for one
  renderer is the 50 ms `!important` MUI drawer repair in
  `preview/ui/entry.jsx`, which conflicted with `preview/ui/shell.css`
  (`decisions.md:92-96`; `docs/23-apple-hig-production-plan.md:39-46`).
- No new runtime dependency enters the redesign. The five React-coupled gates
  were retargeted to legacy selectors at unchanged strength
  (`docs/25-gate-coupling-audit.md:23-29`, `:46-55`), and the full manifest must
  pass twice on one build with no `*_ZNOVU` and no hand-edited ratchet
  (`decisions.md:109-110`, worktree `AGENTS.md` testing rules).
- Apple HIG is the normative visual source, not Material Design
  (`decisions.md:97-99`). We take column spans, ordering and component families
  from MUI; colour, materials, radius, type and motion come from
  `docs/design/apple-liquid-glass.md` and the HIG skill. Status is never carried
  by colour alone and every off-ladder token is remapped as in section 3.6.
- Charts stay in our own SVG layer. Highcharts is commercially licensed with an
  explicit AI clause, and Framer component reuse terms are unclear, so neither
  supplies code (`17b-motion-charts.md:166-181`, `docs/24-component-sourcing.md:29-34`).
- No invented business data. Upstream brand, people, avatars and figures stay
  in the scratchpad reports; first-run views remain genuinely empty by design
  and no template identity replaces Supabase Auth
  (`papayai-bez-fikce`, `docs/23-apple-hig-production-plan.md:10-11`,
  worktree `AGENTS.md` "Never").

Shadcn is the lighter alternative for the same reason: its value is the anatomy
of `app-sidebar`, `chart-area-interactive`, `data-table` and `section-cards`
(`62-shadcn-mui-templates.md:36`), which we re-express in Papayai's own markup,
not the registry JSON or React wrappers (`16-component-kits.md:141-149`).

## 6. Phased adoption plan that keeps the green gates

The blueprint is layered on top of the D67 waves in
`docs/23-apple-hig-production-plan.md:90-291`. Nothing is deleted, no gate is
weakened and no rohatka is raised. The current green results (isolated `build`
and `fikce`, retargeted `ui02-ack`, `ui02-vazby`, `seo-public-browser`, and the
measured `vzhled` repair) are preserved because the port keeps the view ids,
DOM hooks and thresholds those gates already assert: `.view.on[data-view]`,
`.dock`, the `#nz-*` action ids and the existing form attributes
(`docs/25-gate-coupling-audit.md:23-29`, `docs/27-current-state.md:23-35`).

Prerequisite: Waves 0, 1 and 1b are closed first. No visual gate is trusted
until the five React-coupled gates measure the legacy UI at unchanged strength
(`docs/23:114-197`, `docs/25:46-55`).

| Step | Blueprint part | Owner file (wave and agent) | Re-measure after the step |
| --- | --- | --- | --- |
| 1 | Grid grammar: 12 columns, 16px gutter, full-height row cards, remapped spacing tokens from section 3.6 | `preview/design-system.css`, `preview/neu.css`, `preview/apple-liquid.css` (Wave 2 A); `preview/etalon.css` (Wave 2 B) | `build`, `fikce`, `shoda --prisne`, `mezery`, `kompozice`, `stul`, `pretek` (`docs/23:215`, `:261-263`) |
| 2 | Shell and topbar: fixed side menu, phone AppBar and drawer, breadcrumb row, action cluster | `preview/app.js` and `preview/liquid-vrstva.css` (Wave 3 C); static menu markup in `preview/screens/02-nabidka.html`; grouping in `preview/moduly/50-system.js` | `vzhled`, `hit`, `role`, `apple-hit-role-regression`, `prominence`, `ux-states` (`docs/23:232-234`) |
| 3 | Shared KPI card, chip, sparkline, field and table anatomy | `preview/knihovna.css` and `preview/soucastky.js` (Wave 3 A); `preview/tabulka.css` and `preview/grafy.css` (Wave 3 B) | `vstupy`, `control-states`, `grafy`, `layer`, `material`, `d61`, `liquid-zapnuti`, `undo` (`docs/23:232-234`) |
| 4 | **First screen wave:** Overview, Capture, Inbox, Search, Library | `preview/screens/36-prehled.html` with `preview/moduly/08-prehled.js`, `10-zapis`, `11-hromadka`, `12-hledani`, `51-knihovna` (Wave 4 D) | Per screen `shoda.js <screen>` zero differences; per group `projdi`, `prazdno`, `ui02-ack`, `ui02-vazby`, `pretek`, `mezery`, `kompozice`, `stul`, `ux-states` (`docs/23:261-263`) |
| 5 | Work and People: data grid plus right rail tree, breakdown chart | Wave 4 E files: `04-zakazky`, `05-zakazka`, `06-nova-zakazka`, `17-klienti`, `18-klient`, `45-pipeline`, `37-kalendar`, `46-klient`, `48-dokumenty` | Same group gate set, plus `ui02-vazby` and `ui02-ack` for job and client flows |
| 6 | Money: KPI row and two charts for Cash, Runway, Cashflow, Report | Wave 4 F files: `09-kasa`, `14-kasa-rok`, `23-vyhled`, `44-cashflow`, `30-report`, `28-scenarios` | Same group gate set; verify chart text alternative and numeric alignment with `grafy` and `vzhled` |
| 7 | Growth, Operations, Settings and frame; weekly `49-ridic`, not a second Home | Wave 4 G files: `26-radar`, `50-seo` (outside gallery), `32-github`, `49-ridic`, `13-nastaveni`, `22-data`, `21-uvod`, `34-prihlaseni`; phone collapse rechecked in Wave 3 C files | Same group gate set; `50-seo` stays out of the gallery with no exception (`preview/build.py:236-246`) |
| 8 | Verification and hand-off, integrator only | No new source owner | Full 95-gate manifest twice on one build, no `*_ZNOVU`, no hand-rewritten ratchet; Chromium and WebKit at 402/768/1440, both skins (`docs/23:281-290`) |

Operating rules that protect the gates: one writer per shared path; `50-system.js`
and `70-terminy.js` remain declared shared-module traps whose owners measure
both surfaces (`docs/23:252-254`); build and gate run under one `flock` with
isolated `PAPAYAI_OUT`, `ETALON_OUT`, `SKEU_OUT` and `PRETEK_OUT`; read exit codes
directly, never through a pipe; stop a node after one targeted repair and record
the blocker (`docs/23:292-310`). An agent that needs a foreign file writes a
request with a `file:line` pointer, not an edit (`docs/22-agenti.md:25-33`).

## 7. If the owner reverses D67 and allows a React runtime

This would require a new numbered decision superseding D67, not an edit to D67
(the last `D` number wins; worktree `AGENTS.md` precedence rule). D66 would
almost certainly remain the content model. Consequences:

- The blueprint in this document becomes a specification for real components
  rather than a port into fragments. MUI Dashboard could then be adopted as
  code: React 18.2 and `@mui/material` 5.18 are already in
  `package.json:24-36`, so the React runtime itself is not new.
- `@mui/x-data-grid` is **not** in `package.json:24-36`. The free template's
  `CustomizedDataGrid` needs it, so a true code adoption must either add that
  package or substitute a table. Report 62 calls the community edition free
  (`62:88`), while report 17 leaves MUI X licence-unverified
  (`17-accessibility-kits.md:68`); verify the licence before any paste.
- shadcn becomes a genuine code option because it is copy-paste and MIT
  (`62-shadcn-mui-templates.md:32`, `:43-56`), but its Base UI or Radix
  transitive dependencies still need an audit (`16-component-kits.md:56`).
- The gates must be re-coupled or dual-targeted. Five were rewritten from React
  to legacy DOM at unchanged thresholds (`docs/25-gate-coupling-audit.md:23-29`);
  a second renderer brings back the single-measurable-interface problem and the
  50 ms `!important` drawer guard that D67 removed
  (`docs/rebuild/decisions.md:92-96`). That cost, not the licence, is the main
  reason not to reverse.
- The three exclusions do not change. Untitled UI stays PRO at 349 USD, Framer
  stays marketing-only and Single-Use, and Kibo stays a parts bin. None becomes
  a single ready-made dashboard template by allowing React.

## 8. Sources

Scraped reports, all 17 November 2026, basic GET only, fetched pages treated as
untrusted data:

- `61-untitled-templates.md`: https://untitledui.com/react/docs/introduction ,
  https://www.untitledui.com/react/components/dashboards/dashboard-01 ,
  https://www.untitledui.com/faqs , https://untitledui.com/buy/react ,
  https://www.untitledui.com/license
- `62-shadcn-mui-templates.md`: https://mui.com/material-ui/getting-started/templates/ ,
  https://mui.com/material-ui/getting-started/templates/dashboard/ ,
  https://raw.githubusercontent.com/mui/material-ui/v9.5.0/LICENSE ,
  https://ui.shadcn.com/blocks ,
  https://raw.githubusercontent.com/shadcn-ui/ui/main/LICENSE.md
- `63-framer-kibo-templates.md`: https://www.framer.com/marketplace/dashboards/ ,
  https://www.framer.com/marketplace/templates/alphaos/ ,
  https://www.framer.com/legal/community-terms , https://www.kibo-ui.com ,
  https://raw.githubusercontent.com/shadcnblocks/kibo/main/README.md ,
  https://api.github.com/repos/shadcnblocks/kibo
- `16-component-kits.md`, `17-accessibility-kits.md`, `17b-motion-charts.md`:
  component anatomy, accessibility contracts and the chart and motion boundary
  used in sections 3 and 5.

Repo sources: `docs/rebuild/decisions.md:48-142`, `docs/23-apple-hig-production-plan.md`,
`docs/24-component-sourcing.md`, `docs/25-gate-coupling-audit.md`,
`docs/27-current-state.md`, `preview/build.py:144-246`,
`preview/moduly/50-system.js:397-415`, `preview/etalon.css:206-212`, `:340-369`,
and `package.json:24-40`.
