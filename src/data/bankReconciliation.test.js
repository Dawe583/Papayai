import test from "node:test";
import assert from "node:assert/strict";
import {
  suggestInvoiceMatch,
  deduplicateImportedPayments,
  matchImportedPayments,
  invoiceRemainingInOwnCurrency,
  linkedToInvoice,
} from "./bankReconciliation.js";

const invoice = (id, number, amount, currency = "CZK") => ({
  id,
  cislo: number,
  castka: amount,
  stav: "unpaid",
  data: { mena: currency },
});
const payment = (id, amount, reference, currency = "CZK", invoiceId = null) => ({
  id,
  cislo: reference,
  castka: amount,
  druh: "income",
  data: { mena: currency, ...(invoiceId ? { faktura: invoiceId } : {}) },
});

test("deduplicateImportedPayments skips only stable bank import keys", () => {
  const existing = [payment("old", 100, "INV-1")];
  existing[0].data.importKey = "bank:tx-1";
  const first = payment("new", 100, "INV-1");
  first.data.importKey = "bank:tx-1";
  const second = payment("next", 100, "INV-1");
  second.data.importKey = "bank:tx-2";
  const manual = payment("manual", 100, "INV-1");

  assert.deepEqual(deduplicateImportedPayments([first, second, manual], existing), {
    rows: [second, manual],
    duplicateCount: 1,
    collisionCount: 0,
  });
});

test("matchImportedPayments suggests an exact reference match and preserves partial remainder", () => {
  const rows = [payment("new", 40, "INV-1")];
  const invoices = [invoice("i1", "INV-1", 100)];
  const payments = [payment("old", 30, "INV-1", "CZK", "i1")];

  const [result] = matchImportedPayments(rows, invoices, payments);
  assert.equal(result.suggestedInvoiceId, "i1");
  assert.deepEqual(result.candidateInvoiceIds, ["i1"]);
});

test("matchImportedPayments does not auto-select ambiguous amount-only matches", () => {
  const [result] = matchImportedPayments(
    [payment("new", 100, "")],
    [invoice("i1", "INV-1", 100), invoice("i2", "INV-2", 100)],
    []
  );
  assert.equal(result.suggestedInvoiceId, null);
  assert.deepEqual(result.candidateInvoiceIds, ["i1", "i2"]);
});

test("matchImportedPayments requires the same currency and ignores expenses", () => {
  const results = matchImportedPayments(
    [payment("eur", 100, "INV-1", "EUR"), { ...payment("out", -100, "INV-1"), druh: "expense" }],
    [invoice("i1", "INV-1", 100)],
    []
  );
  assert.equal(results[0].suggestedInvoiceId, null);
  assert.deepEqual(results[0].candidateInvoiceIds, []);
  assert.deepEqual(results[1].candidateInvoiceIds, []);
});

test("navrh uhrady nepropoji odchozi platbu, jinou menu ani uhrazenou fakturu", () => {
  const inv = invoice("i", "2026/001", 600);
  const row = { castka: 600, data: { vs: "2026001" } };
  for (const [p, f] of [
    [{ ...row, direction: "debit" }, inv],
    [{ ...row, mena: "EUR" }, inv],
    [row, { ...inv, stav: "paid" }],
    [row, { ...inv, zaplaceno: "2026-03-02" }],
  ]) {
    assert.equal(suggestInvoiceMatch(p, [f]), null);
    assert.deepEqual(matchImportedPayments([p], [f], [])[0].candidateInvoiceIds, []);
  }
});

test("matchImportedPayments does not suggest fully paid invoices", () => {
  const [result] = matchImportedPayments(
    [payment("new", 10, "INV-1")],
    [invoice("i1", "INV-1", 100)],
    [payment("old", 100, "INV-1", "CZK", "i1")]
  );
  assert.equal(result.suggestedInvoiceId, null);
  assert.deepEqual(result.candidateInvoiceIds, []);
});

