# Papayai design system from Apple HIG

Adopted 6 October 2026. Revised 17 November 2026 after decision D67.

Status: this is the Apple HIG visual reference for the web PWA, but it is not
the sole authority on source or product structure. D65 made Vision UI the
visual source and D66 defined the workflow groups; D67 then retired D65 and
returned the visual source to Apple HIG while keeping D66. Where this document
conflicts with D66, D66 wins. Where an Apple quote conflicts with an
implementation choice here, the owner records a new decision rather than
silently choosing one.

Every normative design rule below links directly to Apple. Values that Apple
does not specify are treated as implementation choices and verified in the
browser. The app follows Apple guidance; a browser cannot render Apple's native
SwiftUI or UIKit components pixel-for-pixel.

Known open conflict: Apple's dark-mode page says "Avoid offering an app-specific
appearance setting". Sections of this document still describe System, Light and
Dark as explicit choices, and the app has a separate Liquid Glass toggle. D67
leaves that as a written exception pending an owner decision. No gate was
lowered to resolve it.

## Sources

- [Materials](https://developer.apple.com/design/human-interface-guidelines/materials)
- [Liquid Glass adoption](https://developer.apple.com/documentation/TechnologyOverviews/adopting-liquid-glass)
- [Color](https://developer.apple.com/design/human-interface-guidelines/color)
- [Layout](https://developer.apple.com/design/human-interface-guidelines/layout)
- [Typography](https://developer.apple.com/design/human-interface-guidelines/typography)
- [Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons)
- [Sidebars](https://developer.apple.com/design/human-interface-guidelines/sidebars)
- [Toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars)
- [Search fields](https://developer.apple.com/design/human-interface-guidelines/search-fields)
- [Lists and tables](https://developer.apple.com/design/human-interface-guidelines/lists-and-tables)
- [Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets)
- [Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)

## Apple Developer design hub resources

The six destinations linked from [Apple Design](https://developer.apple.com/design/)
were reviewed and applied according to their platform and licensing scope:

- [Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/)
  set the content/material hierarchy, accessibility behaviors, navigation,
  search, form, list, and toolbar patterns used by the redesign.
- [Design Resources](https://developer.apple.com/design/resources/) provide
  platform kits and official Figma files. The connected Figma account exposed
  Apple's iOS and iPadOS 27 and macOS 27 component libraries through library
  search. Editing the Papayai Figma file is currently blocked by the connector's
  Starter-plan call limit, so no new Figma frames are claimed by this revision.
- [Icon Composer](https://developer.apple.com/icon-composer/) is Apple's Mac
  tool for layered app icons. It is not a web UI kit and is not available in
  this Linux workspace, so the PWA uses its own local SVG icon set.
- [SF Symbols](https://developer.apple.com/sf-symbols/) are designed for
  Apple platform apps. Their assets are not bundled in the web PWA; navigation
  uses the app's own outline SVGs with matching weight and grid.
- [Apple Fonts](https://developer.apple.com/fonts/) provide platform typefaces
  and downloads. The web app uses the system font stack (`-apple-system` on
  Apple devices) and does not redistribute Apple's font files.
- [Apple Design Awards](https://developer.apple.com/design/awards/) were
  reviewed as craft and interaction examples; their product screens and
  assets are not copied.

The linked [Papayai Figma file](https://www.figma.com/design/KmBzXnNPuhftivORj1Cdez)
is the intended editable design destination. It must be refreshed from these
compositions once the Figma connector call limit resets.

## Visual hierarchy

Apple describes Liquid Glass as a functional layer for controls and navigation
that floats above content. In Papayai it belongs on the app dock, important
floating actions, popovers, and modal action surfaces. It does not cover content
cards, data tables, lists, charts, or form fields. Those use standard content
surfaces, with separators and text contrast that remain legible in both system
appearances.

Use the regular Liquid Glass variant for navigation and text-heavy overlays.
The clear variant is reserved for controls over visually rich media; Papayai's
work screens do not have that background. Keep glass effects sparse so they
preserve the content hierarchy.

## Color and appearance

Liquid Glass has no inherent color and reflects the content behind it. Use
system-aware colors for the page, text, separators, focus, and controls. Reserve
the accent for selected navigation, primary actions, and meaningful status.
Never communicate status by color alone. Do not bake the previous Graphite &
Marigold palette into the new visual layer.

Support light and dark appearance and verify the composed foreground against
the actual backdrop. When reduced transparency or increased contrast is active,
replace blur with an opaque system-aware surface and a visible separator.

## Layout and components

- Rebuild the navigation composition, menu grouping, search entry point, and
  Overview hierarchy for narrow and wide screens.
- Keep screen content aligned to a readable measure; use available width where
  the data benefits from comparison, and stack content when it does not fit.
- Use the system font stack and one measured type scale. Keep financial values
  tabular, labels short, and text resizable.
- Give controls clear press, selected, disabled, invalid, and focus states.
  Preserve keyboard access, Escape dismissal, visible focus, and accessible
  names.
- Keep tables scannable with restrained separators, aligned numeric columns,
  and clear row labels. Search provides a persistent label, a useful empty
  state, and a clear action.
- Sheets and dialogs manage focus, provide an explicit close action, and keep
  the background inert while open. A swipe gesture is never the only dismissal
  method.
- Respect reduced motion, reduced transparency, increased contrast, and forced
  color settings.

### Screen compositions

The app no longer forces each task into the same centered stack of equal cards.
`preview/apple-pages.css` assigns a separate reading and action hierarchy to
the 40 routes: Overview is a trajectory dashboard; Jobs uses a pinned queue
beside its workbench; Cash starts with a ledger and inline totals; client views
use directory and relationship layouts; Calendar prioritizes the date canvas
and day inspector; Search and Capture use focused reading measures; Pipeline
uses stage columns; automation screens emphasize their stage-specific signals;
and Settings, privacy, sign-in, and onboarding use quiet narrow measures.
These layouts collapse at small widths while retaining their task order. The
navigation layer remains visually separate from the task content.

### Shared components and navigation

`preview/apple-components.css` defines the shared interaction language:
primary, secondary, quiet, and destructive actions; text fields and validation;
switches and segmented controls; grouped rows and tables; status feedback; and
glass overlays. A full-screen dock wrapper stays transparent so its legacy
material cannot blur the page beneath it. Desktop navigation is grouped into Daily work, Clients,
Growth, Tools, and Settings. The four user-pinned destinations remain on the
phone tab bar, with the full module catalog available from Menu. Keyboard
focus, reduced motion/transparency, increased contrast, and forced colors keep
their platform-aware behavior.

Every route also presents a visible page title. Existing headings remain in
place; screens that only had a screen-reader title now reveal that heading, and
screens without one use their existing route label. This keeps navigation and
the content hierarchy aligned without introducing sample business data.

### Interaction model

Search has named entry points from Menu on touch screens, Command in the desktop
workspace header, and `/` for keyboards. Menu, Actions, Capture, and appearance
selection are visible controls; System, Light, and Dark are explicit appearance
choices. Search no longer depends on pulling from the top edge, and returning to
System no longer depends on holding the appearance control. A sheet can be
dismissed by its visible close control, Escape, or an optional swipe from its
top edge. Form fields keep their own editing keys, while Escape closes the
active sheet or dialog. These paths make gestures supplemental and preserve a
direct, discoverable action for each primary task.

## Icons and empty states

Apple's SF Symbols are designed for Apple's platforms and are not copied into
the shared web bundle. Papayai uses its existing local, license-compatible
outline SVGs on a consistent 24-unit grid. Remove the previous ASCII artwork
and machine-like uppercase ornamentation from every visible screen. Empty states
use one quiet local outline symbol, a clear sentence, and an optional primary
action.

## Engineering boundary

Preserve business data, authentication, synchronization, action identifiers,
and screen routing. Replace visual composition and surface treatment without
changing these contracts. The source is `preview/`; `index.html`, `nahled/index.html`,
and `sw.js` are generated by `python3 preview/build.py`.
