# 30 - flat appearance contrast findings: exhaustive classification

Permanent diagnosis. Research only: no repo file other than this note was written, no
build, no gate, no commit. Date 17 Nov 2026. Worktree `.worktrees/feature-apple-hig-legacy`
on branch `feature/apple-hig-legacy`.

Evidence read directly, not from prose summaries:

- `36-all-flat-findings.md` (probe output outside the repo): the full 11-finding list,
  pixel triplets, crop references and per-element geometry.
- `38-projdi-after-css.md`: an independent classification of the first six findings and
  the exact `SELHALO` text from a real gate run at HEAD `c98a3f2`.
- `31-chip-pixel-diagnosis.md` and this worktree's `docs/29-chip-contrast-diagnosis.md`:
  the earlier `.q-filtry .q-chip.klik` case, where the failing skin and most of the list
  were hidden.
- `preview/projdi.js:3137-3331` (sampler), `:3208-3211` (hard-boundary flag),
  `:3342-3434` (audit navigator), `:3381-3382` (skin loop), `:3415` (3:1 bar),
  `:3429` (six-item truncation).
- The CSS owners named in sections 3 and 4, verified in this worktree.

Where the two scratchpads disagree, this note says so and gives the pixel evidence that
settles it. The authoritative count is **6 real defects, 5 false positives, 11 total**.

## 1. Why the gate output is not the complete list

Three independent reasons, all measured.

**The six-item cap.** `projdi` collects every finding into `potize` and then throws
`potize.slice(0, 6)` (`preview/projdi.js:3429`). The runner prints only that thrown text;
the other five findings are never emitted. Eleven were found by the probe
(`36-all-flat-findings.md:23-28`), so a green-looking six-line report covers about half
of them. Fixing the six visible lines cannot make the gate green.

**Day always comes first.** The walk loops `['skin-den','skin-noc']` and sets
`document.body.className = 'app ' + x + ' liquid'` each time
(`preview/projdi.js:3381-3382`). Every day finding is appended before every night
finding. Six day findings fill the cap and hide all night findings, including a night
regression. The list has no skin column, so a reader cannot tell which skin a line came
from unless they know the loop order.

**The window moves.** The chip case proves this. Six `.q-filtry .q-chip.klik` findings
at 1.06:1 occupied all six slots and hid everything else
(`31-chip-pixel-diagnosis.md:17-21`; `docs/29-chip-contrast-diagnosis.md:13-22`).
After the border-color fix at `preview/knihovna.css:5701-5703`, those six lines vanished
and a different set of six surfaced (`38-projdi-after-css.md:49-59`): phase bars on
`zakazka`, owner buttons on `sliby`, instrument on `radar`. The printed six are a moving
window over pre-existing findings, not a regression and not a full inventory.

A related trap: the gate's `hranice` flag only checks outline width and style, not alpha
(`preview/projdi.js:3208-3211`). The global `outline: 2px solid transparent` at
`preview/etalon.css:3368-3370` therefore counts as a hard boundary on controls that have
no visible edge at all. A green `hranice` flag is not evidence of a visible edge.

## 2. All 11 findings

Ratios below are from the independent probe run in `36-all-flat-findings.md`. The gate's
own printed text rounds two day buttons to 1.09:1 and one night button to 2.48:1
(`38-projdi-after-css.md:46`); the differences of 0.01 to 0.02 are run-to-run noise in a
separate browser run. Every finding matches by element identity, size and position
(`36-all-flat-findings.md:26-28`). `Shape` is the gate's own `tvar` label.

