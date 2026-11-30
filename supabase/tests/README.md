# LinkedIn database contract

`li-worker-contract.cjs` runs migrations 0015 through 0021, the worker
contract twice, and later outreach migrations against isolated PostgreSQL
in PGlite. It uses test fixtures and never connects to Supabase.

From the repository root, any POSIX shell:

```sh
liTestRuntime="${TMPDIR:-/tmp}/papayai-li-db-test"
npm install --prefix "$liTestRuntime" @electric-sql/pglite --no-audit --no-fund
export NODE_PATH="$liTestRuntime/node_modules"
node supabase/tests/li-worker-contract.cjs
```

PowerShell is the same three commands with `Join-Path $env:TEMP` and `$env:NODE_PATH`.

`prime/brany.js` finds that prefix on its own, so the registered gates need
no environment set by hand. Since commit `872f9040` (28. 11. 2026) PGlite is
also a devDependency in the repository's `package.json` - the deliberate
change makes the RLS gate tests run everywhere `npm install` ran instead of
silently skipping. The `/tmp` prefix flow above stays as a documented
fallback for machines without install. These three gates and the separate
`faktury-workspace.cjs` test need it either way. Run the workspace isolation check with the same `NODE_PATH`:

```sh
node supabase/tests/faktury-workspace.cjs
```

Without that install the three gates do not pass and do not stay quiet
about it: `./pglite-bez-modulu.cjs` prints one `SKIP` line naming the
missing module and the install command, and exits 1. That is a deliberate
difference from `migrace-pg`, which exits 0 on a missing PostgreSQL because
`li-hunt-po-uctatech.cjs` and `lead-na-zakazku.cjs` read the migrations as
text instead. These three have no such fallback: without PGlite they check
nothing at all, so a zero here would be a claim nobody measured.

The checks cover account ownership, RLS, stale app writes, queue uniqueness,
single-account leases, the stop switch, pre-click reservations, independent
message eligibility, uncertain outcomes, idempotent completion, and the hunt lease
and weekly cadence as they were before `20260926190000`. They also check that
approved messages and verified invitations can start after hours. PGlite serializes
requests: these checks exercise the PostgreSQL functions but do not replace a
multi-connection concurrency test on a staging database. Working hours are
overridden only inside the test database.

## Which tests need PGlite

`li-worker-contract.cjs`, `li-backend-discovery.cjs` and `li-backend-secrets.cjs`
are the three registered gates that need `@electric-sql/pglite`. The separate
`faktury-workspace.cjs` integration test also needs PGlite and is run directly
with `node supabase/tests/faktury-workspace.cjs` after setting `NODE_PATH` as
above. The remaining tests read migration and source text, or run the code
against an in-memory client, so plain `node <file>` is enough. Registered under
`prime/brany.js`:

| Gate | File | What it holds |
| --- | --- | --- |
| `li-worker-contract` | `li-worker-contract.cjs` | 99 checks in isolated PGlite PostgreSQL: account ownership, RLS, stale app writes, queue uniqueness, single-account leases, the stop switch, pre-click reservations, independent message eligibility, uncertain outcomes, idempotent completion, and the hunt lease with its weekly cadence. The migration list is the reason this gate is worth running: a hardcoded list once let it skip the repository's own new migrations and still report a pass. |
| manual | `faktury-workspace.cjs` | Applies the invoice table and workspace migrations twice in isolated PGlite; checks owner/workspace triggers, cross-owner read/write isolation, removal of the old allowlist policy, and preservation of unassigned legacy invoices. |
| `li-backend-discovery` | `li-backend-discovery.cjs` | 52 checks that the discovery and source-backed outreach SQL stays server-side and account-bound |
| `li-backend-secrets` | `li-backend-secrets.cjs` | owner-only secret writes, no browser reads, boolean status, key validation, empty preserves, service-only config, scheduler URL and the Stop gate |
| `vlastnictvi-dat` | `vlastnictvi-dat.cjs` | owner column and per-user policies, including the account filter for LinkedIn tables |
| `li-job-requeue` | `li-job-requeue.cjs` | requeue inside the claim, before a finished expired lease is released |
| `li-delete-guard` | `li-delete-guard-policy-scope.cjs` | the delete guards on `li_accounts` and `li_leads` |
| `li-hunt-uctaty` | `li-hunt-po-uctatech.cjs` | `20260926190000`: hunt state keyed by account, `hunt_enabled` as the permission, and `lihunt/beh.js` reading and writing only the hunted account's row |
| `lead-na-zakazku` | `lead-na-zakazku.cjs` | `20260926200000`: `li_lead_to_job` as one transaction, and the UI in `preview/moduly/96-lautomation.js` reporting only what the server confirmed |
| `li-rozpocet` | `li-rozpocet.cjs` | Historical static and in-memory contract for `20260927020000`. It intentionally verifies why direct `service_role` INSERT was retained for the deployed older Edge worker; the new migration is exercised by the real-Postgres gate below, not by changing this historical contract. |
| `migrace-pg` | `migrace-pg.cjs` | Starts an isolated local PostgreSQL cluster, applies migrations with fixtures before the four staged migrations, then runs 49 original assertions, nine new ledger assertions in `pg-rozpocet-serazene.sql`, and two real two-session races. Both races require observing the second backend wait on the month advisory lock, then assert that only 100 credits are persisted and the second request is refused. One race uses two RPCs; the other uses a direct NULL-account INSERT followed by an account RPC. No production database is contacted. Without `initdb`, the gate prints `SKIP` and exits 0. |

