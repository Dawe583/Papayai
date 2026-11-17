# Agent charters for the React and MUI rebuild

Version 2, 17 November 2026. Decision D73 is committed at
`docs/rebuild/decisions.md:402-428`; it supersedes D67 as renderer and visual
source. Plan `docs/32-react-mui-rebuild.md`. Evidence for this version:
`00-orchestrator-state.md` (revision 3), `docs/34-gate-migration-map.md`,
`docs/35-first-react-gates-spec.md`, and the standing swarm contract
`145-swarm-contract.md`. This file replaces the file ownership in
`docs/26-agent-charters.md` for the new presentation stack. The data contracts,
gates and protected worktrees stay.

Every claim in this document is a task contract, not a completed result. A node
closes only when its verifier passes on the actual artifact. Version 2 records
which retargets and exception re-measurements were actually observed on the
single-renderer React build; it changes no threshold.

## Shared contract

1. One writer per file per wave. A change needed in a foreign file becomes a
   named request with `file:line` in the orchestrator scratchpad.
2. MUI Material is the only component system. shadcn, Kibo, React Aria,
   Untitled UI and Framer are behaviour references, not pasted code. Untitled UI
   is PRO and excluded.
3. `package.json` already contains React 18.2, MUI 5.18, emotion, icons and
   esbuild. No new runtime dependency is added by this rebuild.
4. `python3 preview/build.py` writes `/index.html`, `/nahled/index.html` and
   `/sw.js`. Those outputs are never hand-edited.
5. Supabase is the data truth. Writes go through `zmen()`. No business data on
   disk, no invented records, no demo identity.
6. UI text English, comments Czech with why and a measured number. No U+2010 to
   U+2015 or U+2212 anywhere.
7. Gates keep their thresholds. A green result counts only for the artifact it
   measured. `*_ZNOVU` and ratchet edits require an owner decision and a record.
8. Build and gate run under one `flock /tmp/papayai.lock` with `PAPAYAI_OUT`,
   `ETALON_OUT`, `SKEU_OUT` and `PRETEK_OUT`. Never two gates at once. Exit code
   is read directly, never through a pipe.
9. Agents do not commit, push or deploy. The integrator commits each verified
   node and pushes immediately to `origin/feature/apple-hig-legacy`.
10. Protected: dirty main checkout and `feature/vision-ui-rebuild` worktree.
11. Stop rule: one targeted repair per failed check. If still red, record exact
    output and blocker, then move to an independent ready node.
12. No gate, ratchet, threshold, negative control, assertion count or protected
    worktree is weakened to clear a finding. A finding that cannot be reconciled
    is a written exception with a reason, never a twisted screen or a silent skip.

## Standing no-input swarm policy

The owner removed the input requirement for this work. The standing contract is
`145-swarm-contract.md`, derived from the loop and graph engineering guide.
Every node runs Discover, Specify, Change, Verify, Review, Record, even when no
further user input is possible.

- One writer per file. A foreign change becomes a named request in the
  scratchpad, never an edit. Evidence-backed edges only.
- Retry budget: ONE targeted repair after a diagnosed failure. A second failure
  records the exact output and routes to blocked. No silent retry loop and no
  "keep trying until green" stop rule.
- Verifier: the exact gate exit code or deterministic probe output. Duration and
  artifact hash are pasted. An agent self-report is not evidence.
- Checkpoint: `00-orchestrator-state.md` plus `145-swarm-contract.md`. Every
  closed node writes exit code, hash, changed paths and remaining uncertainty.
- Terminal states: done (verifier passed), blocked (exact evidence plus owner
  request), failed (budget exhausted), cancelled (explicit owner instruction).
  No node is marked done by claim.
- Escalation without input: record the blocker and continue an independent
  ready node. One blocked node does not block independent ready nodes.
- Governance: no gate, ratchet, threshold or negative control weakened; no empty
  or backdated commits; no deployment; merge only as a merge commit after two
  full green manifest runs on one build.

### Merge policy (kept from the orchestrator checkpoint)

1. Merge PR 36 with `gh pr merge --merge`, never squashed. A squash collapses the
   atomic commits and destroys contribution evidence.
2. Merge only after the full 95-gate manifest passes twice on one build.
3. No artificial PRs, issues or empty commits for contribution count.
4. Private contribution visibility is the owner's account setting; the
   integrator cannot toggle it with `gh` and must remind the owner.
