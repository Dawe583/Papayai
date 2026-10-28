# Upstream reference: pinned Vision UI source

This directory makes the pinned Vision UI Dashboard React source renderable locally, so every
Papayai route can be compared against the template it was adapted from.

- Source: https://github.com/creativetimofficial/vision-ui-dashboard-react
- Commit: `78762699ec3de2882dda9ee9ea3bec164fc94f88` (D62/D63)
- `fetch.mjs` downloads the five reference pages and everything they import that is not already
  vendored under `preview/ui/vendor/vision-ui/src`, and writes `.cache/manifest.json`.
- `render.mjs` bundles each page into one self-contained HTML under
  `/tmp/papayai-upstream-reference/` and checks it in a headless browser.

Run in this order, from the repository root:

```
node preview/ui/upstream-reference/fetch.mjs
node preview/ui/upstream-reference/render.mjs
```

Both scripts exit non-zero on a missing file, an empty download, a missing marker, a page error or
a request to an outside server. `render.mjs` exits 2 and starts no browser when the 1 minute load
average stays above 8 after one 60 second wait.

## What the manifest holds

107 upstream paths, of which 94 were downloaded (68 modules and 26 images, 1 589 079 bytes) and 13
were already vendored. Each record carries the upstream path, sha256, byte size and status
`fetched` or `already-vendored`. Vendored records also carry the local sha256 and
`matchesUpstream`, so a local edit cannot hide: only one file diverges, see Limits.

Anchor paths below are relative to `preview/ui/upstream-reference/.cache/src/` and keep the
upstream `src/` prefix. `none` means no upstream file was used as the composition source for that
route. Primitive lists come from each route module's own imports, not from memory.

## Route mapping

Mapping records the reference composition for a route's shape: the upstream page or component that
was fetched here and that the route's screen follows. It is a design record, not a claim about
line-by-line code sharing.

