# Repository Guidelines

Working rules for an AI coding assistant in this repository. Every claim carries a `file:line` citation. Where a
document contradicts the code, the code wins and the stale figure is named.

## Project Overview

Papayai is a personal work tool for one freelancer: jobs, runway, cash, clients, notes, promises and deadlines in one dashboard.

- A static PWA whose operating data lives only in Supabase; offline there is just an app shell. Real Supabase Auth, no
  demo identity (`README.md:3-5`). Not a product for sale, not a team, not accounting (`README.md:12-15`).
- No time tracking and no hourly rate, deliberately, removed as irreversible data migrations (`preview/data.js:52`,
  `preview/data.js:55`). The seed database is empty on purpose: real data is the owner's, not invented
  (`preview/data.js:26`).
- The shipping product is the static PWA built from `preview/`; the native iOS branch is groundwork, not a
  replacement. Two surfaces ship from one source set: `/` is the live app, `/nahled` a gallery of 41 screens plus 2
  pull-up surfaces (`README.md:55-56`).

## Architecture & Data Flow

`python3 preview/build.py` assembles sources into single self-contained files that also work opened straight from disk
(`preview/build.py:2-9`, entry at `preview/build.py:2202`):

| Output | Written by | Content |
| --- | --- | --- |
| `<out>/index.html` | `sestav_appku()` (`preview/build.py:2207-2208`) | all CSS, SVG defs, every view, every surface template, the shell, one inline script |
| `<out>/nahled/index.html` | `sestav_galerii()` (`preview/build.py:2213-2215`) | static gallery, no data, no app script |
| `<root>/sw.js` | `sestav_obsluhu()` (`preview/build.py:2211`) | `preview/sw.js` with the cache stamp substituted |

The service worker is written only for a root build (`preview/build.py:2209-2210`), its stamp is
`sha256(built app)[:12]` and never hand-written (`preview/build.py:2071`), and the destination is the repo root unless
`PAPAYAI_OUT` redirects it (`preview/build.py:2179`).

**CSS order is fixed by the build.** First block concatenates `VRSTVY` (`preview/build.py:2154`): `etalon.css,
knihovna.css, tabulka.css, povel.css, grafy.css, kokonut.css`. The second (`preview/build.py:1608-1629`):
`design-system.css`, per-screen styles scraped from fragments, `surface.css`, `neu.css`, `liquid-vrstva.css`,
`console.css`, `chart-design.css`, `crm-console.css`, `seo-public.css`, `premium.css`, `apple-liquid.css`, `apple-pages.css`, and `apple-components.css` last. The final layers set the Apple visual system, route compositions, and shared component states. `print.css` ships in a
`media="print"` block. CSS and JS are comment-stripped (`preview/build.py:1280`, `:1602`) and the script is
`node --check`ed (`preview/build.py:1249`). **JS order is binding** (`preview/build.py:1473-1477`): Lenis, Motion,
`esc.js` first among app files, `seo-public*.js`, `data.js`, `gh.js`, `ucet.js`, `sklad.js`, `sync.js`, the tooling
files, `soucastky.js`, `kokonut.js`, floating-ui, the drawing layer, the inline message catalogue, **all of
`preview/moduly/*.js` sorted** (`preview/build.py:1593`), then `app.js` last as the frame that starts everything.

**Data layer.** `preview/data.js` is a contract with no network capability; `sklad.js` holds the network half
(`preview/data.js:13`, `preview/sklad.js:4-6`). Schema version `var VERZE = 19` (`preview/data.js:88`), bumped together
with a `MIGRACE` step (`preview/data.js:79-80`, applied by `migruj()` at `preview/data.js:1446-1449`); keep the literal
shape, a gate parses it by regex (`preview/apple-gate-journey.cjs:116`). Documents saying 11 (`docs/16-backlog.md:184`)
or 17 (`docs/rebuild/ios-readiness.md:21`) are stale. Reads: one in-memory `db` (`preview/data.js:605`) filled by
`pripoj()` (`preview/data.js:1465`), screens reading `D.db` synchronously. Writes: one path, `zmen()`
(`preview/data.js:1509`, rationale `preview/data.js:1534-1535`), which diffs into `db._fronta` in the order given by
`KOLEKCE_NAHORU` (`preview/data.js:1581`, a client must reach the server before its job). Only `preview/sklad.js` reads
and clears the queue (`preview/data.js:6458-6460`). `supabase/migrations/` holds **53** SQL files, not the 39 of
`docs/16-backlog.md:186`.

