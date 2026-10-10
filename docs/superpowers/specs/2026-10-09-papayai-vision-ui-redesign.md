# Papayai: Vision UI rebuild specification

**Status:** Approved by the user on 2026-10-09 and amended by the user on 2026-10-10. The binding visual requirements are in [`2026-10-10-papayai-vision-ui-exact-fidelity.md`](2026-10-10-papayai-vision-ui-exact-fidelity.md). Implementation is in progress in the isolated `feature/vision-ui-rebuild` worktree.

## Goal

Rebuild the complete Papayai interface to reproduce the user-provided Vision UI Figma design across every route and surface. Replace the old visual system, including shell, page compositions, typography, color, icons, controls, charts, tables, forms, navigation, states, and responsive behavior. Keep every Papayai business capability and persisted record. Reorganization is allowed only when each resulting screen uses an explicitly mapped Figma frame or template composition and passes the visual checks in the binding fidelity amendment.

## Source of truth

Use the exact Figma file provided by the user as the primary visual source. Use this specification, its binding exact-fidelity amendment, the official implementation source/demo, and current Papayai source/tests as the other inputs. Do not substitute screenshots from the React demo for Figma frames, infer visual details from memory, or use earlier Papayai documents as visual design requirements.

- Primary visual source: https://www.figma.com/community/file/1060952013207459371/vision-ui-dashboard-react-mui-dashboard-free-version
- Official implementation source: https://github.com/creativetimofficial/vision-ui-dashboard-react
- Official demo: https://demos.creative-tim.com/vision-ui-dashboard-react/
- The template source declares MIT licensing in `LICENSE.md` and the source headers. Preserve the required copyright and permission notice for any copied or adapted substantial code.
- The self-hosted Plus Jakarta font uses the Fontsource variable package under the SIL Open Font License; preserve `third_party/plus-jakarta-sans/LICENSE.txt`.
- Papayai currently registers its screens in `preview/build.py:144-230`, static pull-up templates in `preview/build.py:368-370`, and feature navigation in `preview/data.js:2165` onward. Current source and tests, not prior prose, define the feature inventory.

## Approved capability map

| Capability | Papayai coverage to retain | New interface direction |
|---|---|---|
| App shell | Navigation, overview, initial setup, global search, keyboard access, account menu | Reproduce the exact Figma shell frame, navigation, breadcrumbs, account controls, icons, and responsive states |
| Work and relationships | Jobs, job detail and creation, clients, client detail, proposals, pipeline, promises, tasks, board, capture, inbox, search | Map every route to an exact Figma frame or documented composition; use its page structure and components, replacing only Papayai data and actions |
| Money and records | Cash, runway, cashflow, annual forecast, expenses, subscriptions, invoice flow, documents, orders, reports | Use mapped Figma KPI, chart, table, filter, status, form, and surface components with exact tokens and iconography |
| Planning and operations | Calendar, deadlines, meetings, operations, assets, travel, driver overview, recurring commitments | Map each route to the closest approved Figma composition; preserve actions without inventing a different visual system |
| Growth and integrations | SEO, radar, outreach, leads, sends, accounts, replies, automations, GitHub connection and import | Map each route to the Figma component patterns, filters, tables, charts, and detail panels named in the visual matrix |
| Account and data control | Sign-in, account recovery and deletion, settings, data export/import and backup, privacy | Preserve real account and data actions inside the exact mapped Figma frames; no demo identity or legacy account screen |
| PWA and verification | Static app output, offline app shell, gallery, browser tests and build gates | Bundle the complete Vision UI into the existing self-contained PWA; the gallery and every preview must use the same exact design |

## Functional inventory to complete before replacing a feature

The registry currently contains 40 app views and two static pull-up templates. Code also registers the invoice pull-up at runtime. These are inventory inputs, not a requirement to keep 40 separate destinations. The route map below groups every registered view and surface. A separate visual mapping must name an exact Figma frame or approved template composition for each route and surface, plus its components, icons, tokens, states, and screenshot fixture. Task 1 remains open until both behavior and visual mappings are complete; no route may be implemented by guessing its Figma mapping.

