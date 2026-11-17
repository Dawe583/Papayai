# Current state of the application

Date: 17 November 2026, corrected later the same day. Branch: `feature/apple-hig-legacy`,
HEAD `00e4749` (`git log --oneline origin/main..HEAD` shows 41 commits ahead of
`origin/main`). The gate numbers below were measured on earlier artifacts and
are explicitly labelled with their build; see `docs/28-release-readiness.md`
for the current verdict.
This is a measured snapshot, not a progress claim. Every number below comes from
a gate log, a scratchpad report, `git`, or a `python3` read of
`.ua/knowledge-graph.json`. A graph is a map, never evidence
(`docs/26-agent-charters.md:10-12`).

## 1. Verdict

The app is a single-renderer PWA whose React bundle is gone and whose five
React-coupled gates have been retargeted and mostly re-verified, but the
release definition itself is still unmet because `projdi` remains red on a real
contrast defect and the full 95-gate manifest has never been run twice on one
build (`docs/23-apple-hig-production-plan.md:393-394`).

## 2. Measured status

### Measured green (exact exit codes and durations)

| Gate / item | Result | Source |
| --- | --- | --- |
| `build` | exit 0, 2.4 s | scratchpad `gates-batch1.log`; isolated build 3414666 chars, 0 `papayai-vision` markers, 41 views, 2 sheets (`docs/23:125-127`) |
| `fikce` | exit 0, 2.5 s | scratchpad `gates-batch1.log`, 0 invented records |
| `seo-public-browser` | exit 0 twice in a row, 16 pass / 0 fail, 9.7 s | `docs/25-gate-coupling-audit.md:50`, scratchpad N2 |
| `ui02-vazby` | exit 0, 16.8 s, 33 assertions preserved, no console errors | `docs/25:49`, scratchpad N5 |
| `ui02-ack` | exit 0 twice in a row, 14.5 s, no console errors | `docs/25:48`, scratchpad N6 |
| `vzhled` | exit 0, 50.1 s, both light and dark OK | scratchpad `22-vzhled-pin-sweep.md:39-41`, commit `8d2cbae`; one recorded green run, not two |
| CSS contrast repairs | mobile dock labels and desktop sidebar labels now pass 4.5:1 | commits `ba5e4e8`, `5312fc0`; scratchpad R1/R2 |
| Understand graph validator | exit 0, zero issues, zero warnings | scratchpad AR node, `00-orchestrator-state.md:104-108` |
| Shared control and table anatomy work | static checks pass (`node --check`, zero forbidden dashes, balanced braces, `git diff --check` clean); no gate run | scratchpad C1/C2, `00-orchestrator-state.md:83-89`, `:90-91` |

Earlier `vzhled` runs on the same branch were red: exit 1 at 33.7 s
(`gate-vzhled.log`), 26.2 s (`gate-vzhled-after-fix.log`) and 27.4 s
(`gate-vzhled-pass2.log`). The green result supersedes them after the pin sweep.

### Known red

| Gate / item | Result | Source |
| --- | --- | --- |
| `projdi` | exit 1, 191.1 s final run, 41 views, 67 actions, 7 failed, 0 console errors. Earlier runs: 402.9 s, 372.5 s, 191.7 s, 190.2 s | scratchpad `projdi-run1..5-final.log`, `00-orchestrator-state.md:53-59` |
| `projdi` root causes | six `klient-plus` route mismatches, one stale SEO fixture (70 vs canonical 62), one real `.q-chip.klik` flat-mode non-text contrast defect at 1.02:1 | `00-orchestrator-state.md:56-59`, `24-projdi-remaining.md:8-12`, `:30` |
| P2 `projdi` fix | edits written to `preview/projdi.js`, verification still pending (run1/run2 empty) | `24-projdi-remaining.md:13-15`, `:33-38`; file is a dirty uncommitted change |

No threshold, ratchet or negative control was lowered to reach any green above
(`docs/25:57-58`).

### Not yet run

| Item | Why it matters | Source |
| --- | --- | --- |
| Full 95-gate manifest twice on one build, with no `*_ZNOVU` and no hand-edited ratchet | this is the stated definition of done | `docs/23:275-284`, `:369-370`; `00-orchestrator-state.md:181` |
| Five-gate retarget batch on one isolated build (`vzhled projdi ui02-vazby ui02-ack seo-public-browser`) | named as the next verification step once all rewrites land | `00-orchestrator-state.md:147-148` |
| The six Apple component gates sharing `apple-gate-journey.cjs` | no React coupling found, but no final-build result recorded here | `docs/25:20-21` |
| Four SQL gates (`dat-cas`, `li-worker-contract`, `li-backend-discovery`, `li-backend-secrets`) | prerequisite PGlite installed under `${TMPDIR}/papayai-li-db-test`, preflight now prints the module path, gates not reported green on this branch | `docs/23:104-109`, `docs/25` scope note |
| Waves 2 to 5: foundations, shared components, the 41 views and 2 sheets, PWA shell and release candidate | planned, not executed; only Wave 0, 1 and 1b plus partial CSS and contrast work have landed | `docs/23:192-273` |
| Browser flows in Chromium and WebKit and the capture pass | `QA` node outputs required before a visual claim is accepted | `docs/23:275-284`, `docs/26:258-272` |
| Vercel dry-run and release candidate | deployment remains an owner action with `VERCEL_TOKEN` | `docs/23:259-273`, `:377` |

Historical single-gate durations, not runs on this branch: `stul` 343.9 s,
`kompozice` 261 s, full `pretek` 557 s (worktree `AGENTS.md`). One manifest run
exceeds 250 s, so the full verification must be batched and never parallelised.

## 3. Current architecture

