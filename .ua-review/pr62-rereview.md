# PR #62 Re-review — fix/brief-auth-55 (2026-11-28)

**Verdict: APPROVE**

Diff verified: `git diff origin/main...origin/fix/brief-auth-55` — 5 files, +258/−5. Branch head `55ebd3d8` sits directly on `origin/main` `14635047` (rebased).

## Prior findings — resolution status

### 1. HIGH — stale sync commit with create+remove coalescing — **RESOLVED**
Branch contains exactly 2 commits (`542891c6` auth gate, `55ebd3d8` configure RPC) on top of `14635047` (origin/main). No sync commits, no coalescing logic in the diff at all. The diff touches only morning-brief function files, the new migration, and the new PGlite test.

### 2. MEDIUM — brief_digest_tick silently null when papayai_li_endpoint missing — **RESOLVED**
`supabase/migrations/20261128000000_brief_scheduler_auth.sql`:
- Dedicated `papayai_brief_endpoint` vault secret replaces the shared `papayai_li_endpoint` dependency entirely (grep confirms no reference to `li_endpoint` in tick).
- New `public.brief_configure_scheduler(p_endpoint text)` RPC (lines 25–39) with input validation `^https://[a-z0-9-]+\.supabase\.co$` raising an exception on invalid input.
- Tick now raises `warning` with actionable message and returns null (fail-closed, no silent mystery) for both missing endpoint and missing scheduler secret (lines 50–58). Warning-not-exception is correct for a cron job: pg_cron logs warnings, and raising an exception would surface identically in `cron.job_run_details` while being noisier — either is fine, and the README documents verification (`select public.brief_digest_tick()` must return request id).

### 3. LOW — missing deployment checklist — **RESOLVED**
`supabase/functions/morning-brief/README.md` step 4 documents copying the vault secret into edge secret `BRIEF_SCHEDULER_SECRET` (`supabase secrets set`), step 5 documents `select public.brief_configure_scheduler('https://<ref>.supabase.co')` as a mandatory step, step 6 documents verification. New "Autentizace (issue #55)" section explains the model.

### 4. LOW — no PGlite regression test — **RESOLVED, VERIFIED PASSING**
`node supabase/tests/brief-scheduler-auth.cjs` → exit 0:
```
brief-scheduler-auth: vault secret, configure RPC validace, fail-closed tick a granty overeny.
```
Covers: secret creation + entropy, fail-closed tick without endpoint, RPC rejection of `http://evil.example.com`, accept+update branches of configure, service-only ACLs, migration re-run idempotency.

## New-diff defect scan

- **`vault.update_secret` signature**: correct. Documented Supabase signature is `vault.update_secret(secret_id uuid, new_secret text, new_name text default null, new_description text default null)` — the 2-arg positional call in the migration matches and is consistent with existing repo usage (`20260919220000_li_backend_secrets.sql:44`, `:85`). The PGlite shim mirrors the same 2-arg shape.
- **revoke/grant**: `revoke all ... from public,anon,authenticated` + `grant execute ... to service_role` applied to both new functions; test asserts the ACLs. Note `public` here is the PUBLIC pseudo-role — correct spelling.
- **Cron idempotency**: `cron.unschedule` in a `when others then null` do-block followed by `cron.schedule` — re-running the migration cannot create duplicate jobs (test 7 verifies exec-twice). Grep confirms no prior migration scheduled `papayai-morning-brief`, so no clobbering of an older job definition.
- **Edge handler auth gate** (`index.ts:103–117`): fail-closed — missing server-side `BRIEF_SCHEDULER_SECRET` → 500, wrong/missing `x-brief-secret` → 401, compared via fixed-length SHA-256 digest XOR loop (constant-time over equal-length digests). Auth check runs before VAPID config check, so no oracle distinguishing config states for unauthenticated callers. CORS allow-headers extended with `x-brief-secret`. e2e tests cover no-header-401, wrong-secret-401, right-secret-passes.
- **Endpoint regex**: `[a-z0-9-]+` permits leading/trailing hyphens — cosmetically loose but harmless for a self-configured, service-role-only setting; not a defect.
- **e2e test**: `post(null)` correctly omits the header (default param only applies to `undefined`); asserting `notEqual(good.status, 401)` is a weak-but-sufficient gate check given other tests cover the happy path.

## Minor non-blocking nits (not defects)
- README numbered list has two items numbered "5" (markdown renders fine, cosmetic).

No blocking defects found. All four prior findings verifiably resolved.