The action-level inventory must explicitly cover the current pending code changes in the original checkout: create actions in empty subscription and order states, and invoice draft loading, issued, paid, keyboard focus, and return-focus behavior. Keep those original checkout changes untouched; reproduce their functional outcomes in the new interface.

## Route and surface migration map

This map preserves all registered destinations as capability coverage, not as a promise to keep the same page count. It does not replace the required Figma frame map. Every source fragment, action handler, visual element, and state must be audited before its old presentation is removed.

| Current route | Current label | New destination group | Current implementation source |
|---|---|---|---|
| `uvod` | First run | App shell and account | `preview/screens/21-uvod.html` + current view modules |
| `prehled` | Overview | App shell and overview | `preview/screens/36-prehled.html` + current view modules |
| `nabidka` | Main menu | App shell and navigation | `preview/screens/02-nabidka.html` + current view modules |
| `zakazky` | Jobs | Work and relationships | `preview/screens/04-zakazky.html` + current view modules |
| `zakazka` | Job detail | Work and relationships | `preview/screens/05-zakazka.html` + current view modules |
| `nova` | New job | Work and relationships | `preview/screens/06-nova-zakazka.html` + current view modules |
| `vyhled` | Runway | Money and records | `preview/screens/23-vyhled.html` + current view modules |
| `kasa` | Cash | Money and records | `preview/screens/09-kasa.html` + current view modules |
| `zapis` | Capture, recording | Work and relationships | `preview/screens/10-zapis.html` + current view modules |
| `hromadka` | Inbox | Work and relationships | `preview/screens/11-hromadka.html` + current view modules |
| `hledani` | Search | Work and relationships | `preview/screens/12-hledani.html` + current view modules |
| `klienti` | Clients | Work and relationships | `preview/screens/17-klienti.html` + current view modules |
| `klient` | Client detail | Work and relationships | `preview/screens/18-klient.html` + current view modules |
| `nabidky` | Proposals | Work and relationships | `preview/screens/19-nabidky.html` + current view modules |
| `sliby` | Promises | Planning and operations | `preview/screens/20-sliby.html` + current view modules |
| `terminy` | Deadlines | Planning and operations | `preview/screens/24-terminy.html` + current view modules |
| `kalendar` | Calendar | Planning and operations | `preview/screens/37-kalendar.html` + current view modules |
| `seo` | SEO | Growth and integrations | `preview/screens/50-seo.html` + current view modules |
| `radar` | Radar | Growth and integrations | `preview/screens/26-radar.html` + current view modules |
| `outreach` | Outreach | Growth and integrations | `preview/screens/27-outreach.html` + current view modules |
| `automation-leads` | Leads | Growth and integrations | `preview/screens/38-automation-leads.html` + current view modules |
| `automation-sends` | Sends | Growth and integrations | `preview/screens/39-automation-sends.html` + current view modules |
| `automation-accounts` | Accounts | Growth and integrations | `preview/screens/40-automation-accounts.html` + current view modules |
| `automation-replies` | Replies | Growth and integrations | `preview/screens/41-automation-replies.html` + current view modules |
| `automation` | Automation | Growth and integrations | `preview/screens/42-automation.html` + current view modules |
| `board` | Board | Work and relationships | `preview/screens/29-board.html` + current view modules |
| `report` | Report | Money and records | `preview/screens/30-report.html` + current view modules |
| `ukony` | Actions | Planning and operations | `preview/screens/31-ukony.html` + current view modules |
| `github` | GitHub | Growth and integrations | `preview/screens/32-github.html` + current view modules |
| `pripojeni` | GitHub connection | Growth and integrations | `preview/screens/33-pripojeni.html` + current view modules |
| `prihlaseni` | Sign in | App shell and account | `preview/screens/34-prihlaseni.html` + current view modules |
| `data` | Data and backup | Account and data control | `preview/screens/22-data.html` + current view modules |
| `nastaveni` | Settings | Account and data control | `preview/screens/13-nastaveni.html` + current view modules |
| `soukromi` | Privacy policy | Account and data control | `preview/screens/43-soukromi.html` + current view modules |
| `cashflow` | Cashflow | Money and records | `preview/screens/44-cashflow.html` + current view modules |
| `pipeline` | Pipeline | Work and relationships | `preview/screens/45-pipeline.html` + current view modules |
| `klient-plus` | Client plus | Work and relationships | `preview/screens/46-klient.html` + current view modules |
| `provoz` | Operations | Planning and operations | `preview/screens/47-provoz.html` + current view modules |
| `dokumenty` | Documents | Money and records | `preview/screens/48-dokumenty.html` + current view modules |
| `ridic` | Driver overview | Planning and operations | `preview/screens/49-ridic.html` + current view modules |

