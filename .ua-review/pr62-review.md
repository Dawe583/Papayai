# Review: PR #62 — `fix/brief-auth-55` (auth gate + sync data-loss fixes)

Diff reviewed: `git diff main...fix/brief-auth-55` (2 commits: issue #55 brief auth, issue #54 sync engine).
Note: the worktree is checked out on `fix/domain-math-57`; all branch content was verified via `git show fix/brief-auth-55:...`.

# Verdict: **REQUEST CHANGES**

The issue #55 half (auth gate, migration, scheduler) is essentially correct — gate placement, constant-time compare, fail-closed, header match, CORS, and cron idempotency all check out. But the PR ships a **silent total-failure dependency** in the scheduler and the bundled issue #54 commit **re-introduces a mutation-drop race of exactly the class it claims to fix**.

---

## Finding 1 — HIGH: `remove` after in-flight `create` silently drops the deletion → server row resurrected

**Evidence:** `src/data/supabaseSync.js` (branch), `enqueueOutbox` coalescing rules (~line 648–660):

```js
if (op === "remove" && existing && existing.op === "create") {
  list.splice(idx, 1);
  return list;
}
```

The comment justifies the rule with "*dokud je create ve fronte, server row neexistuje*" — but that invariant **does not hold for an in-flight flush**. The outbox is only acked *after* the flush completes (the new `reconcile` logic, ~line 155–180 of the diff). Sequence:

1. User creates row R → `create` enqueued.
2. Flush starts; `create` upsert succeeds on the server, ack not yet written (or fails to reconcile).
3. While still in-flight / un-acked, user deletes R → `remove` enqueued.
4. Coalescing sees `existing.op === "create"` → **both entries dropped, nothing ever sent**.
5. Server keeps row R (the create did land). Next `pullAllCollections` re-fetches it and `mergeCollection` inserts it as a live local row.

User-visible outcome: a deleted record reappears — a data-integrity regression of precisely the class issue #54 was written to eliminate. Correct handling requires distinguishing "never flushed" from "in-flight/acked" state (e.g. a flushed/acked flag on outbox entries, or only cancelling create+remove when the create is provably un-flushed).

## Finding 2 — MEDIUM: morning brief silently never sends when LinkedIn discovery was never configured

**Evidence:** migration `supabase/migrations/20261128000000_brief_scheduler_auth.sql`:

```sql
select decrypted_secret into endpoint from vault.decrypted_secrets where name='papayai_li_endpoint';
if endpoint is null or endpoint!~'^https://[a-z0-9-]+\.supabase\.co$' then return null; end if;
```

`papayai_li_endpoint` is created **only** inside `public.li_schedule_discovery(project_url)` (`20260919220000_li_backend_secrets.sql:84`), a manual service_role RPC tied to LinkedIn discovery setup. The new migration creates the cron job unconditionally but does not create that secret. On any deployment where discovery was never configured, `brief_digest_tick()` returns null on every tick, forever — morning briefs silently never send, with zero errors anywhere except the absence of pushes. The brief feature has nothing to do with LinkedIn; the dependency is undocumented in `supabase/functions/morning-brief/README.md` (its deployment steps never mention it). Fix: rename/create a purpose-neutral endpoint secret in this migration, or at minimum document the `li_schedule_discovery` prerequisite and add a `brief` config-status surface.

## Finding 3 — LOW: vault↔edge-secret manual copy is a single-point deployment failure, only half-documented

**Evidence:** `index.ts` gate reads `env.BRIEF_SCHEDULER_SECRET`; the migration generates a *random* secret into vault (`papayai_BRIEF_SCHEDULER_SECRET`); README says it "musí být zkopírován do edge secretu … při nasazení". The two sides can never match without a manual copy step that can't be verified by CI. Miss it → every pg_cron tick gets 500 and briefs die silently (fail-closed, but dead). The README documents the copy requirement but the deployment steps (1–5) don't include it as a numbered step. Compare li-discovery, which reads the scheduler secret from the DB at runtime (`li_discovery_server_config`) — morning-brief can't do that, but the deploy checklist should. Not a code defect; operationally fragile.

## Finding 4 — LOW: no regression test for the new migration

Prior scheduler migrations are covered by `supabase/tests/li-backend-secrets.cjs` (PGlite stubs for vault/cron/net, executed twice for idempotency). Nothing references `20261128000000` in `supabase/tests/` — the `brief_digest_tick` SQL (regex, vault lookups, revoke/grant) is completely untested. Given the file is a copy of a tested pattern the risk is low, but the test infrastructure already exists and would have caught Finding 2 (the test would show `brief_digest_tick()` returning null without `papayai_li_endpoint`).

---

## Verified correct (issue #55 scope)

1. **Auth gate placement** (`index.ts`): OPTIONS/405 short-circuit first, then env reads, then the gate at ~line 104–118. The only pre-gate work is `Deno.env.toObject()` and `serviceKey(env)` JSON parsing — no service-role network or DB work. The first `rest()` call happens strictly after the 401 check. ✔
2. **`sameSecret` constant-time correctness**: SHA-256 digest of both inputs, fixed 32-byte XOR-accumulate loop, no early exit in the comparison. `crypto.subtle.digest` is data-independent; input length is attacker-known/non-sensitive. Identical pattern to the reviewed li-discovery implementation. ✔
3. **Fail-closed**: missing `BRIEF_SCHEDULER_SECRET` → 500 for *all* callers including legitimate ones; missing/empty caller header → `sameSecret` short-circuits false → 401. No path to open. ✔
4. **Migration SQL**: `vault.create_secret` arg order `(secret, name, description)` matches both prior art and the test stub; `gen_random_uuid()` is pg_catalog built-in on PG13+, fine unqualified in a migration DO block; `set search_path=pg_catalog` with all objects schema-qualified (`vault.`, `net.`, `pg_catalog`-implicit); revoke/grant identical to the reviewed li-discovery pattern; `cron.unschedule` wrapped in exception-swallowing DO block + unconditional re-`schedule` → idempotent on pg_cron ≥1.4 (unique job names) and on older versions the unschedule clears the way. ✔
5. **Header injection match**: `jsonb_build_object(...,'x-brief-secret',secret)` produces exactly the header `x-brief-secret`; Fetch `Headers.get()` is case-insensitive, and CORS exposes `x-brief-secret` in `Access-Control-Allow-Headers`. ✔
6. **Regression surface**: OPTIONS handling unchanged and still pre-auth; digest flow below the gate is byte-identical; no browser client ever invokes this function (grep across `src/`, `scripts/`, `.github/` — only the vault-scheduled tick calls it), so the new 401 gate breaks no existing caller. E2E tests cover missing secret → 401/no work, wrong secret → 401, correct secret → passes. ✔

## Minor observations (non-blocking)

- The Supabase-credentials check runs *before* the auth gate, so an unauthenticated probe can distinguish configured vs unconfigured deployments (500 vs 401). Negligible information disclosure, standard ordering, not worth reordering.
- Endpoint regex `[a-z0-9-]+` differs from li-discovery's `[a-z0-9]+`; project refs are alphanumeric so both accept real projects — harmless.
- 15-minute cron granularity means up to ~15 min delivery jitter vs the minute-precision subscription time; acceptable and pre-existing design (due logic catches up same-day).

## Sync-engine half (issue #54) — other changes verified sound

- Tombstone-only UPDATE for removes (instead of upserting a column-nulling tombstone row) is correct and closes a real data-loss hole.
- Ack-based reconcile (removing only flushed-and-unchanged entries) fixes the in-flight mutation drop — for entries that *survive* coalescing; Finding 1 is the coalescing hole in the same mechanism.
- Poison-row per-item retry fallback and paginated `pullAllCollections` (1000-row pages) are correct.
- Outbox-aware merge (`pendingKeys` keeping local version over server-trigger-restamped `zmeneno`) is sound.
- `queuedAt` preservation in `enqueueOutbox` appears vestigial (no caller passes `entry.queuedAt` back in — `reconcile` pushes raw items), but harmless.
