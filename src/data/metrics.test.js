/* D95 - testy metrik pro ScoreHero (focus, strain, runway). Jen node:test a
   node:assert, zadne zavislosti. Vstupy jsou trivialni cisla a minimalni
   objekty. Datumy se skladaji z dnesniho dne az uvnitr testu, aby testy
   nezastaraly. Spusteni: node --test src/data/metrics.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { focusScore, strainScore, runwayScore, deriveMetrics } from "./metrics.js";

/* Mistni den ve tvaru RRRR-MM-DD, stejny tvar jako sloupec datum v db. */
function den(d) {
  return (
    d.getFullYear() +
    "-" +
    String(d.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(d.getDate()).padStart(2, "0")
  );
}

/* Prvni den aktualniho mesice a patnacty den minuleho mesice. */
function tentoMesic() {
  const n = new Date();
  return den(new Date(n.getFullYear(), n.getMonth(), 1));
}

function minulyMesic() {
  const n = new Date();
  return den(new Date(n.getFullYear(), n.getMonth() - 1, 15));
}

/* --- focusScore --- */

test("focusScore: no data returns null, never zero", () => {
  assert.equal(focusScore(null), null);
  assert.equal(focusScore(undefined), null);
  assert.equal(focusScore({}), null);
  assert.equal(focusScore({ jobs: [], deadlines: [] }), null);
  assert.equal(focusScore({ jobs: "x", deadlines: 5 }), null);
});

test("focusScore: only deleted or empty entries still means no data", () => {
  assert.equal(focusScore({ jobs: [{ faze: 5, smazano: true }], deadlines: [null] }), null);
});

test("focusScore: job counts as done from phase 5 up", () => {
  assert.equal(focusScore({ jobs: [{ faze: 4 }, { faze: 5 }] }), 50);
  assert.equal(focusScore({ jobs: [{ faze: 6 }] }), 100);
});

test("focusScore: phase given as text is read as a number", () => {
  assert.equal(focusScore({ jobs: [{ faze: "5" }, { faze: "abc" }] }), 50);
});

test("focusScore: job done flags count without a phase", () => {
  const jobs = [{ hotovo: true }, { completed: true }, { done: true }, {}];
  assert.equal(focusScore({ jobs }), 75);
});

test("focusScore: deadlines count through hotovo and share the universe with jobs", () => {
  const data = {
    jobs: [{ faze: 5 }, { faze: 1 }],
    deadlines: [{ hotovo: true }],
  };
  assert.equal(focusScore(data), 67);
});

test("focusScore: nothing delivered is a real zero, not null", () => {
  assert.equal(focusScore({ jobs: [{ faze: 1 }], deadlines: [{ hotovo: false }] }), 0);
});

test("focusScore: deleted records leave the universe", () => {
  const data = {
    jobs: [{ faze: 5 }, { faze: 1, smazano: true }],
    deadlines: [{ hotovo: false, smazano: true }],
  };
  assert.equal(focusScore(data), 100);
});

/* --- strainScore - trailing 30d okno (fixed dates, QA 2026-12-09 redesign) --- */

const STRAIN_TODAY = { today: new Date(2026, 11, 10) };

test("strainScore: no payments or no flow in trailing window returns null", () => {
  assert.equal(strainScore(null, STRAIN_TODAY), null);
  assert.equal(strainScore({}, STRAIN_TODAY), null);
  assert.equal(strainScore({ payments: [] }, STRAIN_TODAY), null);
  /* Zaznam pred 31+ dny je mimo trailing okno. */
  assert.equal(
    strainScore({ payments: [{ amount: 100, type: "expense", date: "2026-11-05" }] }, STRAIN_TODAY),
    null
  );
});

test("strainScore: payment without a date is not counted", () => {
  assert.equal(strainScore({ payments: [{ amount: 100, type: "expense" }] }, STRAIN_TODAY), null);
});

test("strainScore: share of expenses in trailing 30d flow", () => {
  const payments = [
    { amount: 300, type: "income", date: "2026-12-05" },
    { amount: 100, type: "expense", date: "2026-12-08" },
  ];
  assert.equal(strainScore({ payments }, STRAIN_TODAY), 25);
});

test("strainScore: minuly mesic uvnitr trailing okna se pocita - zadny falesny Heavy zacatkem mesice", () => {
  /* Klicovy scenar redesignu: prijem z 15. listopadu padne do trailing okna
     i v prvnich prosincovych dnech, takze strain je zdravy misto 100%. */
  const payments = [
    { amount: 60000, type: "income", date: "2026-11-15" },
    { amount: 5000, type: "expense", date: "2026-12-09" },
  ];
  assert.equal(strainScore({ payments }, STRAIN_TODAY), 8);
});

test("strainScore: reads the Czech column names", () => {
  const payments = [
    { castka: 100, typ: "prijem", datum: "2026-12-01" },
    { castka: 100, typ: "vydaj", datum: "2026-12-01" },
  ];
  assert.equal(strainScore({ payments }, STRAIN_TODAY), 50);
});

test("strainScore: converts locked foreign payments and ignores unpriced foreign amounts", () => {
  assert.equal(strainScore({ payments: [
    { castka: 10, druh: "income", zaplaceno: "2026-12-05", data: { mena: "EUR", kurzDatum: "2026-12-05", kurzCzk: 25 } },
    { castka: -5, druh: "expense", zaplaceno: "2026-12-05", data: { mena: "EUR", kurzDatum: "2026-12-05", kurzCzk: 25 } },
    { castka: -100, druh: "expense", zaplaceno: "2026-12-05", data: { mena: "USD" } },
  ] }, STRAIN_TODAY), 33);
});

test("strain a runway pouziji korunovy ekvivalent z banky i bez jednotkoveho kurzu", () => {
  const payments = [
    { zaplaceno: "2026-12-01", castka: 100, data: { mena: "EUR", castkaCzk: 2500 } },
    { zaplaceno: "2026-12-10", castka: 10, druh: "vydaj", data: { mena: "USD", castkaCzk: -250 } },
  ];
  const metrics = deriveMetrics({ payments }, { today: "2026-12-10" });
  assert.equal(metrics.strain.value, 9);
  assert.equal(metrics.runway.value, 25);
});

test("strainScore: without a type the sign of the amount decides", () => {
  const payments = [
    { amount: 100, date: "2026-12-05" },
    { amount: -300, date: "2026-12-05" },
  ];
  assert.equal(strainScore({ payments }, STRAIN_TODAY), 75);
});

test("strainScore: 100% jen kdyz v okne nejsou zadne prijmy - skutecna zatez", () => {
  const payments = [{ amount: 5000, type: "expense", date: "2026-12-09" }];
  assert.equal(strainScore({ payments }, STRAIN_TODAY), 100);
});


test("strainScore: only income is a real zero, only expenses is 100", () => {
  const date = tentoMesic();
  assert.equal(strainScore({ payments: [{ amount: 100, type: "income", date }] }), 0);
  assert.equal(strainScore({ payments: [{ amount: 100, type: "expense", date }] }), 100);
});

test("strainScore: timestamp se normalizuje na datum a zaznam za oknem se nepocita", () => {
  const payments = [
    { amount: 100, type: "expense", date: "2026-12-05T12:00:00" },
    { amount: 900, type: "income", date: "2026-11-15T12:00:00" },
    { amount: 500, type: "income", date: "2026-11-01T12:00:00" },
  ];
  /* 5.12. expense + 15.11. income jsou v trailing okne (11.11.-10.12.),
     1.11. income je venku: 100 / (100 + 900) = 10%. */
  assert.equal(strainScore({ payments }, STRAIN_TODAY), 10);
});

test("strainScore: deleted payments and non-numeric amounts add nothing", () => {
  const date = tentoMesic();
  assert.equal(
    strainScore({ payments: [{ amount: 100, type: "expense", date, smazano: true }] }),
    null
  );
  assert.equal(strainScore({ payments: [{ amount: "abc", type: "expense", date }] }), null);
  assert.equal(strainScore({ payments: [{ amount: "100", type: "expense", date }] }), 100);
});

/* --- runwayScore --- */

test("runwayScore: no payments returns null", () => {
  assert.equal(runwayScore(null), null);
  assert.equal(runwayScore({}), null);
  assert.equal(runwayScore({ payments: [] }), null);
});

test("runwayScore: recurring burn 100/mesic pri balance 600 dava zhruba pul ringu", () => {
  /* Stabilni freelance burn: 3x po sobe 100 mesicne, balance 600.
     burn ~100-106/mesic (trailing okno 85-90d) -> months ~5.7-6 -> ring ~47-50. */
  const payments = [
    { amount: 900, type: "income", date: "2026-09-15" },
    { amount: 100, type: "expense", date: "2026-10-05" },
    { amount: 100, type: "expense", date: "2026-11-05" },
    { amount: 100, type: "expense", date: "2026-12-05" },
  ];
  const v = runwayScore({ payments }, { today: "2026-12-09" });
  assert.ok(v >= 44 && v <= 52, "recurring burn runway ~pul ringu, melo " + v);
});

test("runwayScore: result is capped at 100", () => {
  const payments = [
    { amount: 100000, type: "income", date: minulyMesic() },
    { amount: 1, type: "expense", date: tentoMesic() },
  ];
  assert.equal(runwayScore({ payments }), 100);
});

test("runwayScore: no burn this month returns null, no division by zero", () => {
  const payments = [{ amount: 500, type: "income", date: tentoMesic() }];
  assert.equal(runwayScore({ payments }), null);
});

test("runwayScore: zero or negative balance returns null", () => {
  const date = tentoMesic();
  assert.equal(runwayScore({ payments: [{ amount: 100, type: "expense", date }] }), null);
  assert.equal(
    runwayScore({
      payments: [
        { amount: 100, type: "income", date },
        { amount: 100, type: "expense", date },
      ],
    }),
    null
  );
});

test("runwayScore: less than a month of cover stays a small real number", () => {
  /* balance 50 pri steady burn ~100/mesic (3x recurring v 90d okne)
     -> pul mesice pokryti -> ring ~4. */
  const payments = [
    { amount: 350, type: "income", date: "2026-09-15" },
    { amount: 100, type: "expense", date: "2026-10-05" },
    { amount: 100, type: "expense", date: "2026-11-05" },
    { amount: 100, type: "expense", date: "2026-12-05" },
  ];
  const v = runwayScore({ payments }, { today: "2026-12-09" });
  assert.ok(v >= 3 && v <= 6, "mensi nez mesic pokryti je maly ring, melo " + v);
});

/* --- deriveMetrics --- */

test("deriveMetrics: no data gives null values and the No data hint for all rings", () => {
  for (const data of [null, undefined, {}, { jobs: [], deadlines: [], payments: [] }]) {
    const m = deriveMetrics(data);
    for (const [key, label] of [
      ["focus", "Focus"],
      ["strain", "Strain"],
      ["runway", "Runway"],
    ]) {
      assert.deepEqual(m[key], {
        value: null,
        label,
        hint: "No data",
        color: "var(--track)",
      });
    }
  }
});

test("deriveMetrics: values are the three score functions", () => {
  const data = {
    jobs: [{ faze: 5 }, { faze: 1 }],
    payments: [
      { amount: 700, type: "income", date: "2026-11-15" },
      { amount: 100, type: "expense", date: "2026-12-05" },
    ],
  };
  const fixedOpts = { today: new Date(2026, 11, 10) };
  const m = deriveMetrics(data, fixedOpts);
  assert.equal(m.focus.value, focusScore(data));
  assert.equal(m.strain.value, strainScore(data, fixedOpts));
  assert.equal(m.runway.value, runwayScore(data, fixedOpts));
  assert.equal(m.focus.value, 50);
  /* trailing okno: income 15.11. v nem je, takze 100/800 = 13 misto falesne 100. */
  assert.equal(m.strain.value, 13);
  /* runway hodnota se odvozuje od realneho dneska - exact cislo drifty,
     konzistence s runwayScore je smysluplna aserce */
  assert.equal(m.runway.value, runwayScore(data));
});

test("deriveMetrics: focus hint follows the 34 and 67 thresholds", () => {
  const hint = (jobs) => deriveMetrics({ jobs }).focus.hint;
  assert.equal(hint([{ faze: 5 }, { faze: 5 }, { faze: 1 }]), "Mostly delivered");
  assert.equal(hint([{ faze: 5 }, { faze: 1 }]), "In progress");
  assert.equal(hint([{ faze: 5 }, { faze: 1 }, { faze: 1 }]), "Just started");
  assert.equal(hint([{ faze: 1 }]), "Just started");
});

test("deriveMetrics: strain hint follows the 34 and 67 thresholds", () => {
  const date = tentoMesic();
  const hint = (income, expense) =>
    deriveMetrics({
      payments: [
        { amount: income, type: "income", date },
        { amount: expense, type: "expense", date },
      ],
    }).strain.hint;
  assert.equal(hint(0, 100), "Heavy");
  assert.equal(hint(100, 100), "Steady load");
  assert.equal(hint(100, 0), "Light load");
});

test("deriveMetrics: runway hint follows the 25 and 50 thresholds", () => {
  /* steady burn ~100/mesic; balance urcuje band: 600+ healthy (6m+),
     300+ watch (3m+), pod 150 short */
  const hint = (income) =>
    deriveMetrics(
      {
        payments: [
          { amount: income, type: "income", date: "2026-09-15" },
          { amount: 100, type: "expense", date: "2026-10-05" },
          { amount: 100, type: "expense", date: "2026-11-05" },
          { amount: 100, type: "expense", date: "2026-12-05" },
        ],
      },
      { today: "2026-12-09" }
    ).runway.hint;
  assert.equal(hint(950), "Runway healthy");
  assert.equal(hint(650), "Runway watch");
  assert.equal(hint(380), "Runway short");
});

test("deriveMetrics: a real zero keeps its band and is not shown as No data", () => {
  const m = deriveMetrics({ jobs: [{ faze: 1 }] });
  assert.equal(m.focus.value, 0);
  assert.equal(m.focus.hint, "Just started");
});
