# Local workspace laboratory, SEC01/SEC02

This folder is NOT a production migration. Nothing here activates signup or workspace writes. The only allowed target is the explicitly approved private PostgreSQL17.11 Unix socket:

`/var/folders/7x/j48g50ds3qb8vwhsfcbccl5c0000gn/T/papayai-v101-pg-o02zs0yb/socket`, port `65439`, role `papayai_test_admin`.

The runner rejects TCP, other sockets, non-test database names, mismatched `data_directory`, port and PostgreSQL major version. It strips inherited `PG*` environment settings and ignores psql startup files. All executable test SQL files include `guard.sql` directly, and the runner also guards repository migration execution. Always execute through `harness.py`, not by copying snippets into a SQL editor.

## Commands

Use a fresh name prefixed `papayai_test_`. Bootstrap fails if that database exists; it never drops or overwrites it. Database names below are examples that were used during this session; pick a new suffix for a new bootstrap.

```sh
python3 -m unittest discover -s supabase/tests/workspaces -p test_safety.py
python3 supabase/tests/workspaces/harness.py bootstrap --socket /var/folders/7x/j48g50ds3qb8vwhsfcbccl5c0000gn/T/papayai-v101-pg-o02zs0yb/socket --database papayai_test_workspace_new --logs scratchpad/workspace-new
python3 supabase/tests/workspaces/harness.py isolation-red --socket /var/folders/7x/j48g50ds3qb8vwhsfcbccl5c0000gn/T/papayai-v101-pg-o02zs0yb/socket --database papayai_test_workspace_new --logs scratchpad/workspace-new/red
python3 supabase/tests/workspaces/harness.py expand-audit --socket /var/folders/7x/j48g50ds3qb8vwhsfcbccl5c0000gn/T/papayai-v101-pg-o02zs0yb/socket --database papayai_test_workspace_new --logs scratchpad/workspace-new/expand
python3 supabase/tests/workspaces/harness.py catalog --socket /var/folders/7x/j48g50ds3qb8vwhsfcbccl5c0000gn/T/papayai-v101-pg-o02zs0yb/socket --database papayai_test_workspace_new --logs scratchpad/workspace-new/catalog
```

`isolation-red` intentionally exits1 (psql exits3) on the current repository schema. Never invert or suppress that exit to claim workspace isolation. `expand-audit` passing only proves the declared non-destructive laboratory expansion. The missing isolation remains RED. `controls` can rerun baseline authorization observations without rebuilding the database.

## What is real, what is stubbed

- Real PostgreSQL17, actual RLS evaluation under `SET ROLE authenticated/anon/service_role`, constraints, triggers, transactions, ACL and locks.
- All 25 repository migrations are loaded unchanged in filename order. A SHA256 manifest records their exact content. No original policy is weakened, skipped or replaced for a green test.
- Root explicitly authorized creating only three missing NOLOGIN cluster roles after checking the private cluster identity. `anon` and `authenticated` have no BYPASSRLS; `service_role` does. Existing roles are checked, never changed. No other database, role or server process is modified or stopped.
- `platform-stubs.sql` supplies local `auth.users` and `auth.uid/jwt/role` functions. Claims come from synthetic session GUCs, not verified JWTs. It does NOT implement GoTrue, password login, email confirmation, session revocation or auth.sessions cascades.
- Repo hardening references `public.rls_auto_enable` without defining it. The local stub has the required event-trigger signature and RAISES if called. No event trigger attaches it. Its mere presence is not proof of production auto-RLS behavior.
- Project-level default grants are absent from repo migrations. Explicit laboratory grants permit exercising the repo policies. They are not a claim about current Supabase default privileges or deployed ACL.
- No PostgREST server, Realtime, Storage, Edge Function or actual producer service runs here. A SQL capability result is not a native HTTP contract test. Production canonical definitions/ACL remain missing.

## Meaning of RED

A and B are two explicitly allowlisted synthetic users in the existing intentionally shared model. A can read and update the record named `synthetic-b-client`. That name is a test label, not a real ownership attribute.

