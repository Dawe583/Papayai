/* demoData: invarianty demo datasetu.
 *
 * PROC. Demo data sdili workspace s realnymi daty - chyba v tagovani nebo
   vazbach znamena bud zmetek v grafech (skreslene cash flow), nebo wipe
   mazajici realna data. Kriticke invarianty: kazdy zaznam otagovan, vsechny
   symbolicke reference resolvuji, mapovani na realna id je presne. */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildDemoDataset,
  isDemoRecord,
  resolveRecordRefs,
  collectDemoIds,
  countDemoRecords,
  DEMO_LOAD_WAVES,
} from "./demoData.js";

const TODAY = "2026-12-06";

function flatten(ds) {
  return Object.values(ds).flat();
}

test("buildDemoDataset: kazdy zaznam nese demo flag a unikatni key", () => {
  const ds = buildDemoDataset(TODAY);
  const keys = new Set();
  for (const rec of flatten(ds)) {
    assert.equal(isDemoRecord(rec), true, "zaznam bez demo flagu: " + rec.key);
    assert.ok(rec.key, "zaznam bez key");
    assert.equal(keys.has(rec.key), false, "duplicitni key: " + rec.key);
    keys.add(rec.key);
  }
});

test("buildDemoDataset: vsechny symbolicke reference resolvuji na existujici keys", () => {
  const ds = buildDemoDataset(TODAY);
  const keys = new Set(flatten(ds).map((r) => r.key));
  for (const job of ds.jobs) {
    assert.ok(keys.has(job.clientKey), "job clientKey mimo dataset: " + job.key);
  }
  for (const inv of ds.invoices) {
    assert.ok(keys.has(inv.clientKey), "invoice clientKey mimo: " + inv.key);
    if (inv.jobKey) assert.ok(keys.has(inv.jobKey), "invoice jobKey mimo: " + inv.key);
    if (inv.contractKey) assert.ok(keys.has(inv.contractKey), "invoice contractKey mimo: " + inv.key);
  }
  for (const pay of ds.payments) {
    /* Expense platby (software, coworking) nemaji fakturu - invoiceKey checkujeme
       jen u prijmovych plateb, ktere ji mit musi (jinak orphan v integrity reportu). */
    if (pay.type !== "expense") {
      assert.ok(pay.invoiceKey, "prijmova platba bez invoiceKey: " + pay.key);
      assert.ok(keys.has(pay.invoiceKey), "payment invoiceKey mimo: " + pay.key);
    }
  }
});

test("buildDemoDataset: data jsou relativni k dnesku - demo nestarne", () => {
  const ds = buildDemoDataset(TODAY);
  for (const inv of ds.invoices) {
    assert.ok(inv.vystaveno <= TODAY, "vystaveno v budoucnosti: " + inv.key);
    assert.ok(inv.vystaveno >= "2026-09-20", "vystaveno prilis stare - i historie ma zustat v aktualnim kvartalu: " + inv.key);
  }
  /* Jedna faktura musi byt po splatnosti (overdue signal v UI), jedna zaplacena. */
  const overdue = ds.invoices.filter((i) => i.stav !== "paid" && i.splatnost < TODAY);
  const paid = ds.invoices.filter((i) => i.stav === "paid");
  assert.ok(overdue.length >= 1, "chybi overdue faktura - aging widget by byl prazdny");
  assert.ok(paid.length >= 1, "chybi zaplacena faktura");
  /* Vydaje v aktualnim mesici: bez nich je burn nulovy a Runway ring v demu
     ukazuje "No data" - demo by nepredvedlo vsechny tri metriky. */
  const expenses = ds.payments.filter((p) => p.type === "expense" && p.zaplaceno >= TODAY.slice(0, 8) + "01");
  assert.ok(expenses.length >= 2, "chybi vydaje v aktualnim mesici - runway bude prazdny");
});

test("buildDemoDataset: zaplacene faktury maji parujici platby stejne castky", () => {
  const ds = buildDemoDataset(TODAY);
  for (const inv of ds.invoices.filter((i) => i.stav === "paid")) {
    const pay = ds.payments.find((p) => p.invoiceKey === inv.key);
    assert.ok(pay, "zaplacena faktura bez platby: " + inv.key);
    assert.equal(pay.castka, inv.castka, "castka platby nesedi: " + inv.key);
  }
});

test("resolveRecordRefs: mapuje symbolicke klice na realna id a cisti fields", () => {
  const idMap = { "cli-ateso": "real-c1", "job-web-ateso": "real-j1", "inv-zaloha-ateso": "real-i1" };
  const jobWave = DEMO_LOAD_WAVES.find((w) => w.key === "jobs");
  const out = resolveRecordRefs(
    [{ key: "job-x", nazev: "N", clientKey: "cli-ateso", data: { demo: true } }],
    jobWave,
    idMap
  );
  assert.equal(out.length, 1);
  assert.equal(out[0].klient, "real-c1");
  assert.equal(out[0].key, undefined, "key nesmi zustat ve fields");
  assert.equal(out[0].clientKey, undefined, "clientKey nesmi zustat");
  assert.equal(out[0].data.demo, true, "data se zachovava");

  /* Nested ref: payment.data.faktura */
  const payWave = DEMO_LOAD_WAVES.find((w) => w.key === "payments");
  const outP = resolveRecordRefs(
    [{ key: "pay-x", castka: 100, invoiceKey: "inv-zaloha-ateso", data: { demo: true } }],
    payWave,
    idMap
  );
  assert.equal(outP[0].data.faktura, "real-i1", "nested ref na invoice id");
  assert.equal(outP[0].invoiceKey, undefined);
});