| Papayai route id | upstream page or component composition | anchor |
| --- | --- | --- |
| `uvod` | no upstream page; adaptation built from VuiBox and VuiTypography | none |
| `prehled` | dashboard page: MiniStatisticsCard row, WelcomeMark greeting, two chart cards, Projects and Orders cards | src/layouts/dashboard/index.js:74, :110, :126, :281, :284 |
| `nabidka` | no upstream page; adaptation built from VuiBox, VuiTypography and MUI Button | none |
| `zakazky` | tables page: two data tables, columns and rows rendered by the shared table | src/layouts/tables/index.js:48, :65, :72; src/examples/Tables/Table/index.js:48, :84 |
| `zakazka` | component composition: ProfileInfoCard key and value detail card, as used on the profile page | src/examples/Cards/InfoCards/ProfileInfoCard/index.js:34, :55; src/layouts/profile/index.js:100 |
| `nova` | component composition: BillingInformation labeled rows (Bill) stacked in a card | src/layouts/billing/components/BillingInformation/index.js:34, :39 |
| `vyhled` | dashboard page: Sales Overview chart card and the SatisfactionRate ring card | src/layouts/dashboard/index.js:126, :137; src/layouts/dashboard/components/SatisfactionRate/index.js:19 |
| `kasa` | billing page: Invoices list, Credit Balance card, Transactions list | src/layouts/billing/index.js:52, :60, :70; src/layouts/billing/components/Invoices/index.js:35 |
| `zapis` | component composition: sign-in field stack, GradientBorder wrapper with VuiInput and VuiButton | src/layouts/authentication/sign-in/index.js:74, :115; src/examples/GradientBorder/index.js:24 |
| `hromadka` | component composition: table row rendering with per-row cells | src/examples/Tables/Table/index.js:84; src/layouts/tables/index.js:65 |
| `hledani` | component composition: dashboard navbar search field | src/examples/Navbars/DashboardNavbar/index.js:155 |
| `klienti` | tables page: authors table with avatar and multi-line text columns | src/layouts/tables/index.js:48; src/layouts/tables/data/authorsTableData.js:66 |
| `klient` | profile page: header with avatar and tabs, then the ProfileInfoCard | src/layouts/profile/index.js:51, :100; src/layouts/profile/components/Header/index.js:130, :139 |
| `nabidky` | component composition: Invoices list of dated rows with id and amount | src/layouts/billing/components/Invoices/index.js:35, :43 |
| `sliby` | tables page: row composition; the Projects table puts a VuiProgress cell inside a row | src/layouts/tables/index.js:72; src/layouts/tables/data/projectsTableData.js:49, :62 |
| `terminy` | tables page: row composition with columns defined in layouts/tables/data | src/layouts/tables/index.js:48, :65; src/examples/Tables/Table/index.js:84 |
| `kalendar` | no upstream page; adaptation built from VuiBox, VuiButton and VuiTypography | none |
| `seo` | no upstream page; adaptation built from MUI components only (module imports no vendored primitive) | none |
| `radar` | no upstream page; adaptation built from MUI components only (module imports no vendored primitive) | none |
| `outreach` | no upstream page; adaptation built from MUI components only (module imports no vendored primitive) | none |
| `automation-leads` | tables page: read-only table rows | src/layouts/tables/index.js:65; src/examples/Tables/Table/index.js:84 |
| `automation-sends` | tables page: read-only table rows | src/layouts/tables/index.js:65; src/examples/Tables/Table/index.js:84 |
| `automation-accounts` | tables page: read-only table rows | src/layouts/tables/index.js:65; src/examples/Tables/Table/index.js:84 |
| `automation-replies` | tables page: read-only table rows | src/layouts/tables/index.js:65; src/examples/Tables/Table/index.js:84 |
| `automation` | component composition: PlatformSettings switch list, read as policy evidence | src/layouts/profile/components/PlatformSettings/index.js:42, :57 |
| `board` | no upstream page; adaptation built from VuiBox and VuiTypography | none |
| `report` | dashboard page: Sales Overview chart card, plus tables page rows for the dated detail | src/layouts/dashboard/index.js:126; src/layouts/tables/index.js:65 |
| `ukony` | tables page: row composition with per-row actions | src/examples/Tables/Table/index.js:84; src/layouts/tables/index.js:65 |
| `github` | dashboard component: Orders overview activity timeline | src/layouts/dashboard/components/OrderOverview/index.js:41, :46 |
| `pripojeni` | no upstream page; adaptation built from VuiBox and VuiTypography plus MUI controls | none |
| `prihlaseni` | sign-in page: CoverLayout, email field, remember-me switch, submit button, sign-up link | src/layouts/authentication/sign-in/index.js:49, :74, :103, :115; src/layouts/authentication/components/CoverLayout/index.js:39 |
| `data` | no upstream page; adaptation built from VuiBox and VuiTypography plus MUI controls | none |
| `nastaveni` | profile page settings card (switches) plus BillingInformation labeled rows | src/layouts/profile/components/PlatformSettings/index.js:42, :57; src/layouts/billing/components/BillingInformation/index.js:39 |
| `soukromi` | no upstream page; adaptation built from VuiTypography prose and VuiButton | none |
| `cashflow` | billing page: Credit Balance card and Transactions list | src/layouts/billing/components/CreditBalance/index.js:51; src/layouts/billing/components/Transactions/index.js:31 |
| `pipeline` | no upstream page; adaptation built from VuiBox and VuiTypography | none |
| `klient-plus` | profile page: header with avatar and tabs, then the ProfileInfoCard | src/layouts/profile/index.js:51, :100; src/layouts/profile/components/Header/index.js:130 |
| `provoz` | tables page: row composition, with the billing card shape for the money panel | src/layouts/tables/index.js:65; src/layouts/billing/index.js:67 |
| `dokumenty` | tables page: row composition for archive and order lists | src/layouts/tables/index.js:65; src/examples/Tables/Table/index.js:84 |
| `ridic` | dashboard page: MiniStatisticsCard row | src/layouts/dashboard/index.js:74; src/examples/Cards/StatisticsCards/MiniStatisticsCard/index.js:32 |

Routes with no upstream page: 11 of 40 (`uvod`, `nabidka`, `kalendar`, `seo`, `radar`, `outreach`,
`board`, `pripojeni`, `data`, `soukromi`, `pipeline`).

## Upstream assets the reference pages need

Images, 26 files under `src/assets/images`, all downloaded by `fetch.mjs` because the vendored tree
holds only `body-background.png`:

- avatars and profile photos: `avatar1.png` to `avatar6.png`, `avatar-simmmple.png`,
  `profile-1.png` to `profile-3.png`, `team-2.jpg`, `welcome-profile.png`
- page decorations: `signInImage.png`, `billing-background-card.png`,
  `billing-background-balance.png`, `cardimgfree.png`