One source set and one renderer ship: `preview/build.py` assembles all CSS, SVG
defs, views, surface templates, the shell and one inline script into
`index.html`, the gallery into `nahled/index.html`, and the stamp into `sw.js`.
The React/Vision UI bundle and its CSS are no longer appended (commit
`03fb5a6`); the isolated build registers 41 views in `OBRAZOVKY` and 2 sheets
in `PLACHTY`, with 42 frames in the gallery and zero `papayai-vision` markers
(`docs/23:22-23,125-127`). The manifest holds 95 gates, measured with
`grep -c '^  { klic:' prime/brany.js`, not the 92 in older prose. Supabase is
the data truth: `preview/data.js` is an in-memory contract, all writes go
through `zmen()` into the queue that only `preview/sklad.js` drains, and no
business data is written to disk. D67 makes the legacy `preview/` renderer the
visual source and retires D65; D66 remains the content and navigation model
(Today, Work, Money, People, Capture, Growth, Operations, Settings)
(`docs/23:5-6,50-56`; `docs/26:145-161`).

## 4. Index snapshot

`python3` read of `.ua/knowledge-graph.json` on disk: 1578 nodes, 335 edges,
16 layers and 8 tour steps; 933 of 933 file-level nodes assigned to exactly one
layer, 0 duplicate assignments and 0 dangling tour or layer references
(`docs/26:21-29`). Layer sizes, measured: third-party 216,
vyhledavani-leadu 109, dokumentace 109, supabase 95, testy-a-fixture 67,
nastroje 59, vision-ui 47, obrazovky 43, seo-a-reporty 38, pomocnik 32,
moduly 31, sestaveni-a-vydani 22, styly 22, ios 20, aplakacni-ramec 18,
datovy-kontrakt 5.

Two limitations are recorded, not hidden (`docs/26:36-44`):

1. The deterministic scan emitted no `importMap`, so edge recovery was skipped
   and most edges are intra-batch; call-graph coverage is partial.
2. The 47 `vision-ui` nodes and 216 `third-party` nodes are sources on disk,
   not shipping code. D67 removed them from the built artifact; their presence
   in the graph is not permission to reintroduce them.

Correction, 17 November: the 1578-node graph described here was initially an
uncommitted working-tree modification. It was committed as `5a62d00` together
with `meta.json`, `layers.json` and `tour.json`, so HEAD no longer carries the
stale 2845-node / 3809-edge graph from 7 November. Only the intermediate batch
files remain uncommitted. The faster navigation map stays the graphify index in
the main checkout, 11482 nodes and 24820 edges (`docs/23:19`). The gate results
in this document were measured before later source edits and must be re-run on
the final build; the orchestrator gate-sequence runbook records the required order.

## 5. Top five risks for production completion

1. **A release gate is red on a real app defect.** `projdi` exits 1 at
   191.1 s with seven findings, one of them a genuine `.q-chip.klik`
   non-text contrast defect at 1.02:1 that the owning agent deliberately left
   failing for COMP or DS (`24-projdi-remaining.md:30`;
   `projdi-run5-final.log`). The P2 fixes are written but unverified.
2. **The release definition has never been exercised.** No full 95-gate run
   twice on one build is recorded, and `docs/23:393-394` states this plainly.
   Until it exists, "production ready" is not a measured claim. Historical
   non-determinism in `vzhled` and long gate durations make the batch order and
   the shared `flock` mandatory (`docs/26:52-56`).
3. **Most implementation waves are still unstarted.** Foundation tokens,
   shared components, the 41 view and 2 sheet rebuilds, the shell and the
   release-evidence document are planned in `docs/23:192-273`; the scratchpad
   active-node table (`:23-140`) is dominated by gate rewrites, graph work and
   static checks, not by rebuilt screens.
4. **Commit integrity.** The fresh graph and the P2 `projdi` fixes are
   uncommitted while HEAD still carries the stale graph (section 4). If the
   integrator commits blindly, either the new index is lost or unrelated
   `.ua` artifacts enter the commit; the charter requires file-specific commits
   and forbids staging generated `.ua` files (`00-orchestrator-state.md:123-125`).
5. **Open owner decisions and an a11y coverage gap.** Appearance control, the
   `--sk-*` glass vocabulary on 19 screens and the Vercel credential step are
   explicitly open and block their waves (`docs/23:58-70`). Separately, the
   `hit` gate still measures 28x28 and a distinct 44x44 measurement is
   unwritten (`docs/23:229-232`); Highcharts and Framer are licence-excluded
   from pasted code (`docs/23:344-354`).

## 6. Next three nodes, in order

1. **Close P2 `projdi`.** Run the two targeted fixes under the lock with
   isolated outputs, read exit codes directly, at most two full runs. Then get
   the `.q-chip.klik` 1.02:1 defect to the COMP or DS owner as a named request,
   not a foreign edit. Why first: this is the only known red release gate with
   a real app defect, and every later batch inherits it
   (`24-projdi-remaining.md:13-15,29-38`).
2. **Integrator commits verified nodes and runs the five-gate retarget batch.**
   Commit the P2 fix and the regenerated 1578-node graph file specifically,
   keep `docs/26` in sync, then run
   `vzhled projdi ui02-vazby ui02-ack seo-public-browser` one at a time on one
   isolated build. Why second: it converts scratchpad state into committed
   truth and re-establishes a clean baseline before wider work
   (`00-orchestrator-state.md:147-150`, `:152-162`).
3. **Start Wave 2 foundations, then the screen waves and the full manifest.**
   DS tokens and accessibility branches first, shared components and the 41
   views and 2 sheets next, then the full 95-gate run twice under the lock.
   Why third: this is the substance of the production release candidate and the
   order is fixed by the approved plan and the one-writer ownership rules
   (`docs/23:192-284`; `docs/26:46-67`).
