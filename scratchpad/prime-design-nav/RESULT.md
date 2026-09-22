# Prime navigation implementation

Integration note: this is the child's intermediate evidence. The parent later
removed the dead Menu-only padding rules instead of activating their selectors,
because shared stage padding preserves the spacing ratchet. Final Menu uses the
same safe-area-aware stage padding as the other screens. The final built test
passed 24 measurements with zero failures. See docs/rebuild/prime-design-review.md.
Logs and screenshots named below remain local evidence, not committed artifacts.

## Ownership

Only `preview/console.css` and new `preview/console-design-test.js` changed by this agent. No build, generated output, commit, baseline gate or external write. Other worktree changes belong to the parent/sibling.

## Changes

- Selected mobile/desktop destinations no longer suppress the existing focus-visible outline.
- Mobile stages own safe-area padding on all four edges. Menu selectors now target `.screen.s-nabidka`, where the class actually exists, not `.view.s-nabidka`.
- At 900-1279px, reserved content offset equals the 240px rail instead of 264px.
- Compact desktop reuses 46px navigation rows, 20px icons and 13/20px text instead of 40px / 18px / 12/18px.
- Desktop `.bok` uses `height:auto` while its inherited `min-height:100%` remains. Previously its fixed height let children overflow and removed bottom padding from the scroll extent; the final focus ring clipped at the viewport. An 8px rail scroll inset also protects the top ring when returning from End.
- Material, selected fill, launcher behavior, data and business calculations unchanged.

## Test method

Run with:

```
PLAYWRIGHT_PATH=/Users/dawe/Developer/Claude-Projects/Papayai/node_modules/playwright ETALON_OUT=scratchpad/prime-design-nav node preview/console-design-test.js
PLAYWRIGHT_PATH=/Users/dawe/Developer/Claude-Projects/Papayai/node_modules/playwright ETALON_OUT=scratchpad/prime-design-nav node preview/console-design-test.js --source
```

Default tests the existing built index. `--source` replaces only the console CSS block in the already loaded style, keeping the exact production cascade order. Appending source would leave deleted outline declarations in force and produce a misleading result. No stylesheet other than console.css is replaced. No test records created. All external requests blocked with existing bezSite(). Skin/device preference is ephemeral in the isolated browser.

Coverage: Den and Noc at widths 320, 375, 402, 899, 900, 1024, 1279, 1280, 1440 and 1920. 900px uses a 600px low window. Four extra portrait/landscape safe-area combinations cover Jobs and Menu. Checks include selected focus, uncut focus ring, arrow/End navigation, min target size, typography, rail/content alignment, no document overflow, final Menu item above dock, launcher opens Menu and forced-colors focus. Reduced motion is enabled.

## Evidence

- `red-final.log`: exit 1, 24 measurements, 60 failures, 0 page errors. Full results in `built-measurements.json`.
- `green-final.log`: exit 0, 24 measurements, 0 failures, 0 page errors. Full results in `source-measurements.json`.
- `focus-clip-red.log`: four additional explicit ring-clipping failures found by screenshot review before adding rail scroll padding.
- Before/after PNGs: `built-*.png` and `source-*.png`. Visually inspected phone Jobs, desktop Jobs, safe-area Menu; no claim of a full screen audit.
- Confirmed measured changes: selected outline 0px -> 2px; compact desktop row 40px -> 46px, label 12/18px -> 13/20px; rail240/stage264 -> rail240/stage240. With portrait top59/bottom34 safe-area, Jobs padding top24/bottom120 -> top83/bottom154. Landscape side59 gives Jobs padding20 ->79px.
- `node --check preview/console-design-test.js`: exit 0.
- `git diff --check -- preview/console.css preview/console-design-test.js`: exit 0.
- Documented `_pomlcky.py` is absent in this checkout. Its attempted invocation is recorded in `pomlcky.log` (exit 2). Direct codepoint scan over both owned files found zero prohibited characters (`punctuation-fallback.json`).

## Integration boundary

Parent must rebuild and run the default test against final output, then full project gates. Do not interpret a source-only green as a completed build or release. No iOS Safari/PWA hardware verification ran. Graph update is left to the integrator to avoid a shared write during concurrent work.
