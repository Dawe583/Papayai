# Console charts, 8 September 2026

## Changed

- `preview/chart-design.css`: replaced the prior fixed dark plot treatment
  with silver and graphite inset instrument faces, legible scales, patterned
  series, machined readouts, calendar cells and visible calendar scrolling.
- `preview/kresba.js`: implicit full plots have 320px reading height; explicit
  positive `pas` remains authoritative and primary plots request 320px. Axis pill holds
  one persistent span per part, fixing the growing repeated-month strip.
  Actual Floating UI DOM positions the shared tooltip using viewport-aware
  offset, flip and shift middleware with a stale-result sequence guard.
- `preview/moduly/60-vyhled.js`: responsive full-width forecast, straight
  monthly segments, clarified series names. Fixed weighted balance to include
  committed income, matching `data.simulace()`.
- `preview/moduly/20-penize.js` and `preview/screens/14-kasa-rok.html`: annual
  cash chart now fills its plotting area and has 300px or 320px reading height.
- `preview/gh.js`: imports exactly 365 rolling days. Incomplete GraphQL
  calendars use the explicitly named commit fallback. Partial REST imports
  retain unknown days as null, label counts as a lower bound, and reject an
  import when all selected repository requests fail.
- `preview/moduly/72-github.js` and `preview/screens/32-github.html`: calendar
  starts at the correct weekday without manufacturing leading zero days;
  each cell carries its own date and count, or an unavailable state. Actual
  recorded period, active days, strongest day, streak and a daily data table
  remain available. Older short snapshots retain their actual shorter period.
  Legacy snapshots longer than 365 days are cropped on read to their latest
  365 days, with adjusted start and total, without mutating stored history.
- `preview/screens/23-vyhled.html`: forecast heading and explicit horizon/unit.
- `preview/vendor/floating-ui/`: pinned core 1.8.0 and DOM 1.8.0 UMD bundles,
  MIT license and source documentation.

## Checks

The isolated Playwright check is `scratchpad/console-charts-check.cjs`.
It loads current source scripts and styles directly, without touching builds.
Node packages are under the bundled desktop runtime, supplied via NODE_PATH.

Measured 8 September 2026:

- 365 cells; first 2025-09-09, last 2026-09-08. First weekday Tuesday.
- 250 rapid pointer moves leave exactly 1 axis-pill span; no label growth.
- Actual Floating UI result has placement `top`; tooltip stays in viewport.
- Plot has 82 SVG descendants and 320px height.
- Desktop plot width 910px; mobile plot width 312px inside 352px host.
- Horizontal body overflow: false at both 1440px and 402px.
- Keyboard ArrowRight updates the accessible current-point readout.
- Browser page errors: 0.
- Node syntax checks pass for all five changed JavaScript source files.
- Forbidden dash scan: 0. The skill-referenced `preview/_pomlcky.py` is absent,
  so an equivalent read-only Node Unicode scan checked the owned files.
- Stubbed GitHub API: exact 365-day window, genuine all-zero calendar retained,
  missing GraphQL day switches to labelled fallback, unauthorized token rejects.

Screenshots: `/tmp/papayai-console-charts-desktop.png` and
`/tmp/papayai-console-charts-mobile.png`. These show structural renderer tests,
not business records or the final integrated application.

## Integration and remaining verification

Root must load `core-1.8.0.umd.min.js` then `dom-1.8.0.umd.min.js` before
`kresba.js` in app and gallery. Chart styles must survive the final neumorphism
and console layers. Root owns build and all integration gates; this lane has
not run a build or altered generated files. Full real-account GitHub import
requires its existing user token and has not been invoked in these tests.
Root should run the final `graphify update .`; a graph memory records the two
confirmed Runway defects and their repair.

## Integrated verification contract

`preview/elevace.js` now recognizes the exact day/night console and chart
shadow recipes, including the existing attention ring composed with the new
well. The unknown-recipe ceiling stays at 2; no arbitrary shadow exemption
was introduced. The actual supported material is tested in both skins.

`preview/neu-nasucho.js` checks 164 screen/skin/width combinations, exactly
15 desktop and mobile destinations, full viewport use, four usable mobile
quick targets, actual launcher click, exact raised/inset/key/chassis recipes,
4.5:1 text contrast at every primary-button gradient stop, hidden state,
absence of blur, keyboard focus and reduced motion of at most .01ms.
The cosmetic cover opens through its existing handler to clear inert state.

The diagnostic pass with current source console CSS passed all contracts
except the mobile launcher click, which was bypassed only in memory to find
the remaining failures. The persisted gate retains its real pointer click.
Root owns the final source fix and full rebuilt rerun. The observed launcher
hit issue occurs after pointer movement, while its unhovered center correctly
hits its face above the navigation. Root received rectangles and screenshots.

