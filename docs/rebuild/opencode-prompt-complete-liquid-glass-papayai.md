# OpenCode master prompt - Papayai complete Liquid Glass rebuild

## Role and mission

You are the lead product designer, frontend architect, UX researcher, Supabase engineer, accessibility specialist, and QA engineer for a complete rebuild of **Papayai** in `Dawe583/dsakapp`.

This is not a small visual polish. Re-architect the product experience and rebuild the frontend composition so Papayai becomes a clear, premium, mobile-first operating system for David and his small team. The result must feel coherent on iPhone-sized screens first, then scale naturally to desktop and future iOS/macOS clients.

Do not blindly rewrite the repository. First understand it, preserve valuable working behavior, then migrate deliberately. The existing code, Supabase migrations, validation scripts, and documentation are evidence and constraints, not disposable scaffolding.

Source repositories:

- Target product: `https://github.com/Dawe583/dsakapp` - Papayai
- Functional reference for CRM, SEO, calendar, team, dashboard, Supabase, and edge functions: `https://github.com/Dawe583/Synx/`
- Only Synx data to import: **lead records only**. Do not import Synx projects, orders, invoices, tasks, contacts as separate entities, organizations, analytics, automations, chat, or any other Synx dataset unless a field is embedded inside a lead record and is needed to preserve that lead.

## Non-negotiable outcomes

1. Replace the current mixed visual language with exactly one design language: **Liquid Glass**.
2. Remove or retire skeuomorphism, Surface, alternative skins, material-like controls, and competing visual modes. Light and dark appearance may exist, but both are Liquid Glass; they are not separate design systems.
3. Redesign the complete information architecture, navigation, screen composition, responsive behavior, and component system.
4. Rebuild every chart from the data contract upward. Do not merely reskin existing SVGs.
5. Make mobile the primary design target. Desktop is an expansion of the same system, not a separate product.
6. Make CRM and SEO real, connected, usable workflows rather than isolated screens.
7. Improve the calendar into a reliable work planning surface that combines meetings, deadlines, follow-ups, and tasks without duplicating data.
8. Give the team a truthful shared view of ownership, progress, blockers, activity, workload, and next actions.
9. Import **only Synx leads** into the existing Papayai Supabase database, idempotently and without deleting or corrupting source data.
10. Keep the app ready for future native iOS and macOS clients through a stable domain model, typed data contracts, predictable navigation, and platform-neutral business logic.
11. Never invent business data. Empty, loading, error, offline, permission-denied, and partial-data states are first-class product states.
12. Do not finish at a mockup. Implement the working product, database changes, data import path, tests, and visual verification.

## First action: repository and product audit

Before changing code:

1. Inspect `CLAUDE.md`, `README.md`, all current `docs/`, `preview/`, `seo/`, `tym/`, `supabase/migrations/`, `ios/`, and the actual current branch state.
2. Run `git status`, identify the default branch, existing uncommitted work, build commands, and current checks. Never reset, stash, checkout over, or delete existing work.
3. Build a screen and feature inventory from the real code, not only documentation. Identify duplicate screens, dead preview fragments, hard-coded values, duplicated calculations, mock/demo data, old Etalon naming, and all real Supabase read/write paths.
4. Inspect Synx independently. Treat `supabase/schema.sql` as historical if the repository says the live schema is in `supabase/sql/` or migrations. Inspect the actual current lead shape, migrations, RLS, edge functions, and data seam.
5. Produce `docs/rebuild/audit.md` containing:
   - current architecture and dependency graph;
   - all Papayai screens and current routes/modules;
   - all Synx features that should be ported as behavior or reference;
   - data entities and ownership of each field;
   - current chart inventory and data source for each chart;
   - current Supabase tables, policies, triggers, and migrations;
   - risks, unknowns, and proposed decisions;
   - a map of what is preserved, redesigned, merged, migrated, deprecated, or explicitly excluded.
