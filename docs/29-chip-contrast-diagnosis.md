# 29 - chip contrast diagnosis: why `.q-filtry .q-chip.klik` stayed red

Permanent diagnosis. Research only: no repo file other than this note was written, no
build, no gate, no commit. Date 17 Nov 2026. Worktree `.worktrees/feature-apple-hig-legacy`
at HEAD `589c13b`, with an uncommitted third fix in `preview/knihovna.css:5690-5703`.

Evidence read directly: the browser-measured cascade review `32-chip-cascade-review.md`;
the pixel probes `31-probe-out.txt` and `32-chip-probe2.out`; the earlier repair notes
`27-chip-contrast.md` and `29-chip-selector-fix.md`; the gate source
`preview/projdi.js:3137-3331` and `:3342-3434`; and the CSS files cited below. The graph
and prose scratchpads agree with the code; where they disagree, the code wins.

## 1. Verdict

The **day skin** (`skin-den`) fails at 1.02:1 then 1.06:1, while the night skin
(`skin-noc`) already passes at 5.53-5.57:1. The gate output misled us in two ways. First,
`projdi` loops `['skin-den','skin-noc']` (`preview/projdi.js:3381`), always sets
`document.body.className = 'app ' + x + ' liquid'` (`:3382`), and throws only
`potize.slice(0,6)` (`:3429`). All six reported findings are therefore the first six
day-skin chips, with no skin label that was read as such. Second, the two earlier fixes
attacked a state that was not measured and then a color that is dark in day: neither
touched the light hairline the forced navy surface actually needs.

## 2. Measured cascade on `.q-filtry .q-chip.klik`

These are browser-computed values from the two-failed-fix state (probe `32`), reproduced
from `vyrobData` and the pixel path of `preview/projdi.js:3137-3331`.

| Property | `body.app.skin-den.liquid` | `body.app.skin-noc.liquid` |
| --- | --- | --- |
| `border` | `1px solid rgba(29,29,31,0.12)`, that is `var(--ui-surface-line)` = 12% of day `--ui-ink` #1d1d1f (`apple-components.css:816` + `:6`, `apple-liquid.css:8`) | `1px solid rgba(245,245,247,0.12)`, night `--ui-ink` #f5f5f7 (`apple-liquid.css:80`), same rule |
| `outline` | `1px solid rgba(17,24,39,0.62)` = `--sk-hrana` (`etalon.css:6281`), `outline-offset: -1px`; over the navy fill it composites to about `rgb(13,19,38)` | `1px solid rgba(255,255,255,0.45)` = `--sk-hrana` (`etalon.css:6854`), offset `-1px`; sampled inside `rgb(134,137,150)` |
| `background-color` | `rgb(3,12,29) !important` from `.view.on *` (`apple-components.css:1012`) | same |
| `background-image` | `linear-gradient(127.09deg, rgba(6,11,40,0.94) 19.41%, rgba(10,14,35,0.49) 76.65%) !important` (`apple-components.css:1011`) | same |
| `background-clip` | `padding-box !important` (`neu.css:364-366`) | same |
| `color` | `rgb(81,81,84)` = `--ui-ink-muted` #515154 (`apple-components.css:818`, `apple-liquid.css:9`) | `rgb(209,209,214)` = #d1d1d6 (`apple-liquid.css:81`) |
| `box-shadow` | `none !important` (`apple-components.css:820`) | same |

Why these win: the chip `border` at `apple-components.css:815-816` has specificity (0,4,1),
ties the older `knihovna.css:5683-5684`, and wins by load order because
`apple-components.css` is concatenated last. `surface.css:236-238` (0,3,1) loses. The
chip outline from `knihovna.css:5701-5703` (0,4,1) beats `surface.css:241` `outline: none`,
and no later chip outline override exists. The container really is `.q-filtry`
(`preview/screens/04-zakazky.html:396-403`) and the module writes the chips there
(`preview/moduly/10-cas.js:661-668`); the probe printed `hasQFiltry: true` and
`el.matches(...) === true` in both skins. Selector matching was never the problem.

