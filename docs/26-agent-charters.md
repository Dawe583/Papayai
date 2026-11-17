# Agent charters for the production rebuild

Version 1, 17 November 2026. This document assigns one owner per path for the
remaining work on the D67 Apple HIG rebuild. It is a task graph, not a wish
list: every node has an owner, goal, inputs, allowed paths, forbidden paths,
dependencies, expected output, verifier, evidence, budget and stop rule.

Precedence: measured code > newest decision in `docs/rebuild/decisions.md` (D67)
> `README.md` > `docs/16-backlog.md` top section > dated historical documents.
The finish line is `docs/23-apple-hig-production-plan.md`. The graph is
`graphify-out/graph.json` plus the freshly rebuilt `.ua/knowledge-graph.json`.
A graph is a map, not evidence.

## Fresh index snapshot, 17 November 2026

The Understand Anything full rebuild is complete at the branch HEAD. The
deterministic scan enumerated 933 files (551 code, complexity very-large),
eight analyzer agents produced 60 batch files, and the merge wrote a validated
graph with zero issues and zero warnings:

| Metric | Value |
| --- | --- |
| Nodes | 1578 |
| Edges | 335 |
| Layers | 16 |
| Tour steps | 8 |
| File-level nodes assigned to a layer | 933 of 933 |
| Duplicate layer assignments | 0 |
| Dangling tour or layer references | 0 |

Layer sizes: third-party 216, vyhledavani-leadu 109, dokumentace 109, supabase
95, testy-a-fixture 67, nastroje 59, vision-ui 47, obrazovky 43, seo-a-reporty
38, pomocnik 32, moduly 31, sestaveni-a-vydani 22, styly 22, aplakacni-ramec
18, datovy-kontrakt 5, ios 20.

Two limitations are recorded here rather than hidden. The deterministic scan
did not emit an importMap, so edge recovery was skipped and most edges are
intra-batch; call-graph coverage is partial. The graphify AST index in the main
checkout has 11482 nodes and 24820 edges and is the faster navigation map,
while this Understand graph carries the semantic summaries and layers.

The 47 vision-ui nodes and 216 third-party nodes are sources on disk, not
shipping code: D67 removed them from the built artifact. Agents must not treat
their presence in the graph as permission to reintroduce them.

## Standing rules for every agent

1. One writer per file per wave. A change needed in a foreign file becomes a
   named request with `file:line` in the scratchpad, never an edit.
2. No gate or ratchet is lowered to clear a finding. A red gate with a real
   app defect stays red until the app is fixed.
3. No empty or backdated commits. The integrator commits each verified node
   separately and pushes immediately to `origin/feature/apple-hig-legacy`.
4. Build and gate run under one `flock /tmp/papayai.lock` with isolated
   `PAPAYAI_OUT`, `ETALON_OUT`, `SKEU_OUT` and `PRETEK_OUT`. Never run two gates
   at once. Read the exit code directly, never through a pipe.
5. No new runtime dependency. No React or MUI code enters the built artifact.
   No business data on disk; all writes go through `zmen()` to Supabase.
6. No U+2010 to U+2015 and no U+2212, including entities. UI text is English,
   code comments are Czech and carry why plus a measured number.
7. Protected work: the dirty main checkout and the `feature/vision-ui-rebuild`
   worktree. Never switch, clean, reset or commit them.
8. Stop rule: one targeted repair per failed check. If it still fails, record
   the exact output and blocker, then move to an independent ready node.
9. Handoff goes to `/private/var/folders/7x/j48g50ds3qb8vwhsfcbccl5c0000gn/T/opencode/papayai-apple-rebuild/`:
   changed files, exact gate output with exit code, what remains unverified,
   and named requests for foreign files.

## Roster

