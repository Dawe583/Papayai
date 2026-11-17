# React and MUI production rebuild plan

Status: approved by the owner on 17 November 2026. Supersedes the D67 single
renderer path. Decision record: D73 (`docs/rebuild/decisions.md`).

This is a new product build, not another gate repair. The target is a complete
PWA whose presentation layer is React with MUI Material components, styled by
Apple HIG design tokens, while the data, auth, sync and action contracts stay
unchanged. Libraries are used as declared below: MUI is the component system;
shadcn, Kibo, React Aria, Untitled UI and Framer are behaviour references only.

## Why this direction

The owner initially chose the legacy renderer (D67) to make 95 gates green.
The same session later decided that the product must instead be rebuilt from
ready-made components. Mixing four design systems in one tree would break the
Apple HIG source of truth and the `taste-skill` rule "one system per project",
so MUI Material was chosen as the single system. MUI is MIT, has a complete
component set, a ready dashboard blueprint and mature accessibility contracts.
Untitled UI dashboards are PRO at 349 USD and are excluded. Framer has no
dashboard template. Kibo UI and shadcn remain thin references.

## Constraints inherited from the repository

- `package.json` already declares react 18.2, @mui/material 5.18, emotion,
  @mui/icons-material and esbuild 0.25.10. No new dependency is introduced by
  this decision; `npm ci` must be able to install them in CI.
- `python3 preview/build.py` remains the only writer of `/index.html`,
  `/nahled/index.html` and `/sw.js`. The React bundle is produced by
  `preview/ui/build.mjs` through esbuild and appended by `build.py`, exactly as
  before D67. No hand edit of built files.
- Supabase is the data truth. No IndexedDB, no business data on disk, no
  invented records, all writes through `zmen()`.
- UI text is English, code comments Czech, no U+2010 to U+2015 and no U+2212.
- One writer per file per wave. Agents do not commit; the integrator commits
  each verified node and pushes immediately to `origin/feature/apple-hig-legacy`.
- Every gate keeps its threshold. A gate result only counts for the artifact
  it measured, so all 95 gates must be re-measured on the final React build.

## Waves

### Wave 0: decision and build path

Owner: BUILD. Files: `docs/rebuild/decisions.md`, `preview/build.py`.
Restore the React bundle assembly: `sestav_vision_ui()` is called again, its
script is appended after `app.js` and its CSS after all legacy CSS. Replace the
old Vision UI aliases in `preview/ui/build.mjs` with MUI imports. Verify
`build` exits 0 and the artifact contains MUI components. Record the artifact
hash. No screen work yet.

### Wave 1: Apple HIG token layer over MUI

Owner: THEME. Files: `preview/ui/theme.jsx`, `preview/ui/tokens.css`, and new
theme support under `preview/ui/`.
Create one MUI theme with Apple HIG semantics: system-aware light and dark
palette, one restrained accent, no light font weights, `--s1` to `--s6` spacing
ladder, 44px touch targets, visible focus, reduced transparency and increased
contrast branches, reduced motion. Use the scraped Apple HIG report
(`02-apple-hig-requirements.md`) and the installed `apple-hig` skill as the
source. No decorative glass on content surfaces; glass only on navigation and
transient controls. Keep MUI's accessibility behaviour.

### Wave 2: shared component layer

Owner: COMP. Files: `preview/ui/components/*.jsx`.
Build the dashboard component set from MUI: Button, TextField, Dialog, Drawer,
Menu, Switch, Tabs, Table, List, Alert, Skeleton, Tooltip and a sheet wrapper.
Apply the behaviour contracts from `docs/24-component-sourcing.md` and
`17-accessibility-kits.md`: focus trap and restoration, Escape dismissal,
visible close, arrow keys, typeahead, label and error association, full state
cycles, and no gesture as the only exit. Verify with the existing focus and
role gates after retargeting.

### Wave 3: shell and D66 navigation

Owner: SHELL. Files: `preview/ui/entry.jsx`, `preview/ui/VisionApp.jsx` or its
replacement, `preview/ui/shell.css`.
One shell with a desktop permanent sidebar and a phone tab bar, grouped by D66:
Today, Work, Money, People, Capture, Growth, Operations, Settings. Navigation
still goes through `window.Etalon.app.jdi()` so history and routing stay
single-source. Visible page titles, search entry with `/` keyboard shortcut,
Actions, Capture and appearance control. Keep 44px targets and focus order.

### Wave 4: screens in D66 groups

Owners: S1 Today and Capture, S2 Work and People, S3 Money, S4 Growth,
Operations and Settings. Each owns only its own `preview/ui/workspaces/*.jsx`
and matching CSS. Use the MUI Dashboard blueprint in `docs/31-template-adoption.md`:
metric row, structured work area, table or list plus rail, responsive collapse.
Prefer fewer real screens over many decorative ones, but keep a readable
overview of every D66 area. Keep all data bindings and action ids; only the
presentation changes.

### Wave 5: gate migration

Owners: GATES for gate scripts, plus the owning screen agent for app defects.
Retarget every gate that reads legacy DOM to the React DOM with unchanged
thresholds. Re-evaluate D68, D69, D70 and D72 exceptions against the new
renderer; none carries over automatically. `pretek` stays on its recorded
ratchet and is rebased only with one owner-approved `PRETEK_ZNOVU` at the end
of this wave, with HEAD, widths, skins and reasons recorded.

### Wave 6: PWA shell and release candidate

Owner: RELEASE. Files: `manifest.webmanifest`, `preview/sw.js`, release
evidence documents. Verify install, icons, offline shell, cache stamp produced
only by `build.py`, and the exact Vercel dry-run file list. No raw data, source
or secrets in the deploy set. Deployment stays an owner action.

### Wave 7: finish line

Integrator only. Run the full 95-gate manifest twice on one unchanged build,
with no `*_ZNOVU` and no hand-edited ratchet. Browser verification in Chromium
and WebKit at 402/768/1440, both skins, increased contrast, reduced
transparency, reduced motion, 200 percent text, keyboard only and accessible
names. Only then update `docs/28-release-readiness.md` sign-off.

## Agent roster

At least six parallel agents stay active: ORCH, BUILD, THEME, COMP, SHELL,
four screen agents S1 to S4, GATES, QA and RELEASE. Each has an owner, goal,
inputs, allowed paths, forbidden paths, verifier, evidence, budget and stop
rule in `docs/26-agent-charters.md`; those charters must be updated for the
new file ownership before Wave 1 starts.

## What is deliberately kept from the D67 work

The measured evidence, the fresh Understand Anything index, the gate coupling
audit, the licence verdicts, the Apple HIG scrape and every fixed gate bug are
kept as history. They are not discarded as data; they become the baseline that
the React gates must match. No commit is rewritten or force-pushed.
