# Workspace reliability

Implemented from the five approved work packages, September 2026. Sources are in `preview/`; generated HTML and the service-worker cache stamp are rebuilt with `npm run build`.

## Loading and saving

Overview distinguishes signed out, initial loading, unavailable and successfully loaded data. A successful empty database download is required before business zeroes appear. The sign-in action remembers the destination. The optional mandatory login gate remains unchanged.

The shared save indicator reads the existing in-memory queue. A failed request keeps its items; acknowledging an older edit does not remove a newer edit. Retry, Settings details and Job conflict review are available from the indicator. Sign-out with queued work offers keep working, retry saving, or explicit discard. Confirmed sign-out clears business data in memory and invalidates late sync responses while preserving device preferences.

`beforeunload` requests the browser's leave warning only while changes remain unsent. Browsers may require prior user interaction and mobile force-close may bypass it. This is not crash recovery: business data and pending changes are never written to device storage.

## Jobs revision contract

Migration `20260914223051_jobs_revision_guard.sql` adds `revize` and `zapis` to `public.zakazky`. `save_job(p_row, p_expected, p_mutation)` is a security-invoker RPC, protected by the existing allowlist and table RLS. It locks the current row, compares the revision, and returns either the acknowledged row or the conflicting server version. Repeating an acknowledged mutation is idempotent. A newer local edit remains queued after an older mutation is acknowledged.

A table trigger rejects writes that omit the mutation/revision contract, including cached legacy clients. Jobs use versioned tombstones rather than hard deletes. Other collections retain their existing whole-record last-write-wins behavior.

Rejected changes stay in memory. The conflict dialog offers review later, use the server version, or deliberate resubmission. Choosing the server version does not count the discarded local change as an acknowledged upload. Resubmitting checks the reviewed revision again: another intervening edit causes another conflict. Closing the tab still loses unresolved local work.

### Release sequence

1. Review the migration and client together. Confirm a current database backup and an owner-controlled test account.
2. Apply the migration in an isolated Supabase environment. Verify an allowlisted user's insert, edit, stale edit, stale delete, retry, and denied non-member access through PostgREST. Run database advisors there.
3. Apply the reviewed migration to the intended production project and release the rebuilt web app as one coordinated change. Cached old clients will have Job writes rejected until they reload. The new client fails closed if the RPC is missing; it has no legacy upsert fallback.
4. Verify real sign-in, save, reload and sign-out on phone and desktop. Confirm two devices cannot overwrite the same Job revision silently.

Safe rollback keeps the revision guard in place and pauses Job editing while a forward fix is prepared. Do not silently restore last-write-wins or drop the new columns: old clients are intentionally rejected. No migration was applied to a hosted database during implementation.

The local database regression runs the actual migration and authorization helper in PGlite PostgreSQL with test roles, plus two actual `sklad.js` clients against its RPC. It verifies SQL behavior and queue races. PGlite serializes connections; it does not replace a multi-connection hosted PostgREST check or a production RLS audit.

References checked before implementation: [Supabase database functions](https://supabase.com/docs/guides/database/functions), [row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security), and [the changelog](https://supabase.com/changelog). No new privileged API key or security-definer function is introduced.

## Search Console sites

Dates and Queries are keyed by the pair of client ID and normalized site address inside the existing `seodata.data` JSON field, under `gscSites`. There is no new SEO table or SQL migration. Changing a client's website produces a different identity; deleting the client does not hide saved imports for its former site.

Select a client site before importing. Dates replace matching dates within that site, retaining other dates. Queries replace matching query text within that site, retaining other queries. The other table is preserved. Existing import limits continue to apply per site. These are merge-by-key imports, not an archive of every query reporting period.

Each table records the latest source filename, import date and reporting period. Dates derive their period from their rows. Queries accept an explicit optional period; missing periods are labelled as unrecorded rather than inferred. Asynchronous file reads capture the target site before reading, so changing selection cannot reroute an import.

Existing root-level arrays remain in **Legacy workspace imports (unassigned)**. A person can explicitly assign them to an empty selected site. Assignment preserves their values and removes them from the unassigned bucket in the same data change. It never guesses the client. Existing manual keyword, content, backlink and AI records remain workspace-wide.

SEO still uses the existing single JSON row and therefore keeps its last-write-wins concurrency limitation. Site scoping prevents imports from different sites mixing in one browser; it is not cross-device conflict protection for SEO.

## Reproducible checks

Install Node.js 22 or later and Python 3.12 or later on Windows or Linux, then from the repository root:

```text
npm ci --ignore-scripts
npx playwright install --with-deps chromium
npm run build
npm test
npm run test:gates
```

`PYTHON` can select a Python executable. `PLAYWRIGHT_PATH` remains an optional override for older commands; the default is now the locked local package. No global `/opt` installation is required. Dependencies are development-only and do not enter the shipped web application.

`npm test` verifies generated outputs are current, runs persistence, state, SQL and SEO regressions, then tests the 402px/1440px browser flows. `npm run test:gates` runs the existing broader gates without relaxing thresholds. Both save logs and diagnostic screenshots under `test-results/` and preserve each command's exit status.

The `Web regression checks` pull-request workflow runs focused checks on Windows and Linux and the broader web gates on Linux. It has read-only repository permissions, uses no production secrets, and uploads diagnostics even on failure. Browser tests intercept public HTTP requests; the older walkthrough permits only its controlled loopback fixture server. Test data and database instances are temporary. Branch-protection enforcement remains a repository-owner setting.