Note the current source state: the uncommitted `preview/knihovna.css:5690-5703` has
replaced the outline with `border-color: rgba(255,255,255,0.55)` under
`body:is(.skin-den,.skin-noc).app .view .q-filtry .q-chip.klik`. The extra `.app .view`
raises specificity above the later `apple-components.css:816` border shorthand, which
otherwise resets the color. That is the third fix, not the outline state in the table.

## 3. Timeline of the two failed fixes

- **Fix 1**, scratchpad 27 / commit `7cfaa6c`: added `outline: 1px solid var(--sk-hrana);
  outline-offset: -1px` under `body:is(.skin-den,.skin-noc):not(.liquid) .q-filtry
  .q-chip.klik` (`knihovna.css:5699-5702` at the time). Measured **1.02:1** in `projdi`
  (scratchpad `28-projdi-verification.md:13`). Wrong assumption: "flat mode means no
  `.liquid`". The gate always measures with `app <skin> liquid` (`projdi.js:3382`), so the
  `:not(.liquid)` guard excluded exactly the measured state and the rule never matched.
- **Fix 2**, scratchpad 29: removed the guard, leaving
  `body:is(.skin-den,.skin-noc) .q-filtry .q-chip.klik`. Rebuilt and reran once under the
  lock: still six findings at **1.06:1**, gate exit 1 (scratchpad
  `29-chip-selector-fix.md:36-47`). Wrong assumption: "if the selector still fails, the
  outline is not being sampled". It was sampled: night rose to 5.53-5.57:1. The selector
  matched and the computed outline was `1px solid ...` with offset `-1px` on all seven
  chips. The defect was the color. In day, `--sk-hrana` is dark ink `rgba(17,24,39,0.62)`
  (`etalon.css:6281`) painted on the navy fill forced by `apple-components.css:1012`, so
  dark sits on dark: inside `rgb(14,20,38)` against outside `rgb(6,11,39)`, best ratio
  1.06:1 (probe `32-chip-probe2.out:193-221`). Night uses white 0.45
  (`etalon.css:6854`) and clears the bar. The 1.02 to 1.06 movement is only the dark
  hairline adding a little ink to an already dark edge, not a geometry improvement.

A third obsolete assumption died with fix 2: the claim that the cause was the transparent
border plus the soft `--sk-ram` gradient (`27-chip-contrast.md:8-11`). The fill is now the
127.09deg navy gradient from `apple-components.css:1011-1012` in both skins, not
`--sk-ram` from `knihovna.css:5685`. Also wrong was reading the cited 3.13:1 to 14.68:1 of
`--sk-hrana` (`etalon.css:6847-6861`) as a guarantee for this chip: those numbers were
measured against the old light relief palette, not against the forced navy surface.

## 4. The smallest correct fix

The gate samples the pixel step at the chip edge (`projdi.js:3276-3331`): outside pixels
2 CSS px away against three pixels just inside, best of four edges and seven positions per
edge. The failing pair is navy fill (`rgb(3,12,29)`, inside sampled as `rgb(14,20,38)`,
outside `rgb(6,11,39)`) against a dark edge. A **light** hairline on the existing 1px ring
creates the luminance step; a dark `--sk-hrana` cannot.

The minimal change from the failed state is one declaration: replace `var(--sk-hrana)`
with the literal `rgba(255,255,255,0.45)` (the night token value at
`etalon.css:6854`) in the chip rule. That value is already measured at 5.53-5.57:1 over
this exact forced navy surface, `outline-offset: -1px` keeps layout and the 44px target,
and night appearance is unchanged. A candidate sweep recorded in the current source
comment adds the margin numbers: white border 0.55 gives 6.19:1 in day and in night,
white outline 0.55 gives 6.26:1 and 7.25:1, while `--material-hrana-hore` in night gives
only 2.73:1 (`knihovna.css:5695-5697`).

The worktree implements the border variant:

```
body:is(.skin-den,.skin-noc).app .view .q-filtry .q-chip.klik {
  border-color: rgba(255, 255, 255, 0.55);
}
```

