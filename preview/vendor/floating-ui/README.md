# Floating UI

Pinned upstream UMD browser distributions, MIT licensed.

- `core-1.8.0.umd.min.js`: `@floating-ui/core` 1.8.0
- `dom-1.8.0.umd.min.js`: `@floating-ui/dom` 1.8.0

Source: https://github.com/floating-ui/floating-ui

Fetched from the corresponding versioned npm distributions on jsDelivr.
Load core before DOM, both before `preview/kresba.js`. The UMD distributions
include their utilities. No CDN call runs in the application.

`kresba.js` uses `computePosition`, a virtual pointer reference or the actual
radial chart element, and `offset`, `flip`, and `shift` middleware. This keeps
the shared chart tooltip within the viewport. A sequence guard prevents an
older asynchronous position from replacing the latest pointer position.
