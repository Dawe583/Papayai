# PR #64 Review — fix/domain-math-57 (invoice-currency payment summation, aging unpriced, flat-tax months, forecast remainder)

## Verdict: APPROVE (with minor findings)

All four stated fixes are correct in their core dimension logic. Two minor dimensional/consistency issues remain (unpriced mixed-currency summing; cislo-linked payments not deducted in forecast). Neither blocks merge; both are small follow-ups.

---

## 1. uhrazenoFaktury — verified correct in all three scenarios

**CZK invoice + EUR payment without rate (finance.js:146-183):** `paymentInCzk`-equivalent `amountInCzk(payment)` returns `null` for a EUR payment without a documented `kurzCzk`/`kurzDatum` (invoiceCurrency.js:41-46), the payment is skipped — correct conservative behavior (never overstates uhrazeno, so the remainder is never understated).

**EUR invoice with valid rate + EUR payment:** payment counted in invoice currency 1:1 (`paidOwn += amount`), then converted once at the end (`paidOwn * czkRate`). The old code's double/multiplication semantics are gone; regression test at finance.test.js:289-305 proves 1000 EUR @ 25 − 400 EUR → remainder 15000 CZK. Correct single conversion. ✓

**EUR invoice + CZK payment:** `paidOwn += amount / czkRate` then `× czkRate` → exactly the payment's CZK nominal. Division happens in invoice-currency space — dimensionally correct, and no information is lost vs. direct CZK summation. ✓

**USD payment vs EUR invoice:** bridged through CZK via the payment's own documented rate (`amountInCzk(payment) / czkRate`); payments without documented rates conservatively skipped. ✓

**Consistency with `outstandingInvoiceInCzk` (invoiceCurrency.js:49-79):** I verified there is no disagreement. For every input where `gross` is priced, both implementations produce the same paid-in-CZK value: same-currency payments → `amount × rate` in both; cross-currency → payment's CZK value in both (uhrazeno divides then multiplies by the same rate — algebraically identical modulo float rounding). Where the rate is missing, `outstandingInvoiceInCzk` returns `null` gross and the subtraction never happens in aging either (invoice routed to unpriced). Conclusion: semantically equivalent; the duplication is unfortunate but not a defect.

One leniency mismatch, low impact: `uhrazenoFaktury` accepts `kurzCzk` without validating `kurzDatum` (finance.js:153), while `amountInCzk` requires a valid date. Because any invoice failing the strict check is routed to `unpriced` before `uhrazenoFaktury` matters, this cannot corrupt priced buckets — only reachable with hand-corrupted data lacking `kurzDatum`. **LOW.**

## 2. Aging unpriced tracking — one real dimensional defect

finance.js:356-361: `result.unpricedOriginalAmount += Math.abs(castka(inv))` sums **raw nominals across currencies** — 1000 EUR + 500 USD becomes 1500 of nothing. The scalar is dimensionally meaningless whenever more than one currency is unpriced. Consumers (none found outside finance.js yet — grep shows no UI consumer) will inevitably misread it. Should be a per-currency map (`{ EUR: 1000, USD: 500 }`). **MEDIUM** — flagged now before a UI lands on it.

Secondary note: unpriced invoices with partial payments report the **full** gross in `unpricedOriginalAmount` (payments ignored). Since the bucket is nominal-only reporting, this is arguably intentional/conservative, but worth a comment.

## 3. Flat tax months — correct

finance.js:467-478: `year` is normalized to a `/^\d{4}$/` string (finance.js:408-411) before comparison, so `year < currentYear` / `===` are lexicographic comparisons of zero-padded 4-digit years — correct for the entire representable domain; there are no string-comparison edge cases left. Past year → 12 months, current → elapsed months, future → 0 (and the `monthNum > 0` gate prevents future-year reserves). The `ytdIncome > 0 && monthNum > 0` gate replacing `|| balance > 0` correctly stops all-time-balance-driven reserves for income-less years. Tests at finance.test.js:317-335 cover all three arms. ✓

Minor behavior change to be aware of (intended per the comment, but it *is* a change): in the **current** year with zero income but positive all-time balance, the reserve is now 0 where it was previously charged. Consistent with the stated fix.

## 4. Forecast remainder — correct lanes, one linking gap

`invoiceRemainingInOwnCurrency` (bankReconciliation.js:114-136) returns the remainder in the **invoice's own currency**, and `addItem` tags it with the invoice's currency (cashForecast.js:148-156) — dimensionally consistent with per-currency lanes; `weekContributors` filters by item currency and is unaffected (no regression). The `remaining === null → full gross` fallback is conservative (over-schedules rather than drops) and documented. ✓

**Gap:** `linkedToInvoice` (bankReconciliation.js:77-79) matches payments **only** by `data.faktura === invoice.id`, while aging's `platbyFaktury` (finance.js:138-144) additionally falls back to matching `payment.cislo === invoice.cislo`. A payment linked only by invoice *number* is deducted in aging but **not** in the forecast — the full gross is scheduled even though cash was already received (and already sits in openingBalances), overstating expected cash. **LOW–MEDIUM** depending on whether cislo-only linking occurs in practice; data model writes `data.faktura` on matching, so impact is limited to manually entered payments.

---

## Tests
New regression tests cover: same-currency deduction through aging, unpriced routing/count/nominal, all three tax-year arms, forecast partial and full payment. Adequate for the fixed bugs; missing coverage for the mixed-currency unpriced summation and the cislo-linking gap above.

## Summary of findings
| # | Severity | Finding |
|---|----------|---------|
| 1 | MEDIUM | `unpricedOriginalAmount` sums raw nominals across currencies — dimensionally meaningless for multi-currency (finance.js:360) |
| 2 | LOW–MEDIUM | Forecast deduction misses cislo-linked (number-only) payments that aging deducts — double-counts expected cash (bankReconciliation.js:77 vs finance.js:142) |
| 3 | LOW | `uhrazenoFaktury` doesn't validate `kurzDatum` while `amountInCzk` does — unreachable divergence for priced invoices, corrupt-data-only (finance.js:153) |