| ID | Role | Exclusive paths |
| --- | --- | --- |
| ORCH | Integrator and graph owner | branch, PR, commits, scratchpad state |
| GATE | Gate verifier | `preview/vzhled-test.js`, `preview/projdi.js`, `preview/public-seo-browser-test.cjs`, `preview/ui02-*.cjs` |
| DS | Design tokens | `preview/design-system.css`, `preview/neu.css`, `preview/apple-liquid.css`, `preview/liquid-vrstva.css` |
| NAV | Navigation and frame | `preview/app.js`, `preview/screens/02-nabidka.html`, `preview/moduly/50-system.js` |
| COMP | Shared controls | `preview/knihovna.css`, `preview/soucastky.js` |
| DATA | Tables and charts | `preview/tabulka.css`, `preview/grafy.css`, `preview/chart-design.css` |
| A11Y | Accessibility gates | `preview/apple-gate-*.cjs`, `preview/accessibility-nasucho.cjs`, `preview/vstupy.cjs` |
| S1 | Today and Capture screens | `preview/screens/36-*.html`, `preview/screens/10-*.html`, `preview/screens/11-*.html`, `preview/screens/12-*.html`, matching modules |
| S2 | Work and People screens | `preview/screens/04-*.html`, `05-*`, `06-*`, `17-*`, `46-*`, `45-*`, `37-*`, matching modules |
| S3 | Money screens | `preview/screens/09-*.html`, `14-*`, `23-*`, `44-*`, `30-*`, `28-*`, matching modules |
| S4 | Growth, Operations, Settings, Frame | `preview/screens/26-*`, `50-*`, `32-*`, `49-*`, `13-*`, `22-*`, `21-*`, `34-*`, `43-*`, matching modules |
| SHELL | PWA shell and install | `manifest.webmanifest`, `preview/sw.js`, `ios/Papayai/README.md`, `vercel.json` |
| QA | Browser verification | new capture scripts under `preview/` with `*-overeni.cjs` names |
| PERF | Geometry and performance | `preview/kompozice.js`, `preview/mezery.js`, `preview/pretek.js` inputs and their CSS owners by request |
| DOC | Evidence and decisions | `docs/rebuild/decisions.md`, `docs/23-apple-hig-production-plan.md`, `tasks/todo.md`, release evidence |

## ORCH, integrator and graph owner

Goal: keep one coherent task graph, protect ownership, commit and push verified
nodes, and decide when the full 95-gate run may start.
Inputs: scratchpad state file `00-orchestrator-state.md`, `git status`, `wt list`,
the 95-gate manifest, both knowledge graphs.
Allowed effects: commits, pushes, PR updates, scratchpad writes, graphify refresh.
Forbidden: editing source files owned by other agents, weakening gates, taking
over foreign worktrees.
Dependencies: every node reports its verifier output before ORCH commits it.
Output: one atomic commit per verified node, pushed immediately; updated state
file; PR #36 description kept current.
Verifier: `git log --oneline origin/main..HEAD`, `git status --short`,
`node prime/brany.js --list`.
Evidence: exact exit codes pasted into the state file, not paraphrased.
Budget: continuous until the owner stops the loop.
Stop rule: missing authority, unresolved external action, or two failed
repairs of the same check.

## GATE, gate verifier

Goal: every gate that touched the removed React renderer measures the legacy UI
with unchanged assertion strength.
Inputs: `docs/25-gate-coupling-audit.md`, the five gate scripts, isolated build
at `$SCR/build-apple`, gate logs in scratchpad.
Allowed paths: only the four gate files in the roster row.
Forbidden: `prime/brany.js`, any screen or CSS file, any threshold or ratchet.
Dependencies: a stable isolated build; CSS fixes from DS, COMP and S1 to S4
must land before the final gate run.
Output: each gate exits 0 twice on one build with no `*_ZNOVU`.
Verifier: `node prime/brany.js vzhled projdi ui02-vazby ui02-ack seo-public-browser`
run one at a time under the lock.
Evidence: per-gate output file with exit code, duration, console error list.
Budget: one targeted repair per gate per node.
Stop rule: a real app defect belongs to the owning CSS or screen agent; record
the exact measured values and hand it over instead of editing foreign CSS.

## DS, design tokens

Goal: Apple HIG colour, material, radius and elevation rules expressed in one
token vocabulary for both skins and all accessibility preferences.
Inputs: `02-apple-hig-requirements.md`, `apple-hig` skill, `docs/material.md`,
the six Apple component gates.
Allowed paths: the four CSS files in the roster row.
Forbidden: screen fragments, `apple-components.css` (owned by NAV for now),
new tokens without a written reason, hardcoded hex for status.
Dependencies: none for token edits; gates `vzhled`, `check`, `prazdno`, `layer`,
`sklo-na-skle`, `material`, `d61`, `elevace` for verification.
Output: one coherent token layer with `prefers-reduced-transparency`,
`prefers-contrast: more`, `prefers-reduced-motion` and forced-colors branches.
Verifier: the listed gates, plus computed-style captures in both skins.
Evidence: before/after computed values and contrast ratios.
Budget: one wave of token changes, then measurement.
Stop rule: a rule that cannot be measured is a declared exception with a
reason in `decisions.md`, never a silent omission.

## NAV, navigation and frame

