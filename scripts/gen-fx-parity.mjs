// Generuje parity vektory pro cross-language testy JS <-> Swift (ios/PapayaiCore).
// Spusteni: node scripts/gen-fx-parity.mjs
// Vystup: ios/PapayaiCore/Fixtures/fx-parity.json - swift test runner je assertuje.
import { writeFileSync } from "node:fs";
import { lockInvoiceFx, amountInCzk } from "../src/data/invoiceCurrency.js";

const vectors = [];
const lockCases = [
  { castka: 100, mena: "USD", rate: 22.267, date: "2026-06-01" },
  { castka: 1000, mena: "EUR", rate: 24.455, date: "2026-01-15" },
  { castka: 33.33, mena: "USD", rate: 22.281, date: "2026-11-26" },
  { castka: 0.01, mena: "EUR", rate: 24.45, date: "2026-06-01" },
  { castka: 999999.99, mena: "USD", rate: 22.281, date: "2026-06-01" },
  { castka: 1250.005, mena: "EUR", rate: 24.5, date: "2026-06-01" },
];
for (const c of lockCases) {
  const locked = lockInvoiceFx({ castka: c.castka, mena: c.mena }, { rate: c.rate, date: c.date, forDate: c.date });
  vectors.push({ kind: "lock", input: c, expected: locked ? locked.castkaCzk : null });
}
const amountCases = [
  { castka: -100, mena: "USD", kurzCzk: 22.0, kurzDatum: "2026-06-01" },
  { castka: 100.555, mena: "EUR", kurzCzk: 24.5, kurzDatum: "2026-06-01" },
  { castka: 1000, mena: "CZK", kurzCzk: null, kurzDatum: null },
];
for (const c of amountCases) {
  const val = amountInCzk({ castka: c.castka, mena: c.mena, kurzCzk: c.kurzCzk, kurzDatum: c.kurzDatum, data: {} });
  vectors.push({ kind: "amount", input: c, expected: val });
}
writeFileSync("ios/PapayaiCore/Fixtures/fx-parity.json", JSON.stringify(vectors, null, 1));
console.log("vectors written:", vectors.length);
