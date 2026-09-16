# Premium charts and clean tables implementation plan

## Goal

Remove the raised light table frame from every table family. Rebuild the shared line chart finish used by Runway, Cash, SEO, and Radar into a calm premium data surface.

## Design contract

- Table owners are transparent and shadowless. Row separators remain.
- Numeric cells retain tabular figures, alignment, contrast, and semantics.
- Shared line charts use the existing Papayai surface and ink tokens.
- No nested chart card, dotted wallpaper, text halo, or decorative point field.
- Main lines, uncertainty patterns, zero line, end value, legend, tooltip, keyboard access, and fallback table remain.
- Reduced motion renders the final state without chart entrance animation.
- No new runtime dependency.

## Tasks

1. Add failing assertions to `preview/neu-nasucho.js` for transparent standard, responsive, and CRM table owners.
2. Add failing assertions to `preview/grafy-test.js` for open chart surfaces, hairline guides, no dot raster, clean labels, and reduced motion.
3. Add the shared table neutralization in the late premium CSS layer.
4. Simplify `preview/chart-design.css` tokens and shared line-chart finish.
5. Change `preview/kresba.js` line charts to use guide lines by default instead of a dot raster.
6. Reduce the Runway plot height while preserving axes, exact values, and resize behavior.
7. Build generated outputs and inspect Runway, Cash, SEO, and Radar at phone and desktop sizes in both skins.
8. Run focused chart/table tests, all Papayai gates, Graphify, review, commit, and push only after user instruction.

## Rollback boundary

All behavior and data calculations stay unchanged. Revert the shared CSS, one renderer default, one Runway height value, and test contract to restore the previous finish.