5. Record the final commit count before merge and the resulting contribution
   evidence after merge in the release report.

## ORCH, integrator and graph owner

Goal: hold the task graph, protect ownership, commit and push verified nodes,
and decide when the full 95-gate run may start.
Inputs: `00-orchestrator-state.md`, git status, `wt list`, both knowledge
graphs, the gate manifest.
Allowed: branch, PR, scratchpad, graphify refresh, atomic commits.
Forbidden: editing source owned by another node, weakening a gate, taking over
a foreign worktree.
Verifier: `git log --oneline origin/main..HEAD`, `git status --short`,
`node prime/brany.js --list`.
Evidence: exact exit codes and hashes pasted into the state file.
Stop: missing authority, unresolved external action, two failed repairs.

## File ownership after all retargets

The D73 swarm split the presentation tree so that no two nodes write the same
file. The D67 parallel top-level files (`VisionApp.jsx`, `TodayWorkspace.jsx`,
`PeopleWorkspace.jsx` and siblings) are NOT the shipped tree and are not owned
by these nodes. The shipped DOM is `AppShell.jsx` plus `preview/ui/workspaces/`.

| Node | Owns now | Current state from the orchestrator checkpoint |
| --- | --- | --- |
| BUILD | `preview/build.py`, `preview/ui/build.mjs`, `preview/ui/entry.jsx` | React bundle restored, `build` and `fikce` exit 0 |
| THEME | `preview/ui/theme.jsx`, `preview/ui/tokens.css`, new helpers under `preview/ui/theme/` | literal hex palette; MUI cannot parse `var(--apa-*)` |
| COMP-CONTROLS | `preview/ui/components/Controls.jsx`, `preview/ui/components/controls.css` | done |
| COMP-OVERLAYS | `preview/ui/components/Overlays.jsx`, `preview/ui/components/overlays.css` | done |
| COMP-DATA | `preview/ui/components/Data.jsx`, `preview/ui/components/data.css` | done |
| SHELL | `preview/ui/AppShell.jsx`, `preview/ui/appshell.css`, `preview/ui/entry.jsx` for shell integration | shell and 43 routes running after the integration checkpoint |
| S1 | `preview/ui/workspaces/Today.jsx`, `Capture.jsx`, `Inbox.jsx`, `Search.jsx`, `Library.jsx` plus matching CSS | done |
| S2 | `preview/ui/workspaces/Jobs.jsx`, `JobDetail.jsx`, `Clients.jsx`, `ClientPlus.jsx`, `Pipeline.jsx`, `Calendar.jsx`, `Deadlines.jsx`, `Documents.jsx`, `Proposals.jsx`, `NewProposal.jsx`, `Promises.jsx` | done, direct `@mui/material` imports |
| S3 | `preview/ui/workspaces/Cash.jsx`, `Runway.jsx`, `Cashflow.jsx`, `Report.jsx`, `Scenarios.jsx`, `YearCash.jsx` | assembled at the integration checkpoint |
| S4 | `preview/ui/workspaces/Seo.jsx`, `Radar.jsx`, `Github.jsx`, `Operations.jsx`, `Settings.jsx`, `Data.jsx`, `Onboarding.jsx`, `SignIn.jsx`, `Privacy.jsx`, `Driver.jsx`, `Growth.jsx`, `Automation.jsx` | done, Settings route defects fixed |
| GATES-MAP | read only, output `docs/34-gate-migration-map.md` | committed, selectors corrected by `docs/35-first-react-gates-spec.md` |
| QA | new `preview/ui/react-overeni.cjs` capture scripts and scratchpad shots | capture exits 0 with 72 React records |

A change needed in a file owned by another node on this table stays a named
request in `00-orchestrator-state.md`. The integrator arbitrates; no node edits
across the boundary.

## Gate ownership after retargets

Every retargeted gate keeps its assertion strength and threshold. The script,
not the older D67 selector plan, is the source of truth.