**Navigation and the view registry.** No router, no URL: `jdi(jmeno, id, zpet)` (`preview/app.js:1119`) is the single
entry point, `zpet()` (`preview/app.js:1311`) pops the history array, `DOMOV = 'prehled'` (`preview/app.js:108`). DOM
views are collected from the built markup by `data-view` (`preview/app.js:118`, emitted at `preview/build.py:1431`),
behaviour objects live on `window.Etalon.obrazovky`, and `vykresli(jmeno)` (`preview/app.js:1244`) joins the two. Views
come from `OBRAZOVKY` (`preview/build.py:144`), surfaces from `PLACHTY` (`preview/build.py:368`) into
`<template data-plocha="...">`.

**Module registration.** `moduly_soubory()` (`preview/build.py:842`) is the only code that reads `preview/moduly/*.js`;
it sorts the glob (`preview/build.py:853`) and skips file manager copies such as `75-report 2.js`
(`preview/build.py:820`). A module opens the usual three lines and registers `O.<viewId> = { sestav, kresli, tik }`
(`preview/moduly/08-prehled.js:5-12`, `:288-317`); surfaces register on `window.Etalon.plochy`. Adding a module touches
four places: `MODULY` (`preview/data.js:2165`, order there is menu order), the fragment
`preview/screens/NN-<name>.html`, a static `<button class="mod" data-go="...">` in `preview/screens/02-nabidka.html`
(missing it fails the build, `preview/build.py:651-654`), and the view id in `MENU_SKUPINY`
(`preview/moduly/50-system.js:395-414`), which nothing cross-checks.

## Key Directories

| Directory | One line |
| --- | --- |
| `preview/` | every source of the app: build script, CSS layers, JS, 28 modules, 42 screen fragments |
| `preview/screens/` | static HTML fragments, each `.phone > .screen > .stage`, no scripts |
| `preview/moduly/` | one file per screen, `NN-<czech-word>.js`, the numeric prefix is load order |
| `prime/` | the gate manifest and the runners that glue test directories into gates |
| `supabase/` | migrations, edge functions, contract tests over real PostgreSQL via PGlite |
| `tym/`, `seo/`, `lihunt/`, `hunter/`, `zpravy/`, `pomocnik/` | collectors and helpers; each has a README that is its entry contract |
| `ios/` | wrapper that only hands the built `index.html` to a `WKWebView` (`ios/Papayai/README.md:1-5`) |
| `docs/`, `tasks/` | dated design documents, the ledger `todo.md`, the ordered plans; precedence rule below |
| `graphify-out/` | generated knowledge graph; never hand-edited, never committed as truth |

## Development Commands

```bash
python3 preview/build.py                  # assemble app + gallery + sw.js into the repo root
PAPAYAI_OUT=/tmp/my-build python3 preview/build.py   # isolated: no sw.js, no root diff

node prime/brany.js --list                # inventory of all 95 gates, nothing runs
node prime/brany.js --preflight           # do the selected gate files exist, nothing runs
node prime/brany.js check                 # one gate
node prime/brany.js build fikce projdi    # a subset, cheapest first
node prime/brany.js                       # the full manifest: over two hours

npm test                                  # exactly one gate: node preview/vzhled-test.js
echo $?                                   # read the exit code here, never through a pipe
```

`npm test` (`package.json:9-11`) needs a prior build, `npm install` and `npx playwright install chromium`; it is one gate, not a suite, and it does not run the build.

**Batching.** One manifest run exceeds 250 s per command, so run keys in small groups and record after each batch
(`docs/23-apple-hig-production-plan.md`). Measured singles: `stul` 343.9 s, `kompozice` 261 s, full `pretek` 557 s.
Never run two gates at once; they are not deterministic. The old source `tasks/cil-apple.md` was removed from HEAD by
`7d60348`.

**Isolated output.** When another agent is measuring, redirect both the build and the gate output: `PAPAYAI_OUT` for the
artifact (`preview/build.py:2179`) and `ETALON_OUT` (default `/tmp/etalon-dev`, `preview/check.js:122`), `SKEU_OUT`
(`preview/skeu-test.js:14`), `PRETEK_OUT` (`preview/pretek.js:144`). Redirecting only `PAPAYAI_OUT` is not enough, and
the gate then measures somebody else's run (`tasks/todo.md:4915-4923`).

## Code Conventions & Common Patterns

