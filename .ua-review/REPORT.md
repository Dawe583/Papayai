# Code review report — Papayai (2026-11-27)

Kompletní review celé codebase: 10 oblastí, 120 nálezů. Evidence v `.ua-review/ALL.json`.

## Souhrn

| Severity | Počet |
|---|---|
| 🔴 Critical | 2 |
| 🟠 High | 24 |
| 🟡 Medium | 39 |
| ⚪ Low | 55 |

## 🔴 Critical — okamžitá priorita

### remove op without full record upserts a row that wipes all columns except id/smazano/zmeneno
**`src/data/supabaseSync.js:648`** — When a removal is enqueued with no record payload (the fallback path `{ id, smazano: true }`), flushOutbox passes that bare record through toDbRow and sends it as an UPSERT (`.upsert(rows, { onConflict: "id" })`, line ~771). Postgres upsert with ON CONFLICT writes the full row shape on conflict: every column not present in the payload becomes its default/null. jmeno/nazev/castka/etc. are all written as ""/null/0 because toDbRow normalizes missing fields to empty/zero values. The remote row is therefore destroyed, not soft-deleted. If anything ever un-deletes or reads the row (LWW merge pulls smazano rows back through fromDbRow since pullAllCollections selects "*" with no smazano filter), all user data in that row is permanently gone server-side.

```
record = op === "remove" && entry.record ? { ...entry.record, id, smazano: true } : entry.record ? { ...entry.record, id } : { id, smazano: op === "remove" };
```

**Fix:** Either require the full record on remove (enqueue at mutation time when the record is still in store) or perform a targeted `update({ smazano: true, zmeneno })` for remove ops instead of a full-row upsert.

### Outbox read-modify-write race silently drops mutations enqueued during a flush
**`src/data/supabaseSync.js + src/data/store.js:281`** — Both syncNow and scheduleBackgroundFlush snapshot the outbox, flush asynchronously, then rewrite the outbox key wholesale with only the failed remainder. Any mutation the user makes while the flush network round-trip is in flight is enqueued onto the old (or half-written) file content and then overwritten when the flush completes — the entry disappears from the outbox and is never pushed to the server. Because flushOutbox always rewrites the file even on full success (`writeOutbox([], …)`), the window exists on every sync, and the larger/slower the batch the wider the race. This is silent server-sync data loss of user edits.

```
store.js:273 `const currentOutbox = readOutbox(storage);` … store.js:281 `flushOutbox(client, currentOutbox, …)` — flushOutbox then does `writeOutbox(remaining, options.storage)` overwriting the whole key; meanwhile queueMutation (store.js:462) does `enqueueOutbox(readOutbox(storage), …)` on whatever the file holds mid-flight.
```

**Fix:** Serialize all outbox mutations through a single in-memory queue/mutex (flush reads, and before writing `remaining`, re-reads the file and re-appends entries not present in the snapshot it flushed — e.g. merge by key: `remaining + entries-whose-key-is-not-in-original-queue`).

## 🟠 High