| Current surface | New destination group | Current registration |
|---|---|---|
| `kasa-rok` | Money and records | `preview/moduly/20-penize.js` |
| `faktura` | Money and records | `preview/moduly/20-penize.js` |
| `scenarios` | Money and records | `preview/moduly/85-scenarios.js` |

The action, direct data, browser/service, and test-reference inventory is recorded in [`2026-10-09-papayai-vision-ui-parity-inventory.md`](2026-10-09-papayai-vision-ui-parity-inventory.md). It covers 28 modules and 108 literal action keys. Its test-string scan is only a locator, not behavior coverage; dynamic actions and every behavior assertion still require source review before that capability is ported. The same inventory contains the required per-route Figma frame map, currently open. A route or surface is not preserved until both its behavior-level mapping and exact visual mapping are complete.
## Product and data invariants

1. Keep all existing Papayai operations available. Capabilities may be regrouped or renamed only inside the mapped Figma screen compositions; no capability may disappear and no independent Papayai visual system may be invented.
2. Preserve Supabase Auth and the existing data contract. The current single write entry is `D.zmen()` and it notifies registered listeners (`preview/data.js:1503-1524`). Preserve the synchronization behavior in `preview/sklad.js` and session behavior in `preview/ucet.js`.
3. Do not change the Supabase schema or migrations as part of the UI rewrite. Use the current code and tests to prove compatibility.
4. Do not store business data in browser storage. The new UI may use the existing device-preference path only. Keep credentials and tokens out of business data and backups.
5. Keep the production database empty unless the owner enters real data. Never ship template sample rows or fabricated business records.
6. Keep the app self-contained at runtime. Bundle required code and styles locally; do not add CDN, remote font, or remote image dependencies.
7. Preserve sign-in, session expiry, recovery, sign-out, and account deletion behavior. Do not add a fake user or silently enable sample accounts.
8. Make the exact Vision UI design the released product appearance. Replace legacy appearance controls with the equivalent control shown by the mapped Figma design, where one exists. Do not retain an old skin, icon set, token, or style variant.

## UI and interaction requirements

- Treat the user's Figma file as visual truth. Match the exact colors, typography, spacing, dimensions, page compositions, surfaces, icons, component states, and responsive rules. The official React source is an implementation reference, not a substitute visual authority.
- Use the Figma component and icon system throughout all 40 registered views and all three interactive surfaces: `kasa-rok`, `scenarios`, and `faktura`. If a capability has no direct frame, map it to the closest documented Figma composition before implementation. Record any deliberate difference and get user approval.
- Keep Papayai branding, labels, and real owner data. Exclude template marketing chrome, sample records, and demo identity.
- Rebuild every product screen and workflow. Reuse business logic where separable; replace all old UI/UX presentation components and presentation code after behavior parity tests pass.
- Support desktop, tablet, and phone widths. Navigation, dialogs, pull-up content, and data tables must remain usable at narrow widths.
- Keep keyboard navigation, visible focus, screen-reader names and status announcements, safe cancellation of destructive actions, and focus return after closing a dialog or pull-up.
- Empty, loading, error, offline, and populated states must have explicit behavior. Empty states should offer the relevant existing create action where one exists.
- Charts and summaries must use current Papayai data and preserve the meaning of existing calculations. Do not introduce guessed prices, balances, runway, leads, or activity.