- **Comments are Czech and carry why plus a measured number.** In a file that otherwise carries Czech, a comment with
  no diacritic is a finding (`.claude/agents/revizor.md:48-54`). **Match the file you are editing**: the older body uses
  full diacritics, the newest modules are ASCII Czech (`preview/moduly/65-kalendar.js`, `preview/moduly/99-provoz.js`);
  never normalise one to the other. Machine-consumed strings are Czech without diacritics by contract
  (`hunter/psani.js:52`).
- **UI language is English**, code and comments Czech. The build emits `<html lang="en">` (`preview/build.py:1633`);
  see `docs/21-slovnik.md:3-5`.
- **Skin rules** must begin `body:is(.skin-den,.skin-noc)`: specificity (0,1,1), enough to beat the app block of
  `surface.css` yet below it (`preview/neu.css:87`, `:199-201`). Occurrences: `etalon.css` 236, `knihovna.css` 185.
  **Never write a doubled skin class** such as `body.skin-den.skin-den`: it cannot match, yet `matches()` returns true,
  so the failure stays green (`preview/neu.css:70-88`, `preview/app.js:2314-2318`).
- **Spacing ladder**: six values, each a multiple of `--u: 8px`, namely `--s1` 8, `--s2` 16, `--s3` 24, `--s4` 40,
  `--s5` 48, `--s6` 72 (`preview/etalon.css:206-212`). Halves are rejected and off-ladder values are remapped, not
  added (`docs/rebuild/decisions.md:431-433`, D20). Shadows are always tokens, never raw point values
  (`.agents/skills/apple-hig/SKILL.md:338`).
- **Identifiers stay Czech** (`jdi`, `zpet`, `vykresli`, `rekni`, `kontrastPodGlyfy`); the renaming cost is nineteen
  modules (`preview/data.js:2239-2241`). camelCase for functions, ALL_CAPS for constants, stable one-letter namespaces
  `D` data, `O` screens, `P` motion, `Z` sound.
- **One agent owns one file per wave.** A change needed in somebody else's file goes into the report as a request, not
  applied (`docs/22-agenti.md:25-33`). Shared modules are a declared trap: `50-system.js` draws both Settings and
  Data/backup, so its owner measures both screens (`docs/22-agenti.md:35-38`). Agents do not commit; the integrator
  does (`docs/22-agenti.md:85-87`).
- **Commit authorship.** Before the first commit of every session run `git config user.name "Dawe583"` and
  `git config user.email "62934141+Dawe583@users.noreply.github.com"`. Never invent an address of the form
  `something@users.noreply.github.com`; such addresses belong to real GitHub users and the commit is attributed to a
  stranger.
- **Text.** No U+2010 to U+2015 and no U+2212 anywhere, including the HTML entities that smuggle the same glyphs;
  `build.py` hard-fails on them in both outputs (`preview/build.py:2271-2291`).

### Never

- **Write business data to disk.** Only four keys may survive: `['skin', 'plochy', 'liquid', 'uvidel']` under
  `etalon-data-zarizeni` (`preview/data.js:630`, rule at `preview/data.js:619-621`); migration backups stay in window
  memory (`POLICE`, `preview/data.js:648-651`); and the historical `etalon-data` / `etalon` archives are never read,
  migrated, overwritten or deleted at startup (`preview/data.js:610-613`, SEC07). Business data goes through `zmen()`
  into Supabase and nowhere else.
- **Edit `/index.html`, `/nahled/index.html` or `/sw.js` by hand.** They are build output; the sources are in
  `preview/` and `python3 preview/build.py` writes them.
- **Edit `prime/brany.js` to loosen a rule, or weaken a gate to clear a finding.** A finding that cannot be reconciled
  becomes a declared exception with a written reason, never a twisted screen (`docs/22-agenti.md:89-93`, pattern in
  `preview/check.js` `VYJIMKY`).
- **Raise a rohatka baseline by hand.** Only `MEZERY_ZNOVU`, `KOMPOZICE_ZNOVU`, `PRETEK_ZNOVU`, `PROMINENCE_ZNOVU`
  re-measure, and only as a documented end-of-wave act (`tasks/cil-apple.md:122-124`, `prime/brany.js:256`). Fix the
  code, not the baseline.
- **Run a bare `python3 preview/build.py` while another agent is measuring**, or run two gates at once. Build and gate
  go under one lock together (`docs/22-agenti.md:40-51`).

## Important Files