- shapes: `shapes/car-profile.svg`, `shapes/graph-billing.svg`, `shapes/green-lightning.svg`,
  `shapes/white-lightning.svg`
- company logos: `small-logos/logo-invision.svg`, `logo-jira.svg`, `logo-slack.svg`,
  `logo-spotify.svg`, `logo-webdev.svg`, `logo-xd.svg`

How they are embedded: every image comes through esbuild's `dataurl` loader, so the HTML carries the
bytes inline and no page requests a file or a server. `body-background.png` is the one image that
comes from the vendored tree, through the theme globals, and it also arrives as a data URL; checked
in the rendered dashboard where `document.body` has `background-image: url("data:image/png...")`.

Fonts:

- The upstream `src/assets/theme/base/typography.css` at this commit imports Plus Jakarta Display
  from `https://cdn.jsdelivr.net/npm/@xz/fonts@1/serve/plus-jakarta-display.min.css`. That is a
  runtime network request, so it is never used. The vendored copy of that file is empty
  (`preview/ui/vendor/vision-ui/src/assets/theme/base/typography.css`, 0 bytes), which is exactly
  why the alias resolution prefers the vendored tree over the cache.
- Instead the bundle imports `@fontsource-variable/plus-jakarta-sans/wght.css` and rewrites the
  family from `Plus Jakarta Sans Variable` to `Plus Jakarta Display`, the same rename
  `preview/ui/build.mjs` does. The theme's `fontFamily` therefore finds a local font with no CDN.

## What rendered

Five pages, one browser instance, viewport 1440 x 1200, zero page errors, zero console errors and
zero network requests outside `file:` and `data:`:

| page | html | bytes | marker |
| --- | --- | --- | --- |
| dashboard | `/tmp/papayai-upstream-reference/dashboard.html` | 3 279 893 | `Sales Overview` |
| tables | `/tmp/papayai-upstream-reference/tables.html` | 2 564 848 | `Authors table` |
| billing | `/tmp/papayai-upstream-reference/billing.html` | 1 991 011 | `Payment Method` |
| profile | `/tmp/papayai-upstream-reference/profile.html` | 4 693 416 | `platform settings` |
| sign-in | `/tmp/papayai-upstream-reference/sign-in.html` | 2 423 287 | `Nice to see you!` |

## Limits

- **Icons show as words.** Upstream renders icons as `<Icon>` ligature text that needs the Google
  Material Icons font. That font is not in the repository and is not fetched, so a page shows
  `home`, `search`, `account_circle`, `settings`, `notifications`, `arrow_forward`, `more_vert`
  where an icon belongs. Measured on the rendered dashboard: 12 icon spans. Layout and spacing are
  unaffected; the glyphs are missing.
- **Only the page composition is rendered.** `src/App.js` is not fetched, so the Sidenav shell, the
  Configurator button and the router base are not part of these pages. Each page is mounted inside
  `MemoryRouter`, `VisionUIControllerProvider` and `ThemeProvider` in `render.mjs`, which reproduces
  the provider nesting of upstream `src/index.js` and `src/App.js` without the shell.
- **Two missing dependencies are shimmed.** `react-router-dom` and `uuid` are not dependencies of
  this repository, and adding them for a dev artifact is not worth it. `shims/react-router-dom.jsx`
  supplies `MemoryRouter`, `useLocation` and `Link` (a plain anchor, no navigation);
  `shims/uuid.js` supplies `v4` from `crypto.getRandomValues`. Upstream pages only need those.
- **The theme is the vendored copy, not the raw upstream copy.** `assets/theme/base/colors.js` in
  `preview/ui/vendor/vision-ui/src` is edited relative to the pinned commit: the manifest records
  `matchesUpstream: false` for it, and it is the only one of the 13 vendored files that diverges. So
  the reference pages are painted with Papayai's colour tokens rather than the template's originals.
  Everything else in the vendored tree matches the commit byte for byte.
- **Resolution uses the GitHub trees API once.** `fetch.mjs` asks for the tree of that commit so a
  missing path fails before any download. If the API refuses (rate limit), it falls back to probing
  candidate paths and records `resolution: "raw-probe"` in the manifest instead of pretending the
  result is the same.
- **No anchor beyond this directory.** `preview/ui/upstream-reference/` is a dev artifact.
  `preview/build.py` never reads it, nothing here ships in the app, and the only file outside this
  directory that was touched is the one `.gitignore` rule for the cache.