6. Do not start a framework migration until the audit is complete. If the current static renderer cannot support the required product safely, propose and implement a controlled migration to React + TypeScript + Vite, preserving the Papayai Supabase contracts and feature behavior during the transition.

## Target architecture

Prefer this direction after validating compatibility with the real repository:

- React + TypeScript + Vite as the application shell.
- Tailwind CSS for tokens and layout utilities, with a small owned CSS layer for Liquid Glass materials and performance fallbacks.
- Supabase JS for data access, Auth, Realtime, Storage, and Edge Functions.
- A typed domain/data seam. Screens must not contain raw Supabase queries or duplicated business calculations.
- React Router or the existing router, with stable deep links and back navigation.
- Zod or an equivalent runtime validation layer at network/import boundaries.
- Keep the code easy to consume from a future SwiftUI iOS/macOS client: domain types, RPC/API contracts, SQL views, and business rules must not be trapped inside UI components.
- Keep PWA behavior and responsive web behavior production-ready. If Capacitor or another native bridge is proposed, use it only after an explicit compatibility audit; do not add it merely to wrap an unready web app.

If a full migration would risk data loss, use a strangler migration: new shell and design system first, then replace feature surfaces one at a time while old behavior remains reachable until verified.

## Liquid Glass design system

Create one source of truth, for example `src/design-system/` or the equivalent approved structure. Do not leave scattered one-off styles.

### Visual principles

- Translucent layered surfaces with controlled blur, saturation, luminosity, and edge highlights.
- Clear separation between background, glass surface, elevated glass surface, modal glass, and destructive/attention states.
- Liquid Glass is restrained and functional, not a blur applied to every rectangle.
- Use depth, translucency, light, and motion to establish hierarchy; never sacrifice legibility for decoration.
- Use one coherent radius scale, one spacing scale, one border system, and one elevation/material vocabulary.
- Avoid gradients, glow, blur, and opacity stacking when they make text or charts unclear.
- Glass surfaces must have an opaque or low-transparency fallback when `backdrop-filter` is unsupported or too expensive.
- On low-power mobile devices, reduce blur radius and decorative effects without changing information hierarchy.
- Do not create a second skeuomorphic skin or retain a style switch for old materials.

### Tokens to define and document

- semantic colors for light and dark appearance;
- glass fill, glass fill elevated, glass border, glass highlight, scrim, text primary/secondary/tertiary, focus, success, warning, error;
- blur and saturation levels with fallbacks;
- radius scale;
- spacing scale;
- type scale with tabular numerals for metrics;
- shadow/elevation scale;
- motion durations and easing;
- safe-area insets;
- chart palette with color-blind-safe non-color encodings;
- z-index/layer map.

Every token must be used semantically. Do not use raw colors or arbitrary pixel values inside feature screens unless a documented exception exists.

### Mobile-first layout rules

Design and test at minimum:

- 320 x 568
- 375 x 667
- 390 x 844
- 393 x 852
- 430 x 932
- 768 x 1024
- 1024 x 768
- 1280 x 800
- 1440 x 900
- 1920 x 1080

Rules:

- No horizontal page overflow.
- Minimum interactive target: 44 x 44 CSS pixels.
- Respect `env(safe-area-inset-top)`, bottom, left, and right.
- Mobile navigation: compact bottom navigation or a deliberate thumb-reachable rail, with a command/search entry and a clear active state.
- Desktop navigation: persistent rail/sidebar with the same information model, not a different set of destinations.
- Long tables become readable cards or horizontally scrollable data regions with a visible affordance; never squeeze illegible columns.
- Desktop multi-column layouts collapse into a prioritized mobile sequence. Do not simply shrink desktop cards.
- Details open as full-screen mobile views or bottom sheets and as side panels/dialogs on desktop.
- Forms use one-column mobile flow, grouped progressive disclosure, sticky primary action only when it does not hide content.
- Empty states must remain calm and informative; never fill empty space with fake records.
- Use `prefers-reduced-motion`; do not ignore it.
- Keyboard navigation, focus restoration, Escape behavior, reduced motion, and screen-reader names must work on desktop and mobile assistive technologies.