| File | Role |
| --- | --- |
| `README.md` | current state of the app; its doc index is incomplete |
| `preview/build.py` (2 337 lines) | the build, and itself a gate: menu drift, dash ban, invented-data scan, `node --check` |
| `preview/data.js` (6 466 lines) | data contract, `VERZE = 19` at `preview/data.js:88`, `MODULY` at `preview/data.js:2165` |
| `preview/app.js` (3 628 lines) | navigation frame; modules paint, the frame routes |
| `preview/etalon.css` (8 991 lines) | base layer and the spacing ladder |
| `manifest.webmanifest` | hand-written, committed, not generated; five icons |
| `prime/brany.js` (423 lines) | the gate manifest, `BRANY` at `prime/brany.js:67-215` |
| `tasks/todo.md` | the ledger; 83 items with stable IDs (`tasks/todo.md:7`) |
| `docs/rebuild/decisions.md` | newest decision is D67; D65 was retired as the visual source |
| `docs/16-backlog.md`, `docs/23-apple-hig-production-plan.md` | work order and the current finish line |

**Precedence, weakest to strongest**: dated historical section < dated historical document < top section of
`docs/16-backlog.md` (`docs/16-backlog.md:5`) < `README.md` < newest decision in `docs/rebuild/decisions.md` < measured
code. Read the last `D` number in that file; D67 is the active visual decision and D60 is superseded history. Reopening a
decided item means a new number. The Apple HIG visual reference is `docs/design/apple-liquid-glass.md`, revised after D67;
`docs/24-component-sourcing.md` records which external component contracts were used and which licences forbid pasting
code.

## Runtime/Tooling Preferences

- **Node**: no `engines` is declared; the dependency requires `>=20` (`package-lock.json:27`) and CI uses Node 24
  (`.github/workflows/web.yml:20`). Use the Node 24 you have; install nothing globally.
- **npm and the lockfile**: `package-lock.json` is a real v3 lockfile, so CI uses `npm ci`
  (`.github/workflows/web.yml:25`). No yarn, pnpm or bun lockfile at the root. The measured manifest has React 18.2,
  MUI 5.18, apexcharts, esbuild and playwright (`package.json`), with `devDependencies` present. The older claim that
  playwright is the only dependency is stale. D67 does not add new runtime packages for the redesign.
- **Playwright** drives every browser gate; the runner resolves `PLAYWRIGHT_PATH` itself (`prime/brany.js:275-285`) and
  Chromium comes from `npx playwright install chromium`.
- **No linter, no formatter, no type checker, no Python tooling** anywhere in the tree (no eslint, biome, oxlint,
  prettier, editorconfig, tsconfig, pyproject, ruff, mypy). What replaces them: the gate manifest, `build.py`'s own
  checks, and the rule that comments carry why plus a measured number. Adding a gate is adding a row to `BRANY`;
  loosening one is forbidden.
- **graphify** is the knowledge graph at `graphify-out/`, built by the PyPI package (`pip install graphifyy`) with its
  skill vendored at `.agents/skills/graphify/`. Hooks in `.claude/settings.json:2-48` call `.claude/graphify.sh`, which
  exits zero silently when graphify is absent. Working cycle, all four steps:
  1. `graphify reflect --if-stale`, then read `graphify-out/reflections/LESSONS.md`.
  2. `graphify query "<question>"` first when `graphify-out/graph.json` exists; `graphify path "A" "B"` for
     relationships; `graphify explain "<concept>"` for one concept; `graphify-out/wiki/index.md` for broad navigation;
     `graphify-out/GRAPH_REPORT.md` only for broad architecture review.
  3. `graphify save-result --question "..." --answer "..." --nodes "..." --outcome useful` after a finding worth
     keeping (`useful`, `dead_end` or `corrected`).
  4. `graphify update .` after a code change; for documentation changes check whether a semantic pass is needed.

  The graph is a map, never evidence: it returns node names, relationships and `file:line`, so it saves searching, not reading. On a full rebuild also run `graphify-out/most.py`, which stitches the code and document layers and needs `--zapsat` to act. The trailing section of this file starting at "graphify" is written by `graphify install`, will be overwritten, and must not be hand-edited.

## Testing & QA

There is no unit test framework and no coverage tooling; coverage is a scenario ledger, not a percentage
(`tasks/todo.md:1445-1447`). The dependency list is larger than the old prose claims; see the runtime section.