The failure proves that the current schema does not implement the planned independent solo-workspace boundary. It is NOT evidence of an incident between today's legacy members, who are intentionally allowed to share. Never infer ownership from display names, `clovek`, `kdo`, requested_by or row authors.

The controls also show outsider denial and service_role BYPASSRLS access. Anonymous access is denied by the existing ACL because the INVOKER je_nas cannot read povoleni; it need not return an empty rowset. The test accepts only zero private rows or the explicit permission-denied SQLSTATE, not arbitrary errors. That denial is not an API availability guarantee.

## Proposed expand, not cutover

`proposed-expand.sql` is local-only draft DDL. It adds workspaces/memberships with an explicit synthetic UID manifest and one membership per user. It adds workspace columns to all 35 operational tables, keeping profily and povoleni under their separate identity/legacy rules.

Backfill uses a constant legacy UUID DEFAULT in ADD COLUMN. PostgreSQL17 stores the missing value in metadata (`attmissingval`) and existing reads see that value without an UPDATE. This avoids firing the existing dotkni_se trigger and changing historical zmeneno timestamps. The audit verifies metadata-backed defaults on all35 tables and unchanged canonical row checksums/counts across all37 original tables after excluding only the new column.

This is NOT lock-free. ALTER TABLE still holds ACCESS EXCLUSIVE locks until transaction end. NOT NULL validation, foreign-key validation, UNIQUE index construction and large-table validation can scan or lock data. The local tiny synthetic dataset measures no production lock duration. A production expansion needs a separately approved lock/backfill plan and target-version check. PostgreSQL reference: https://www.postgresql.org/docs/17/ddl-alter.html#DDL-ALTER-ADDING-A-COLUMN

Global PKs remain. Real inserts show firma1 and seodatahlavni still block a second workspace. tym1, nalezy1, li_settings.key, named account IDs and global natural/document UNIQUE constraints also need an explicit audited cutover. A composite UNIQUE is not a replacement for the old PK.

One representative composite FK, zakazky(workspace_id,klient), is added beside the old FK to prove cross-workspace rejection and column-specific SET NULL(klient) preserving workspace_id on PG17. This is NOT the complete cross-table FK conversion. All remaining FKs, JSON references, uniqueness scopes, RPCs, CAS/version/operation identifiers and producers still require implementation/review.

Membership self-enrollment is denied. The real existing smaz_ucet RPC deleting a legacy member removes its membership but preserves the shared workspace, other member and shared data. This does not establish a complete solo erase/retention contract.

app_capabilities returns ready=false and write_contract=null. No provisioning is enabled. Existing shared business RLS is deliberately untouched; the audit explicitly verifies the shared visibility remains. There is no honest isolation-green claim from this stage.

## Exact rollback effect

expand-audit wraps proposed DDL, test rows and the test auth deletion in one transaction and issues ROLLBACK. It then asserts that proposed workspace tables and workspace_id columns do not exist. All tested DDL/data changes, memberships and test deletion roll back. Baseline repository schema, synthetic baseline rows, initial database creation and initial three cluster roles remain. Sequence increments in PostgreSQL are not generally transactional; this audit does not allocate or promise to roll back business document numbers.

The runner never drops a database or role and never stops the server. Session databases created so far: papayai_test_workspace_20260923_a, papayai_test_workspace_20260923_b, papayai_test_workspace_20260923_c. Root owns eventual cleanup.

## Read-only catalog and remaining authorization

catalog.sql runs BEGIN READ ONLY and exports schema/relation owners, grants, policies, columns/defaults, constraints, indexes, view definitions, function/procedure definitions and ACL/search_path, triggers/event triggers, default ACL, publication membership, extensions and relevant role memberships. It does not read operational rows or auth emails/passwords. Definitions may contain sensitive literals in real projects, so any future approved canonical export must use private evidence storage rather than public commits.

A separate explicitly authorized production preflight is still needed. Do not bypass this local-only runner to obtain it. Live PostgREST/GoTrue configuration, storage buckets, cron/webhooks, Edge Functions and deployed producer credentials/scope require their own inventory. Missing objects in the repository are not proof that they are absent in production.
