# Papayai Vision UI source fidelity amendment

**Status: PARTIALLY SUPERSEDED by D63 and D64 on 2026-10-11.** Figma frames and Figma-based visual mappings, tokens, and geometry criteria are superseded. D63 makes the pinned official repository the sole UI source and excludes Figma (`docs/rebuild/decisions.md:58-65`). Papayai behavior, interaction, coverage, accessibility, privacy, release, and observable PWA behavior remain binding; visual comparison evidence now uses the pinned upstream source (`docs/superpowers/plans/2026-10-09-papayai-vision-ui-redesign.md:13,19-24,80-88,224-238`).

**Current source:** [Official Vision UI React repository at pinned commit `78762699ec3de2882dda9ee9ea3bec164fc94f88`](https://github.com/creativetimofficial/vision-ui-dashboard-react/tree/78762699ec3de2882dda9ee9ea3bec164fc94f88) (`docs/superpowers/plans/2026-10-09-papayai-vision-ui-redesign.md:7-15`).

## Objective

Replace the complete Papayai front-end presentation with the pinned official Vision UI React repository as the only template source. Apply its layouts, page compositions, components, tokens, icons, and assets to every registered route and interactive surface. Rebuild the PWA shell and lifecycle as required by D64. Preserve Papayai business behavior, data, Auth, sync, privacy, and observable PWA behavior. Figma is outside the scope under D63 (`docs/rebuild/decisions.md:58-65`).

## Binding implementation requirements

1. Use the official Vision UI Dashboard React repository at commit `78762699ec3de2882dda9ee9ea3bec164fc94f88` as the sole frontend template and visual source (`docs/rebuild/decisions.md:58-65`; `docs/superpowers/plans/2026-10-09-papayai-vision-ui-redesign.md:5-9,15-24`). Do not use Figma or treat Figma access, frames, tokens, or comparisons as acceptance criteria.
2. Use upstream page compositions, layouts, components, design tokens, icons, and assets. Where the upstream repository has no direct page for a Papayai capability, document which upstream composition and primitives form the adaptation. Do not retain legacy Papayai visual patterns or invent a second visual system.
3. Keep Papayai identity, labels, business meaning, real owner data, and capabilities. Do not ship template marketing content, example records, sample balances, demo identities, remote runtime assets, or template authentication (`docs/rebuild/decisions.md:62-65`; plan `:19,22,26`).
4. Cover every one of the 40 registered views and all three interactive surfaces in the parity inventory: Year and forecast (`kasa-rok`), Scenarios, and Invoice (`faktura`). Each must have a mapped and implemented Vision UI composition with its applicable actions and states. No generic placeholder, old screen, old icon, or `Not ported yet` state may remain at release.
5. Replace legacy presentation throughout the app, including shell, screen markup, CSS, navigation, cards, controls, forms, sheets, charts, tables, icons, typography, interaction states, and gallery. Remove legacy presentation sources only after feature and action parity and regression checks are proven. The released app and gallery must contain no legacy presentation markup, styles, or assets (`docs/rebuild/decisions.md:62`).
6. Rebuild the PWA shell, service worker, manifest and install path, update lifecycle, caches, and offline app shell as part of the frontend replacement. Preserve the current Papayai PWA behavior and identity, including manifest shortcuts, app-shell precache, update safety, versioning from the built app, navigation fallback while offline, and exclusion of external data endpoints from Cache Storage. D64 makes the PWA replacement mandatory; preserve data, Auth, and sync contracts (`docs/rebuild/decisions.md:67-73`; plan `:22-24`).

## Required mapping before implementation

Extend the parity inventory with one row for every registered route and interactive surface. Each row records:

- Papayai route or surface and every reachable action, including actions launched from another route.
- Exact upstream source paths and the page, layout, or reusable component composition used. When no direct page exists, name the upstream primitives and explain the adaptation.
- Vision UI components, tokens, and icons used, plus the Papayai data, action, Auth, sync, or PWA owner for each behavior.
- Applicable empty, loading, populated, error, offline, keyboard-focus, and destructive states.
- Existing behavior coverage and the regression test or explicit manual check for any uncovered behavior.
- Deterministic screenshot fixture, viewport, and comparison evidence against the same pinned upstream composition.

This map must follow registered views and surface definitions in `preview/build.py` and source behavior in the legacy modules, data, Auth, sync, and PWA layers. Do not infer complete parity from route labels, static keyword scans, or leaf-component tests. Keep unmapped behavior marked open rather than guessing.

## Visual verification contract

1. Render the pinned upstream composition and Papayai adaptation under equivalent browser conditions. Record the upstream source paths, viewport dimensions, and relevant states for each comparison. Do not use Figma exports or inferred Figma frame sizes.
2. Use deterministic test-only fixtures. They must not write or persist sample business records. Preserve real production data boundaries and the existing Papayai data APIs.
3. Capture each mapped route and surface at its applicable upstream reference viewport and at 390, 768, and 1440 CSS-pixel widths. Include applicable open, selected, empty, populated, loading, error, keyboard-focus, and reduced-motion states.
4. Verify token values and icon identities against the pinned upstream source. Review layout, responsive composition, typography, color, spacing, elevation, controls, and interaction states against its rendered composition. Record comparison results and unresolved differences. Do not claim visual parity without measured evidence.
5. Add route and surface coverage proving that all 40 views and all three interactive surfaces are implemented and do not fall through to placeholders. Add build-output checks proving that released app and gallery outputs exclude legacy presentation markup and assets.

## Product invariants that remain binding

- All current Papayai capabilities and persisted records remain available.
- Supabase Auth, schema, data ownership, sync queue, and business rules remain unchanged unless a separate approved migration says otherwise. The PWA implementation is rebuilt under D64 while its required observable behavior is preserved.
- Every business write continues through the existing data API. No business data enters browser storage.
- Do not import template sample data, fake identity, guessed balance, remote fonts, images, scripts, or runtime CDNs.
- Do not remove legacy presentation source until the feature/action parity matrix and regression tests pass. The released Vision app and gallery must not render or include its presentation code.
- Push every verified feature-branch commit immediately. Merge to main only after the full task is complete, required reviews and checks pass, and all open repository issues are resolved. Deployment, gate weakening, and ratchet baseline changes retain their separate approvals.

## Release acceptance

The redesign is complete only when every registered route and interactive surface has documented pinned-source composition and Papayai behavior ownership, implemented interactions and applicable states pass functional parity checks, and deterministic responsive comparison evidence is reviewed against the pinned upstream source. Accessibility checks must cover keyboard focus, accessible names, reduced motion, and dialog focus return where applicable (`docs/superpowers/plans/2026-10-09-papayai-vision-ui-redesign.md:80-88,224-238`). The generated `/` and `/nahled` must use Vision UI by default, with the rebuilt PWA and no legacy presentation markup, styles, or assets in either output. All applicable project gates must pass twice on the same build. A final diff review must confirm that privacy and data-storage invariants, data/domain/Auth/sync behavior, and required PWA contracts remain intact, and that no backend or Supabase contract changed (`docs/rebuild/decisions.md:62-73`; plan `:19-28,228-235`).