## New product information architecture

First map every old screen into this model. Merge screens when they describe one job. Preserve deep links or provide migration redirects.

### 1. Command Center
One truthful home surface for:

- what needs attention today;
- active work and blockers;
- next calendar items;
- lead and opportunity movement;
- cash/runway summary where real data exists;
- team status and ownership;
- recent activity and notifications.

Do not duplicate the same KPI in five modules. Every number has one source of truth and an explicit period.

### 2. Work
Combine Jobs, tasks, promises, milestones, project timeline, and progress into one workspace:

- list, board, and detail modes;
- owner, status, priority, due date, client, linked lead/contact, blockers;
- activity timeline;
- mobile-first detail view;
- team workload without pretending time tracking exists if it does not;
- clear distinction between planned, active, blocked, delivered, and archived.

### 3. CRM
Combine Clients, Pipeline, Proposals, Contacts, lead activity, follow-ups, and communication history into one coherent CRM:

- leads pipeline with configurable stages;
- client/contact profile and relationship history;
- deduplicated contact records;
- source, tags, owner, status, temperature/score, next action, follow-up date;
- notes, calls, meetings, emails, status changes, and linked jobs;
- mobile-friendly quick actions;
- bulk filtering and safe bulk operations;
- import provenance and source record ID visible to admins;
- no invented totals, names, emails, phone numbers, or deal values.

A lead is not silently converted to a client. Conversion is an explicit action with a traceable event.

### 4. Growth / SEO
Turn the current SEO functionality and useful Synx patterns into a real workspace:

- site/project selector;
- technical SEO audit with checks, severity, explanation, affected URL, and recommended action;
- PageSpeed/mobile performance history where configured;
- search queries, clicks, impressions, CTR, and average position where Google Search Console data exists;
- keyword/intent tracking;
- page and content inventory;
- on-page checklist and content brief;
- internal links and opportunities;
- audit history and trend chart;
- clear distinction between measured data, imported data, calculated scores, and recommendations;
- connection/error/quota states for external providers;
- no fake SEO scores or hard-coded “good” values.

The Papayai app itself may remain `noindex` if it is a private authenticated tool. SEO refers to managed websites/projects, not indexing the private control panel.

### 5. Calendar / Schedule
Replace fragmented deadline, meeting, promise, and follow-up surfaces with one scheduling system:

- mobile agenda as the default mobile view;
- month, week, day, and agenda modes where useful;
- deadlines, meetings, follow-ups, tasks, milestones, and reminders with distinct visual semantics;
- timezone-safe dates and explicit timezone display when relevant;
- create/edit from the calendar and from the linked entity;
- filter by person, project, client, lead, and event type;
- keyboard and touch navigation;
- no duplicate event records for the same source object;
- “today”, “next”, and overdue views that work without opening a month grid.

### 6. Team
Create a shared operating view:

- team members, role, presence/status, current focus, ownership;
- assigned work, active projects, blockers, and upcoming deadlines;
- activity feed with actor and timestamp;
- GitHub contribution data only when actually connected and fresh;
- stale-data indicators;
- privacy boundaries and RLS respected;
- never imply live presence if the source only provides a periodic snapshot.

### 7. Inbox / Capture
Unify quick text/voice capture, unassigned notes, triage, and follow-up creation:

- capture first, classify later;
- link to CRM, work, calendar, or SEO item;
- user confirmation before destructive or consequential classification;
- offline/permission/error states;
- searchable full-text where supported.

### 8. Insights
A single analytics surface for cross-domain trends. Do not duplicate CRM, SEO, cash, or team numbers; link to the source detail. Use clear time ranges and definitions.

### 9. Settings / Connections
One settings area for:

- account and team;
- integrations and connection health;
- appearance only as Liquid Glass light/dark appearance;
- notification preferences;
- data export/import;
- permissions, audit log, and privacy;
- feature/module visibility only if it does not hide critical navigation.

