# React coupling audit of the 95 gates

Measured 17 November 2026 after D67 removed the React/Vision UI bundle from
the built artifact. This is a routing document: it says which gates had to be
retargeted, which were already clean, and what evidence closed each node.

## Method

Read the `BRANY` manifest in `prime/brany.js`, enumerate every gate script, then
grep each script for `papayai-vision`, `vision-app-shell`, `vision-sidenav`,
`Mui`, `data-ui=`, `[data-public-seo-react]`, `preview/ui/` and related markers.
Classify each hit as hard failure, silent weakening or harmless. Verify every
proposed legacy selector in the isolated built artifact before using it.

## Result

- 95 gates total, measured with `grep -c '^  { klic:' prime/brany.js`.
- 5 gates coupled to React, all with hard failures; one of them also had a
  silent vacuous check.
- 90 gates clean. The shared `preview/apple-gate-journey.cjs` helper has no
  React marker, so the six Apple component gates were unaffected.

| Gate | Script | Finding | Legacy target | Evidence |
| --- | --- | --- | --- | --- |
| `vzhled` | `preview/vzhled-test.js` | about 130 MUI and Vision UI references; measured exit 1 at `:740` | `.view.on[data-view]`, `.dock`, `window.Etalon.app.jdi()` | `10-vzhled-rewrite.md` |
| `projdi` | `preview/projdi.js` | about 15 hard couplings, touch-target block at `:3334-3454` | `.view.on[data-view]`, `.dock button/a` | `13-projdi-rewrite.md` |
| `ui02-vazby` | `preview/ui02-vazby-test.cjs` | 9 direct throws at `:146`, `:248`, `:371`, `:415` | legacy job, client and search views | `14-ui02-vazby-rewrite.md` |
| `ui02-ack` | `preview/ui02-acceptance-test.cjs` | 8 direct throws at `:180`, `:219`, `:280` | `#nz-klient`, `#nz-nazev`, `#nz-cena`, `[data-akce]` | `15-ui02-ack-rewrite.md` |
| `seo-public-browser` | `preview/public-seo-browser-test.cjs` | hard failure at `:49`, vacuous overflow at `:56`, React ring size at `:71` | `[data-public-seo]`, `<meter class="public-seo-score-meter">` | `11-public-seo-rewrite.md` |

## Corrections found during the rewrites

- The gate key is `seo-public-browser`, not `public-seo-browser`.
- `.public-seo-gauge` in `preview/seo-public.css:27` is dead CSS: the rendered
  element is a meter. Measured width at 320/390/768/1440 is 246/316/646/646 px
  and height is 16 px, so the new assertion is width 240 to 650 and height 15
  to 17 on the real element. That replaces the React 170 to 200 px circle; it
  is not a lowered bar.
- Isolated `PAPAYAI_OUT` builds do not emit manifest, icons or `sw.js`, which
  produced four artificial 404s in retargeted gates. Two gates now read those
  files from the repository root. This changes the fixture, not the assertion.
- The injected SEO fixture contained `measured_at: null`, which the feed
  rejected as older than its seed. The gate now submits the canonical
  `seo-public.json`. JSON boundary checks were untouched.

## Closed nodes

- `ui02-ack`: exit 0 twice in a row, 14.5 s, no console errors.
- `ui02-vazby`: exit 0, 16.8 s, 33 assertions preserved.
- `seo-public-browser`: 16 pass and 0 fail, exit 0 twice in a row, 9.7 s.
- `vzhled`: retargeted with all thresholds preserved; red on a real light-skin
  contrast defect. Mobile labels were repaired. Desktop sidebar labels remain
  an open node with measured ratios and a written owner in the orchestrator
  state.
- `projdi`: retargeted, verifier pending.

No gate or ratchet was lowered to close a finding. A red gate stays red until
the app defect is fixed.