| Gate | File owned now | Owner / re-measure note |
| --- | --- | --- |
| build | `preview/build.py` | structural React bundle assertions added, `node --check` and dash ban intact |
| fikce | `preview/fikce.py` | `.jsx` added to coverage, no allowance added |
| vzhled | `preview/vzhled-test.js` | React selectors, D74 card pins, 11 pt and 4,5:1 bars unchanged |
| projdi | `preview/projdi.js` | React selectors, D68 map empty, D75 one keyed draw exception |
| shoda | `preview/shoda.js` | React selectors, D69 map empty, tolerances unchanged |
| stul | `preview/stul.js` | D70 exceptions re-keyed to React selectors, 40 px bar unchanged |
| pretek | `preview/pretek.js` | D72 map empty, 3:1 bar and dead-key check unchanged |
| typo | `preview/typo-nasucho.js` | React hierarchy probe, 60 measurements 0 failures in history |
| ui02-vazby | `preview/ui02-vazby-test.cjs` | all 33 assertions preserved |
| ui02-ack | `preview/ui02-acceptance-test.cjs` | create, edit, delete, undo and Escape preserved |
| seo-public-browser | `preview/public-seo-browser-test.cjs` | 16 pass 0 fail, meter geometry bars unchanged |
| seo-public | `seo/public-nasucho.js` | canonical JSON boundary kept strict |
| prominence | `preview/apple-gate-prominence.cjs` | rohatka re-measure only by owner act |
| d61 | `preview/apple-gate-d61.cjs` | navigation glass, content without blur |
| role | `preview/apple-gate-role.cjs` | role and name assertions unchanged |
| pipeline family | `preview/pipeline-design-test.cjs` variants | geometry bars unchanged |
| apple captures | `preview/apple-stav-overeni.cjs` | 68 records, two byte-identical runs in history |

DOM-independent gates (source VM, source scan, Python, PGlite SQL, self-authored
fixtures) need no retarget. `docs/34-gate-migration-map.md:109-128` enumerates
the 56 such gates. Four SQL gates require `@electric-sql/pglite` and refuse to
skip silently.

## Exception status D68 through D75

None of these exceptions was carried over silently. Every re-measurement is on
the single-renderer React build; a dead key fails the gate under the dead-key
discipline, it is never left as a silent pass.

| Decision | Status on React | Evidence in code |
| --- | --- | --- |
| D68 | three legacy contrast keys in `VYJIMKY_PLOCHA` were re-measured, found dead and removed; map is now empty; 3:1 bar, `hranice`, sampler and mandatory components unchanged | `preview/projdi.js:3235-3247` |
| D69 | six legacy count keys in `VYJIMKY_POCET` were re-measured, found dead and removed; map is now empty; `TOL_VYSKA = 1`, `TOL_RADIUS = 0.5`, 41 screens and dead-key check unchanged | `preview/shoda.js:949-990` |
| D70 | two `stul` empty-space exceptions survive, re-keyed to React selectors at widths 680 and 1440; right-empty bar stays 40 px | `preview/stul.js:719-736` |
| D71 | superseded for React. The legacy settings-card value `rgb(21, 21, 22)` is history and does not transfer; dock pins stay at the old value | `docs/rebuild/decisions.md:466-467` |
| D72 | four legacy 44 px keys in `VYJIMKY_PRETEK` were re-measured, found dead and removed; map intentionally empty, dead-key check still active; 3:1 bar unchanged | `preview/pretek.js:198-205` |
| D73 | no exception. Re-aim every gate that reads the DOM with equally strong claims; D68, D69, D70 and D72 stay written but must be re-evaluated | `docs/rebuild/decisions.md:420-424` |
| D74 | settings-card pins in `vzhled` re-measured on React; D71 value not carried; the measured stage has three cards, so `nth(3)` was replaced by a unique connection drawer selector and the count asserts three; no other pin or threshold changed | `docs/rebuild/decisions.md:430-467`, `preview/vzhled-test.js:630,662-664` |
| D75 | one keyed `VYJIMKY_KRESBA` key `kresby 0, textů 0` in `projdi`, measured obsolete then admitted with a written reason; any other state still throws; dead key fails with a printed reason | `docs/rebuild/decisions.md:469-504`, `preview/projdi.js:2988-3065` |

A new exception, a changed scope or a rebased ratchet needs a new decision number
and a fresh measurement. D75 explicitly bans adding fake drawing text, decorative
drawings or data to make an obsolete assertion pass.

## BUILD, build path

