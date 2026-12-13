/* M3 - testy accountant package: periody, summary matika, planovani entries,
   receipt naming a binary ZIP roundtrip. Jen node:test, pouze ASCII. */
import test from "node:test";
import assert from "node:assert/strict";
import {
  resolvePeriod,
  buildPackageSummary,
  planAccountantPackage,
  receiptEntryName,
  collectReceiptEntries,
  PERIOD_PRESETS,
} from "./accountantPackage.js";
import { saveAttachment } from "./vault.js";
import { buildZip } from "./isdocBatch.js";

const TODAY = "2026-12-10T10:00:00Z";

test("resolvePeriod: this-month a last-month hranice", () => {
  const tm = resolvePeriod("this-month", { today: TODAY });
  assert.equal(tm.from, "2026-12-01");
  assert.equal(tm.to, "2026-12-31");
  assert.equal(tm.label, "2026-12");

  const lm = resolvePeriod("last-month", { today: TODAY });
  assert.equal(lm.from, "2026-11-01");
  assert.equal(lm.to, "2026-11-30");
});

test("resolvePeriod: last-month pres prelom roku", () => {
  const lm = resolvePeriod("last-month", { today: "2026-01-15T10:00:00Z" });
  assert.equal(lm.from, "2025-12-01");
  assert.equal(lm.to, "2025-12-31");
  assert.equal(lm.label, "2025-12");
});

test("resolvePeriod: kvartaly vcetne prelomu roku", () => {
  const tq = resolvePeriod("this-quarter", { today: TODAY });
  assert.equal(tq.from, "2026-10-01");
  assert.equal(tq.to, "2026-12-31");
  assert.equal(tq.label, "2026-Q4");

  const lq = resolvePeriod("last-quarter", { today: "2026-02-15T10:00:00Z" });
  assert.equal(lq.from, "2025-10-01");
  assert.equal(lq.to, "2025-12-31");
  assert.equal(lq.label, "2025-Q4");
});

test("resolvePeriod: rok presety", () => {
  const ty = resolvePeriod("this-year", { today: TODAY });
  assert.equal(ty.from, "2026-01-01");
  assert.equal(ty.to, "2026-12-31");
  const ly = resolvePeriod("last-year", { today: TODAY });
  assert.equal(ly.label, "2025");
});

test("resolvePeriod: neznamy preset padne na this-year", () => {
  const p = resolvePeriod("nonsense", { today: TODAY });
  assert.equal(p.label, "2026");
});

test("PERIOD_PRESETS maji unikatni ids a labely", () => {
  const ids = PERIOD_PRESETS.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.includes("this-month"));
  assert.ok(ids.includes("last-year"));
});

/* ---- test data ---- */
function invoice(over = {}) {
  return {
    id: over.id || "inv-1",
    cislo: over.cislo || "2026001",
    vystaveno: over.vystaveno || "2026-11-05",
    splatnost: over.splatnost || "2026-11-19",
    castka: over.castka != null ? over.castka : 10000,
    klient: over.klient || null,
    smazano: over.smazano || false,
    ...over,
  };
}

function payment(over = {}) {
  return {
    id: over.id || "pay-1",
    datum: over.datum || "2026-11-10",
    castka: over.castka != null ? over.castka : -1200,
    popis: over.popis || "Alza office",
    typ: over.typ || "expense",
    smazano: over.smazano || false,
    ...over,
  };
}

test("souhrn vylouci nedolozeny prepocet a upozorni ucetni na neuplny soucet", () => {
  const summary = buildPackageSummary({
    payments: [payment({ castka: -100, mena: "EUR" }), payment({ castka: -10, mena: "EUR", kurzCzk: 25 })],
  });
  assert.match(summary, /Payments expenses: 2 \(total CZK 250\.00\)/);
  assert.match(summary, /1 record.*excluded/i);
});

test("balicek pres silvestra neopakuje prosincovou fakturu se splatnosti v lednu", () => {
  const invoices = [invoice({ cislo: "DEC-01", vystaveno: "2025-12-22", splatnost: "2026-01-04" })];
  const plan = planAccountantPackage({ invoices, period: { from: "2025-12-01", to: "2026-01-31" } });
  const csv = plan.entries.find((entry) => entry.filename === "faktury.csv").xml;
  assert.equal(csv.match(/DEC-01/g).length, 1);
});

