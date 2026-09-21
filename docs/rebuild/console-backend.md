# Console rebuild: backend lane

Date: 2026-09-08.

Owned changes: `preview/data.js`, `preview/sklad.js`, new direct regression
runner `preview/sklad-nasucho.js`. No schema or real business row changes.

## Implemented

- `MODULY` now contains precisely 15 unique roots, in root-agent order:
  Overview, Jobs, Runway, Cash, Inbox, Clients, Pipeline, Proposals,
  Promises, Calendar, SEO, GitHub, Reports, Automations, Settings.
- CRM `aktivity` participates in uploads, downloads, change detection and
  tombstones. Previously excluded even though migration 0012 was applied.
- Client website writes to verified `klienti.web`; legacy JSONB websites
  remain readable. Labels and custom fields remain in JSONB.
- Database downloads paginate by 200, stable timestamp and primary-key
  ordering, with exact Content-Range count to handle lower server limits.
  A failed page prevents partial local application and cursor advancement.
- Upload acknowledgement removes only the exact queued change it sent.
  Editing the same record during POST retains the later edit. Deleting a
  new record during POST retains a tombstone for a subsequent PATCH.
  Full-upload cleanup also preserves edits made during the request.
- Corrected two obsolete comments claiming local business persistence.

## Real configured backend, read-only evidence

`preview/ucet.js` explicitly targets `bsjsrzrdryrltjoobqdv.supabase.co`.
The connector calls that project Quant. Its public schema contains Papayai
tables, so the display name is not evidence of a different target.

Database metadata checks through the Supabase connector:

- 26 public tables, all 26 with RLS enabled and policies present.
- Migration history includes 0001 through 0012, CRM/SEO migration applied
  under version 20260906132102, and the September 7 hardening migration.
- CRM/SEO columns match the existing frontend typed mappings.
- `klienti`, `kontakty`, `aktivity`, `sekvence`, `schuzky`, `seodata` have
  SELECT/INSERT/UPDATE/DELETE privileges for the API roles and RLS ALL
  policies with `je_nas()` in both USING and WITH CHECK.
- `je_nas()` checks authenticated role plus the allowlisted JWT email,
  not user-editable metadata.
- Counts without reading row contents: clients 462, contacts 294,
  activities 0, SEO snapshots 0.
- Real anonymous REST GET with the configured public key: all six
  CRM/SEO tables returned HTTP 200 and zero visible rows.
- Security advisor: one warning, leaked password protection disabled.
  Remediation: https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection

No migration needed for these fixes. No production data was fabricated,
inserted, updated, deleted, or exported.

## Verification

`node preview/sklad-nasucho.js`, exit 0.
Log: `/tmp/papayai-console-backend-test.log`.

The runner executes the actual source files in a memory-only VM with a
controlled HTTP responder. It checks 15 unique roots; CRM/contact/SEO
roundtrip; activity next-step field mapping; website and labels; editing
and deleting during an in-flight POST; 401 rows over three pages with a
server limit of 137; and unchanged cursor/data after a failed page.

`node --check preview/data.js` and `node --check preview/sklad.js`: exit 0.
Direct forbidden-Unicode scan: zero lines. The skill-referenced
`preview/_pomlcky.py` does not exist in this checkout.

## Boundaries and integration

This proves live schema, grants, migration status and anonymous read
isolation, plus the frontend persistence protocol against a controlled
server. It does not prove a real authenticated browser write, logout/login
roundtrip, or external SEO/GitHub provider credentials. Those require the
actual authenticated app session and are not claimed as verified here.

Root owns build output and complete UI gates. Root should run the final
Graphify update once after integration. Registry display and sidebar are
owned by root; additional SEO module UI is owned by the CRM/SEO lane.

Current download pagination is offset-based with deterministic ordering;
it does not establish a database snapshot across concurrent remote writes.
The existing last-write-wins row-level conflict model remains unchanged.

## Follow-up: Reports and Automations

Additional exclusive ownership assigned by root: `preview/moduly/75-report.js`,
`96-lautomation.js`, `97-pravidla.js`, `preview/screens/30-report.html`,
`42-automation.html`.

Reports:

- CSV now includes financial totals, invoices, job phases, promises and
  merged PRs alongside the GitHub people metrics. Source window dates are
  distinguished from business report dates.