Goal: restore the React/MUI bundle in the shipping artifact.
Inputs: Wave 0 preparation `83-wave0-prep.md`, `preview/build.py`,
`preview/ui/build.mjs`, `package.json`.
Owns: `preview/build.py`, `preview/ui/build.mjs`, `preview/ui/entry.jsx` for the
smoke test only.
Forbidden: screen files, gate scripts, CSS theme work.
Dependencies: D73 committed in `decisions.md` before any edit (satisfied).
Output: `build` and `fikce` exit 0; artifact contains a rendered MUI button;
HEAD, artifact hash, byte count and stamp recorded.
Verifier: `node prime/brany.js build fikce`, then a Playwright check that the
MUI button is visible and `data-view` legacy views are not duplicated.
Stop: if the legacy DOM and React shell both paint into the same viewport with
duplicate ids, stop and report; do not hide one with an unowned CSS class.

## THEME, Apple HIG token layer

Goal: one MUI theme expressing Apple HIG foundations.
Owns: `preview/ui/theme.jsx`, `preview/ui/tokens.css`, new theme helpers under
`preview/ui/theme/`.
Inputs: `02-apple-hig-requirements.md`, the `apple-hig` skill, `docs/24-component-sourcing.md`.
Forbidden: component styling outside the theme, screen fragments, new tokens
without a written reason.
Output: system-aware light and dark palette, one accent, no light font weights,
8/16/24/40/48/72 spacing, 44px targets, visible focus, reduced transparency and
increased contrast branches, reduced motion. The palette uses literal hex values
because MUI colorManipulator cannot parse CSS custom properties.
Verifier: computed-style probe on the smoke component in both skins; `vzhled`
and `material` gates on the React DOM, with D74 pins for the four settings cards.
Stop: a rule that cannot be measured is a written exception, not a silent skip.

## COMP, shared component layer

Goal: MUI component set with the behaviour contracts from React Aria and shadcn.
Owns: `preview/ui/components/*.jsx` and their CSS, currently `Controls.jsx`,
`Overlays.jsx` and `Data.jsx` plus `controls.css`, `overlays.css`, `data.css`.
Inputs: `17-accessibility-kits.md`, `16-component-kits.md`, Apple HIG sheets,
buttons, fields, lists and accessibility pages.
Forbidden: React code from shadcn/Kibo, Framer or Highcharts; gate scripts.
Output: Button, TextField, Dialog, Drawer, Menu, Switch, Tabs, Table, List,
Alert, Skeleton, Tooltip and a sheet wrapper with full state cycles, focus trap
and restoration, Escape dismissal, visible close, arrow keys, typeahead, label
and error association, and live regions.
Verifier: focus and role gates on the React DOM, plus a deterministic mutant test
per behaviour family.
Stop: a behaviour without a deterministic oracle stays unwritten and is
reported as a limitation.

## SHELL, navigation frame

Goal: one D66 shell with permanent desktop sidebar and phone tab bar. The
shipped files are `preview/ui/AppShell.jsx` and `preview/ui/appshell.css`; the
older `VisionApp.jsx` is a D67 parallel tree and is not the target.
Owns: `preview/ui/AppShell.jsx`, `preview/ui/appshell.css`, `preview/ui/entry.jsx`
after the smoke test.
Inputs: D66 in `decisions.md`, `docs/21-slovnik.md`, `docs/32` Wave 3.
Forbidden: screen workspaces, data contracts, action ids.
Output: groups Today, Work, Money, People, Capture, Growth, Operations,
Settings; navigation through `window.Etalon.app.jdi()`; visible titles; search
entry with `/`; Actions and Capture visible; 44px targets; focus order.
Verifier: navigation route count, history and back behaviour, keyboard pass,
then `build`, `projdi`, `vzhled` on the React DOM.
Stop: any change that removes a capability or hides a data path.

## S1, Today and Capture screens

Owns: `preview/ui/workspaces/Today.jsx`, `Capture.jsx`, `Inbox.jsx`,
`Search.jsx`, `Library.jsx` and matching CSS.
Goal: MUI Dashboard metric row and focused reading measure; live queue of real
deadlines, promises, unprocessed capture and exceptions; no invented records.
Verifier: per-screen captures at 402/768/1440, `prazdno`, `ui02-vazby`,
`search-clear`, `projdi`.
Stop: removing a data capability to simplify a screen cancels the change.

