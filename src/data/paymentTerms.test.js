import { test } from "node:test";
import assert from "node:assert/strict";
import { paymentTermsForClient, suggestedDueDate, DEFAULT_PAYMENT_TERM_DAYS } from "./paymentTerms.js";

test("klient s 30 dny navrhne splatnost +30", () => {
  const client = { data: { paymentTermDays: 30 } };
  assert.deepEqual(paymentTermsForClient(client), { days: 30, source: "client" });
  const due = suggestedDueDate({ vystaveno: "2026-03-01" }, client);
  assert.equal(due, "2026-03-31");
});

test("klient bez nastaveni pouzije default 14 dni", () => {
  assert.deepEqual(paymentTermsForClient({ data: {} }), { days: DEFAULT_PAYMENT_TERM_DAYS, source: "default" });
  assert.deepEqual(paymentTermsForClient(null), { days: 14, source: "default" });
  const due = suggestedDueDate({ vystaveno: "2026-01-10" }, { data: {} });
  assert.equal(due, "2026-01-24");
  /* Legacy klic splatnostDni se taky cte. */
  assert.equal(paymentTermsForClient({ data: { splatnostDni: 60 } }).days, 60);
});

test("invalidni vstup pada na default a chybejici vystaveno vraci null", () => {
  for (const bad of [-5, "abc", NaN, null, 2.5]) {
    assert.deepEqual(paymentTermsForClient({ data: { paymentTermDays: bad } }), { days: 14, source: "default" });
  }
  assert.equal(suggestedDueDate({}, { data: { paymentTermDays: 30 } }), null);
  assert.equal(suggestedDueDate({ vystaveno: "nesmysl" }, null), null);
  /* Fallback na options.today pro novou fakturu. */
  assert.equal(suggestedDueDate({}, { data: { paymentTermDays: 30 } }, { today: "2026-01-01" }), "2026-01-31");
});
