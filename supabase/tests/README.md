# LinkedIn database contract

`li-worker-contract.cjs` runs migrations 0015 through 0021, the worker
contract twice, and later outreach migrations against isolated PostgreSQL
in PGlite. It uses test fixtures and never connects to Supabase.

PowerShell, from the repository root:

```powershell
$liTestRuntime = Join-Path $env:TEMP 'papayai-li-db-test'
npm install --prefix $liTestRuntime @electric-sql/pglite --no-audit --no-fund
$env:NODE_PATH = Join-Path $liTestRuntime 'node_modules'
node supabase/tests/li-worker-contract.cjs
```

The checks cover account ownership, RLS, stale app writes, queue uniqueness,
single-account leases, the stop switch, pre-click reservations, independent
message eligibility, uncertain outcomes, idempotent completion, and the hunt lease
and weekly cadence as they were before `20260926190000`. They also check that
approved messages and verified invitations can start after hours. PGlite serializes
requests: these checks exercise the PostgreSQL functions but do not replace a
multi-connection concurrency test on a staging database. Working hours are
overridden only inside the test database.

## Tests that need no PGlite

`li-worker-contract.cjs`, `li-backend-discovery.cjs` and `li-backend-secrets.cjs`
are the three tests that need `@electric-sql/pglite`; they are not registered in
`prime/brany.js` for that reason. The remaining tests read migration and source
text, or run the code against an in-memory client, so plain `node <file>` is
enough. Registered under `prime/brany.js`:

| Gate | File | What it holds |
| --- | --- | --- |
| `vlastnictvi-dat` | `vlastnictvi-dat.cjs` | owner column and per-user policies, including the account filter for LinkedIn tables |
| `li-job-requeue` | `li-job-requeue.cjs` | requeue inside the claim, before a finished expired lease is released |
| `li-delete-guard` | `li-delete-guard-policy-scope.cjs` | the delete guards on `li_accounts` and `li_leads` |
| `li-hunt-uctaty` | `li-hunt-po-uctatech.cjs` | `20260926190000`: hunt state keyed by account, `hunt_enabled` as the permission, and `lihunt/beh.js` reading and writing only the hunted account's row |
| `lead-na-zakazku` | `lead-na-zakazku.cjs` | `20260926200000`: `li_lead_to_job` as one transaction, and the UI in `preview/moduly/96-lautomation.js` reporting only what the server confirmed |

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