`migrace-pg` uses `pg-shim.sql` for Supabase-specific roles and services,
`pg-data.sql` for isolated fixture rows, `pg-dukaz.sql` for the original 49
assertions, and `pg-rozpocet-serazene.sql` for the new credit-limit assertions.
The harness removes only the two `create extension` lines for `pg_cron` and
`pg_net`, which are unavailable in bare PostgreSQL. Tests do not exercise
PostgREST, deployed Edge versions or production permissions; they prove the
database functions and triggers against actual PostgreSQL sessions.

What this gate proves that reading text cannot: the plpgsql compiles, `setval`
and `on conflict (account) where account is not null` behave as the text says,
`revoke` and `grant` really hold, the legacy hunt row reaches the configured
account without losing its run count, status or timestamps, **re-running the
migration does not re-enable a hunt the owner switched off**, two accounts hold
independent leases, the idempotency key yields exactly one job, the job number
parses with the same rule as `preview/data.js:5784`, a foreign owner is refused
with `42501`, an empty key with `22023`, and `anon` cannot call the function at
all. The monthly credit limit is proved the same way: under the limit a write
goes through and returns the remainder, over the limit it raises `23514` and
**nothing lands in the table**, the limit follows `li_settings` and changes
behaviour when the key is changed to another number or to something that is not
a number, a write without an account draws on the whole month so the cap cannot
be sidestepped by omitting the column, and neither `anon` nor `authenticated`
can call the writing function. Both of the review findings from 26 September are
covered here, and both were confirmed by mutation: reintroducing `ZAK 2026-001`
and deleting the `hunt_decided` guard each turn this gate red. Removing the
comparison in `20260927020000` turns it red too, with `FAIL  strop neodmítl`.

## Deployment contract

Apply the additive migration after 0021. Existing account ownership starts
unbound on purpose. Each owner signs into Papayai and chooses **Use my account**
for their sending account before their helper can claim work. Binding uses the
authenticated Supabase user ID, never an account label or a copied email.

The helper uses the public project key plus the owner's authenticated session.
It calls `li_claim_job`, `li_begin_job`, then `li_finish_job`. A false begin result
means no browser click. Calling begin twice never authorizes a second click.
Only `done` after positive browser evidence records an action and advances the
lead. Failed or uncertain attempts never count as confirmed deliveries.

An uncertain result keeps its budget reservation and blocks another request for
the same lead and action kind. It needs human review in LinkedIn. A late,
positively confirmed result can finish the original request with the original
lease token; there is no automatic retry and no UI overwrite of helper state.
Changing a running request's recipient or opener is rejected by the database.

Shared hunting requires `autopilot_hunt` to be true and a `li_hunt_state` row for
the account with `hunt_enabled` true, added by `20260926190000`. That row is the
permission, and the account column is the key; `li_settings.hunt_account` stays as
the account the UI has selected and no longer gates anything.
`li_claim_hunt(account_key)` returns a UUID or null, and null for an account whose
row is missing or not enabled. Finish with
`li_finish_hunt(account_key, run_token, success, result_detail)`. A run must stop
before its one-hour lease expires. Only a successful finish advances the weekly
cadence. The UI can read `li_hunt_state`; clients cannot write it directly, so
every read should name its account. The global stop switch blocks new hunt and
sending claims.

The app remains a shared administration surface for allowlisted users. Binding
isolates execution, not visibility of shared lead data. Account reassignment
requires an explicit administrative database change; deleting and recreating a
busy account is not a supported reassignment flow.