## Chart rebuild - complete replacement

Create a dedicated chart layer with one API and shared interaction rules. Rebuild all existing charts from their domain data contracts. Do not duplicate chart calculations in JSX.

Required chart families where the data exists:

- KPI sparkline with explicit period and missing-value treatment;
- time-series line/area chart for cash/runway/SEO/traffic;
- grouped and stacked bars for pipeline, workload, and revenue categories;
- funnel chart for lead stages and conversion;
- ring/donut only for a small number of parts-to-whole values;
- calendar heatmap for contribution/activity patterns;
- timeline/Gantt-like milestone view only if it remains readable on mobile;
- scatter or comparison plot only where a real decision uses it;
- score/gauge only where a defined score and target exist;
- table fallback for every important chart.

Chart standards:

- responsive without distorting meaning;
- mobile view uses fixed readable marks and horizontal scrolling or reduced time points, never microscopic labels;
- accessible title, summary, data table, keyboard focus, and screen-reader description;
- tooltip works with mouse, keyboard, and touch;
- no tooltip as the only way to discover a value;
- no clipped labels, overlapping legends, decorative duplicate paths, or unexplained axes;
- visible units, currency, timezone, date range, and data freshness;
- null values remain null and are not drawn as zero without a documented rule;
- color-blind-safe palette plus patterns/dashes/labels;
- loading, empty, error, stale, partial, and permission states;
- `prefers-reduced-motion` disables chart animation;
- charts are tested at 390, 430, 768, 1024, and 1440 widths.

Default recommendation to validate rather than blindly assume:

- Bklit UI/shadcn registry for polished chart composition where its MIT chart packages fit;
- Recharts for simple React-composable charts and table-linked SVG charts;
- Apache ECharts only for genuinely complex/high-volume or specialized visualizations;
- one shared Papayai chart wrapper so feature code does not depend directly on multiple chart engines.

## Research-backed tools to evaluate and use deliberately

Perform a current audit of at least these tools, reading official documentation and official GitHub repositories. Record the result in `docs/rebuild/ui-research.md` with current version/date, license, maintenance signal, accessibility, bundle/performance implications, mobile behavior, SSR/Vite compatibility, and exact role in Papayai.

1. **shadcn/ui** - owned, copy/customize component architecture; use as a foundation where appropriate.
   - https://ui.shadcn.com/
   - https://github.com/shadcn-ui/ui
2. **Radix UI** - accessible React primitives; use only if it is the chosen primitive layer for components that need it.
   - https://www.radix-ui.com/primitives
   - https://github.com/radix-ui/primitives
3. **Base UI** - unstyled accessible components from the MUI/Floating UI/Radix lineage; compare directly with Radix before choosing.
   - https://base-ui.com/
   - https://github.com/mui/base-ui
4. **HeroUI** - React/Tailwind component system with React Aria foundations; evaluate for useful patterns, but do not create a competing theme stack.
   - https://www.heroui.com/
   - https://github.com/heroui-inc/heroui
5. **Mantine** - broad React component and hooks ecosystem, including forms, notifications, spotlight, and charts; evaluate against the owned shadcn approach.
   - https://mantine.dev/
   - https://github.com/mantinedev/mantine
6. **Motion (formerly Framer Motion)** - production motion, layout transitions, gestures, and scroll-linked animation. Use `motion`, not the obsolete import name.
   - https://motion.dev/docs/react
   - https://github.com/motiondivision/motion
7. **Bklit UI** - chart and utility components built as a shadcn registry. Chart components are MIT; Bklit Studio is proprietary. Use the open-source components only.
   - https://bklit.com/
   - https://github.com/bklit/bklit-ui
8. **Aceternity UI** - animated React/Tailwind/Motion components and blocks. Treat many items as inspiration or copied code requiring license review; do not add paid/proprietary assets blindly.
   - https://ui.aceternity.com/
9. **Magic UI** - animated React/Tailwind component patterns. Verify current repository/license before adoption; use only permitted source and avoid decorative overload.
   - https://magicui.design/
   - https://github.com/magicuidesign/magicui