/* D109 cross-currency smart matching. Pravidla:
   - same-currency kandidati zustavaji beze zmeny (regrese),
   - cross-currency kandidat existuje jen se zamcenym FX kurzem na fakture,
   - bez FX dat se nic nedomysli: zadny kandidat, zadny navrh,
   - preplatek nad zbytek faktury kandidata vylouci,
   - auto-suggest nadale jen presna reference; cross-currency sam o sobe
     auto-suggest nevytvari. */

const fxInvoice = (id, number, amount, currency, rate) => ({
  id,
  cislo: number,
  castka: amount,
  stav: "unpaid",
  data: {
    mena: currency,
    kurzCzk: rate,
    kurzDatum: "2026-11-01",
    kurzProDatum: "2026-11-01",
  },
});

test("cross-currency: CZK payment settles FX-locked EUR invoice", () => {
  /* 100 EUR * 25 = 2500 CZK gross; 1000 CZK payment = 40 EUR in invoice terms. */
  const [result] = matchImportedPayments(
    [payment("czk-pay", 1000, "INV-EUR")],
    [fxInvoice("ie", "INV-EUR", 100, "EUR", 25)],
    []
  );
  assert.deepEqual(result.candidateInvoiceIds, ["ie"]);
  assert.equal(result.suggestedInvoiceId, "ie");
  assert.equal(result.candidates[0].crossCurrency, true);
  assert.equal(result.candidates[0].paymentInInvoiceCurrency, 40);
});

test("cross-currency: overpayment beyond remaining excludes the candidate", () => {
  /* 100 EUR * 25 = 2500 CZK; 3000 CZK preplati zbytek. */
  const [result] = matchImportedPayments(
    [payment("czk-pay", 3000, "INV-EUR")],
    [fxInvoice("ie", "INV-EUR", 100, "EUR", 25)],
    []
  );
  assert.deepEqual(result.candidateInvoiceIds, []);
});

test("cross-currency: missing FX lock yields no candidate, nothing is guessed", () => {
  const plain = {
    id: "ie", cislo: "INV-EUR", castka: 100, stav: "unpaid",
    data: { mena: "EUR" },
  };
  const [result] = matchImportedPayments(
    [payment("czk-pay", 1000, "INV-EUR")],
    [plain],
    []
  );
  assert.deepEqual(result.candidateInvoiceIds, []);
  assert.equal(result.suggestedInvoiceId, null);
});

test("cross-currency: foreign-to-foreign without own rates is not matched", () => {
  /* USD platba na EUR fakturu: platba nema vlastni kurz, konverze neexistuje. */
  const [result] = matchImportedPayments(
    [payment("usd-pay", 50, "INV-EUR", "USD")],
    [fxInvoice("ie", "INV-EUR", 100, "EUR", 25)],
    []
  );
  assert.deepEqual(result.candidateInvoiceIds, []);
});

test("cross-currency: paid down remainder shrinks the matchable window", () => {
  /* 100 EUR faktura, 60 EUR uz zaplaceno (1500 CZK). Zbytek 1000 CZK:
     platba 900 projde, platba 1100 ne. */
  const paid = payment("old", 1500, "INV-EUR");
  paid.data.faktura = "ie";
  const [fits] = matchImportedPayments(
    [payment("p1", 900, "INV-EUR")],
    [fxInvoice("ie", "INV-EUR", 100, "EUR", 25)],
    [paid]
  );
  assert.deepEqual(fits.candidateInvoiceIds, ["ie"]);
  const [overflows] = matchImportedPayments(
    [payment("p2", 1100, "INV-EUR")],
    [fxInvoice("ie", "INV-EUR", 100, "EUR", 25)],
    [paid]
  );
  assert.deepEqual(overflows.candidateInvoiceIds, []);
});

test("same-currency regression: candidates expose amounts and reference flag", () => {
  const [result] = matchImportedPayments(
    [payment("new", 100, "INV-1")],
    [invoice("i1", "INV-1", 100)],
    []
  );
  assert.equal(result.candidates[0].crossCurrency, false);
  assert.equal(result.candidates[0].referenceMatch, true);
  assert.equal(result.candidates[0].paymentInInvoiceCurrency, 100);
});