| Místo | Nález | Oblast |
|---|---|---|
| `src/data/supabaseSync.js:117` | fkOrNull silently nullifies valid foreign keys when knownIds is stale or partial | Sync engine |
| `src/data/supabaseSync.js:66` | isoOrNow fabricates zmeneno=now for records missing the timestamp, corrupting LWW merge | Sync engine |
| `src/data/supabaseSync.js:813` | pullAllCollections uses unpaginated select("*") — silently truncated at the default 1000-row limit | Sync engine |
| `src/data/supabaseSync.js:775` | Permanently-failing rows retry forever with no poison-message handling and block nothing — errors are reported but the entry never leaves the outbox | Sync engine |
| `src/data/store.js:541` | updateRecord/removeRecord/convertProposalToJob capture rows inside a setState updater and enqueue only if the updater ran synchronously | Store + records |
| `src/data/records.js:114` | mergeCollection compares client-stamped zmeneno against server-stamped zmeneno; the DB trigger re-stamps zmeneno on every upsert, breaking causality | Store + records |
| `src/data/store.js:306` | restore (replaceAllData) does not invalidate an in-flight syncNow; the sync's pull-merge can overwrite the restored data | Store + records |
| `src/data/supabaseSync.js:770` | One failing row poisons the entire collection batch — all rows of that table stay stuck in the outbox forever | Store + records |
| `src/data/finance.js:148` | Payments in invoice currency are silently dropped when the invoice FX rate is missing | Domain math |
| `src/data/finance.js:322` | FX invoices without a locked rate vanish entirely from invoice aging | Domain math |
| `src/data/finance.js:437` | Flat tax reserve uses current month number regardless of the evaluated year | Domain math |
| `src/data/cashForecast.js:168` | Forecast counts gross invoice amounts, ignoring partial payments already received | Domain math |
| `supabase/migrations/20261125000000_membership_lifecycle.sql:148` | Signup auto-provisions workspace for any internet stranger, bypassing the povoleni allowlist | Database layer |
| `supabase/migrations/20261025000000_workspace_membership.sql:210` | Owner cannot see other workspace members — workspace_clen SELECT policy shows only own rows | Database layer |
| `supabase/migrations/0001_zaklad.sql:309` | profily and firma still use je_nas() FOR ALL — any allowlisted user can rewrite anyone's profile and shared company settings | Database layer |
| `src/views/Settings.jsx:137` | Backup import overwrites all workspace data with no confirmation | Views: Settings/Cash/Jobs/Clients |
| `src/data/marketHooks.js:46` | usePolledFetch shared aliveRef resurrects cancelled fetches, allowing stale data to overwrite fresh data | Views: markets/crypto + data |
| `src/data/marketHooks.js:74` | useChart never resets data when coinId changes, so the previous coin's chart is shown for the new coin | Views: markets/crypto + data |
| `src/data/coinlore.js:24` | CoinLore fallback uses numeric string ids incompatible with CoinGecko ids, breaking coin detail, alerts and watchlist | Views: markets/crypto + data |
| `src/views/Dashboard.jsx:347` | "Paid this month" KPI double-counts invoice amounts that already have a linked payment record | Views: Dashboard/Growth/Tasks/Activity/Insights + forms |
| `src/views/Insights.jsx:61` | Cash-balance trend and tax reserve mix foreign-currency payments at face value as CZK | Views: Dashboard/Growth/Tasks/Activity/Insights + forms |
| `supabase/functions/morning-brief/index.ts:84` | Unauthenticated trigger: verify_jwt = false and no in-function authorization check | Edge functions + SW + build + CI |
| `src/data/export.js:5` | CSV export has no formula-injection protection | Data misc |
| `src/data/vault.js:266` | Failed IndexedDB write silently downgraded to volatile memory, reported as success | Data misc |

## 🟡 Medium