test("resolveRecordRefs: nezname symbolicke klice se ignoruji, ne blokuji", () => {
  const jobWave = DEMO_LOAD_WAVES.find((w) => w.key === "jobs");
  const out = resolveRecordRefs(
    [{ key: "job-x", nazev: "N", clientKey: "neexistuje", data: { demo: true } }],
    jobWave,
    {}
  );
  assert.equal(out[0].klient, undefined, "bez mapy zadny klient - zaznam se ale vlozi");
});

test("collectDemoIds + countDemoRecords: vybere presne demo zaznamy, realne preskoci", () => {
  const data = {
    clients: [
      { id: "c1", data: { demo: true } },
      { id: "c2", data: {} },
      { id: "c3", data: { demo: true }, smazano: true },
    ],
    jobs: [{ id: "j1", data: { demo: true } }],
    invoices: [],
  };
  const ids = collectDemoIds(data, ["clients", "jobs", "invoices"]);
  assert.deepEqual(ids.clients.sort(), ["c1", "c3"]);
  assert.deepEqual(ids.jobs, ["j1"]);
  /* countDemoRecords pocita jen zive (nesmazane). */
  assert.equal(countDemoRecords(data), 2);
  assert.equal(countDemoRecords({}), 0);
  assert.equal(countDemoRecords(null), 0);
});

test("DEMO_LOAD_WAVES: poradi respektuje zavislosti", () => {
  const order = DEMO_LOAD_WAVES.map((w) => w.key);
  assert.ok(order.indexOf("clients") < order.indexOf("jobs"), "klienti pred joby");
  assert.ok(order.indexOf("jobs") < order.indexOf("invoices"), "joby pred fakturami");
  assert.ok(order.indexOf("invoices") < order.indexOf("payments"), "faktury pred platbami");
});
test("DEMO_LOAD_WAVES: kazdy wave key existuje v datasetu - zadna fantomova kolekce", () => {
  /* Regresni invariant za bug 2026-12: dataset cpal ukoly do pole `tasks`,
     ale aplikace cte kolekci `deadlines` - zaznamy se nahrabaly, ale nikdy
     se nezobrazily. Kazdy wave key MUSI mit v datasetu neprazdne pole. */
  const ds = buildDemoDataset("2026-01-15");
  for (const wave of DEMO_LOAD_WAVES) {
    const rows = ds[wave.key];
    assert.ok(Array.isArray(rows), "dataset neni pole pro wave key: " + wave.key);
    assert.ok(rows.length > 0, "prazdne pole pro wave key: " + wave.key + " - vlna nic nevlozi");
  }
});

test("DEMO_LOAD_WAVES: kazda vlozena kolekce je wipeable - collectDemoIds ji najde", () => {
  /* Regresni invariant za bug 2026-12: wipeDemo mel hardcoded seznam kolekci
     a deadlines/promises/activities/leads/proposals prezily wipe - banner
     zustal navzdy 'Remove demo data'. Simulace: vloz waves, ptn collectDemoIds
     nad vsemi kolekcemi musi najit kazdy demo zaznam. */
  const ds = buildDemoDataset("2026-01-15");
  const idMap = {};
  const store = {};
  for (const wave of DEMO_LOAD_WAVES) {
    const rows = ds[wave.key] || [];
    const fields = resolveRecordRefs(rows, wave, idMap);
    const created = fields.map((f, i) => ({ ...f, id: "id-" + wave.collection + "-" + i, smazano: false }));
    store[wave.collection] = created;
    rows.forEach((row, idx) => { idMap[row.key] = created[idx].id; });
  }
  // wipe simulace pres VSECHNY kolekce (jako opraveny wipeDemo)
  const collections = Object.keys(store);
  const ids = collectDemoIds(store, collections);
  for (const wave of DEMO_LOAD_WAVES) {
    const found = (ids[wave.collection] || []).length;
    const inserted = store[wave.collection].length;
    assert.equal(
      found,
      inserted,
      "kolekce " + wave.collection + ": collectDemoIds nasel " + found + "/" + inserted + " - wipe by zanechal residue"
    );
  }
});

test("buildDemoDataset: joby pouzivaji kanonicky termin, ne deadline", () => {
  /* Regresni invariant: kanban, focusScore a timeline ctou `job.termin`.
     Demo joby s polem `deadline` byly pro ne neviditelne. */
  const ds = buildDemoDataset("2026-01-15");
  for (const job of ds.jobs) {
    assert.ok(job.termin, "job '" + (job.nazev || job.key) + "' neni termin - neviditelny pro kanban/timeline");
    assert.ok(!("deadline" in job), "job '" + (job.nazev || job.key) + "' ma mrtve pole deadline");
  }
});