| # | Skin | View | Selector / shape | Size | Ratio | Class | Evidence for the class |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | den | zakazka | `filtr fáze zakázky`, `phases v hstack fazovka mt2` | 217x44 | 1.00:1 | real | All 28 edge samples are panel-on-panel, inside and outside [6,11,38]; state bars compute `rgb(3,12,29)` against [6,11,39], about 1.02:1 even with animations allowed after 1.5 s (`36:48-68`). |
| 2 | noc | zakazka | same element | 217x44 | 1.00:1 | real | Same geometry and same invisible bars in the night skin (`36:49`). |
| 3 | den | sliby | `filtr vlastníka zakázky`, `neu-btn kdo v div` | 70x47 | 1.08:1 | real | Only boundary is `1px solid rgba(34,33,26,0.52)`; outside [6,11,40], inside [21,22,33] (`36:77-83`). |
| 4 | den | sliby | `filtr vlastníka zakázky`, `neu-btn kdo on v div` | 99x47 | 1.08:1 | real | Selected state, same border and same panel fill (`36:78`, `:83-86`). |
| 5 | noc | sliby | `filtr vlastníka zakázky`, `neu-btn kdo v div` | 70x47 | 2.47:1 | real | Border `1px solid rgba(245,242,232,0.3)`; outside [6,11,40], inside [78,81,97] (`36:95-100`). |
| 6 | noc | sliby | `filtr vlastníka zakázky`, `neu-btn kdo on v div` | 99x47 | 2.48:1 | real | Selected state, same night border (`36:96`, `:100`). |
| 7 | den | radar | `přístroj`, `instrument v radar` | 124x124 | 1.02:1 | false positive | Circular outline `rgb(102,100,90)`, offset -1px; rectangular samples at seven positions per edge never touch the arc; declared outline is about 3.3:1 (`36:107-121`). |
| 8 | noc | radar | `přístroj`, `instrument v radar` | 124x124 | 1.02:1 | false positive | Same circle, outline `rgb(191,187,168)`, about 10:1 against [6,11,38] (`36:108`, `:120`). |
| 9 | den | hromadka | `filtr vlastníka zakázky`, `q-tab v q-tabs podtrzene filtr mt3` | 146x45 | 1.01:1 | false positive | Unselected tab at x=197, transparent background, text `rgb(81,81,84)`; selected state is text plus the separate indicator (`36:128`, `:132-141`). |
| 10 | noc | hromadka | same selector | 146x45 | 1.40:1 | false positive | Selected tab at x=47, fill `rgb(44,44,46)`, text `rgb(209,209,214)`; the 1.40:1 is pill fill against page, not a boundary (`36:129`, `:140`). |
| 11 | noc | hromadka | same selector | 146x45 | 1.01:1 | false positive | Unselected tab at x=197, transparent background (`36:130`). |

All 11 survived the gate's own exclusions before being emitted: not occluded, not
clipped, not focused, fully on screen, not animated at measurement time
(`36-all-flat-findings.md:30-39`; `38-projdi-after-css.md:63-66`). That is why they are
findings at all. It does not make them all defects.

`38-projdi-after-css.md:72-100` calls the two `phases` findings "likely false positive"
and the day `instrument` one false positive. The deeper probe in `36-all-flat-findings.md`
supersedes that call: it measured the `<i>` bars directly and found them invisible, not
just the box edge. Section 3.3 explains the exact point of disagreement.

## 3. The three misleading measurements, and why we add no decorative edges

The common failure is treating a pixel ratio as a verdict. The ratio measures one
sampled step, which is not always the thing that makes the control identifiable.

### 3.1 Circular geometry sampled by a square bounding box (findings 7 and 8)

`.instrument` is a 124x124 circle with `border-radius: 50%`
(`preview/etalon.css:4253`, `:4258`) and a real 1px outline whose color comes from
`--sk-hrana` (`preview/etalon.css:7040-7062`): `rgb(102,100,90)` in day,
`rgb(191,187,168)` in night, with `outline-offset: -1px`. Against the navy panel
[6,11,38] those outlines are about 3.3:1 and 10:1 respectively
(`36-all-flat-findings.md:120`).

The sampler reads a rectangular box: two pixels outside and three inside, at seven
positions along each of four edges (`preview/projdi.js:3167-3188`; `36:112-117`). On a
circle only the exact midpoint of each edge reaches the arc. At the other sample points
the arc is inset from the box, so outside and inside pixels are both panel. A full-size
child SVG covers the one-pixel inset at the midpoints. Every sample therefore reads
panel-on-panel, and the best of them is 1.02:1. The crop
`36-skin-den-radar.png` shows the dial, rings and needle clearly against the panel.