| Místo | Nález | Oblast |
|---|---|---|
| `src/data/supabaseSync.js:186` | invoices.castka is Math.abs()'d — negative amounts (credit notes) lose their sign permanently | Sync engine |
| `src/data/supabaseSync.js:462` | promises splneno=true is materialized to today's date at sync time, not at completion time | Sync engine |
| `src/data/supabaseSync.js:441` | invoices stav 'open' is written to DB but fromDbRow only knows paid/unpaid — round-trip collapses open to unpaid | Sync engine |
| `src/data/supabaseSync.js:649` | enqueueOutbox update-after-remove resurrection: last write wins regardless of op order | Sync engine |
| `src/data/supabaseSync.js:613` | writeOutbox swallows serialization/quota errors — outbox silently lives only in memory in private mode or when quota is exceeded | Sync engine |
| `src/data/supabaseSync.js:658` | Single localStorage key with read-modify-write: concurrent tabs overwrite each other's queued mutations | Sync engine |
| `src/data/supabaseSync.js:344` | activities.zakazka mapped with textOrNull instead of fkOrNull — inconsistent FK handling, and jobs children ordering assumes jobs table has no self-FK | Sync engine |
| `src/data/store.js:796` | replaceAllData appends restore entries onto the existing outbox instead of replacing it | Store + records |
| `src/data/store.js:779` | Backup restore is additive: server rows absent from the backup are never deleted and reappear after the next pull | Store + records |
| `src/data/store.js:650` | convertLeadToJob never enqueues the lead conversion patch — conversion state is local-only | Store + records |
| `src/data/store.js:478` | ulozitOdolne performs I/O inside a React state updater | Store + records |
| `src/data/report.js:244` | Invoice aging inside a backdated monthly report uses today's date | Domain math |
| `src/data/cashForecast.js:215` | Monthly subscriptions scheduled on the 29th-31st drift earlier every month | Domain math |
| `src/data/bankReconciliation.js:76` | Reconciliation remaining-balance ignores payments linked by invoice number | Domain math |
| `src/data/finance.js:425` | Tax reserve balance includes future-dated payments | Domain math |
| `src/data/finance.js:146` | Expense payments linked to an invoice count as positive payments toward it | Domain math |
| `supabase/migrations/20261125000000_membership_lifecycle.sql:17` | Race in first-membership claim: workspace_bez_clenu check is not serialized, empty workspaces can be hijacked | Database layer |
| `supabase/migrations/20261119230000_faktury_table.sql:4` | faktury table lacks verze column — no CAS conflict detection for the newest sync table | Database layer |
| `supabase/migrations/20261025000000_workspace_membership.sql:226` | Workspace sharing is dead weight: policies require owner_user_id = auth.uid(), so members never see each other's rows | Database layer |
| `supabase/migrations/20261025000000_workspace_membership.sql:52` | dopln_workspace silently files rows into the user's oldest workspace with no client control | Database layer |
| `src/views/Settings.jsx:166` | Import validation checks collection shape only, not record field types | Views: Settings/Cash/Jobs/Clients |
| `src/views/Cash.jsx:643` | maPropojenouPlatbu uses strict === for invoice id while the rest of the file uses String() comparison | Views: Settings/Cash/Jobs/Clients |
| `src/views/Cash.jsx:785` | oznacitZaplaceno double-click creates duplicate payments | Views: Settings/Cash/Jobs/Clients |
| `src/views/Cash.jsx:818` | Undo CSV import does not revert invoices auto-marked as paid | Views: Settings/Cash/Jobs/Clients |
| `src/views/Cash.jsx:832` | Unhandled NaN when historical FX rate lookup returns no rate | Views: Settings/Cash/Jobs/Clients |
| `src/views/Compare.jsx:66` | Compare view permanently locks out the user when a chart fails to load | Views: markets/crypto + data |
| `src/views/WatchlistView.jsx:38` | syncAlerts effect dependency is unstable — function identity changes every store render, effect re-runs on every render | Views: markets/crypto + data |
| `src/data/marketStore.js:48` | addAlert accepts NaN/invalid target and never invokes validateAlert | Views: markets/crypto + data |
| `src/data/crypto.js:55` | CoinGecko fallback treats HTTP-error-shaped-but-valid responses as success and swallows JSON parse edge cases | Views: markets/crypto + data |
| `src/data/marketHooks.js:54` | Every useMarkets/useGlobal consumer spawns an independent poller — duplicate API traffic multiplied per mounted view | Views: markets/crypto + data |
| `src/views/Activity.jsx:152` | "Jobs finished this week" counts jobs by their deadline, not by when they were finished | Views: Dashboard/Growth/Tasks/Activity/Insights + forms |
| `supabase/functions/morning-brief/index.ts:120` | One failed invoice fetch aborts the entire digest run, starving later subscriptions | Edge functions + SW + build + CI |
| `public/sw.js:75` | cache.put not wrapped in event.waitUntil — browser may kill the SW before the cache write lands | Edge functions + SW + build + CI |
| `src/views/Settings.jsx:125` | Backup export omits vault attachments entirely | Data misc |
| `src/data/client.js:155` | load() returns [] for missing client but null for query error, contradicting the documented merge-safety contract | Data misc |
| `src/data/qr.js:60` | SPD due date computed with toISOString() is shifted a day back in UTC+ timezones | Data misc |
| `src/data/idb.js:17` | reconcileWorkspace drops proposals, contracts and leads collections | Data misc |
| `src/components/CommandPalette.jsx:70` | document.body.overflow save/restore corrupts scroll lock when overlays overlap | Shell/entry/hooks/theme |
| `src/main.jsx:63` | Service worker registered with root-absolute path breaks under subpath deploys | Shell/entry/hooks/theme |

## ⚪ Low