## Current source ownership and test coverage map

This is a module-level crosswalk based on the current JavaScript registration and markup. It is not yet the action-level parity proof. Before porting a row, enumerate its button/menu/form actions, data methods, network calls, empty/loading/error states, and exact tests. Literal `data-akce` strings are not a complete inventory because some handlers construct action names dynamically.

| Current source module | Responsibility to preserve | Direct views or surfaces |
|---|---|---|
| `01-guard-odkazu.js` | External-link recovery and guarded routes | shared support, no direct view registration |
| `05-graf.js` | Shared chart rendering helpers | shared support, no direct view registration; surfaces: `kasa-rok` |
| `08-prehled.js` | Overview dashboard and shared summaries | `prehled`; surfaces: `faktura` |
| `10-cas.js` | Jobs, job details, job creation and time-independent workflow helpers | `nova`, `zakazka`, `zakazky`; surfaces: `faktura` |
| `20-penize.js` | Cash, cashflow, yearly cash surface and invoice surface | `cashflow`, `kasa`; surfaces: `kasa-rok`, `faktura` |
| `30-zapis.js` | Capture, inbox and search | `hledani`, `hromadka`, `zapis`; surfaces: `faktura` |
| `40-obchod.js` | Clients, contacts, proposals, promises, pipeline and client-plus views | `kanban`, `klient`, `klient-plus`, `klienti`, `kontakty`, `nabidky`, `pipeline`, `sliby`; surfaces: `faktura` |
| `41-seo.js` | SEO views and client SEO actions | `klient-plus`, `seo` |
| `42-denik.js` | Activity journal and operational timeline helpers | shared support, no direct view registration |
| `50-system.js` | Main navigation, first-run setup, settings, data controls and privacy | `data`, `nabidka`, `nastaveni`, `soukromi`, `uvod` |
| `60-vyhled.js` | Runway view | `vyhled`; surfaces: `faktura`, `scenarios` |
| `65-kalendar.js` | Calendar and meeting/task actions | `kalendar`; surfaces: `faktura` |
| `70-board.js` | Board view | `board` |
| `70-terminy.js` | Deadlines and task actions | `terminy`; surfaces: `faktura` |
| `72-github.js` | GitHub activity view | `github` |
| `73-pripojeni.js` | GitHub connection and import | `pripojeni` |
| `74-ucet.js` | Sign-in and account screens | `prihlaseni` |
| `75-report.js` | Reports | `report`; surfaces: `faktura` |
| `78-ukony.js` | Action list | `ukony`; surfaces: `faktura` |
| `80-revize.js` | Review and findings | shared support, no direct view registration; surfaces: `kasa-rok`, `faktura` |
| `85-scenarios.js` | Scenario view and surface | shared support, no direct view registration; surfaces: `faktura`, `scenarios` |
| `90-radar.js` | Radar findings and owner decisions | `radar` |
| `95-outreach.js` | Outreach workflow | `outreach` |
| `96-lautomation.js` | Automation leads, sends, accounts and replies | `automation-accounts`, `automation-leads`, `automation-replies`, `automation-sends` |
| `96b-automation-management.js` | Automation management and configuration | shared support, no direct view registration |
| `97-pravidla.js` | Rules shared with automation and work flows | shared support, no direct view registration; surfaces: `faktura` |
| `98-bydleni.js` | Contracts, assets, travel and outflow records | `cesty`, `majetek`, `odtok`, `smlouvy` |
| `99-provoz.js` | Documents, orders, tasks, operations and driver overview | `dokumenty`, `provoz`, `ridic`, `ukoly`; surfaces: `faktura` |

