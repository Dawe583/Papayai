# Agent charters for the React and MUI rebuild

Version 1, 17 November 2026. decision D73, plan `docs/32-react-mui-rebuild.md`.
This document replaces the file ownership in `docs/26-agent-charters.md` for the
new presentation stack. The data contracts, gates and protected worktrees stay.

Every claim in this document is a task contract, not a completed result. A node
closes only when its verifier passes on the actual artifact.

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

## BUILD, build path

Goal: restore the React/MUI bundle in the shipping artifact.
Inputs: Wave 0 preparation `83-wave0-prep.md`, `preview/build.py`,
`preview/ui/build.mjs`, `package.json`.
Owns: `preview/build.py`, `preview/ui/build.mjs`, `preview/ui/entry.jsx` for the
smoke test only.
Forbidden: screen files, gate scripts, CSS theme work.
Dependencies: D73 committed in `decisions.md` before any edit.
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
increased contrast branches, reduced motion.
Verifier: computed-style probe on the smoke component in both skins; `vzhled`
and `material` gates after Wave 5 retargeting.
Stop: a rule that cannot be measured is a written exception, not a silent skip.

## COMP, shared component layer

Goal: MUI component set with the behaviour contracts from React Aria and shadcn.
Owns: `preview/ui/components/*.jsx` and their CSS.
Inputs: `17-accessibility-kits.md`, `16-component-kits.md`, Apple HIG sheets,
buttons, fields, lists and accessibility pages.
Forbidden: React code from shadcn/Kibo, Framer or Highcharts; gate scripts.
Output: Button, TextField, Dialog, Drawer, Menu, Switch, Tabs, Table, List,
Alert, Skeleton, Tooltip and a sheet wrapper with full state cycles, focus trap
and restoration, Escape dismissal, visible close, arrow keys, typeahead, label
and error association, and live regions.
Verifier: focus and role gates after Wave 5 retargeting, plus a deterministic
mutant test per behaviour family.
Stop: a behaviour without a deterministic oracle stays unwritten and is
reported as a limitation.

## SHELL, navigation frame

Goal: one D66 shell with permanent desktop sidebar and phone tab bar.
Owns: `preview/ui/VisionApp.jsx` or its replacement, `preview/ui/shell.css`,
`preview/ui/entry.jsx` after the smoke test.
Inputs: D66 in `decisions.md`, `docs/21-slovnik.md`, `docs/32` Wave 3.
Forbidden: screen workspaces, data contracts, action ids.
Output: groups Today, Work, Money, People, Capture, Growth, Operations,
Settings; navigation through `window.Etalon.app.jdi()`; visible titles; search
entry with `/`; Actions and Capture visible; 44px targets; focus order.
Verifier: navigation route count, history and back behaviour, keyboard pass,
then `build`, `projdi`, `vzhled` after retargeting.
Stop: any change that removes a capability or hides a data path.

## S1, Today and Capture screens

Owns: `preview/ui/workspaces/Today*.jsx`, `Capture*.jsx`, `Inbox*.jsx`,
`Search*.jsx`, `Library*.jsx` and matching CSS.
Goal: MUI Dashboard metric row and focused reading measure; live queue of real
deadlines, promises, unprocessed capture and exceptions; no invented records.
Verifier: per-screen captures at 402/768/1440, `prazdno`, `ui02-vazby`,
`search-clear`, `projdi`.
Stop: removing a data capability to simplify a screen cancels the change.

## S2, Work and People screens

Owns: `preview/ui/workspaces/Jobs*.jsx`, `Clients*.jsx`, `Pipeline*.jsx`,
`Calendar*.jsx`, `Documents*.jsx`, `Proposals*.jsx`, `Promises*.jsx`.
Goal: table plus rail blueprint, canonical client detail, stage columns and
date canvas, with real data and unchanged action ids.
Verifier: `ui02-ack`, `ui02-vazby`, `pipeline` family, `shoda`, captures.
Stop: any data or action removal cancels the change.

## S3, Money screens

Owns: `preview/ui/workspaces/Cash*.jsx`, `Runway*.jsx`, `Cashflow*.jsx`,
`Report*.jsx`, `Scenarios*.jsx` and matching CSS.
Goal: KPI row and two-chart composition with tabular numerals, captions, units
and a text alternative; no stored scenarios.
Verifier: `grafy`, `vzhled`, `typo`, `kompozice`, captures.
Stop: a chart without an honest text alternative stays out of production.

## S4, Growth, Operations, Settings and frame

Owns: `preview/ui/workspaces/Seo*.jsx`, `Radar*.jsx`, `Github*.jsx`,
`Operations*.jsx`, `Settings*.jsx`, `Data*.jsx`, `Onboarding*.jsx`,
`SignIn*.jsx`, `Driver*.jsx`.
Goal: stage-specific signals, weekly Driver overview rather than a second Home,
quiet measures for settings and onboarding.
Verifier: `automation-ui`, `lautomation`, `seo` family, `vzhled`, captures.
Stop: do not reintroduce the old appearance-toggle conflict without a decision.

## GATES, gate migration

Goal: every gate that reads legacy DOM is retargeted to React DOM with unchanged
assertion strength.
Owns: gate scripts under `preview/`, `seo/` and `supabase/tests/` that are
assigned by the integrator; never `prime/brany.js` to loosen a rule.
Inputs: `25-gate-coupling-audit.md`, D68, D69, D70, D72, the new DOM.
Forbidden: lowering thresholds, deleting assertions, adding silent skips.
Verifier: each gate returns the same strict properties on the new renderer;
negative controls still fail.
Stop: a property with no honest React equivalent is an owner decision, not a
silent deletion.

## QA, browser evidence

Goal: deterministic visual and interaction evidence in Chromium and WebKit.
Owns: new `preview/*-overeni.cjs` capture scripts and scratchpad screenshots.
Forbidden: editing source to make a capture look better.
Output: before/after captures for all D66 groups, both skins, three widths,
increased contrast, reduced transparency, reduced motion, 200 percent text,
keyboard only and accessible names.
Verifier: two byte-identical capture runs and a machine-readable report.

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
signature in `docs/28-release-readiness.md`. Deployment remains a human action.