test("cross-currency does not auto-suggest without exact reference", () => {
  const [result] = matchImportedPayments(
    [payment("czk-pay", 1000, "")],
    [fxInvoice("ie", "INV-EUR", 100, "EUR", 25)],
    []
  );
  assert.deepEqual(result.candidateInvoiceIds, ["ie"]);
  assert.equal(result.suggestedInvoiceId, null);
});

test("cross-currency: linked payments in invoice currency count toward remainder", () => {
  /* 60 EUR z 100 EUR zaplaceno primo v EUR -> zbytek 40 EUR = 1000 CZK. */
  const eurPayment = payment("old-eur", 60, "INV-EUR", "EUR");
  eurPayment.data.faktura = "ie";
  const [result] = matchImportedPayments(
    [payment("p1", 1000, "INV-EUR")],
    [fxInvoice("ie", "INV-EUR", 100, "EUR", 25)],
    [eurPayment]
  );
  assert.deepEqual(result.candidateInvoiceIds, ["ie"]);
});

/* P4: konverze pro mark-paid musi byt konzistentni s matcherem.
   paymentInInvoiceCurrency je sdileny prevodnik jedne platby do meny faktury. */

test("paymentInInvoiceCurrency: same currency passes through", async () => {
  const { paymentInInvoiceCurrency } = await import("./bankReconciliation.js");
  const inv = fxInvoice("i", "X", 100, "EUR", 25);
  assert.equal(paymentInInvoiceCurrency(payment("p", 40, "", "EUR"), inv), 40);
});

test("paymentInInvoiceCurrency: CZK payment converts at invoice locked rate", async () => {
  const { paymentInInvoiceCurrency } = await import("./bankReconciliation.js");
  const inv = fxInvoice("i", "X", 100, "EUR", 25);
  assert.equal(paymentInInvoiceCurrency(payment("p", 1000, ""), inv), 40);
});

test("paymentInInvoiceCurrency: foreign payment without bridge returns null", async () => {
  const { paymentInInvoiceCurrency } = await import("./bankReconciliation.js");
  const inv = fxInvoice("i", "X", 100, "EUR", 25);
  assert.equal(paymentInInvoiceCurrency(payment("p", 50, "", "USD"), inv), null);
});

test("paymentInInvoiceCurrency: CZK payment without invoice FX lock returns null", async () => {
  const { paymentInInvoiceCurrency } = await import("./bankReconciliation.js");
  const inv = { id: "i", cislo: "X", castka: 100, data: { mena: "EUR" } };
  assert.equal(paymentInInvoiceCurrency(payment("p", 1000, ""), inv), null);
});

test("paymentInInvoiceCurrency: foreign payment converts via documented CZK bridge", async () => {
  const { paymentInInvoiceCurrency } = await import("./bankReconciliation.js");
  const inv = fxInvoice("i", "X", 100, "EUR", 25);
  /* USD platba 50 s dokladovanym kurzem 23 CZK/USD = 1150 CZK = 46 EUR pri kurzu 25. */
  const usd = payment("p", 50, "", "USD");
  usd.data.kurzCzk = 23;
  usd.data.kurzDatum = "2026-11-20";
  assert.equal(paymentInInvoiceCurrency(usd, inv), 46);
});

test("paymentInInvoiceCurrency: CZK invoice accepts only CZK payments", async () => {
  const { paymentInInvoiceCurrency } = await import("./bankReconciliation.js");
  const inv = invoice("i", "X", 100, "CZK");
  assert.equal(paymentInInvoiceCurrency(payment("p", 40, ""), inv), 40);
  assert.equal(paymentInInvoiceCurrency(payment("p", 40, "", "EUR"), inv), null);
});