We do **not** add a square border, outline or edge decoration to the instrument. It would
change the visual language of a circular gauge to satisfy a sampling artifact, while the
edge that actually identifies the gauge already clears the bar. The correct action is no
code change, and a note in the gate's exception list if a future run keeps reporting it.

### 3.2 State carried by text and an indicator (findings 9, 10 and 11)

The `hromadka` owner strip is an underlined tab strip, not a row of bordered boxes. The
tabs have `border: 0px none` and a transparent 2px outline; the selected state is carried
by three things the sampler never reads together: the pill fill `rgb(44,44,46)`, the
text color (`rgb(81,81,84)` day, `rgb(209,209,214)` night), and the separate
`i.q-tabs-ukazatel` indicator at x=58,y=270, 122x2, defined at
`preview/knihovna.css:1249` and `:1273` (`36-all-flat-findings.md:128-141`). The
component list samples none of them as the tab's boundary.

The 1.01:1 on unselected tabs is transparent background against the page. The 1.40:1 on
the selected tab is the pill fill against the page, not the edge that identifies the
control. Both crops `36-skin-den-hromadka.png` and `36-skin-noc-hromadka.png` show the
selected "Me" tab plainly readable.

We do **not** add borders to the tabs. A border would turn an underline strip into a box
strip, duplicate the existing indicator, and still not measure what the gate asks for.
The finding is a mismatch between the sampler and the component, not a visibility defect.

### 3.3 "Transparent container with visible children" (the phases argument)

This mechanism was proposed for findings 1 and 2 in `38-projdi-after-css.md:72-81`:
`.phases` is a transparent layout and touch container, `min-height: 44px`,
`border: 0 none`, `outline: 2px solid rgba(0,0,0,0)`, no shadow, background identical to
the panel. The 44px bounding-box edge has nothing painted on it, so 1.00:1 is a geometry
artifact; the eight 3px `<i>` bars are children, excluded from occlusion, and were
assumed visible.

The deeper probe checked the children instead of assuming.
`36-all-flat-findings.md:59-64` reports that every `<i>` computes to
`background-color: rgb(3,12,29)` and that a horizontal pixel strip through them reads
[6,12,36] against a [6,11,39] panel, about 1.02:1. The same sample with animations
allowed after 1.5 s is [6,12,36], so this is not the gate's animation freeze
(`preview/projdi.js:3229-3230`) hiding a pulsing visible bar. The crop
`36-skin-den-zakazka.png` is essentially a blank panel. The control at
`preview/screens/05-zakazka.html:303` has `data-akce="faze"` and
`aria-label="Change job phase"`, so it is interactive, and neither its hit target nor
its current phase is visible.

That settles the disagreement: the transparent box really is sampled in the wrong place,
but its children are invisible too. Findings 1 and 2 are real; their smallest honest fix
is named in section 4.

This is also why we do **not** "decorate" the phases container. Drawing an outline around
the 44px box would add a visible edge the design does not call for, would be invisible to
the gate anyway because the transparent outline already satisfies its `hranice` flag
(`preview/projdi.js:3208-3211`, `preview/etalon.css:3368-3370`), and would leave the
actual defect, the invisible bars, untouched.

## 4. Real findings: owners and smallest honest fixes

### 4.1 Findings 1 and 2, phase bars on `zakazka` in both skins

- Owners: `preview/etalon.css:4263-4266`, where `.phases i` takes its color from
  `--track` and `.phases i.done` / `.i.now` from `--ink`; both resolve to the panel
  color under this fixture. The 44px wrapper with no edge is
  `preview/screens/05-zakazka.html:109-121`, and the interactive element is at `:303`.
- Smallest honest fix: give the phase bars a color that actually reaches 3:1 against the
  navy fill in **both** skins, reusing the measured light-hairline precedent from the
  chip fix (`preview/knihovna.css:5701-5703`, `rgba(255,255,255,0.55)`, which reaches
  6.19:1 in both skins). Keep the bar geometry, the 44px target, the pulse and the
  layout unchanged. Do not fix the `hranice` flag; it is already a false green.

### 4.2 Findings 3 and 4, day owner-filter buttons on `sliby`