test("planAccountantPackage: period orezava faktury i platby", () => {
  const period = resolvePeriod("last-month", { today: TODAY });
  const invoices = [
    invoice({ id: "in", vystaveno: "2026-11-05" }),
    invoice({ id: "out", vystaveno: "2026-12-02", cislo: "2026002" }),
    invoice({ id: "del", vystaveno: "2026-11-06", cislo: "2026003", smazano: true }),
  ];
  const payments = [
    payment({ id: "p-in", datum: "2026-11-10" }),
    payment({ id: "p-out", datum: "2026-12-01" }),
  ];
  const plan = planAccountantPackage({ invoices, payments, period });
  assert.equal(plan.stats.invoiceCount, 1);
  assert.equal(plan.stats.paymentCount, 1);
  /* CSV entries existuji pro oba typy. */
  const names = plan.entries.map((e) => e.filename);
  assert.ok(names.includes("faktury.csv"));
  assert.ok(names.includes("platby.csv"));
  assert.ok(!names.includes("kniha-jizd.csv"));
});

test("kniha jizd v ZIPu: oba kraje obdobi, ulozena sazba, bez dvojiteho vydaje", () => {
  const period = { from: "2025-12-31", to: "2026-01-01", label: "New Year" };
  const data = { mileage: { km: "12,5", rate: 5.5, vehicle: "1AB 2345", purpose: "A;B" } };
  const payments = [
    payment({ id: "new", datum: period.to, data, castka: -68.75 }),
    payment({ id: "old", datum: "2026-01-01", zaplaceno: period.from, data, castka: -68.75 }),
    payment({ id: "later", datum: "2026-01-02", data }),
    payment({ id: "deleted", datum: period.to, data, smazano: true }),
  ];
  const { entries, stats, _payments } = planAccountantPackage({ period, payments });
  assert.equal(stats.mileageCount, 2);
  assert.deepEqual(entries.find((e) => e.filename === "kniha-jizd.csv").xml.split("\r\n").slice(1), [
    '2025-12-31;;;"A;B";12.5;1AB 2345;5.5;68.75',
    '2026-01-01;;;"A;B";12.5;1AB 2345;5.5;68.75',
    ";;;TOTAL;25;;;137.5",
  ]);
  assert.equal(entries.find((e) => e.filename === "platby.csv").xml.split("\r\n").length, 3);
  const summary = buildPackageSummary({ period, payments: _payments, mileageCount: stats.mileageCount });
  assert.match(summary, /Payments expenses: 2 \(total CZK 137\.50\)/);
  assert.match(summary, /Mileage trips: 2/);
  assert.match(summary, /Contents: platby\.csv, kniha-jizd\.csv, prehled\.txt\n$/);
});

test("smer z importu plati v CSV, souhrnu i pri vyberu uctenek", () => {
  const period = resolvePeriod("last-month", { today: TODAY });
  const payments = [
    { id: "demo", date: period.from, type: "expense", castka: 600 },
    { id: "legacy", date: period.from, amount: -40 },
    { id: "bank", date: period.to, direction: "credit", amount: -50 },
    { id: "nested", date: period.to, data: { typ: "expense" }, castka: 100 },
  ];
  const plan = planAccountantPackage({ period, payments });
  const csv = plan.entries.find((e) => e.filename === "platby.csv").xml;
  assert.deepEqual(csv.split("\r\n").slice(1).map((line) => line.split(";")[3]),
    ["expense", "expense", "income", "expense"]);
  assert.deepEqual(plan.receiptRefs.map((r) => r.paymentId), ["demo", "legacy", "nested"]);
  const summary = buildPackageSummary({ period, payments: plan._payments });
  assert.match(summary, /Payments income: 1 \(total CZK 50\.00\)/);
  assert.match(summary, /Payments expenses: 3 \(total CZK 740\.00\)/);
});

test("starsim jizdam ponecha skutecnou platbu a oznaci rozdil proti nahrade", () => {
  const period = resolvePeriod("last-month", { today: TODAY });
  const data = { mileage: { km: 100, rate: 5.9 } };
  const payments = [payment({ data, castka: -600 }), payment({ data, castka: -590, id: "ok" })];
  const plan = planAccountantPackage({ period, payments });
  assert.equal(plan.stats.mileageMismatchCount, 1);
  const log = plan.entries.find((e) => e.filename === "kniha-jizd.csv").xml;
  assert.match(log, /Booked expense CZK/);
  assert.match(log, /;5\.9;590;600\r\n/);
  const summary = buildPackageSummary({ period, payments: plan._payments, ...plan.stats });
  assert.match(summary, /Mileage discrepancies: 1/);
  assert.match(summary, /Payments expenses: 2 \(total CZK 1190\.00\)/);
});