Goal: one router, one navigation model in the D66 group order, concise titles,
focus-visible states, and a functional glass layer only on navigation.
Inputs: `preview/app.js`, `preview/screens/02-nabidka.html`,
`preview/moduly/50-system.js`, `docs/21-slovnik.md`, `docs/25-gate-coupling-audit.md`.
Allowed paths: the three roster files plus `preview/apple-components.css`
until the dock contrast work is closed.
Forbidden: changing `zmen()`, auth, sync, action identifiers, or the route ids
that gates select.
Dependencies: DS tokens; GATE for `vzhled` and `projdi`.
Output: D66 groups Today, Work, Money, People, Capture, Growth, Operations and
Settings reflected in one menu, with the full catalogue still reachable.
Verifier: `build` menu drift, `automation-ui`, `shoda`, `stul`, `vzhled`, `projdi`.
Evidence: measured navigation widths and focus order at 402/768/1440.
Budget: one navigation wave plus one targeted repair.
Stop rule: any change that removes a capability or data path stops the node.

## COMP, shared controls

Goal: one state contract for buttons, fields, switches, segmented controls,
dialogs and sheets, ported from the behaviour contracts in
`docs/24-component-sourcing.md` without copying library code.
Inputs: `16-component-kits.md`, `17-accessibility-kits.md`, Apple HIG buttons,
text fields, sheets, alerts and accessibility pages.
Allowed paths: `preview/knihovna.css`, `preview/soucastky.js`.
Forbidden: React, MUI, new dependencies, focus-trap changes that break existing
Escape and paste behaviour.
Dependencies: DS tokens; A11Y gate assertions.
Output: full default, hover, press, focus-visible, selected, disabled, invalid,
loading and empty states; inert background; guaranteed visible exit from sheets.
Verifier: `vstupy`, `hit`, `apple-hit-role-regression`, `control-states`,
`prominence`, `search-clear`, `ux-states`, `role`.
Evidence: computed styles and keyboard traces.
Budget: one component wave.
Stop rule: a state that cannot be exercised deterministically is reported as
a coverage gap, not declared done.

## DATA, tables and charts

Goal: scannable tables and accessible charts in the project's own SVG layer.
Inputs: `17b-motion-charts.md` with the Highcharts licence exclusion,
`docs/21-slovnik.md`, `preview/grafy-test.js`.
Allowed paths: the three CSS files in the roster row.
Forbidden: Highcharts or Framer code, chart geometry changes that break
`shoda`, invented business data.
Dependencies: DS tokens; S1 to S4 for screen-specific chart markup.
Output: aligned numeric columns, captions, row scopes, quiet empty and loading
states, text alternatives, series distinction beyond colour.
Verifier: `grafy`, `shoda`, `kompozice`, `pretek`, `check`.
Evidence: DOM measurements and a text-alternative assertion.
Budget: one anatomy wave.
Stop rule: a chart type with no honest text alternative stays out of production.

## A11Y, accessibility gates

Goal: turn the behaviour contracts from MUI and React Aria into deterministic
measurements where the current gates have gaps.
Inputs: `17-accessibility-kits.md` gap list, `03-gates-constraints.md`.
Allowed paths: `preview/apple-gate-*.cjs`, `preview/accessibility-nasucho.cjs`,
`preview/vstupy.cjs`, and new `preview/*-a11y-test.cjs` files.
Forbidden: lowering existing thresholds, deleting negative controls, editing
`prime/brany.js` except to ADD a new gate row with owner approval.
Dependencies: COMP and NAV must land first.
Output: new deterministic gates for modal focus containment, focus restoration,
arrow-key and typeahead navigation, single tab stop, label association, live
regions and pending-button semantics, each with a negative control.
Verifier: each new gate fails on a deliberate mutant and passes on the app.
Evidence: mutant log and clean run.
Budget: one gate per behaviour family, capped at three cycles each.
Stop rule: no deterministic oracle means the check stays unwritten and is
reported as a limitation.

## S1 to S4, screen groups

Goal for each: rebuild its assigned views and sheets to the D66 reading and
action hierarchy with the minimal useful content, no invented records, and
full empty, error, selected and narrow-width states.
Inputs: `05-hig-screen-matrix.md`, the group's modules and fragments,
`docs/21-slovnik.md`, the fresh `.ua` graph nodes for the assigned files.
Allowed paths: only the files in the roster row for that agent.
Forbidden: shared modules owned by NAV, foreign screens, data model changes.
Dependencies: DS tokens, COMP controls, DATA tables and charts.
Output per view: visible title, one clear primary action, restrained
separators, tabular figures, accessible names, both skins, 402/768/1440.
Verifier per view: `shoda.js <screen>`, `prazdno`, `vzhled`, `pretek`, `mezery`,
`kompozice`, `projdi`.
Evidence: before/after capture and gate exit codes.
Budget: one group per wave, one targeted repair per screen.
Stop rule: removing a data capability or action to simplify a screen cancels
that change; simplification must come from presentation only.