test("suggestInvoiceMatch: castka + variabilni symbol navrhnou fakturu", () => {
  const invoices = [
    { id: "i1", cislo: "2026/001", castka: 12500, zaplaceno: null },
    { id: "i2", cislo: "2026/002", castka: 8000, zaplaceno: null },
  ];
  const hit = suggestInvoiceMatch({ castka: 12500, data: { vs: "2026001" } }, invoices);
  assert.equal(hit && hit.invoiceId, "i1");
  assert.equal(hit && hit.reason, "amount+vs");
});

test("suggestInvoiceMatch: jen castka je slaba shoda, zaplacena se ignoruje", () => {
  const invoices = [
    { id: "i1", cislo: "2026/001", castka: 12500, zaplaceno: "2026-11-01" },
    { id: "i2", cislo: "2026/002", castka: 12500, zaplaceno: null },
  ];
  const hit = suggestInvoiceMatch({ castka: 12500, data: {} }, invoices);
  assert.equal(hit && hit.invoiceId, "i2");
  assert.equal(hit && hit.reason, "amount");
  assert.equal(suggestInvoiceMatch({ castka: 999 }, invoices), null);
});

test("batchSuggestMatches: strong match amount+vs z bankovni reference", async () => {
  const { batchSuggestMatches } = await import("./bankReconciliation.js");
  const row = payment("new", 100, "");
  row.data.importReference = "2026001";
  const invoices = [invoice("i1", "2026/001", 100)];
  const [result] = batchSuggestMatches([row], invoices, { today: "2026-12-02" });
  assert.equal(result.confidence, "strong");
  assert.equal(result.suggestion.invoiceId, "i1");
  assert.equal(result.row, row);
});

test("batchSuggestMatches: amount-only fallback bez VS", async () => {
  const { batchSuggestMatches } = await import("./bankReconciliation.js");
  const row = payment("new", 100, "");
  const invoices = [invoice("i1", "2026/001", 100)];
  const [result] = batchSuggestMatches([row], invoices);
  assert.equal(result.confidence, "amount-only");
  assert.equal(result.suggestion.invoiceId, "i1");
});

test("batchSuggestMatches: zadna shoda vraci none", async () => {
  const { batchSuggestMatches } = await import("./bankReconciliation.js");
  const row = payment("new", 100, "");
  const invoices = [invoice("i1", "2026/001", 500)];
  const [result] = batchSuggestMatches([row], invoices);
  assert.equal(result.confidence, "none");
  assert.equal(result.suggestion, null);
});

test("batchSuggestMatches: zaplacena faktura se nenavrhuje", async () => {
  const { batchSuggestMatches } = await import("./bankReconciliation.js");
  const row = payment("new", 100, "");
  row.data.importReference = "2026001";
  const paid = { ...invoice("i1", "2026/001", 100), zaplaceno: true };
  const [result] = batchSuggestMatches([row], [paid]);
  assert.equal(result.confidence, "none");
  assert.equal(result.suggestion, null);
});

test("matchImportedPayments: digit-only VS najde fakturu s pomlckami v cisle", () => {
  /* Ceska praxe: faktura "2026-04", platce zada VS "202604". Bez digit
     normalizace shoda nikdy nevyjde a auto-suggest zustava prazdny. */
  const invoices = [invoice("i1", "2026-04", 15000)];
  const row = payment("p1", 15000, "");
  row.druh = "income";
  row.data.importReference = "202604";
  const [res] = matchImportedPayments([row], invoices, []);
  assert.equal(res.suggestedInvoiceId, "i1");
});

test("matchImportedPayments: leading zeros v VS se ignoruji", () => {
  const invoices = [invoice("i1", "2026/101", 500)];
  const row = payment("p1", 500, "");
  row.druh = "income";
  row.data.importReference = "2026101";
  const [res] = matchImportedPayments([row], invoices, []);
  assert.equal(res.suggestedInvoiceId, "i1");
});

test("matchImportedPayments: nejednoznacna digit shoda se nenavrhuje", () => {
  /* Dve faktury se stejnymi cislicemi v jinem formatu - radeji nic nez
     automaticky spatne. */
  const invoices = [invoice("i1", "2026-04", 15000), invoice("i2", "2026/04", 15000)];
  const row = payment("p1", 15000, "");
  row.druh = "income";
  row.data.importReference = "202604";
  const [res] = matchImportedPayments([row], invoices, []);
  assert.equal(res.suggestedInvoiceId, null);
});