| Místo | Nález | Oblast |
|---|---|---|
| `src/data/supabaseSync.js:671` | coalesceOutbox rewrites queuedAt to now on every flush and re-stamps all entries | Sync engine |
| `src/data/supabaseSync.js:477` | notes.kdy uses zmeneno as fallback for creation time — edit time masquerades as note time | Sync engine |
| `src/data/supabaseSync.js:289` | subscriptions.mena whitelists only CZK/EUR/USD — other currencies silently rewritten to CZK | Sync engine |
| `src/data/supabaseSync.js:676` | flushOutbox upserts entire collections in one batch with no chunking | Sync engine |
| `src/data/supabaseSync.js:822` | pullAllCollections failure signal depends on caller distinguishing null vs [] | Sync engine |
| `src/data/supabaseSync.js:599` | GOOD: defensive design worth keeping | Sync engine |
| `src/data/records.js:57` | buildRestoreData keeps rows without an id verbatim; they restore locally but can never sync | Store + records |
| `src/data/records.js:114` | mergeCollection propagates duplicate ids and never resolves them | Store + records |
| `src/data/records.js:149` | Validator gaps vs database shape: numeric fields zaloha/odhad unvalidated, invoice/payment negative amounts silently absolutized | Store + records |
| `src/data/metrics.js:76` | jeVydaj in metrics.js ignores data.typ unlike all sibling copies | Domain math |
| `src/data/report.js:205` | Payments with missing or invalid dates are included in cumulative cash and tax reserve | Domain math |
| `src/data/networth.js:70` | Payments missing FX rates are silently dropped from cash balance | Domain math |
| `src/data/invoiceCurrency.js:33` | amountInCzk rejects conversion when kurzDatum is missing even if a valid rate exists | Domain math |
| `src/data/categories.js:30` | CoinGecko categories field name typo drops top-3 coin ids | Domain math |
| `supabase/migrations/20261119230000_faktury_table.sql:20` | No CHECK constraints on enum-like columns across business tables (faktury.stav, workspace_clen.role, klienti.stav, zakazky.faze...) | Database layer |
| `supabase/migrations/20260926180000_vlastnictvi_dat.sql:289` | smaz_ucet() hard-deletes all personal rows via cascade, bypassing the smazano soft-delete sync model | Database layer |
| `supabase/migrations/20260919120000_li_worker_contract.sql:45` | Global unique index on normalized LinkedIn URL collides across users and leaks lead existence | Database layer |
| `supabase/migrations/20260907211436_quant_security_integrity_hardening.sql:273` | je_nas() correctness depends on the povoleni SELECT policy existing — coupling across two migrations | Database layer |
| `supabase/migrations/20261125000000_membership_lifecycle.sql:148` | Signup provision trigger swallows all exceptions — users can end up workspaceless and unable to write anything | Database layer |
| `supabase/migrations/20261125000000_membership_lifecycle.sql:95` | private.prenes_vlastnictvi demotes ALL other owners, not just the caller | Database layer |
| `supabase/migrations/20260926200000_lead_na_zakazku.sql:76` | zakazky_leady has no workspace_id / zmeneno / verze / smazano — outside the sync contract entirely | Database layer |
| `src/views/Cash.jsx:880` | Auto-paid date picks lexicographically last zaplaceno, not latest date | Views: Settings/Cash/Jobs/Clients |
| `src/views/Cash.jsx:373` | CSV preview re-runs matchImportedPayments and rebuilds invoice Map per row per render | Views: Settings/Cash/Jobs/Clients |
| `src/views/Cash.jsx:229` | CSV file input not reset; re-selecting the same file does nothing | Views: Settings/Cash/Jobs/Clients |
| `src/views/Cash.jsx:736` | Math.abs silently converts negative invoice amounts to income | Views: Settings/Cash/Jobs/Clients |
| `src/views/Clients.jsx:36` | pole() treats falsy-but-valid values as missing | Views: Settings/Cash/Jobs/Clients |
| `src/views/Jobs.jsx:245` | Kanban phase drag writes raw targetPhase without validation | Views: Settings/Cash/Jobs/Clients |
| `src/views/Settings.jsx:120` | Export reports success even when snapshot is partially empty | Views: Settings/Cash/Jobs/Clients |
| `src/views/Cash.jsx:824` | FX quote cache key split on ':' is fragile | Views: Settings/Cash/Jobs/Clients |
| `src/data/marketHooks.js:20` | Hidden-tab tick skipping makes data arbitrarily stale with no catch-up indicator | Views: markets/crypto + data |
| `src/data/crypto.js:15` | fetchCrypto has no fallback and no per-coin resilience; one malformed section nulls prices | Views: markets/crypto + data |
| `src/views/Trends.jsx:36` | Failed trends fetches leave loading=false with silently empty sections and no error or retry | Views: markets/crypto + data |
| `src/views/Portfolio.jsx:80` | Portfolio values silently mix stale/null prices with no staleness or unpriced indication in totals | Views: markets/crypto + data |
| `src/data/marketHooks.js:33` | Overlapping run() invocations have no ordering guard (last-to-resolve wins) | Views: markets/crypto + data |
| `src/data/crypto.js:49` | perPage/page interpolated into query without encoding or clamping | Views: markets/crypto + data |
| `src/components/InvoiceForm.jsx:61` | Editing an invoice with stav=paid but no zaplaceno silently invents today's payment date | Views: Dashboard/Growth/Tasks/Activity/Insights + forms |
| `src/components/PortfolioForm.jsx:49` | Holding date is never validated; empty or malformed dates enter the store | Views: Dashboard/Growth/Tasks/Activity/Insights + forms |
| `src/views/Growth.jsx:134` | Dead code in LeadDialog handleSubmit: isImportedLead branch unreachable and would crash on lead.data undefined | Views: Dashboard/Growth/Tasks/Activity/Insights + forms |
| `src/views/Activity.jsx:102` | Timeline React keys collide for records sharing a date when id is missing | Views: Dashboard/Growth/Tasks/Activity/Insights + forms |
| `public/sw.js:73` | Unbounded cache growth: every same-origin GET is cached with no eviction or filtering | Edge functions + SW + build + CI |
| `build.mjs:23` | Missing VITE_ env vars silently bake empty-string Supabase URL/anon key into production builds | Edge functions + SW + build + CI |
| `build.mjs:44` | dist/ is never cleaned — stale files from previous builds survive into the deploy artifact | Edge functions + SW + build + CI |
| `.github/workflows/ci.yml:7` | No top-level permissions restriction; pull_request runs execute arbitrary repo code with default GITHUB_TOKEN | Edge functions + SW + build + CI |
| `supabase/functions/morning-brief/index.ts:143` | Internal error details returned to unauthenticated callers | Edge functions + SW + build + CI |
| `supabase/functions/li-discovery/index.ts:142` | 503 response enumerates exactly which secret keys are missing from backend config | Edge functions + SW + build + CI |
| `src/data/vault.js:48` | Module-level memory vault retains up-to-8MB File objects for session lifetime | Data misc |
| `src/data/export.js:45` | ObjectURL revoked in next animation frame can race the download start in Firefox | Data misc |
| `src/data/qr.js:412` | QR mask penalty scoring omits rule 3 (finder-like pattern), making mask selection non-compliant with ISO/IEC 18004 | Data misc |
| `src/data/vault.js:37` | Shared memory fallback and orphan blobs when backing entities are deleted | Data misc |
| `src/data/storageScope.js:8` | Guest scope is a single shared bucket across all signed-out usage | Data misc |
| `src/data/hooks.js:24` | usePolling interval ticks overlap when fn is slower than the interval | Shell/entry/hooks/theme |
| `src/data/hooks.js:63` | useLocalState writes initial value to storage on mount and never syncs across tabs | Shell/entry/hooks/theme |
| `src/App.jsx:345` | Keyboard shortcut handler swallows non-mapped keys pressed after G instead of falling through | Shell/entry/hooks/theme |
| `src/App.jsx:660` | OS dark-mode change is ignored until reload unless theme mode is re-applied | Shell/entry/hooks/theme |
| `src/main.jsx:32` | Error boundary retry performs full page reload, losing all unsaved in-memory state | Shell/entry/hooks/theme |

## Co je zdravé (verifikováno reviewery)

- **push-crypto.mjs** — RFC 8291/8188 aes128gcm implementace korektní (key_info ordering, padding, fresh salt per message); VAPID JWT správně ES256
- **li-discovery auth chain** — constant-time secret compare, JWT verify, workspace/permission RPCs
- **Scope-epoch/user-id guarding** v syncNow/activateScope — důsledně aplikováno proti account-switch race
- **Restore re-stamp fix** (včerejší) řeší stated overwrite-back problém správně
- **Forms/validators** — pokrytí amount positivity, Feb-30 rejection, enum validace; delete paths mají confirmace
- **Žádné dangerouslySetInnerHTML** v celém UI — React escaping pokrývá XSS
- **Kanban/calendar/alerts/growth** — čistá logika bez defektů
- **Import edge coverage** v grafu: 434/434 — žádný orphan import