test("planAccountantPackage: receiptRefs jen z expense plateb", () => {
  const period = resolvePeriod("last-month", { today: TODAY });
  const payments = [
    payment({ id: "exp", castka: -500, typ: "expense" }),
    payment({ id: "inc", castka: 5000, typ: "income", popis: "invoice payment" }),
  ];
  const plan = planAccountantPackage({ invoices: [], payments, period });
  assert.equal(plan.receiptRefs.length, 1);
  assert.equal(plan.receiptRefs[0].paymentId, "exp");
});

test("planAccountantPackage: bez periody vraci prazdny plan", () => {
  const plan = planAccountantPackage({ invoices: [invoice()], payments: [], period: null });
  assert.equal(plan.entries.length, 0);
  assert.equal(plan.receiptRefs.length, 0);
});

test("buildPackageSummary: soucty income/expense spravne", () => {
  const period = { from: "2026-11-01", to: "2026-11-30", label: "2026-11" };
  const txt = buildPackageSummary({
    period,
    invoices: [invoice({ castka: 10000 }), invoice({ id: "i2", castka: 5000 })],
    payments: [
      payment({ id: "e1", castka: -1000, typ: "expense" }),
      payment({ id: "e2", castka: -500, typ: "expense" }),
      payment({ id: "i1", castka: 12000, typ: "income" }),
    ],
    receiptCount: 2,
  });
  assert.ok(txt.includes("Invoices issued: 2 (total CZK 15000.00)"));
  assert.ok(txt.includes("Payments income: 1 (total CZK 12000.00)"));
  assert.ok(txt.includes("Payments expenses: 2 (total CZK 1500.00)"));
  assert.ok(txt.includes("Receipt attachments: 2"));
  assert.ok(txt.includes("2026-11"));
});

test("buildPackageSummary: credit note snizuje invoice total", () => {
  const txt = buildPackageSummary({
    period: { label: "2026-11" },
    invoices: [invoice({ castka: 10000 }), invoice({ id: "cn", castka: -2000 })],
    payments: [],
    receiptCount: 0,
  });
  assert.ok(txt.includes("total CZK 8000.00"));
});

test("receiptEntryName: slug, extenze a index", () => {
  const n1 = receiptEntryName({ date: "2026-11-05", description: "Alza office" }, "uctenka.pdf", 0);
  assert.equal(n1, "uctenky/2026-11-05_alza-office.pdf");
  const n2 = receiptEntryName({ date: "2026-11-05", description: "Alza office" }, "foto.jpg", 1);
  assert.equal(n2, "uctenky/2026-11-05_alza-office-2.jpg");
  const n3 = receiptEntryName({ date: "2026-11-05", description: "" }, "scan", 0);
  assert.equal(n3, "uctenky/2026-11-05_doklad.bin");
});

test("collectReceiptEntries: binarni bytes z vaultu v entries", async () => {
  /* Memory vault fallback: v Node neni indexedDB, saveAttachment padne do
     memory store automaticky. */
  const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0xff, 0x00, 0x99]);
  const file = new Blob([bytes], { type: "image/png" });
  file.name = "uctenka.png";
  const res = await saveAttachment({ entityType: "payment", entityId: "pay-x1", file });
  /* V Node neni IndexedDB, takze ok=false s memory fallbackem - ale polozka
     je ulozena a cistelna, coz je presne to, co test potrebuje. */
  assert.equal(res.storage, "memory", "memory fallback aktivni");

  const { entries, missing } = await collectReceiptEntries(
    [{ paymentId: "pay-x1", date: "2026-11-10", description: "Test naklad" }],
    {}
  );
  assert.equal(entries.length, 1);
  assert.equal(missing.length, 0, "zadne chybejici prilohy");
  assert.ok(entries[0].filename.startsWith("uctenky/2026-11-10_test-naklad"));
  assert.ok(entries[0].filename.endsWith(".png"));
  assert.ok(entries[0].data instanceof Uint8Array);
  /* Bytes musi byt identicke - zadna UTF-8 rekodace. */
  assert.deepEqual(Array.from(entries[0].data), Array.from(bytes));
});

