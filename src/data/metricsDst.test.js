/* DST regrese: 89denni okno se pocita na UTC kalendari. Podzimni posun
   casu jinak posune hranici o hodinu a vyhodi prvni den okna, protoze
   89×24h od lokalni pulnoci neni 89 kalendarnich dni. */
process.env.TZ = "Europe/Prague";

import test from "node:test";
import assert from "node:assert/strict";

const { runwayScore } = await import("./metrics.js");

test("runway: 89denni okno zahrne prvni den i pres podzimni DST", () => {
  const data = {
    payments: [
      { id: "income", castka: 100000, zaplaceno: "2026-11-01", druh: "prijem" },
      { id: "expense", castka: -1000, zaplaceno: "2026-08-04", druh: "expense" },
    ],
  };
  const score = runwayScore(data, { today: "2026-11-01" });
  assert.notEqual(score, null, "vydaj na prvnim dni okna se zapocita");
  assert.ok(score > 0);
});
