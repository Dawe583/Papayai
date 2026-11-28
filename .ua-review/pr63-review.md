# PR #63 Review — `fix/db-rls-56`: RLS consistency (issue #56)

**Verdict: APPROVE** — all three highs are correctly fixed; no critical/high defects found. The branch also carries unrelated sync commits (#54/PR61) reviewed only incidentally.

Scope: `supabase/migrations/20261128000001_rls_consistency_fix.sql`, `supabase/tests/rls-consistency.cjs`, `supabase/tests/workspace-rls.sql`. Base definitions cross-checked in `0001_zaklad.sql`, `0002_prihlaseni.sql`, `20261025000000_workspace_membership.sql`, `20261125000000_membership_lifecycle.sql`, `20260927030000_gh_token_sync.sql`, `0006_smazani_uctu.sql`.

## Verification of the five asked points

### 1. Signup trigger gate correctness — PASS
- **Email matching robust**: `lower(p.mail) = lower(coalesce(new.email, ''))` is case-insensitive and fails closed on NULL email (empty string cannot match a real mail key; `povoleni` rows are inserted lowercased in `0002:58-64` — `insert into public.povoleni select lower(u.email)…`). Case variance inside `povoleni` itself is neutralized by the `lower()` on both sides.
- **Exception handler cannot mask the gate**: `exception when others` sits at function level, but the allowlist `if not exists … then return new;` is inside the `begin` block — the `not exists` check itself is *not* swallowable logic; if the check fails (e.g. `povoleni` missing), the handler swallows the error and returns `new` **without provisioning** → fails closed. If the user *is* allowlisted and inserts fail, rollback of the trigger subtransaction and lazy re-provision is the documented intent (`20261128000001:55-59`). Correct.
- Gate runs *before* the advisory lock — fine (no lock leak; lock is xact-scoped).
- `create or replace` preserves the existing `workspace_po_registraci` trigger binding (`20261125000000:176-179`); no re-binding needed. Verified.

### 2. Lazy provision gate — PASS
`join auth.users u on u.id = v_uid and lower(u.email) = lower(p.mail)` is keyed strictly on `v_uid := auth.uid()`, so only the **current** user's email is consulted. `auth.users.email` is server-controlled (GoTrue), not client-influenced, so there is no spoofing path. NULL `u.email` fails closed (`lower(null) = …` is NULL → no join row). Non-allowlisted callers get `42501`. Correct.

### 3. workspace_clen_cte member visibility — PASS
- **No recursion risk**: `private.workspace_role(uuid)` is `security definer` owned by the migration owner (postgres), which bypasses RLS on `workspace_clen` (documented invariant at `20261025000000:92`: the table must never get `FORCE ROW LEVEL SECURITY`). Same pattern already used by `workspace_clen_pis` and all 19 workspace-scoped table policies — this PR adds nothing new on that axis. The existing recursion regression suite `workspace-rls.sql` covers it.
- **Cross-workspace isolation intact**: `uzivatel_id = auth.uid() or workspace_role(workspace_id) is not null` — the second disjunct returns non-null only when the viewer is themselves a member of *that* workspace. `rls-consistency.cjs` asserts the stranger (`evil@stranger.test`) sees 0 rows. PASS.
- The `workspace-rls.sql` update (`<> 1` → `<> 3`) correctly matches the fixture: workspace `aaaaaaaa…` holds exactly 3 memberships (owner + 2 members). Verified.

### 4. pis_profily rewrite — PASS
- **Signup INSERT unaffected**: profile creation at signup happens in `public.zaloz_profil()` (`0002:122+`), a `security definer` trigger owned by postgres; postgres owns `profily` too, so RLS is bypassed (no `FORCE ROW LEVEL SECURITY` anywhere in the repo — grepped). The `uid = auth.uid()` check never applies to that path; `auth.uid()` is NULL at signup anyway, but irrelevant.
- **je_nas() still gates strangers**: `using (uid = auth.uid() and public.je_nas())` — a non-allowlisted authenticated user fails both conjuncts. Redundant but harmless, and consistent with the repo convention.
- **Team read preserved**: `cte_profily` (FOR SELECT, `je_nas()`) still exists from `0001` — permissive policies OR together, so colleagues can still read profiles for display. The migration comment claim holds.
- **No client regression**: `grep -rn "profily" src/` returns nothing — the app never writes `profily` directly; only DB triggers and dashboard do. No caller broken.
- **Bonus tightening**: DELETE on own profile was previously open to any allowlist member; now owner-only. Correct direction; the account-deletion flow (`0006`) runs as security definer and is unaffected.
- `gh_token_sync` (`20260927030000`) does not write `profily` — its RLS is `owner_user_id`-based on its own table. No interaction.

### 5. Regression check on other policies — PASS
- `workspace_clen` write policies (`workspace_clen_prvni`, `workspace_clen_pis`) are untouched; the widened SELECT is the prerequisite for the owner actually *seeing* invitees, which is the stated fix.
- Domain tables' `cte/pis_workspace_*` policies depend only on `workspace_role()`, unchanged.
- `povoleni`, `je_nas()`, `mail_pro_prezdivku` untouched.
- FK references (`workspace_clen.uzivatel_id → auth.users`) — provision inserts run as definer, fine.

## Findings (non-blocking)

**[low] JWT-email vs auth.users-email asymmetry in provision gates.** `je_nas()` reads `auth.jwt() ->> 'email'` (the token claim), while both provision gates read live `auth.users.email`. Around an email change with a not-yet-refreshed token, a legitimate user can transiently pass `je_nas()` but fail lazy provisioning (old JWT email still allowlisted, new live email not — or the reverse). Transient, self-healing on token refresh, and pre-existing in design. No action needed now; worth a comment in a future migration if email-change is ever enabled.

**[low] `workspace_id` unqualified in the policy expression.** `private.workspace_role(workspace_id)` omits the `public.workspace_clen.` prefix used in neighboring policies. Works (column resolves in policy context) and the PGlite test exercises exactly this string; style-only inconsistency with `20261025000000:212` which fully qualifies.

**[low, infra] Test suite skips without PGlite.** `rls-consistency.cjs` exits with SKIP when `@electric-sql/pglite` is absent — verified by running it in a clean worktree (skips, does not fail). Means the gate logic is unverified in environments lacking the module. Pre-existing harness convention per `supabase/tests/README.md`, but CI should install the module or these tests silently protect nothing.

**[nit] Migration comment typo** "cteany uzivatel" (20261128000001:111) — cosmetic.

## Notes on the non-RLS commits riding this branch
The branch includes three sync-engine commits (issue #54 data-loss fixes, PR61 race fixes): outbox-aware merge with `pendingKeys`, synchronous `dataRef` mirroring in `zapsat`, `isoOrNull` replacing fabricated `now()`, truthful FKs, tombstone-only UPDATE for removes, per-row batch fallback, and ack-based outbox reconciliation. Spot-checked: the logic is coherent (remove-wins coalescing, ack keys by `key@queuedAt`, pending rows win merge) and covered by new tests in `records.test.js`/`supabaseSync.test.js`. These are outside the stated PR scope; they deserve their own review pass if they're meant to land together — bundling four distinct fixes in one branch complicates revert granularity. Not a defect, a process observation.

## Evidence highlights
- Signup gate: `20261128000001:29-38` (allowlist check before provisioning, fail-closed)
- Lazy gate: `20261128000001:73-79` (join keyed on `auth.uid()`)
- Member visibility: `20261128000001:95-101`; isolation proven in `rls-consistency.cjs` stranger assertion
- Owner-write: `20261128000001:117-120`; read path preserved via surviving `cte_profily` (`0001:308-319` loop)
- No recursion: `workspace_role` security-definer + owner-bypass invariant `20261025000000:92-93`
