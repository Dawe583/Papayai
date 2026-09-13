# Local UI icons

Papayai ships only the small set of 24 px outline paths used by its controls and status marks. The geometry is derived from Lucide rather than loading an icon font, CDN, React package or the full icon catalog.

- Source: https://github.com/lucide-icons/lucide
- Style: 24×24, `currentColor`, rounded line caps and joins
- License: ISC, with the Feather-derived icons additionally covered by MIT; see `LICENSE`
- Runtime: `preview/ikony.js` upgrades initial and dynamically inserted controls through one MutationObserver.