The declared shared-module traps remain: `preview/moduly/50-system.js` draws
Settings and the main menu, and `70-terminy.js` draws two screens. Their owner
measures both surfaces after every edit.

## SHELL, PWA shell and install

Goal: installable offline shell, correct icons, cache stamp generated only by
the build, and a WKWebView wrapper that hosts the built file.
Inputs: `manifest.webmanifest`, `preview/sw.js`, `ios/Papayai/README.md`,
`vercel.json`, `docs/rebuild/1.0.1-release.md`.
Allowed paths: the four roster files.
Forbidden: hand editing `/index.html`, `/nahled/index.html` or `/sw.js`; new
service-worker strategies without an owner decision.
Dependencies: `build` gate green on the final artifact.
Output: release candidate documentation with build hash, exact Vercel dry-run
file list, install and offline smoke results.
Verifier: install check in Chromium, offline reload, `build` gate.
Evidence: screenshots, dry-run output, hash comparison.
Budget: one shell wave.
Stop rule: any secret or raw data file in the deploy list blocks release.

## QA, browser verification

Goal: independent visual and interaction evidence in Chromium and WebKit.
Inputs: isolated built artifact, `docs/23-apple-hig-production-plan.md`.
Allowed paths: new `preview/*-overeni.cjs` capture scripts and screenshot
outputs in scratchpad.
Forbidden: editing source files to make a capture look better.
Dependencies: a stable build after all screen waves.
Output: before/after captures for every D66 group, both skins, 402/768/1440,
increased contrast, reduced transparency, reduced motion, 200 percent text,
keyboard only and accessible names.
Verifier: deterministic selector assertions plus human-readable captures.
Evidence: files on disk with timestamps and the exact URL they were taken from.
Budget: one capture pass per group, one repeat after a targeted fix.
Stop rule: a capture that cannot be reproduced is not evidence.

## PERF, geometry and performance

Goal: no horizontal overflow, no crushed text, stable composition numbers.
Inputs: `preview/kompozice.js`, `preview/mezery.js`, `preview/pretek.js`,
`docs/23-apple-hig-production-plan.md`.
Allowed paths: new measurement scripts and scratchpad reports; CSS changes go
in as named requests to DS, COMP, DATA or the screen owners.
Forbidden: editing rohatky, raising tolerances, running two gates at once.
Dependencies: screen waves complete.
Output: worst-of-two measurements per screen and width, with the current
ratchet comparison.
Verifier: `kompozice`, `mezery`, `pretek`, `stul`, `shoda --prisne`.
Evidence: raw JSON logs with widths and skins.
Budget: one full measurement pass.
Stop rule: a finding that needs a foreign file becomes a request, not an edit.

## DOC, evidence and decisions

Goal: keep decisions, ledger and release evidence truthful as the waves land.
Inputs: gate logs, captures, licence verdicts, owner answers.
Allowed paths: `docs/rebuild/decisions.md`, `docs/23-apple-hig-production-plan.md`,
`tasks/todo.md`, `docs/26-agent-charters.md`, new release evidence documents.
Forbidden: editing gates, lowering a target, rewriting history, hiding a red
gate behind prose.
Dependencies: ORCH provides exact outputs.
Output: a new D number for every reopened decision, in-place ledger corrections
under the existing marker, and a release evidence document with hashes.
Verifier: grep for stale figures, `git diff --check`, dash scan.
Evidence: every claim carries a file and line or a pasted command output.
Budget: one documentation commit per wave.
Stop rule: an owner decision that has not been made is recorded as open, not guessed.

## Product target shared by all nodes

One production-functional PWA: no React bundle, 95 green gates twice on one
build, English UI, Czech comments, system-aware light and dark appearance,
accessible controls and charts, no invented business data, no local business
storage, installable shell, documented release candidate. Prefer fewer screens
with real work over many decorative ones, but keep a readable overview of all
D66 product areas. Simplification removes presentation, never capability.

Deployment to Vercel remains an owner action with `VERCEL_TOKEN`; no agent
pushes to production or claims a deployment it did not perform.