- Owners: `preview/neu.css:340`, `border:1px solid var(--mat-separator)` on `.neu-btn`;
  the day token `--mat-separator: rgba(34, 33, 26, 0.52)` at
  `preview/design-system.css:145`. The shortfall is already written down with numbers at
  `preview/etalon.css:8638-8645`: the dictionary has no token that gives 3:1 on a control
  boundary and a new one is deliberately not invented.
- Smallest honest fix: set `border-color` on the owner-filter buttons to a light value
  with a measured margin, under a selector anchored as
  `body:is(.skin-den,.skin-noc).app .view ...` so it wins the cascade, exactly as the
  chip fix does at `preview/knihovna.css:5701-5703`. Reuse the existing 1px ring; add no
  new token, shadow or spacing value, and leave the labels, selected state and 44px
  target intact.

### 4.3 Findings 5 and 6, night owner-filter buttons on `sliby`

- Owners: `preview/neu.css:340` and the night token
  `--mat-separator: rgba(245, 242, 232, 0.30)` at `preview/design-system.css:291`; the
  same documented shortfall at `preview/etalon.css:8638-8645`.
- Smallest honest fix: the same border-color rule must cover night, because 0.30 alpha
  yields only 2.47:1 to 2.48:1. The chip precedent's `rgba(255,255,255,0.55)` measures
  6.19:1 in night as well, so one rule fixes all four button findings without a separate
  night override.

All four button findings share one root cause and one edit. All six real findings are
fixed by two edits, neither of which touches a gate, a threshold or a ratchet.

## 5. Verification protocol

1. **Read the full output file, not the runner table.** The runner prints the temp
   directory on its first line (`prime/brany.js:355`, `:378-379`) and a table cell is only
   the last non-empty stdout line (`prime/brany.js:397-405`). Open
   `<temp dir>/projdi.txt` and read every `SELHALO` line, as
   `38-projdi-after-css.md:43-47` did. The thrown `potize.slice(0, 6)` text at
   `preview/projdi.js:3429` is never the whole list.
2. **Check both skins explicitly.** The loop at `preview/projdi.js:3381-3382` puts day
   first, so a green-looking six-line window can hide a night regression. Add a
   temporary per-element log of `bodyClass` and `kontrast` inside `PLOCHE_MERENI`, or
   reuse the probe, and confirm rows for both `app skin-den liquid` and
   `app skin-noc liquid`. Night must keep its measured margin; day must clear 3:1.
3. **Never lower the 3:1 bar.** It is asserted at `preview/projdi.js:3415`. Do not edit
   `prime/brany.js`, do not weaken a gate, do not raise a rohatka, and do not rewrite a
   baseline to clear a finding. A finding that cannot be reconciled becomes a declared
   exception with a written reason.
4. **Measure a fresh artifact in isolation.** Build with `PAPAYAI_OUT` and run the gate
   with `ETALON_OUT`, `SKEU_OUT` and `PRETEK_OUT` redirected, under `/tmp/papayai.lock`;
   redirecting only `PAPAYAI_OUT` measures somebody else's run. Read exit codes directly
   with `echo $?`, never through a pipe. Confirm the fix is present in the built
   `index.html` before trusting a result, because the build strips comments and minifies
   (`docs/29-chip-contrast-diagnosis.md:140-144`).
5. **Done rule.** `projdi` returns exit 0 twice in a row on the same build, with no
   `*_ZNOVU` and no hand-rewritten baseline. Five false positives are documented here,
   not "fixed" by decorating a screen.

## 6. Still open

- The chips, buttons and bars are measured against the forced navy fill of the gate
  fixture. A change to that fill, or to `--mat-separator` in
  `preview/design-system.css:145` and `:291`, invalidates every ratio in this note and
  needs a fresh full probe, not a fresh reading of this table.
- Text contrast inside the controls is a separate contract. The pixel gate measures only
  the non-text edge (`preview/projdi.js:3276-3331`); this note makes no claim about text.
- The 1.02:1 radar and 1.01:1 tab measurements remain false positives only while those
  components keep their current shape and indicator. If the shapes change, re-measure
  before reusing this classification.
