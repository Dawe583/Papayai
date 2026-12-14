/* Horizont cash forecastu musi rozhodovat podle efektivniho data prijmu,
   ne podle syrove splatnosti. Klient s historii 10 dni pred splatnosti ma
   fakturu se splatnosti 22. 2. 2027 zaplacenou 12. 2. 2027, tedy jeste
   uvnitr 13tydenniho horizontu od 22. 11. 2026. */
import test from "node:test";
import assert from "node:assert/strict";
import { buildCashForecast } from "./cashForecast.js";

function paid(due, paidDate) {
  return { stav: "paid", klient: "c1", castka: 100, splatnost: due, zaplaceno: paidDate };
}

test("predikovany prijem uvnitr horizontu se naplanuje i kdyz splatnost je za hranici", () => {
  const forecast = buildCashForecast({
    asOfDate: "2026-11-22",
    openingBalances: { CZK: 0 },
    invoices: [
      paid("2026-06-10", "2026-05-31"),
      paid("2026-07-10", "2026-06-30"),
      paid("2026-08-10", "2026-07-31"),
      { id: "future", stav: "unpaid", klient: "c1", castka: 100, splatnost: "2027-02-22" },
    ],
  });
  const item = forecast.weeks.flatMap((week) => week.items).find((row) => row.id === "future");
  assert.ok(item, "predikovany prijem je v horizontu");
  assert.equal(item.date, "2027-02-12");
});
