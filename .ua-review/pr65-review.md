# Review: PR #65 — `fix/views-data-highs-58`

Diff: `git diff main...fix/views-data-highs-58`

## Verdict: APPROVE (with one low/medium gap noted)

The PR correctly fixes the stated bugs. Core fixes (token cancellation, backup confirmation, vault honesty, FX conversion, formula injection) are sound. One dedup gap remains in Dashboard.

## Verified claims

### 1. usePolledFetch cancellation token — CORRECT
`src/data/marketHooks.js:21-45`: per-effect token object replaces shared boolean. Race analysis:
- Old effect cleanup sets `token.alive = false` synchronously before new effect installs the fresh token; an in-flight stale fetch is rejected by both guards (`tokenRef.current !== token` and `!token.alive`). No revival window.
- `run()` snapshots `tokenRef.current` at call time, so an in-flight run started under the new token isn't confused by a later manual `refresh()`.
- `refresh()` between effect runs is a non-issue: cleanup and new-effect installation happen in the same synchronous commit phase before paint/user interaction, so there is no user-observable window where `refresh` could fire against a dead token. Even if it did, `if (!token.alive) return` makes it a harmless no-op.
- `setData(null)` on fetcher change is correct for the useChart case (coin switch no longer shows previous coin's chart).

### 2. Insights FX conversion — CORRECT
`src/data/invoiceCurrency.js:33-46` (`amountInCzk`) preserves sign via `Math.sign(rawAmount) * converted`; `Math.abs` is applied only to the magnitude before multiplication. `podepsanaCastka`/`jeVydaj` sign logic in `src/views/Insights.jsx:97-108` is therefore consistent. Legacy fallback: rows without `mena` fall through to raw `castka` (`Insights.jsx:73-77`); rows with non-CZK `mena` but undocumented rate conservatively count as 0, matching Cash.jsx behavior. Rows with `mena: "CZK"` return rawAmount from `amountInCzk` directly. Correct.

### 3. CSV formula injection guard — CORRECT for practical purposes
`src/data/export.js`: numeric regex `/^-?\d+(\.\d+)?$/` correctly keeps `-500` unquoted (test confirms). Exotic numeric strings (`1e5`, `.5`, `-0` — note `-0` IS matched by the regex since `\d+` matches `0`; `.5` and `1e5` are not) would get a spurious leading apostrophe, but: (a) apostrophe-prefixed cells are still safe, just slightly uglier; (b) actual numeric values from the app pass through `String(number)` producing canonical forms like `-123.5` or `1e5` — the latter only for very large/small magnitudes, vanishingly rare in money data. Direction of error is safe (over-protection, never under-protection). No defect.
Note: a leading-`+` numeric string like `+500` (typed as text by a user) gets apostrophized — correct, since Excel would otherwise parse it as a formula/number.

### 4. Vault ok:false contract — CORRECT, callers handle it
Only caller: `src/components/AttachmentTray.jsx:122-137` — counts `added` strictly on `res.ok`, surfaces `res.error` via notify and inline error. Memory visibility: `memoryStore.set` still runs before returning `ok:false` (`src/data/vault.js:244,281`), so the attachment is listable/previewable for the session — honest UX: user sees the file now plus the warning it won't survive reload. Tests updated accordingly (`vault.test.js:366-370, 527-552`).

### 5. Backup import confirmation — CORRECT
`src/views/Settings.jsx:156-196, 322-345`: file selection now only validates and stashes `pendingBackup`; mutation happens exclusively in `potvrditObnovu` behind a confirm dialog. Cancel/dialog-close both null the pending state. `userId` is read fresh inside `potvrditObnovu` from component scope — if the user switched accounts between picking the file and confirming, writes go to the *current* user scope; edge case, arguably correct behavior.

## Findings

### LOW-MEDIUM: Dashboard dedup misses `importReference` linkage
`src/views/Dashboard.jsx:349-356` dedups invoices by `payment.data.faktura === invoice.id` and `payment.cislo === invoice.cislo`. But `src/views/Cash.jsx:642-648` (`maPropojenouPlatbu`) recognizes a **third** linkage: `payment.data.importReference === invoice.cislo` — used for bank-imported payments (`src/data/bankReconciliation.js:18-20`, `records.js:838-858`), where the invoice number travels in `data.importReference`, deliberately *not* in `cislo`. A payment imported from bank reconciliation that matches an invoice by reference will still be double-counted in "Zaplaceno tento mesic" alongside its invoice. Evidence:
- `bankReconciliation.js:18`: "Bankovni reference zije v data.importReference (nikdy v unikatnim cislo)"
- `Cash.jsx:644-646`: matching logic includes `String((p.data && p.data.importReference) || "") === String(invoice.cislo)`
- `Dashboard.jsx:352-353`: neither key covers `importReference`.

Fix is one line: in the payment loop, also `if (p?.data?.importReference) fakturySPlatbou.add("cislo:" + String(p.data.importReference))`. Impact limited to workspaces using bank reconciliation imports; KPI overstated only in the invoice's payment month. Given narrow impact and trivial fix, this does not block approval but should be patched.

### LOW (non-issue, noted for completeness): invoice with empty-string id
`"id:" + String(inv.id || "")` — invoices lacking `id` produce key `"id:"`; a payment whose `data.faktura` is empty string is never added (guard `if (p.data.faktura)` is truthy-checked), so no false positive. Fine.

### CoinLore nameid mapping — CORRECT
`src/data/coinlore.js:30`: `nameid` fallback to numeric `id` is safe; non-top coins without nameid still yield a stable (if detail-less) id, no regression. Null `r.nameid` handled by ternary.