test("matchImportedPayments: presna reference ma prednost pred digit vrstvou", () => {
  const invoices = [invoice("i1", "202604", 15000), invoice("i2", "2026-04", 15000)];
  const row = payment("p1", 15000, "");
  row.druh = "income";
  row.data.importReference = "202604";
  const [res] = matchImportedPayments([row], invoices, []);
  /* Exact match na i1 vylucuje digit vrstvu - i kdyz obe faktury maji
     stejne cislice, presna shoda je jednoznacna. */
  assert.equal(res.suggestedInvoiceId, "i1");
});

test("matchImportedPayments: digit shoda se nevztahuje na zaplacene faktury", () => {
  const paid = { ...invoice("i1", "2026-04", 15000), stav: "paid" };
  const row = payment("p1", 15000, "");
  row.druh = "income";
  row.data.importReference = "202604";
  const [res] = matchImportedPayments([row], [paid], []);
  assert.equal(res.suggestedInvoiceId, null);
  assert.equal(res.candidateInvoiceIds.length, 0);
});

test("invoiceRemainingInOwnCurrency: refund navazany na fakturu zmensuje uhrazenost", () => {
  /* Core review high #7: prijem 1000 + refund -400 na fakture 1000
     musi dat zbytek 400, ne 0. */
  const inv = { id: "inv1", cislo: "FA-1", castka: 1000, mena: "CZK" };
  const payments = [
    { id: "p1", castka: 1000, druh: "income", data: { faktura: "inv1" } },
    { id: "p2", castka: -400, druh: "expense", data: { faktura: "inv1" } },
  ];
  assert.equal(invoiceRemainingInOwnCurrency(inv, payments, [inv]), 400);
});

test("matchImportedPayments: dobropisy vylouceny, zbytek z effective castky", () => {
  /* Core review high #6: faktura 1000 s dobropisem 400 = splatnych 600.
     Platba 1000 nesmi byt kandidat; dobropis sam neni pohledavka. */
  const inv = { id: "inv1", cislo: "FA-1", castka: 1000, mena: "CZK" };
  const cn = { id: "cn1", castka: -400, data: { creditNoteFor: "inv1" } };
  const invoices = [inv, cn];
  const [over] = matchImportedPayments(
    [{ id: "r1", castka: 1000, druh: "income", data: {} }], invoices, []
  );
  assert.equal(over.candidates.length, 0);
  const [exact] = matchImportedPayments(
    [{ id: "r2", castka: 600, druh: "income", data: {} }], invoices, []
  );
  assert.equal(exact.candidates.length, 1);
  assert.equal(exact.candidates[0].invoiceId, "inv1");
});

test("matchImportedPayments: plny dobropis - zadny kandidat ani na zaporny doklad", () => {
  const inv = { id: "inv1", cislo: "FA-1", castka: 1000, mena: "CZK" };
  const cnFull = { id: "cn2", castka: -1000, data: { creditNoteFor: "inv1" } };
  const [res] = matchImportedPayments(
    [{ id: "r1", castka: 1000, druh: "income", data: {} }], [inv, cnFull], []
  );
  assert.equal(res.candidates.length, 0);
});

test("suggestInvoiceMatch: nejednoznacny VS (2026/001 vs 2026-001) nenavrhuje nic", () => {
  /* Core review high #5: dve faktury normalizujici na stejne cislice -
     drive se vratil prvni jako strong a import ho automaticky aplikoval. */
  const inv1 = { id: "a", cislo: "2026/001", castka: 1000 };
  const inv2 = { id: "b", cislo: "2026-001", castka: 1000 };
  const hit = suggestInvoiceMatch({ castka: 1000, data: { vs: "2026001" } }, [inv1, inv2]);
  assert.equal(hit, null);
});

