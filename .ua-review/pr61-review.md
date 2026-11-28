# Review PR #61 — `fix/sync-critical-54` (issue #54 sync data-loss fixes)

Reviewed diff `main...fix/sync-critical-54` plus surrounding code in `src/data/supabaseSync.js`, `src/data/store.js`, `src/data/records.js`. Tests: `node --test src/data/supabaseSync.test.js src/data/records.test.js` — **0 fail** (all new regression tests pass).

## What the PR correctly fixes (verified)

1. **Tombstone-only removes** — `flushOutbox` now sends `.update({id, smazano: true, zmeneno}).eq("id", item.id)` for removes instead of upserting the full row. supabase-js chaining `.update(tombstone).eq("id", id)` is correct usage (PostgREST PATCH with `?id=eq.<id>`). Upserting a stripped tombstone would indeed have zeroed all domain columns — this was a genuine critical bug, now fixed. Update on nonexistent row is a no-op, which is correct semantics.
2. **Ack-based outbox reconcile** — verified end-to-end:
   - entries **flushed** are removed from storage (key+queuedAt in `ackKeys`) ✓
   - entries **failed** stay: they land in `remaining` → excluded from `ackKeys` → survive filter ✓
   - entries for collections **never attempted** (mid-loop identity error) are pushed into `remaining` before break (`supabaseSync.js:810-816`), so they also survive ✓
   - entries **mutated mid-flush** survive: a fresh user edit re-enqueues with a *new* `queuedAt` (no production caller passes `queuedAt`, and `enqueueOutbox` generates `now` for entries without it), so `ackKeys` entry `key@oldTs` does not match `key@newTs` ✓
   - early-return paths (`empty`, `unconfigured`, `user-unverified`, initial identity error) skip reconcile entirely but also never write, so nothing is lost ✓
3. **queuedAt preservation** — `coalesceOutbox` re-enqueues persisted entries; because `entry.queuedAt` is honored, the snapshot stays version-stable across the in-flight flush window. First-enqueue semantics intact (fresh user mutations carry no `queuedAt`). No collision risk except a pathological same-millisecond edit, which is not realistically reachable.
4. **create+remove cancel** — the key insight holds: if the create was fully flushed in a *prior* cycle, it is no longer in the outbox, so `existing` is null and the remove stands alone. Verified correct for the steady-state case (but see Finding 1 for the in-flight window).
5. **Pagination** — `.range(from, from + PAGE - 1)` is correct: PostgREST `range` is **inclusive** on both ends, so pages are `[0,999]`, `[1000,1999]`, no overlap, no gap. Termination on `batch.length < PAGE` correct.
6. **mergeCollection pendingKeys** — key format matches exactly (`collection + ":" + String(row.id)` on both sides, `store.js:317` vs `records.js:131`). Leads merge unaffected: `pendingKeys`/`collection` options omitted for leads → `isPending` always false → pure LWW, correct since leads have no outbox (read-only pull).
7. **Poison-row fallback** — batch failure falls back to per-row upserts; single-write batch failure does not retry (correct — it IS the single row).

## Findings

### 1. HIGH — create+remove cancel is incorrect when the create is **in-flight**, causing silent server-side resurrection of user-deleted data
`src/data/supabaseSync.js:653-656`

```js
if (op === "remove" && existing && existing.op === "create") {
  list.splice(idx, 1);
  return list;
}
```