- Text cells beginning with formula operators are escaped for spreadsheet
  import. Numeric values remain numeric.
- A period with only revenue or costs no longer renders as empty.
- Empty report text is refreshed, preventing stale copy content from the
  previous period.
- Scope panel shows sign-in, first-load and pending-write status. Period
  labels accurately say Last week and Last month. Empty state gives
  direct routes to GitHub and Jobs.

Automations:

- Four linked workspace controls replace three incomparable percentage
  rings. Counts retain their own meaning; no fabricated capacity or sum.
- Rule findings moved into the main column with clear operating copy.
  The secondary module navigation stays available without credentials.
- Removed fake static counts and rule findings. Unconfigured state is
  visible before JavaScript runs.
- Refresh retries on demand. Failed reads are cached for one minute so
  editing CRM does not repeatedly hit an unavailable external service.
- Successful response is required for Connected. Error state identifies
  connection failure, and last successful check is visible.
- Missing count information is N/A, not a made-up zero or a truncated
  limit-one response. Authentication and server failures propagate.
- External reads now have a 20-second timeout, no-store cache and rejected
  redirects. Malformed success bodies do not become empty arrays.
- Removed the main shortcut that appended /app to a database URL. The
  secondary shortcut prevents this on Supabase domains too.
- Backup finding now correctly says working data resides in Supabase;
  registry navigation uses actual route ids.

Verification: all three modules plus inline Automation script pass syntax
checks. Focused memory-only VM tests passed CSV formula escaping, financial
section output, Supabase backup copy, exact/missing count behavior,
propagation of HTTP 500 and 401, cached failed reads, and unknown-state copy.
Forbidden Unicode dash scan on the five assigned sources: zero lines.
No build ran in this lane, as root holds integration ownership. Live
LAutomation provider credentials and rendered responsive UI remain root
integration checks, not claims of this lane.

## Mandatory nonvisual gates, final assigned run

All requested commands completed with exit 0. No gate definitions,
baselines, or production data were modified to pass them.

- `node preview/sklad-nasucho.js`: persistence regression scenarios pass.
- `node hunter/nasucho.js`: all checks pass.
- `node tym/nasucho.js`: all checks pass.
- `node seo/nasucho.js`: all 140 checks pass.
- `python3 ios/Papayai/nasucho.py`: wrapper integrity checks pass.
- `python3 ios/Papayai/store.py`: all 27 checks pass, including zero
  secret findings in 398 scanned text files.

Logs: `/tmp/papayai-console-backend-test.log`,
`/tmp/papayai-console-hunter.log`, `/tmp/papayai-console-tym.log`,
`/tmp/papayai-console-seo.log`, `/tmp/papayai-console-ios.log`,
`/tmp/papayai-console-store.log`.

The wrapper and store checks do not prove Xcode compilation, distribution
signing, App Store approval, or a live external-provider run. These are the
documented limits of the gates, not failed checks.
# Console measurement compatibility

The previous gaps run did not measure the shipped console material. The
three gates replaced body classes with skin-den or skin-noc without plochy.
Root corrected all three default skin matrices. This lane also corrected
the gaps diagnostic screenshot class. Previous utilization findings need a
new run in the actual material; they are not proof of current live layout.

Independent console flows exposed additional measurement blind spots:

- mezery now measures the main children, aside children, and outer column
  pair separately, retaining the stacked mobile column gap. Full-stage ink
  utilization and all clipping checks remain. A truly zero-area CSS clip
  is excluded from overflow, not arbitrary sr-only or hidden-overflow UI.
- kompozice measures both independent flows and the stacked pair. Only the
  structural console grid is excluded from grid inheritance; real nested
  data grids and tables still suppress alignment axes as before.
- stul unwraps the structural console layout and context container for
  occupied width. A real main surface counts, an empty aside does not.
  Both columns retain their own child width and overflow diagnostics,
  and independent column overflow contributes to the zero-overflow gate.
- Both scrolling gates include main and aside children in their geometry
  stability signature, so unchanged wrapper size cannot hide movement.

No snapshots, tolerances, or baselines changed. Source-level VM checks
passed for main gap 200, context gap 24, mobile column gap 28, real versus
structural grid inheritance, empty versus populated aside, lane padding
and independent overflow. All three files pass node --check and scoped
git diff --check. No browser run was launched in this lane.