## S2, Work and People screens

Owns: `preview/ui/workspaces/Jobs.jsx`, `JobDetail.jsx`, `Clients.jsx`,
`ClientPlus.jsx`, `Pipeline.jsx`, `Calendar.jsx`, `Deadlines.jsx`,
`Documents.jsx`, `Proposals.jsx`, `NewProposal.jsx`, `Promises.jsx`.
Goal: table plus rail blueprint, canonical client detail, stage columns and
date canvas, with real data and unchanged action ids.
Verifier: `ui02-ack`, `ui02-vazby`, `pipeline` family, `shoda`, captures.
Stop: any data or action removal cancels the change.

## S3, Money screens

Owns: `preview/ui/workspaces/Cash.jsx`, `Runway.jsx`, `Cashflow.jsx`,
`Report.jsx`, `Scenarios.jsx`, `YearCash.jsx` and matching CSS.
Goal: KPI row and two-chart composition with tabular numerals, captions, units
and a text alternative; no stored scenarios.
Verifier: `grafy`, `vzhled`, `typo`, `kompozice`, captures.
Stop: a chart without an honest text alternative stays out of production.

## S4, Growth, Operations, Settings and frame

Owns: `preview/ui/workspaces/Seo.jsx`, `Radar.jsx`, `Github.jsx`,
`Operations.jsx`, `Settings.jsx`, `Data.jsx`, `Onboarding.jsx`,
`SignIn.jsx`, `Privacy.jsx`, `Driver.jsx`, `Growth.jsx`, `Automation.jsx`.
Goal: stage-specific signals, weekly Driver overview rather than a second Home,
quiet measures for settings and onboarding.
Verifier: `automation-ui`, `lautomation`, `seo` family, `vzhled`, captures.
Stop: do not reintroduce the old appearance-toggle conflict without a decision.

## GATES, gate migration

Goal: every gate that reads legacy DOM is retargeted to React DOM with unchanged
assertion strength. The current script-to-gate ownership is in the tables above.
Owns: gate scripts under `preview/`, `seo/` and `supabase/tests/` that are
assigned by the integrator; never `prime/brany.js` to loosen a rule.
Inputs: `25-gate-coupling-audit.md`, D68, D69, D70, D71, D72, D73, D74, D75,
`docs/34-gate-migration-map.md`, `docs/35-first-react-gates-spec.md`, the new DOM.
Forbidden: lowering thresholds, deleting assertions, adding silent skips.
Verifier: each gate returns the same strict properties on the new renderer;
negative controls still fail; re-measured exceptions are printed with reasons
and dead keys fail.
Stop: a property with no honest React equivalent is an owner decision, not a
silent deletion. A dead exception is removed only with a recorded reason.

## QA, browser evidence

Goal: deterministic visual and interaction evidence in Chromium and WebKit.
Owns: new `preview/*-overeni.cjs` capture scripts, including
`preview/ui/react-overeni.cjs`, and scratchpad screenshots. Read-only with
respect to the artifact and source.
Forbidden: editing source to make a capture look better.
Output: before/after captures for all D66 groups, both skins, three widths,
increased contrast, reduced transparency, reduced motion, 200 percent text,
keyboard only and accessible names.
Verifier: two byte-identical capture runs and a machine-readable report. A
duration and an artifact hash are pasted; a self-report is not evidence.

## RELEASE, shell and evidence

Goal: installable offline PWA with correct manifest, icons and generated cache
stamp, plus a truthful release-evidence document.
Owns: `manifest.webmanifest`, `preview/sw.js`, release evidence docs.
Forbidden: hand-editing built files, adding secrets or raw data to the deploy
list, claiming a deployment that did not happen.
Verifier: install check, offline reload, `build` gate, Vercel dry-run allowlist.
Stop: any secret or raw data file in the deploy set blocks release.

## Finish line

One React/MUI artifact, 95 gates green twice in a row with no `*_ZNOVU` and no
hand-edited ratchet, browser evidence in Chromium and WebKit, and an owner
signature in `docs/28-release-readiness.md`. Merge is a merge commit, never a
squash, and only after those two green runs on one build. Deployment remains a
human action with `VERCEL_TOKEN`.