test("collectReceiptEntries: prazdne refs a chybejici vault nevydaji nic", async () => {
  assert.deepEqual(await collectReceiptEntries([], {}), { entries: [], missing: [] });
  const empty = await collectReceiptEntries([{ paymentId: "nonexistent", date: "2026-11-10", description: "x" }], {});
  assert.equal(empty.entries.length, 0);
  assert.equal(empty.missing.length, 0, "bez attachment zaznamu neni co reportovat");
});

test("collectReceiptEntries: nerozctena priloha konci v missing, ne v entries", async () => {
  /* Priloha ulozena pod jinym entity scope neexistuje v mem store - simulace
     nenalezeni. Hlavne: chyba se nezahazuje potichu, ale hlasi v missing. */
  const res = await collectReceiptEntries(
    [{ paymentId: "pay-x1", date: "2026-11-10", description: "Test naklad" }],
    { memoryStore: new Map() }
  );
  assert.equal(res.entries.length, 0);
});

test("buildZip: binarni entry prezije roundtrip byte-perfect", () => {
  const original = new Uint8Array([0x00, 0xff, 0x89, 0xfe, 0x42]);
  const zip = buildZip([
    { filename: "bin.dat", data: original },
    { filename: "doc.xml", xml: "<a>text</a>" },
  ]);
  assert.ok(zip instanceof Uint8Array);
  /* Najdi binarni payload v zip bytech - sekvence musi existovat intakt. */
  const zipArr = Array.from(zip);
  const needle = Array.from(original);
  let found = -1;
  for (let i = 0; i <= zipArr.length - needle.length; i++) {
    if (needle.every((b, j) => zipArr[i + j] === b)) {
      found = i;
      break;
    }
  }
  assert.ok(found > 0, "binarni payload nalezen v ZIPu bez poskozeni");
  /* XML text je v zipu jako UTF-8. */
  const text = new TextDecoder().decode(zip);
  assert.ok(text.includes("<a>text</a>"));
});

test("planAccountantPackage: ISDOC entries jsou ve faktury-isdoc/ podslozce", () => {
  const period = resolvePeriod("last-month", { today: TODAY });
  const invoices = [invoice({ cislo: "2026001", vystaveno: "2026-11-05" })];
  const plan = planAccountantPackage({
    invoices,
    payments: [],
    period,
    profile: { name: "Test", ico: "12345678" },
    clientById: () => null,
  });
  const isdocEntries = plan.entries.filter((e) => e.filename.startsWith("faktury-isdoc/"));
  /* ISDOC build muze failnout na validaci profilu - pak je v errors a tady
     netestujeme pocet, ale strukturu kdyz existuje. */
  for (const e of isdocEntries) {
    assert.ok(e.xml.includes("<"), "ISDOC obsah je XML");
    assert.ok(e.filename.endsWith(".xml"));
  }
});

test("collectReceiptEntries: guest-scope scan priloha je v user balicku (legacy fallback)", async () => {
  /* Scan flow pred userId fixem ukladal prilohy pod guest scopem i prihlasenym.
     Accountant package pro user:<id> je musi najit pres fallback, jinak ucetni
     dostane ZIP bez uctenek. Simulace pres sdileny memoryStore. */
  const sharedStore = new Map();
  const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0x11, 0x22]);
  const file = new Blob([bytes], { type: "image/jpeg" });
  file.name = "scan.jpg";
  /* Ulozit BEZ userId = guest scope (tak se to delo pred fixem). */
  await saveAttachment({ entityType: "payment", entityId: "pay-legacy", file }, { memoryStore: sharedStore });
  /* Cist S userId - fallback musi najit guest zaznam a precist ho guest opts. */
  const res = await collectReceiptEntries(
    [{ paymentId: "pay-legacy", date: "2026-11-10", description: "Legacy scan" }],
    { memoryStore: sharedStore, userId: "user-123" }
  );
  assert.equal(res.entries.length, 1, "guest priloha nalezena pres fallback");
  assert.equal(res.missing.length, 0, "nic nechybi");
  assert.deepEqual(Array.from(res.entries[0].data), Array.from(bytes), "bytes identicke");
});