This reaches at least 3:1 in both skins with a roughly sixfold margin at 6.19:1. It reuses
the 1px border ring the gate samples, adds no new token, shadow or spacing value, leaves
the glass fill, box-shadow, dot, label, selected state, radius and 44px target intact, and
lowers no bar: the pixel threshold stays 3:1 (`projdi.js:3415`) and the runner is
untouched. If a token is demanded, no existing one is light in both skins here:
`--neu-stin-svetly` is near-white opaque in day but 0.2 alpha in night (`neu.css:37,48`)
and `--mat-label-1` is `#22211a` in day (`design-system.css:106`), so a shared token would
touch a second file.

The structural alternative, deliberately not the small fix, is to remove or scope the
nuclear fallback at `apple-components.css:1010-1013` so the day skin is not repainted navy
and dark `--sk-hrana` would be an edge on a light fill. It affects every element of every
active view and crosses other gates (`vzhled`, `material`, scratchpad 32:102-106), so it
needs its own measured wave.

## 5. Verification protocol

1. Rebuild isolated and locked:
   `env PAPAYAI_OUT=$SCR/build-apple flock /tmp/papayai.lock sh -c 'python3 preview/build.py'`.
   Record BUILD_EXIT with `echo $?`, never through a pipe. `PAPAYAI_OUT` keeps the main
   checkout and root `sw.js` clean (scratchpad `29-chip-selector-fix.md:36-40`).
2. Run **only** `projdi`, under the same lock, with every output dir redirected:
   `env PAPAYAI_OUT=$SCR/build-apple ETALON_OUT=$SCR/etalon-apple SKEU_OUT=$SCR/skeu-apple PRETEK_OUT=$SCR/pretek-apple flock /tmp/papayai.lock sh -c 'node prime/brany.js projdi'`.
   Record GATE_EXIT with `echo $?`. The runner stops at the first non-zero
   (`prime/brany.js:397-405`). Never run two gates at once.
3. Read the full gate output file named in the runner's first line
   (`prime/brany.js:355`, `:378-379`), not the thrown six-item text. A green run is exit 0
   with zero `SELHALO`, but that alone still hides a night regression: confirm **both**
   skins in the raw data. The truncation comes from `potize.slice(0,6)`
   (`projdi.js:3429`) and `skin-den` is the first loop iteration (`:3381`). Reuse
   `32-chip-probe.cjs` or add a temporary per-chip log inside `PLOCHE_MERENI` that prints
   `bodyClass` and `kontrast`; check rows for `app skin-den liquid` and
   `app skin-noc liquid`. Night must stay at 5.53-5.57:1, day must be at least 3:1.
4. Confirm the artifact is fresh. The build strips comments and minifies, so grep the
   built `index.html` for the `border-color` in the `.q-filtry .q-chip.klik` rule, or
   compare its mtime with the source edit. Scratchpad `28-projdi-verification.md:24-28`
   records the trap: an earlier fix's CSS was absent from the artifact the gate measured,
   so the 1.02:1 finding stayed red for the wrong reason.
5. Done rule: `projdi` exit 0 twice in a row on the same build, no hand-rewritten
   baseline, no gate change. The `3:1` bar at `projdi.js:3415` stays as it is.

## 6. What is still unverified

- The current border-color 0.55 fix (`knihovna.css:5701-5703`) has not been through a
  build plus `projdi` run in this worktree. The 6.19:1 figures come from a candidate sweep
  recorded in a source comment, not from a full gate run.
- The 1.02, 1.06 and 5.53-5.57:1 numbers were measured by independent probes
  (`31-probe-out.txt`, `32-chip-probe2.out`) against a built artifact in the
  two-failed-fix state; they are not measurements of the current source.
- Day-skin text `rgb(81,81,84)` (`--ui-ink-muted`, `apple-liquid.css:9`) over the forced
  navy `rgb(3,12,29)` (`apple-components.css:1012`) is a possible text-contrast defect.
  The pixel gate measures only the non-text edge (`projdi.js:3276-3331`) and reported no
  such finding.
- The added `.app .view` specificity anchor and the border-color approach across every
  `.q-filtry .q-chip.klik`, including a selected `.akcent` chip on all 41 screens, were
  not re-measured; only the `zakazky` filter was probed.
- Scoping the nuclear fallback (`apple-components.css:1010-1013`) as the structural
  alternative was not measured and crosses other gates.
- Determinism of the new fix across repeated `projdi` runs is not established; one probe
  run per skin exists, and this note deliberately ran no gate.
