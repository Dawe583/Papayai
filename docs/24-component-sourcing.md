# Component sourcing for the Apple HIG rebuild

Measured 17 November 2026 with scrapling basic GET against official pages.
Every rule below comes from a fetched source; nothing here is assumed. The raw
responses and the full catalogue are in the orchestrator scratchpad outside the
repository, and the exact URLs are listed here.

## Why this document exists

D67 keeps one legacy renderer in a single self-contained HTML file built by
`python3 preview/build.py`. The repository does not gain runtime dependencies
for the redesign. External component libraries are therefore read as contracts
of behaviour, states and accessibility, and reimplemented in `preview/knihovna.css`,
`preview/soucastky.js`, `preview/tabulka.css`, `preview/grafy.css` and the
screen fragments.

Behaviour we can reimplement and code we may paste are separate decisions.
Only the first is approved by this document.

## Licences actually fetched

| Source | Licence text | Verdict |
| --- | --- | --- |
| shadcn/ui | `LICENSE.md`: MIT, "Copyright (c) 2023 shadcn" | permissive, still not pasted because of the vanilla architecture |
| Untitled UI React | MIT with an explicit open-source-component limit and a separate PRO licence | permissive inside that limit, PRO boundary unverified |
| Kibo UI | MIT according to official docs and `license.md` | permissive, still not pasted |
| MUI | `LICENSE`: MIT, "Copyright (c) 2014 Call-Em-All" | behaviour only |
| React Aria | `LICENSE`: Apache License, Version 2.0, January 2004 | behaviour only |
| Highcharts | Standard License Agreement: "Software is licensed, not sold"; "any use of the Software on a Public Website requires the purchase of a SaaS License"; explicit AI-agent clause | excluded from pasted code, commercial risk |
| Framer Marketplace | Overview lists Free/Paid filters and many priced items; no outside-reuse terms were fetched | status unclear, excluded from pasted code |

MUI X was not licence-verified. None of the components used here come from
MUI X. Transitive dependencies of the MIT kits were not audited and are not
introduced into this repository.

## Contracts carried into the vanilla layer

- One state contract for buttons, text fields, switches, segmented controls,
  dialogs and sheets: default, hover, press, focus-visible, selected, disabled,
  invalid, loading and empty.
- Focus trap and restoration in dialogs and sheets, Escape and outside
  dismissal, visible close control, background inert, and no gesture as the
  only exit. Sources: MUI Modal, React Aria Modal and FocusScope, shadcn and
  Kibo dialog or sheet documentation.
- Arrow-key navigation, wrap, typeahead through text values, disabled items
  unfocusable, single tab stop in tab groups, proper tab and panel id mapping.
  Sources: React Aria Menu and Tabs, MUI Menu and Tabs.
- Label above field, helper text, error below field, `aria-invalid`, and
  disabled, read-only and required semantics. Sources: React Aria TextField
  and Switch, MUI TextField.
- `role="alert"` and `role="status"` live regions, pending buttons that stay
  focusable with their spinner in the accessibility tree, and focus rings
  driven by keyboard focus rather than pointer focus. Sources: MUI Alert and
  React Aria Button, useFocusRing and Quality pages.
- Chart anatomy worth reimplementing in the project's own SVG layer: axes,
  title, subtitle, caption, tooltip bubble, legend, area fill, no-data and
  loading states, and an HTML-table text alternative. Source: Highcharts API
  root reference. Per-series dash or symbol detail was not verified and is not
  claimed. Sparkline and overscroll patterns were not on any fetched page.

## Motion boundary

From the Framer Marketplace overview, only restrained tab switching, small
accordions, filter layouts and brief copy confirmations are appropriate for a
work dashboard. Spatial galleries, gravity piles, flipping books, ink bleeds,
dither hovers and cinematic crossfades are decoration and are rejected here.
Apple HIG says "Don't mistake delight for decoration" and Papayai's own HIG
skill resolves conflicts in favour of Focus. Lenis is already in the build
order, so no motion dependency is added.

## Sources

- https://ui.shadcn.com
- https://github.com/untitleduico/react
- https://www.kibo-ui.com
- https://mui.com/material-ui/all-components/
- https://react-aria.adobe.com
- https://www.framer.com/marketplace/components/
- https://www.highcharts.com/integrations/nodejs/
- https://www.highcharts.com/license/
- https://api.highcharts.com/highcharts/