The owned GitHub block in `preview/projdi.js` independently derives the latest
365 days from the stored fixture and checks every retained count, the date
range, headline total and all 365 daily table rows. The daily table caption
is visible, avoiding the measured hidden-caption overflow while retaining
its accessible table name.

Focused overflow verification at 768px confirmed the GitHub B findings came
from closed native details: table-cell CSS remained present and Range returned
text rectangles, but the cell had a zero rectangle and checkVisibility false.
Opening details removed every B finding without changing layout styles.
The redundant raised sk-plat wrapper around the whole contribution section
was removed: its parent is already console-main. The inset calendar remains.
The same focused measurement then removed both GitHub nested-radius F findings;
the only remaining F finding belonged to the shared mobile launcher, owned by
root. No overflow-test exemptions or measurement edits were made in this lane.

Final focused chart regression: `preview/grafy-test.js` passed with actual
Playwright at `/Users/dawe/.local/lib/node_modules/playwright`. The old explicit
256px assertion is preserved: the minimum height no longer overrides a caller's
positive pas. Added separate 96px and 320px explicit-height assertions and an
implicit 144px CSS plot promoted to 320px. The test loads the real vendored
Floating UI bundles, performs 250 real mouse movements, verifies one persistent
span per pill part and one live region, and awaits the library placement result.
Existing pointer, keyboard, touch, null/zero, axis and resize regressions passed.

## Live GitHub provider read, 8 September 2026

The existing GitHub CLI authenticated identity was verified as Dawe583.
The actual `gh.js` calendar query and parser ran in isolated memory through
the CLI's authenticated transport. It returned all 365 days from 2025-09-09
through 2026-09-08: reported total 175 contributions, sum of daily counts 175.

Unauthenticated public REST returned HTTP 403 with zero of 60 hourly requests
remaining. The same public REST route was then read through the existing CLI
authentication. The actual `gh.js` commit-fallback parser read one most recently
pushed public repository: one page, complete response, 17 commits on four days
within that same window. This is one repository's commit count, not a replacement
for the all-account contribution total.

These are live provider and adapter reads, not a browser sign-in or persisted
application import. No token was read, copied or printed; no localStorage,
GitHub state or production data was written. Only these verification results
were recorded in this document.

## Final Runway geometry check

Fresh full-suite output isolated the remaining Runway failures to numeric
statistics, not chart geometry or closed details. Equal thirds left a 95.7px
amount only 78.3px on the phone and 82.9px in the desktop audit rail. Scoped
intrinsic-width flex wrapping now moves whole metrics onto another row while
preserving their numeric text and type size.

The actual built app, SHA-256
`8a3d1b3530a3d51f7cd170c59bbf8026c6af5a6619d5836416c6be16ae08b030`,
passed all 16 focused combinations: 375, 402, 1440 and 1920px, both skins,
native details closed and open. Document, stage, text and element overflow
were zero in every combination. The open-details scenario measured 39 body
elements; the closed scenario measured zero. Build hash remained unchanged.

## Bklit reference pass

Inspected the live page https://bklit.com/charts/area-chart on 8 September.
The relevant published patterns are Interactive, Gradient, Series Markers,
Dashed Tail, Pattern Background and Dot Grid Background. The frontend-design
skill guided a small chart-only pass, keeping the machined console material
instead of adopting Bklit's page layout or adding a React runtime.

| Reference pattern | Papayai implementation |
| --- | --- |
| Gradient area | Four alpha stops strengthened to .46, .24, .08 and 0, with a 3px literal data stroke |
| Dot Grid Background | Full-height line plots default to a point raster; signed plots retain the real zero baseline |
| Series Markers | Ring and halo at finite supplied samples, without manufacturing interpolated observations |
| Dashed Tail | Existing projection and dashed weighted-series semantics retained; no arbitrary historical points relabelled as predictions |
| Pattern Area | Runway's weighted outlook now enables its existing hatched area option; previously only its dashed line rendered |
| Interactive readout | Existing crosshair, keyboard/touch navigation and actual Floating UI tooltip retained |

Bars, horizontal funnel, gauge/donut and contribution calendar retain the
shared chart ink, readable labels, pattern distinctions, calibrated radial
face and inset material. Their values and geometry were not rewritten for
decoration. These are Bklit-inspired native SVG components, not a claim that
the Bklit React package is installed.

After this pass, grafy-test.js passed. The isolated renderer check passed
250 real pointer moves with one pill span, actual Floating UI placement,
365 contribution cells, no body overflow at 1440px or 402px, keyboard readout
and zero page errors. Refreshed screenshots:
`/tmp/papayai-console-charts-desktop.png`,
`/tmp/papayai-console-charts-mobile.png`.
The screenshots contain structural renderer series, not business records.
The reference capture is `/tmp/papayai-bklit-area-reference.png`.