10. **Spline / react-spline** - optional lazy-loaded 3D scenes for brand moments or empty states, never a requirement for core navigation or data readability.
    - https://spline.design/
    - https://github.com/splinetool/react-spline
11. **Rive Web runtime** - optional interactive lightweight illustration/micro-interaction layer; clean up runtime instances and lazy-load assets.
    - https://rive.app/docs/runtimes/web/web-js
    - https://github.com/rive-app/rive-wasm
12. **Recharts** - composable React SVG charts, useful for simple accessible dashboard charts.
    - https://recharts.org/en-US/
    - https://github.com/recharts/recharts
13. **Apache ECharts** - Apache-2.0 visualization engine; use only where its capabilities materially exceed the shared chart layer.
    - https://echarts.apache.org/en/index.html
    - https://github.com/apache/echarts
14. **Capacitor** - evaluate as a future native bridge for shared web logic and native plugins, without putting native distribution/install instructions into this redesign.
    - https://capacitorjs.com/docs
    - https://github.com/ionic-team/capacitor

The user specifically mentioned “Bklit UI”; treat that as the chart library above. If another ambiguous library name appears, verify its identity before using it.

### Composition rule

Do not install every library just to claim research. Do not create six overlapping button, dialog, table, or theme systems. Use the research to choose a coherent composition and document rejected alternatives.

A strong default composition to validate:

- Tailwind + owned shadcn-style components;
- exactly one accessibility primitive layer: Radix **or** Base UI;
- Motion for purposeful transitions and gestures;
- Bklit/Recharts behind one Papayai chart abstraction, with ECharts only for justified advanced cases;
- HeroUI/Mantine patterns adopted selectively only if they solve a real gap;
- Aceternity/Magic UI patterns copied only where license permits and where they fit Liquid Glass;
- Spline or Rive only for lazy-loaded, non-critical visual moments.

## Data model and Supabase rules

1. Papayai’s existing Supabase database remains the target source of truth for Papayai.
2. Read every existing migration before adding a new one. Never edit old migrations that may already have run in production; add forward-only idempotent migrations.
3. Preserve existing data and compatibility. No destructive `DROP`, truncation, silent renaming, or irreversible migration.
4. Preserve and strengthen RLS. Every new table/view/function must have an explicit security decision and tests.
5. Never expose a Supabase service-role key in browser code, GitHub, static assets, or client environment variables.
6. Keep external API keys and provider calls in Edge Functions/server-side code.
7. Add typed data contracts and runtime validation for Supabase and external responses.
8. Use database views/RPCs for shared calculations when that prevents inconsistent numbers across dashboard, mobile, and future native clients.
9. Add indexes based on measured access patterns, not guesswork.
10. Add audit provenance to imported records and important CRM/SEO mutations.

### Synx lead import: only this dataset

Implement a secure, idempotent, auditable import from Synx into Papayai. The import must be a separate migration/import workflow, not hidden inside normal page rendering.

Source:

- Synx `leads` records and every lead field currently present in the live schema/migrations/data seam.
- Preserve the complete lead payload that is legally and technically available, including source, status, tags, follow-up date, assignee, notes/metadata, timestamps, organization context, and source record ID where present.

Target:

- Papayai’s CRM model, currently centered around `public.klienti`, `public.kontakty`, and `public.aktivity`. Inspect the exact live columns before implementing.
- A Synx lead becomes a Papayai CRM lead/client record with explicit lead status; it must not silently become a won client.
- Lead contact fields may populate the lead’s contact information. Do not import standalone Synx contacts or unrelated Synx entities.
- Preserve all unmapped fields in a documented, validated provenance JSON field or an explicit extension table, not in an untyped discard pile.
- Store deterministic source metadata such as `source_system = 'synx'`, `source_lead_id`, source organization ID, import run ID, and imported timestamp.

Implementation requirements:

