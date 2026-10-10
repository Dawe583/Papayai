# Papayai Vision UI exact visual fidelity amendment

**Status:** User-approved scope correction, 2026-10-10. This amendment is binding for the Vision UI rebuild. It clarifies and overrides any earlier wording that could be read as requiring only a similar shared shell or allowing legacy Papayai visual components to remain.

**Primary visual source:** [Vision UI Dashboard React MUI Figma file](https://www.figma.com/community/file/1060952013207459371/vision-ui-dashboard-react-mui-dashboard-free-version)

**Implementation references:** [Official Vision UI React source](https://github.com/creativetimofficial/vision-ui-dashboard-react) and [official demo](https://demos.creative-tim.com/vision-ui-dashboard-react/). When the Figma file and implementation differ, the Figma file controls visual appearance and the official source explains implementation details. Do not substitute a different Vision UI version or redesign from memory.

## Objective

Replace the complete Papayai front-end presentation with the visual design of the referenced Vision UI template. Apply it to every route, surface, dialog, form, menu, chart, table, empty state, loading state, error state, and account flow. Preserve Papayai business behavior, data, authentication, sync, privacy, and PWA operation. The shipped app must no longer render the old Papayai visual system.

This is not a color-only reskin. Replace the existing layout, navigation, typography, icons, visual controls, component shapes, spacing, colors, shadows, responsive compositions, interaction states, and related presentation code. Retain a legacy business rule or data owner only when it is not itself presentation code and parity tests prove it remains necessary.

## Binding visual requirements

1. Use the exact Figma token values for color, typography, spacing, radii, elevation, gradients, borders, and iconography. Use the template's original fonts and icon assets where licensed. Preserve notices and font licenses.
2. Reproduce the template's page structure and component composition. Map Papayai data and actions into the matching Figma page patterns. If a Papayai capability has no direct Figma page, use the closest documented template composition without introducing a second visual language.
3. Preserve Papayai name, labels, real owner data, business meaning, and all current capabilities. Do not ship template marketing content, example records, sample balances, demo identities, or external runtime assets.
4. Every one of the 40 registered app views and all three interactive surfaces listed by the parity inventory: Year and forecast, Scenarios, and Invoice must have a completed Figma-frame/component mapping and a replacement in the Vision UI. No generic placeholder, old screen, old icon, or `Not ported yet` state may remain at release.
5. Replace legacy presentation elements throughout the app: old shell, screen fragments, old CSS skin rules, old cards, buttons, forms, sheets, navigation, iconography, typography, chart styling, hover/focus/motion states, and gallery previews. Keep only the existing data, domain, auth, sync, and PWA layers that are required to preserve behavior.
6. The Vision UI is the default `/` experience at release. `/nahled` must preview the shipped Vision UI. The generated app and gallery must not include old presentation markup, styles, icons, fonts, or components. Remove the temporary legacy UI path after the replacement passes the parity gate.

## Required mapping before implementation

Extend the parity inventory with one row for every registered route and surface. Each row records:

- Papayai route or surface and every reachable user action
- Exact Figma page, frame, or reusable template composition used
- Template components, tokens, and icons used by the replacement
- Existing Papayai action/data/auth/sync owner
- Empty, loading, populated, error, offline, keyboard, and destructive states that apply
- Existing behavior test and new regression test or explicit manual verification
- Screenshot fixture, viewport, and comparison result

The Figma mapping is visual acceptance evidence, not a claim that a text search found the whole behavior surface. Dynamically built action names, surfaces opened from other routes, account flows, global navigation, and cross-view actions must be traced from source.

## Visual verification contract

1. Capture or export reference frames from the exact Figma file and record their frame names and dimensions. Do not infer a frame from the demo alone.
2. Build deterministic visual fixtures for test use only. They must not write sample business records to production or persist them. Match the Figma frame's visible structure while preserving Papayai's real data contract in production.
3. Compare every route and surface at its matching Figma frame size and at 390, 768, and 1440 CSS pixel widths. Include relevant open, selected, empty, populated, loading, error, keyboard-focus, and reduced-motion states.
4. Require exact equality for design-token values and icon identity. Require layout geometry to remain within 1 CSS pixel of the mapped reference, excluding intentional responsive reflow. Screenshot comparison may mask only dynamic business text/value regions and renderer anti-aliasing. It must not mask shell, layout, component, icon, color, typography, or surface differences.
5. Record screenshot diffs and review each changed region. A mismatch is not accepted because it looks close. Any deliberate exception needs a named Figma frame, a reason, and explicit user approval.
6. Add an automated route-coverage check proving all 40 views and all three interactive surfaces listed by the parity inventory: Year and forecast, Scenarios, and Invoice have a visual mapping and no route falls through to a placeholder. Add build-output checks proving legacy presentation assets and selectors are absent from the Vision app and gallery.

## Product invariants that remain binding

- All current Papayai capabilities and persisted records remain available.
- Supabase Auth, schema, data ownership, sync queue, service worker, and business rules remain unchanged unless a separate approved migration says otherwise.
- Every business write continues through the existing data API. No business data enters browser storage.
- No template sample data, fake identity, guessed balance, remote font, image, script, or runtime CDN is introduced.
- Do not remove legacy presentation source until the feature/action parity matrix and regression tests pass. Its visual runtime must still be absent from the release build.
- Push every verified feature-branch commit immediately. Merge to main only after the full task is complete, required reviews and checks pass, and all open repository issues are resolved. Deployment, gate weakening, and ratchet baseline changes retain their separate approvals.

## Release acceptance

The redesign is complete only when every mapped route and surface passes the functional parity checks and visual verification contract; the generated `/` and `/nahled` use the Vision design by default; no old visual component or visual asset remains in those outputs; all applicable project gates pass twice on the same build; and a final diff review confirms that only presentation code was removed while domain and data behavior remain intact.