Repro timeline:
1. User creates note → `queueMutation` enqueues create → `scheduleBackgroundFlush` fires flush **A** after a 150 ms debounce.
2. Within that window (or during slow network while flush A is in flight), user deletes the note → `enqueueOutbox` reads the storage outbox, finds the create, **splices it out — the pair is cancelled**.
3. Flush A is already operating on its own snapshot (`const queue = coalesceOutbox(outbox)` taken at entry). It upserts the create to the server and acks it. The ack filter sees the entry already gone from storage — reconcile keeps the empty outbox.
4. Result: **the row lives on the server with no tombstone ever sent**. Next `pullAllCollections` merges it back via `mergeCollection` and the deleted note **resurrects in the UI** — permanently, since the server trigger re-stamps `zmeneno` on upsert making it win or tie LWW. (If instead the create *fails*, it is re-added to the outbox by the `remaining` reconcile loop — the user's delete was never recorded, so the row is created on the next retry and likewise resurrects.)

The cancel rule is sound only for creates that have **never left the outbox**. Since enqueue-time cannot distinguish "create not yet attempted" from "create in-flight right now", the safe rule is: **convert create+remove into a plain `remove`** (upsert-then-tombstone ordering within a flush is per-entry anyway, and a tombstone update on a never-created row is a harmless no-op). This also matches how the PR treats remove-after-remove. Severity high rather than critical because the window is narrow (debounce + in-flight duration), but it is a data-integrity loss exactly of the class this PR set out to fix, and it is *more* likely under the slow-network conditions where the rest of the PR matters most.

### 2. MEDIUM — updateRecord/removeRecord now compute the outbox payload from a possibly stale `dataRef`; rapid consecutive mutations drop fields
`src/data/store.js:552-558` (updateRecord), `569-573` (removeRecord)

```js
const patchedRows = patchRecord(dataRef.current[collection] || [], id, patch);
const updatedRow = patchedRows.find(...) || null;
zapsat(collection, (rows) => patchRecord(rows, id, patch));
if (updatedRow) queueMutation(collection, "update", updatedRow);
```

`dataRef.current` is only refreshed when the React `setData` updater **actually executes** (inside `ulozitOdolne`). In React 18, updates are batched: two synchronous `updateRecord` calls on the same row within one event handler both read the *pre-batch* `dataRef`. The second call's `patchedRows` does not contain the first call's patch, and since the second enqueue **replaces** the first in the outbox (same key, `list[idx] = item`), the first patch's fields never reach the server — local UI is correct (functional updaters compose), but the synced payload is missing fields. Silent server-side data loss of the same class this PR fixes elsewhere.

The PR's diagnosis of the original bug is correct (capture-inside-updater could indeed skip enqueue since updaters run at render time, after the synchronous `if (updatedRow)` check). But the fix trades it for a stale-read. The clean fix: update `dataRef.current` synchronously in `zapsat` (compute `next` outside the updater too, mirroring `removePaymentRecords` which already does exactly that at `store.js:585-588`), or chain patches. Note `removeRecord` has a milder variant: tombstone content doesn't matter much since only `id/smazano/zmeneno` are sent.

Reachability is real but uncommon: most views issue one mutation per event handler; programmatic double-updates (e.g. a handler that updates the same row twice, or rapid double-clicks within the same batch) hit it. Medium.

### 3. LOW — reconcile re-adds failed mutations after `clearAllData`/`replaceAllData` during an in-flight flush
`src/data/supabaseSync.js:872-884`

The comment claims entries in `remaining` that no longer exist in the current outbox are re-added "typicky po clearAllData/restore" — i.e. deliberately. If the user clears the workspace (`clearAllData`, `store.js:843` writes `[]`) while a flush with failing entries is in flight, those entries are resurrected into the outbox and their data will be pushed to the server again after the user explicitly wiped. This contradicts the user's destructive intent. Window is narrow (in-flight + failure + wipe within seconds) and the trade-off is defensible (favoring no-data-loss), but it is at minimum surprising and should be a conscious decision — the comment suggests the opposite reading ("uživatel je mohl mezitim smazat z fronty" yet then re-adds anyway). Consider dropping the re-add loop entirely: nothing in the codebase removes individual outbox entries other than reconcile itself, so `missing` can *only* mean user wipe, and respecting the wipe is arguably correct. Low severity.

### 4. LOW — tombstone `.update()` silently acked even when zero rows matched or RLS hides the row
`src/data/supabaseSync.js:803`

PostgREST `UPDATE` on a nonexistent/RLS-invisible row returns success with 0 affected rows (no error). If RLS policies change or the row is owned by another scope, the remove is acked and dropped from the outbox while the server row stays alive — silent loss of the delete intent. Pre-existing class of issue (upsert had the same RLS blind spot) and the project presumably scopes RLS per-user correctly, so low. If desired: append `.select()` and check for empty result, or accept it as designed.

## Non-findings (checked, no defect)

- `options.writeOutbox` contract change (array → reconcile function): no production caller passes it — both call sites (`store.js:281`, `store.js:394`) pass `storage` only. Test-only API. No regression.
- Legacy outbox entries: original code already wrote `key` and `queuedAt` on every entry (`git show main:src/data/supabaseSync.js` confirms), so `ackKeys` matching and `pendingKeys` mapping work for pre-upgrade persisted queues.
- `mergeCollection` first-visit null check ordering: `if (!muj) return row` before pending check is correct; local-only rows unaffected.
- `remove` after flushed `create` in normal operation: correct, as designed.
- Pagination termination, `isoOrNow` fallback for tombstone `zmeneno`, `resolveKnownIds` augmentation unchanged.
- React-decoupling for `removeRecord`: tombstone computation from `dataRef` is fine since only `id/smazano/zmeneno` are transmitted.

## Verdict: REQUEST CHANGES

The PR correctly fixes the stated critical bugs and is well-tested (all tests pass, good regression coverage, accurate Czech comments). However, Finding 1 is a remaining data-loss/resurrection hole in the very mechanism this PR introduces (coalescing cancel rule interacting with the new in-flight ack world), and Finding 2 is a regression introduced by the React-timing fix itself. Both are fixable in a few lines:

1. Replace the create+remove cancel with create→remove conversion (or track in-flight keys).
2. Make `zapsat` compute and assign `dataRef.current` synchronously (as `removePaymentRecords` already does), so `updateRecord`'s outbox payload is never stale.

Finding 3 deserves a conscious decision; Finding 4 is optional hardening.