- Prefer a protected Supabase Edge Function or a secure one-time CLI run using server-only credentials. Never run a service-role import from browser code.
- Support `dry_run`, counts, validation errors, duplicate detection, and a human-readable report.
- Make the operation idempotent. Re-running it must update the same mapped records, not create duplicates.
- Dedupe using source lead ID first, then conservative normalized email/phone/name rules. Never merge two records only because their names look similar.
- Do not delete or modify Synx source records.
- Do not delete existing Papayai records.
- Preserve conflicting values and report them for review instead of overwriting blindly.
- Handle nulls, invalid emails, duplicate emails, missing names, deleted/archived source leads, timestamps, and timezone conversion explicitly.
- Create an import ledger with run ID, started/finished time, source/target counts, inserted, updated, skipped, quarantined, error details, and actor.
- Add a rollback strategy that can remove only records created by a particular import run if a verified rollback is needed; never use broad deletion.
- Add SQL/data tests for RLS, idempotency, mapping, duplicates, and rollback boundaries.
- Produce `docs/rebuild/synx-lead-import.md` with mapping tables, environment variables as placeholders only, commands, dry-run procedure, verification queries, and known limitations.

## CRM/SEO/calendar/team behavior to port from Synx

Use Synx as a functional reference and port relevant behavior into Papayai’s architecture, not as permission to copy every screen or duplicate every database table.

Inspect and selectively reuse the ideas behind:

- Supabase Auth, profiles, roles, organizations, and RLS;
- lead pipeline, lead notes, tags, follow-up, assignee, notifications, and audit log;
- SEO audits, PageSpeed data, analytics breakdown, goals, content/blog workflow, and scheduled pulls;
- calendar components, events, recurring tasks, meetings, and follow-ups;
- team board, project/task ownership, activity, status, and workload;
- Realtime updates and push notification boundaries;
- edge function patterns, tests, validation scripts, contrast checks, and data seam architecture.

Where Papayai’s existing model differs, write a mapping decision. Do not create parallel “old CRM” and “new CRM” tables for the same concept.

## No fake data policy

This is strict:

- Do not commit fictional people, companies, leads, emails, phone numbers, addresses, invoices, amounts, testimonials, sample business activity, or fake SEO results.
- Production and preview builds must open in truthful empty states unless real authenticated data exists.
- Test fixtures may exist only in isolated test/preview runtime paths that cannot ship into production or be imported into Supabase.
- Do not hide fake data in aria labels, alt text, chart series, comments, JSON, or seed files.
- Every visible metric must be traceable to a real query or clearly labeled as a local UI test fixture.
- Add or preserve automated fake-data guards.

## Implementation phases

### Phase 0 - audit and decisions

Create the audit, screen map, data map, tool research, dependency decision, and migration strategy. Do not alter production behavior beyond documentation.

### Phase 1 - design-system foundation

Implement Liquid Glass tokens, typography, spacing, safe-area utilities, focus styles, reduced-motion behavior, core primitives, loading/empty/error states, and visual regression harness. Delete/retire alternate visual skin code only after equivalent Liquid Glass coverage exists.

### Phase 2 - application shell and navigation

Implement the mobile-first shell, desktop rail, mobile navigation, command palette, breadcrumbs/back behavior, route transitions, global search, notifications, and responsive detail surfaces.

### Phase 3 - core work and team surfaces

Rebuild Command Center, Work, Team, Inbox/Capture, and shared activity. Connect them to real data and preserve all working Papayai calculations.

### Phase 4 - CRM

Rebuild the unified CRM workspace, contacts, pipeline, lead detail, activity timeline, follow-up queue, proposals, and safe conversion flows.

### Phase 5 - SEO/Growth

Rebuild the Growth/SEO workspace with real data contracts, audit history, keyword/content flows, external integration states, and actionable detail views.

### Phase 6 - calendar and scheduling

Rebuild Calendar/Schedule with agenda-first mobile UX, week/month desktop UX, linked events, deadlines, follow-ups, reminders, timezone correctness, and no duplicate source records.