test("suggestInvoiceMatch: suffix VS nejsou silna shoda, exact ano", () => {
  /* VS "1" drive pres endsWith silne sedel na 2026/101 - false positive
     s auto-aplikaci. Exact digit-normalized unikatni shoda zustava strong. */
  const inv = { id: "c", cislo: "2026/101", castka: 500 };
  const weak = suggestInvoiceMatch({ castka: 500, data: { vs: "1" } }, [inv]);
  assert.ok(!weak || weak.reason !== "amount+vs", "suffix VS nesmi byt strong");
  const exact = suggestInvoiceMatch({ castka: 500, data: { vs: "2026101" } }, [inv]);
  assert.equal(exact && exact.reason, "amount+vs");
});

test("suggestInvoiceMatch: amount-only jen pri jedinem kandidatovi", () => {
  const inv1 = { id: "a", cislo: "FA-1", castka: 1000 };
  const inv2 = { id: "b", cislo: "FA-2", castka: 1000 };
  assert.equal(suggestInvoiceMatch({ castka: 1000, data: {} }, [inv1, inv2]), null);
  const single = suggestInvoiceMatch({ castka: 1000, data: {} }, [inv1]);
  assert.equal(single && single.reason, "amount");
});

test("suggestInvoiceMatch: dobropis neni kandidat, castka proti effective zbytku", () => {
  const inv = { id: "a", cislo: "FA-1", castka: 1000 };
  const cn = { id: "cn", castka: -400, data: { creditNoteFor: "a" } };
  /* Po dobropisu 400 je splatnych 600 - platba 600 sedi, 1000 ne. */
  const hit = suggestInvoiceMatch({ castka: 600, data: {} }, [inv, cn]);
  assert.ok(hit && hit.invoiceId === "a");
  assert.equal(suggestInvoiceMatch({ castka: 1000, data: {} }, [inv, cn]), null);
});

test("deduplicateImportedPayments: sdilene transaction ID u ruznych plateb nic nezahodi", () => {
  /* Core review medium #10: dve ruzne platby se stejnym Transaction ID -
     drive druha tise zmizela uz pri prvnim importu a v review nejde zapnout. */
  const rowA = { castka: 100, zaplaceno: "2026-11-01", data: { importKey: "bank:tx-shared", popis: "Platba A" } };
  const rowB = { castka: 200, zaplaceno: "2026-11-02", data: { importKey: "bank:tx-shared", popis: "Platba B" } };
  const first = deduplicateImportedPayments([rowA, rowB], []);
  assert.equal(first.rows.length, 2);
  assert.equal(first.collisionCount, 1);
  assert.equal(first.rows[1].data.importKey, "bank:tx-shared#c2");
  /* Reimport tehoz souboru je idempotentni - obe radky zahozeny jako duplicity. */
  const reimport = deduplicateImportedPayments([rowA, rowB], first.rows);
  assert.equal(reimport.duplicateCount, 2);
  assert.equal(reimport.rows.length, 0);
  /* Skutecna duplicita (stejny obsah) se zahodi i bez sdilene kolize. */
  const dupe = deduplicateImportedPayments([rowA], first.rows);
  assert.equal(dupe.duplicateCount, 1);
});

test("linkedToInvoice: noInvoiceLink beats importReference", () => {
  const invoice = { id: "i1", cislo: "CZK-1" };
  const matches = linkedToInvoice(invoice);
  assert.equal(matches({ data: { importReference: "CZK-1" } }), true);
  assert.equal(matches({ data: { importReference: "CZK-1", noInvoiceLink: true } }), false);
});

test("linkedToInvoice: explicit link beats stale importReference", () => {
  const inv1 = { id: "i1", cislo: "CZK-1" };
  const inv2 = { id: "i2", cislo: "CZK-2" };
  const match1 = linkedToInvoice(inv1);
  const match2 = linkedToInvoice(inv2);
  const stale = { data: { faktura: "i2", importReference: "CZK-1" } };
  assert.equal(match1(stale), false);
  assert.equal(match2(stale), true);
});