Core data mutations and subscription entry points are in `preview/data.js:1503-1524` and its exported API near the end of the file. Supabase transport and queued writes are in `preview/sklad.js`; account/session handling is in `preview/ucet.js`; sync status presentation is in `preview/sync.js`. These remain separate from the React presentation.

Existing tests to map to features include `preview/ux-states-test.js`, `preview/storage-privacy-test.cjs`, `preview/automation-ui-test.cjs`, `preview/automation-profile-ui-test.cjs`, `preview/lautomation-browser-test.cjs`, `preview/odkaz-guard-test.cjs`, `preview/fixture-regression-test.cjs`, `preview/grafy-test.js`, `preview/soucastky-test.js`, `preview/pipeline-design-test.cjs`, `preview/shoda-pipeline-test.cjs`, `preview/console-design-test.js`, `preview/control-states-test.js`, `preview/kompozice-test.js`, `preview/kompozice-motion-test.cjs`, and the remaining current gate scripts. Task 1 must record which specific behavior each test covers and add a test where a current action has no coverage.

## Architecture

- Use React 18 and MUI 5 patterns from the official template, including its Emotion-based components and theme tokens. Keep the bundle focused; do not import unrelated demo pages or dependencies.
- Add a React UI layer under `preview/ui/`. Keep the existing data, Supabase sync, auth, and service-worker responsibilities separate from presentation.
- Provide a small adapter from React to `window.Etalon.data`, auth, sync, and existing business actions. Every write must continue through the current data API. Adapter subscriptions must not leak listeners or create competing copies of business state.
- During migration only, `PAPAYAI_UI=vision` may build the new interface while default output remains unchanged. At release, remove the temporary mode and make Vision UI the default at `/`; `/nahled` must preview the same new presentation. Keep the root service worker and `PAPAYAI_OUT` behavior.
- Keep legacy source only while needed for behavior migration and verification. Before release, delete legacy presentation fragments, styles, skins, icons, fonts, and UI components that have no approved non-visual owner. Retain necessary business/data/auth/sync code, not the old interface.
- Preserve the public `/` app and `/nahled` preview output. The preview may be redesigned, but it must continue to support visual and behavior checks.

## Acceptance criteria

- Every action in the behavior matrix has a reachable replacement and a test or explicit manual verification. Every route and surface has an exact Figma frame or approved template-composition map, with component, icon, token, state, and screenshot evidence.
- Real Supabase sign-in, data loading, create/edit/delete, sync queue handling, export/import, and account flows work with the current schema.
- The self-contained PWA defaults to Vision UI at `/`; `/nahled` shows only the same complete Vision UI. Offline use remains limited to the app shell.
- All page compositions and UI components match their Figma references, not just the shared shell. Token values and icon identity match exactly; layout geometry is within 1 CSS pixel except documented responsive reflow. All non-data, non-antialiasing screenshot differences are fixed or have explicit user-approved exceptions.
- Release output contains no old presentation fragments, CSS, skins, icons, fonts, or components. Existing tests and gates remain intact. Add regression coverage for every route/action, mount, navigation, data subscriptions, forms, dialogs, keyboard focus, empty/loading/error states, and responsive layouts. Never weaken a gate.
- No feature depends on template example data, demo auth, or remote runtime resources.
- Final completion requires the project build and all applicable gates to pass twice on the same build, subject to known external-service availability.

## Explicit non-goals

- No database schema redesign or migration.
- No replacement of Supabase, authentication, GitHub integration, or existing external services.
- No product sample data, sales site, team features, or accounting product.
- No use of earlier Papayai frontend documents as design authority.
- Push every verified commit to the feature branch immediately. Merge the completed work to main only after the required reviews and checks pass and all open repository issues are resolved. Deployment, gate changes, and baseline changes still need their separate approvals.