**95 gates**, measured with `grep -c "^  { klic:" prime/brany.js`, never from prose. The older family distribution
below was not re-measured and is historical: 57 under `preview/`, 14 under `supabase/`, 7 under `seo/`, 5 under
`hunter/`, 3 under `prime/`, 2 under `ios/`, one each under `tym/`, `lihunt/`, `pomocnik/` and the retired Deno opener.
21 of the `preview/` scripts require Playwright directly; 6 more are the Apple component gates sharing
`preview/apple-gate-journey.cjs`. Stale figures you will meet: 92 in older prose, 89 in `docs/20-upgrade.md:56`,
67 in `docs/16-backlog.md:185`, 70 in `tasks/todo.md:413`. The manifest holds 95.

**What counts as done**: `node prime/brany.js` returns zero **twice in a row on the same build**, with no `*_ZNOVU` and
no hand-rewritten rohatka. The old source `tasks/cil-apple.md` was removed from HEAD; the rule is recorded here and in
`docs/23-apple-hig-production-plan.md`.

- **Ratchet**: a rohatka is the recorded current value a gate treats as a ceiling, and limits are only ever tightened
  (`docs/rebuild/decisions.md:57-61`, D9 "Brány se přidávají, ne povoluji").
- **A gate is never weakened to clear a finding.** The recorded failure modes are a stale `co` string and a file missing
  from the manifest, so the full run never sees the defect (`docs/rebuild/decisions.md:311-313`, `:962-963`).
- **The runner stops at the first non-zero** and exits with that code (`prime/brany.js:397-405`). Read the exit code
  directly, never through a pipe; each gate's full output sits in its own file under the temp dir named in the first
  line (`prime/brany.js:355`, `:378-379`). A table cell is only the last non-empty stdout line.

**Fixtures are structural and never persisted.** `preview/projdi.js` builds its database at run time with `vyrobData()`
(`preview/projdi.js:250`) and injects it through the app's own import, so the real startup path is exercised; a text
field may hold only the word that names the field, numbers are zero or the single `CASTKA = 10000`
(`preview/projdi.js:278-280`), dates are computed from today. `preview/check.js` has no fixture at all: it measures the
built gallery as it is, and its `VYJIMKY` entries must justify themselves (`preview/check.js:131-145`). The builder is
itself regression-tested by `preview/fixture-regression-test.cjs:10-12`, so there is one builder, not two.

**Ledger correction, 9 October 2026** (`tasks/todo.md:4955-4971`): on build `8e5ca29`, `prazdno` and `vzhled` were
green. The older 3 October table below is historical.

| Gate | Historical finding | Current note |
| --- | --- | --- |
| `prazdno` | night-skin findings "Connect GitHub" 4,23:1 and "Open Settings" 4,45:1, bar at `preview/prazdno.cjs:268` | corrected in the ledger |
| `vzhled` | dock labels under the bar and non-deterministic across five runs; quote labels, never four numbers | red on the D67 branch on a measured light-skin contrast defect; the 4,5:1 bar was not lowered, see `docs/25-gate-coupling-audit.md` |
| `dat-cas`, `li-worker-contract`, `li-backend-discovery`, `li-backend-secrets` | fail without `@electric-sql/pglite` | four gates, not three; green when the module is installed under `${TMPDIR}/papayai-li-db-test` |

Four SQL gates need `@electric-sql/pglite`, deliberately not a repo dependency; the runner looks for it in the local
`node_modules` or in `${TMPDIR}/papayai-li-db-test` (`prime/brany.js:128-136`, `:268-288`) and refuses to skip silently.
`--preflight` still prints "tyto tri" although four gates declare the dependency (`prime/brany.js:355`). Adding it to
`package.json` is an owner decision, still open (`tasks/todo.md:5067-5070`).

**GitHub Actions.** Four workflows are tracked: `lihunt.yml`, `seo.yml`, `tym.yml`, `obal.yml`.
`.github/workflows/web.yml` exists but is deliberately uncommitted, because it runs `npm test`, whose gate is red
(`tasks/todo.md:4925-4931`). No workflow runs `prime/brany.js`, and deployment to Vercel is a manual push from a machine
holding `VERCEL_TOKEN`; the Vercel build itself does nothing (`vercel.json:4-6`).

**Traps.** `preview/sklad.js:11-13` still claims IndexedDB is a full local copy; that header is stale,
`preview/data.js:610-613` is current. A wrong number in `tasks/todo.md` is corrected in place under the `OPRAVA LEDGERU`
marker, never deleted (`tasks/todo.md:4865-4866`).