### Phase 7 - chart system

Replace all charts through the shared chart abstraction. Validate calculations, null states, accessibility, touch/keyboard behavior, and responsive geometry.

### Phase 8 - Synx lead import

Implement the dry-run import, mapping, idempotency, RLS, audit ledger, verification, and only then allow a real import run through the approved secure path. Keep this phase limited to Synx leads.

### Phase 9 - iOS/macOS readiness

Make the web product safe to consume from future SwiftUI clients: stable routes/contracts, platform-neutral domain services, notification/event semantics, offline/error boundaries, and documented capability gaps. Do not invent native-only features that the current backend cannot support.

### Phase 10 - hardening and handoff

Run the full test suite, visual matrix, accessibility audit, performance audit, data integrity checks, security checks, and production build. Update README/docs and produce a concise implementation report.

## Verification gates

Do not report completion until all applicable gates pass and their output is recorded:

- TypeScript typecheck.
- Lint and format checks.
- Existing Papayai build/check/projdi/graphify checks where still applicable.
- Existing Synx tests relevant to ported behavior.
- Unit tests for domain calculations and mapping.
- Integration tests for Supabase reads/writes and RLS.
- E2E tests for login, navigation, CRM lead lifecycle, calendar event lifecycle, SEO audit view, team view, search, and mobile back behavior.
- Visual regression at all required mobile/tablet/desktop widths and light/dark Liquid Glass appearances.
- WCAG 2.2 AA-oriented checks: contrast, focus visibility, labels, keyboard navigation, target size, reduced motion, screen-reader landmarks, chart alternatives.
- No horizontal overflow and no clipped text at supported widths.
- Performance budget: lazy-load charts/3D/large modules; avoid blocking the first mobile render with Spline, Rive, or non-critical libraries; measure bundle and interaction costs.
- Security review: no secrets committed, no service-role key in client bundle, RLS verified, imported PII handled deliberately, and external provider errors fail safely.
- Data integrity: no fabricated production data, no destructive migration, exact lead-only import counts, idempotent re-run, and rollback boundary verified.

## Working rules for OpenCode

- Work in a feature branch such as `feat/papayai-liquid-glass-rebuild` unless the repository’s current workflow requires another name.
- Commit coherent phases with descriptive messages. Do not make one opaque mega-commit.
- Do not rewrite or delete history.
- Do not use `git reset --hard`, broad `rm`, or destructive database commands.
- Do not commit `.env`, credentials, service-role keys, tokens, customer data, or real lead exports.
- Use placeholders in docs and test fixtures.
- When a requirement is ambiguous, choose the safest reversible option, document it in `docs/rebuild/decisions.md`, and continue unless it changes data ownership, privacy, destructive behavior, or external communication.
- Before any external write, migration execution, production import, or deletion, stop at a clearly named approval boundary and show the exact scope and expected counts.
- Keep UI text in the product’s current user language unless localization is being introduced deliberately. Do not mix languages inside a single flow.
- Use real empty states instead of filling gaps with invented content.
- Keep the design system coherent. A library is not a design system; Papayai owns the final visual language.

## Definition of done

Papayai is done only when:

- the app has one coherent Liquid Glass design language;
- mobile is the primary, readable, touch-safe experience;
- desktop is the same product expanded, not a separate composition;
- all important screens are consolidated into the new information architecture;
- CRM, SEO, calendar, team, work, inbox, search, notifications, and dashboard workflows use real data;
- charts are rebuilt through the shared accessible chart layer;
- only Synx leads are imported into Papayai, with complete provenance, idempotency, auditability, and no unrelated Synx data copied;
- existing Papayai data and RLS are preserved;
- no fake production data remains;
- future iOS/macOS clients have stable data/domain contracts;
- tests, visual checks, accessibility checks, performance checks, and documentation pass;
- the final report lists changed files, migrations, commands run, test results, known limitations, and any approval still required.

Start now with Phase 0. Do not skip the audit, do not invent data, and do not implement a superficial theme swap.
