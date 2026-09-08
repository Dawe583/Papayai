# Console rebuild, 8 September 2026

## Direction and scope

The user's new request explicitly replaces the previous visual direction.
This is a full-width instrument console, not the former left sidebar.
Silver and graphite materials share one light source, four exact depth
recipes (raised, inset, floating, key) and visible keyboard focus.
The new source of material tokens is `preview/neu.css`; layout is
`preview/console.css`. Generated HTML remains owned by `preview/build.py`.

The main menu always exposes exactly 15 destinations: Overview, Jobs,
Runway, Cash, Inbox, Clients, Pipeline, Proposals, Promises, Calendar,
SEO, GitHub, Reports, Automations and Settings. Detail views, sign-in,
capture and supporting tools remain secondary routes, not extra menu items.
Legacy hidden-module preferences no longer remove these destinations.

On desktop the console contains the brand, command search, capture,
day/night switch, account and 15 navigation keys. Working content and
context panels flow independently, avoiding empty grid rows caused by
mixing long main sections with short side sections. Mobile keeps a compact
launcher and the complete 15-module menu.

## References actually used

- Taste redesign skill: https://github.com/leonxlnx/taste-skill
  Existing-stack audit and redesign procedure. The user's explicit complete
  redesign overrides recommendations to preserve a layout. No generated
  business fixtures were copied from reference guidance.
- Awesome Design Skills neumorphism guidance:
  https://github.com/bergside/awesome-design-skills
  Consistent material tokens, raised/inset roles and accessibility checks.
- Floating UI: https://floating-ui.com/
  Actual vendored DOM and core 1.8.0 runtimes position chart readouts with
  offset, flip and shift. Licenses accompany the local scripts.
- Existing Motion runtime remains in use. Shoelace and uPlot were researched
  but are not dependencies of this implementation.

This remains the existing static PWA. It does not migrate to React,
introduce another database, or copy business records into source code.

## Verification boundaries

Detailed module findings live in `console-backend.md`,
`console-charts.md` and `console-crm-seo.md` in this directory.
Source tests and isolated browser fixtures do not prove authenticated
production writes or successful calls to unconfigured external services.
GSC currently uses CSV import; rank, backlink and AI-observation registers
are explicit manual records. Existing scheduled SEO audits remain a
separate source. No live Google OAuth connection is claimed.

Six simultaneous browser suites overloaded the local machine. Those exact
test processes were stopped, leaving user browsers untouched. Subsequent
browser suites run sequentially. Interrupted logs are not successful gates.

## Recorded evidence

- Build `ca96addbde17`: 15 menu modules, 41 internal views and three sheets;
  JavaScript syntax and the no-fabricated-business-data guard passed.
- `preview/neu-nasucho.js`: 164 actual view/skin/width combinations passed.
  This includes real mobile pointer targets, long-press navigation, exact
  material recipes, contrast against all gradient stops and reduced motion.
- `grafy-test.js`, `soucastky-test.js`, `vzhled-test.js` and `shoda-test.js`
  passed. These are focused regressions, not the complete layout gates.
- Live GitHub read with the existing CLI identity Dawe583 returned a complete
  365-day contribution calendar. See the chart lane's evidence and boundaries.

The complete functional and geometric matrix remains integration work until
its final results are recorded. A focused green suite is not an all-green claim.
