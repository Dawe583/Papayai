/* D100 - testy obousmernych adapteru Supabase, Outbox fronty, predplatneho a Focus casovace. */
import test from "node:test";
import assert from "node:assert/strict";
import {
  SYNC_ORDER,
  SYNC_TABLES,
  toDbRow,
  fromDbRow,
  readOutbox,
  writeOutbox,
  enqueueOutbox,
  planBackfillEntries,
  mergeOutboxEntries,
  flushOutbox,
  withOutboxLock,
  outboxBackoffMs,
  OUTBOX_BACKOFF_BASE_MS,
  OUTBOX_BACKOFF_MAX_MS,
  OUTBOX_LOCK_NAME,
  pullAllCollections,
  fetchServerIds,
  pullReadOnlyLeads,
} from "./supabaseSync.js";
import { scopedStorage } from "./storageScope.js";
import {
  validateSubscription,
  subscriptionFields,
  advanceSubscriptionDate,
  monthlySubscriptionBurn,
  appendFocusSession,
  jobFocusMinutes,
  jobPaidAmount,
  jobEffectiveHourlyRate,
} from "./records.js";
import { strainScore, runwayScore } from "./metrics.js";
import { noteStreak } from "./streaks.js";

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

test("clients: round-trip zachovava web i ostatni sloupce a prazdne datum meni na null", () => {
  const rec = {
    id: "c-1",
    jmeno: "Acme s.r.o.",
    kontakt: "info@acme.cz",
    mesto: "Prague",
    prvni: "",
    web: "",
    data: { web: "https://acme.cz", tag: "vip" },
    smazano: false,
    zmeneno: "2026-11-19T10:00:00.000Z",
  };
  const db = toDbRow("clients", rec);
  assert.equal(db.prvni, null);
  assert.equal(db.web, "https://acme.cz");
  assert.deepEqual(db.data, { web: "https://acme.cz", tag: "vip" });

  const ui = fromDbRow("clients", db);
  assert.equal(ui.jmeno, "Acme s.r.o.");
  assert.equal(ui.web, "https://acme.cz");
  assert.equal(ui.data.tag, "vip");
});

test("jobs: cenatyp a dalsikrok lowercase pro Postgres + camelCase pro UI + bezpecne FK", () => {
  const rec = {
    id: "j-1",
    klient: "c-missing",
    nazev: "Redesign",
    faze: "3",
    cenaTyp: "fixed",
    cena: 45000,
    termin: "",
    dalsiKrok: "Send draft",
    smazano: false,
    zmeneno: "2026-11-19T10:00:00.000Z",
  };
  const db = toDbRow("jobs", rec, { knownIds: { clients: ["c-1"] } });
  /* FK se posila pravdive i kdyz cil neni v knownIds - server-side constraint
     je jediny spravny arbit, tise nullifikovana vazba je neopravitelna
     ztrata (issue #54). */
  assert.equal(db.klient, "c-missing");
  assert.equal(db.cenatyp, "fixed");
  assert.equal(db.dalsikrok, "Send draft");
  assert.equal("cenaTyp" in db, false);
  assert.equal("dalsiKrok" in db, false);
  assert.equal(db.termin, null);
  assert.equal(db.faze, 3);

  const ui = fromDbRow("jobs", db);
  assert.equal(ui.cenaTyp, "fixed");
  assert.equal(ui.dalsiKrok, "Send draft");
  assert.equal(ui.cenatyp, "fixed");
  assert.equal(ui.dalsikrok, "Send draft");
});

test("invoices: popis do data.popis, prazdne FK na null, paid vs unpaid", () => {
  const rec = {
    id: "inv-1",
    cislo: "2026-007",
    popis: "Web sprint",
    klient: "",
    zakazka: "j-1",
    castka: 25000,
    stav: "unpaid",
    vystaveno: "2026-11-01",
    splatnost: "2026-11-15",
    zaplaceno: "2026-11-10",
    smazano: false,
    zmeneno: "2026-11-19T10:00:00.000Z",
  };
  const db = toDbRow("invoices", rec, { knownIds: { clients: ["c-1"], jobs: ["j-1"] } });
  assert.equal(db.klient, null);
  assert.equal(db.zakazka, "j-1");
  assert.equal(db.zaplaceno, null);
  assert.equal("popis" in db, false);
  assert.equal(db.data.popis, "Web sprint");

  const ui = fromDbRow("invoices", { ...db, stav: "open" });
  assert.equal(ui.popis, "Web sprint");
  assert.equal(ui.stav, "unpaid");
});

test("invoices and payments: currency, locked FX, import keys, and reconciliation IDs survive Supabase round-trip", () => {
  const invoiceData = { mena: "EUR", kurzDatum: "2026-02-27", kurzProDatum: "2026-03-01", kurzCzk: 25.2, castkaCzk: 2520 };
  const invoice = fromDbRow("invoices", toDbRow("invoices", {
    id: "inv-fx", cislo: "INV-FX", castka: 100, stav: "unpaid", vystaveno: "2026-03-01",
    data: invoiceData, smazano: false, zmeneno: "2026-03-01T10:00:00.000Z",
  }));
  assert.deepEqual(invoice.data, invoiceData);

  const paymentData = { mena: "EUR", kurzDatum: "2026-10-02", kurzProDatum: "2026-10-02", kurzCzk: 26, castkaCzk: 1040, importKey: "bank:tx-123", faktura: "inv-fx" };
  const payment = fromDbRow("payments", toDbRow("payments", {
    id: "pay-fx", castka: 40, druh: "income", zaplaceno: "2026-10-02", data: paymentData,
    smazano: false, zmeneno: "2026-10-02T10:00:00.000Z",
  }));
  for (const [key, value] of Object.entries(paymentData)) assert.equal(payment.data[key], value);
});

test("payments: round-trip popis/kategorie/typ/datum a kompatibilita s metrics.js", () => {
  const outRec = {
    id: "p-out",
    popis: "Cloud hosting",
    kategorie: "infra",
    typ: "out",
    castka: 1200,
    datum: "2026-11-18",
    zakazka: "",
    smazano: false,
    zmeneno: "2026-11-19T10:00:00.000Z",
  };
  const dbOut = toDbRow("payments", outRec);
  assert.equal(dbOut.druh, "vydaj");
  /* Constraint platby_money_nonnegative: DB nikdy nedostane zapornou castku,
     znamenko nese druh/data.typ a fromDbRow ho obnovi. */
  assert.equal(dbOut.castka, 1200);
  assert.ok(dbOut.castka >= 0, "DB castka must satisfy platby_money_nonnegative");
  assert.equal(dbOut.zaplaceno, "2026-11-18");
  assert.equal(dbOut.zakazka, null);
  assert.equal(dbOut.data.typ, "out");
  assert.equal(dbOut.data.kategorie, "infra");
  assert.equal(dbOut.data.popis, "Cloud hosting");
  assert.equal(dbOut.data.datum, "2026-11-18");

  const uiOut = fromDbRow("payments", dbOut);
  assert.equal(uiOut.typ, "out");
  assert.equal(uiOut.castka, -1200);
  assert.equal(uiOut.popis, "Cloud hosting");
  assert.equal(uiOut.kategorie, "infra");
  assert.equal(uiOut.datum, "2026-11-18");

  /* Mesic musi byt LOKALNI - strainScore pocita mesicDnes() z lokalniho
     kalendare. UTC mesic (toISOString) se lisi posledni hodiny v mesici
     pro casova pasma pred UTC (CET zije dopredu): test pak zkonstruoval
     platby do jineho mesice, nez v jakem strainScore filtruje - flaky
     fail 30.11. po 23:00 UTC, zeleny znovu po pulnoci UTC. */
  const dnesObj = new Date();
  const nowMonth = String(dnesObj.getFullYear()) + "-" + String(dnesObj.getMonth() + 1).padStart(2, "0");
  const inUi = fromDbRow(
    "payments",
    toDbRow("payments", {
      id: "p-in",
      popis: "Retainer",
      typ: "in",
      castka: 5000,
      datum: nowMonth + "-05",
      smazano: false,
      zmeneno: "2026-11-19T10:00:00.000Z",
    })
  );
  const outThisMonth = { ...uiOut, datum: nowMonth + "-06", zaplaceno: nowMonth + "-06" };
  assert.equal(strainScore({ payments: [inUi, outThisMonth] }), 19);
  /* runway: round-trip zaznamy musi stacit metrics bez dalsi upravy.
     Minuly mesic + tento mesic = pokryti 7+ dni vzdy (flaky MTD model
     nahrazen trailing oknem, metrics QA 2026-12-09). */
  const runwayScore2 = runwayScore(
    { payments: [inUi, { ...outThisMonth, datum: "2026-11-06", zaplaceno: "2026-11-06" }] },
    { today: "2026-12-09" }
  );
  assert.ok(typeof runwayScore2 === "number" && runwayScore2 > 0, "round-trip zaznamy funguji v runwayScore");
});

test("deadlines (ukoly): boolean hotovo <-> date hotovo + boolean splneno", () => {
  const doneRec = {
    id: "d-1",
    text: "Ship PWA",
    priorita: 1,
    deadline: "2026-11-25",
    hotovo: true,
    zakazka: "",
    klient: "",
    smazano: false,
    zmeneno: "2026-11-19T10:00:00.000Z",
  };
  const db = toDbRow("deadlines", doneRec);
  assert.equal(db.splneno, true);
  assert.match(db.hotovo, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(db.zakazka, null);
  assert.equal(db.klient, null);

  const ui = fromDbRow("deadlines", db);
  assert.equal(ui.hotovo, true);
  assert.equal(ui.completedOn, db.hotovo);

  const openDb = toDbRow("deadlines", { ...doneRec, hotovo: false });
  assert.equal(openDb.splneno, false);
  assert.equal(openDb.hotovo, null);
  assert.equal(fromDbRow("deadlines", openDb).hotovo, false);
});

test("promises (sliby): boolean i datum YYYY-MM-DD round-trip", () => {
  const dbFromBool = toDbRow("promises", { id: "s-1", text: "Send quote", splneno: true });
  assert.match(dbFromBool.splneno, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(fromDbRow("promises", dbFromBool).splneno, dbFromBool.splneno);

  const dbOpen = toDbRow("promises", { id: "s-2", text: "Call", splneno: "" });
  assert.equal(dbOpen.splneno, null);
  assert.equal(fromDbRow("promises", dbOpen).splneno, null);
});

test("notes (zapisy): business cas se zapisuje do sloupce cas (kdy v zapisy neexistuje)", () => {
  const todayIso = new Date().toISOString();
  const db = toDbRow("notes", { id: "n-1", text: "Daily log", cas: todayIso });
  assert.equal(db.cas, todayIso);
  /* Sloupec kdy v produkcni tabulce zapisy neni - PostgREST by ho pri
     upsertu potichu zahodil a business cas poznamky by se ztratil
     (review sync low root cause, overeno information_schema 30.11.). */
  assert.equal("kdy" in db, false);

  const ui = fromDbRow("notes", db);
  assert.equal(ui.cas, todayIso);
  assert.equal(ui.kdy, todayIso);
  assert.equal(noteStreak([ui]).count, 1);
});

test("subscriptions (predplatne): cyklus, mena, kategorie v data + round-trip", () => {
  const fields = subscriptionFields({
    nazev: "Supabase Pro",
    castka: "25",
    cyklus: "monthly",
    mena: "usd",
    dalsi: "2026-12-01",
    kategorie: "infra",
  });
  const db = toDbRow("subscriptions", { id: "sub-1", ...fields, smazano: false });
  assert.equal(db.nazev, "Supabase Pro");
  assert.equal(db.castka, 25);
  assert.equal(db.dalsi, "2026-12-01");
  assert.equal(db.data.cyklus, "monthly");
  assert.equal(db.data.mena, "USD");
  assert.equal(db.data.kategorie, "infra");

  const ui = fromDbRow("subscriptions", db);
  assert.equal(ui.cyklus, "monthly");
  assert.equal(ui.mena, "USD");
  assert.equal(ui.kategorie, "infra");
});


/* Mock chainable query builderu pro CAS cestu (update().eq().lt().select()).
   behavior: { updateWins: bool } - true = podmineny update trefi radek. */
function casChain(table, captured, behavior = {}) {
  const state = { filtered: false };
  const makeQuery = () => ({
    eq: (col, val) => {
      captured.push({ table, phase: "eq", col, val });
      return makeQuery();
    },
    lt: (col, val) => {
      captured.push({ table, phase: "lt", col, val });
      return makeQuery();
    },
    select: async () => {
      captured.push({ table, phase: "select" });
      if (behavior.probeRows) return { data: behavior.probeRows, error: null };
      return { data: behavior.updateWins === false ? [] : [{ id: "x" }], error: null };
    },
    then: undefined,
  });
  return makeQuery();
}

test("enqueueOutbox: slouceni opakovanych mutaci stejneho collection + id", () => {
  const storage = memoryStorage();
  let box = readOutbox(storage);
  box = enqueueOutbox(box, {
    collection: "jobs",
    id: "j-1",
    op: "create",
    record: { id: "j-1", nazev: "Draft" },
  });
  box = enqueueOutbox(box, {
    collection: "jobs",
    id: "j-1",
    op: "update",
    record: { id: "j-1", nazev: "Final" },
  });
  box = enqueueOutbox(box, {
    collection: "clients",
    id: "c-1",
    op: "create",
    record: { id: "c-1", jmeno: "Client A" },
  });
  writeOutbox(box, storage);

  const reloaded = readOutbox(storage);
  assert.equal(reloaded.length, 2);
  assert.equal(reloaded[0].record.nazev, "Final");
});

test("flushOutbox: odesila v striktnim topologickem poradi FK a cisti outbox", async () => {
  const storage = memoryStorage();
  const srv = lwwMockServer({});

  let outbox = [];
  for (const col of [...SYNC_ORDER].reverse()) {
    outbox = enqueueOutbox(outbox, {
      collection: col,
      id: col + "-1",
      op: "create",
      record: { id: col + "-1", nazev: "X", jmeno: "X", text: "X", castka: 100 },
    });
  }
  writeOutbox(outbox, storage);

  const res = await flushOutbox(srv.client, outbox, { storage, expectedUserId: "u-1" });
  assert.equal(res.ok, true);
  assert.equal(res.flushedCount, SYNC_ORDER.length);
  /* Topologicke poradi: prvni zapis kazde tabulky musi jit v poradi SYNC_ORDER
     (kolekce se zpracovavaji cele za sebou, per-row CAS dela vice callu na
     tabulku - komprimujeme opakovane). */
  const compressed = [];
  for (const call of srv.calls) {
    if (compressed[compressed.length - 1] !== call.table) compressed.push(call.table);
  }
  assert.deepEqual(compressed, SYNC_ORDER.map((c) => SYNC_TABLES[c]));
  assert.deepEqual(readOutbox(storage), []);
});

test("flushOutbox: neautentizovany uzivatel nebo chyba serveru zachova outbox", async () => {
  const storage = memoryStorage();
  const outbox = enqueueOutbox([], {
    collection: "notes",
    id: "n-1",
    op: "create",
    record: { id: "n-1", text: "Offline note" },
  });
  writeOutbox(outbox, storage);

  const anonClient = {
    auth: { getSession: async () => ({ data: { session: null }, error: null }) },
    from: () => {
      throw new Error("Should not call from when unauthenticated");
    },
  };
  const unauthRes = await flushOutbox(anonClient, outbox, { storage, expectedUserId: "u-1" });
  assert.equal(unauthRes.ok, false);
  assert.equal(unauthRes.reason, "unauthenticated");
  assert.equal(unauthRes.remaining.length, 1);
  assert.equal(readOutbox(storage).length, 1);

  const failingClient = {
    auth: { getSession: async () => ({ data: { session: { user: { id: "u-1" } } }, error: null }) },
    from: () => ({
      upsert: async () => ({ error: new Error("RLS denied") }),
    }),
  };
  const failRes = await flushOutbox(failingClient, outbox, { storage, expectedUserId: "u-1" });
  assert.equal(failRes.ok, false);
  assert.equal(failRes.reason, "partial_failure");
  assert.equal(failRes.remaining.length, 1);
  assert.equal(readOutbox(storage).length, 1);
});

test("flushOutbox: rejects a queue from another user before any upsert", async () => {
  /* Plny CAS mock: zadny insert/update/upsert nesmi probehnout - ne jen
     upsert, kterej CAS cesta vubec nepouziva. */
  const queue = enqueueOutbox([], {
    collection: "notes", id: "guest-note", op: "create",
    record: { id: "guest-note", text: "Guest data" },
  });
  const srv = lwwMockServer({}, {
    auth: { getSession: async () => ({ data: { session: { user: { id: "user-b" } } }, error: null }) },
  });
  const result = await flushOutbox(srv.client, queue, { expectedUserId: "user-a" });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "user-mismatch");
  assert.deepEqual(result.remaining, queue);
  const writes = srv.calls.filter((c) => c.op === "insert" || c.op === "update");
  assert.deepEqual(writes, [], "zadny write call na server");
  assert.equal(srv.db.has("guest-note"), false, "data se nezapsala");
});

test("flushOutbox: does not flush an account-scoped queue when session identity cannot be checked", async () => {
  let upserts = 0;
  const queue = enqueueOutbox([], {
    collection: "notes", id: "account-note", op: "create",
    record: { id: "account-note", text: "Private" },
  });
  const bare = {
    from: () => ({
      insert: async () => { upserts += 1; return { error: null }; },
      upsert: async () => { upserts += 1; return { error: null }; },
    }),
  };
  const result = await flushOutbox(bare, queue, { expectedUserId: "user-a" });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "user-unverified");
  assert.deepEqual(result.remaining, queue);
  assert.equal(upserts, 0, "ani insert cestou CAS");
});

test("pullAllCollections: stahne vsechny synchronizovane tabulky a chyby vrati jako null", async () => {
  const queriedTables = [];
  const mockSupabase = {
    from: (table) => {
      queriedTables.push(table);
      return {
        select: () => ({ order: () => ({
          range: async () => {
            if (table === "faktury") return { data: null, error: new Error("timeout") };
            if (table === "zakazky") {
              return {
                data: [{ id: "j-1", nazev: "App", cenatyp: "hourly", dalsikrok: "QA", smazano: false }],
                error: null,
              };
            }
            return { data: [], error: null };
          },
        }) }),
      };
    },
  };
  const pulled = await pullAllCollections(mockSupabase);
  assert.deepEqual([...SYNC_ORDER].sort(), Object.keys(SYNC_TABLES).sort());
  assert.deepEqual(SYNC_ORDER.map((collection) => SYNC_TABLES[collection]), queriedTables);
  assert.deepEqual(Object.keys(pulled.collections), SYNC_ORDER);
  assert.equal(pulled.ok, false);
  assert.equal(pulled.collections.invoices, null);
  assert.equal(pulled.collections.jobs[0].cenaTyp, "hourly");
  assert.equal(pulled.collections.jobs[0].dalsiKrok, "QA");
  assert.deepEqual(pulled.collections.subscriptions, []);
  assert.deepEqual(pulled.collections.proposals, []);
  assert.deepEqual(pulled.collections.contracts, []);
});

test("proposals (nabidky), contracts (smlouvy) & pullReadOnlyLeads (li_leads) round-trip", async () => {
  const dbProp = toDbRow("proposals", {
    id: "pr-1",
    nazev: "Growth Retainer",
    klient: "c-1",
    castka: 55000,
    stav: "sent",
    platnost: "2026-12-20",
    poznamka: "Q1 launch",
    data: { nextContactAt: "2026-11-25", nextContactNote: "Confirm revised scope" },
    smazano: false,
  });
  assert.equal(dbProp.data.nazev, "Growth Retainer");
  assert.equal(dbProp.data.stav, "sent");
  assert.equal(dbProp.data.nextContactAt, "2026-11-25");
  assert.equal(dbProp.data.nextContactNote, "Confirm revised scope");
  assert.equal("nazev" in dbProp, false);
  const uiProp = fromDbRow("proposals", dbProp);
  assert.equal(uiProp.nazev, "Growth Retainer");
  assert.equal(uiProp.castka, 55000);
  assert.equal(uiProp.platnost, "2026-12-20");
  assert.equal(uiProp.data.nextContactAt, "2026-11-25");
  assert.equal(uiProp.data.nextContactNote, "Confirm revised scope");

  const dbContract = toDbRow("contracts", {
    id: "ct-1",
    nazev: "Care Plan",
    klient: "Acme",
    castka: 15000,
    cyklus: "monthly",
    zacatek: "2026-01-01",
    konec: "2026-12-31",
    stav: "active",
    poznamka: "Auto",
    smazano: false,
  });
  assert.equal(dbContract.dodavatel, "Acme");
  assert.equal(dbContract.cena, 15000);
  assert.equal(dbContract.data.cyklus, "monthly");
  const uiContract = fromDbRow("contracts", dbContract);
  assert.equal(uiContract.klient, "Acme");
  assert.equal(uiContract.castka, 15000);
  assert.equal(uiContract.stav, "active");

  const liClient = {
    from: (table) => ({
      select: async () => {
        if (table !== "li_leads") return { data: [], error: null };
        return {
          data: [
            {
              id: "li-9",
              full_name: "Tomas Dvorak",
              title: "CEO",
              stage: "REPLIED",
              li_companies: { name: "Dvorak Labs" },
            },
          ],
          error: null,
        };
      },
    }),
  };
  const pulledLeads = await pullReadOnlyLeads(liClient);
  assert.equal(pulledLeads.ok, true);
  assert.equal(pulledLeads.leads.length, 1);
  assert.equal(pulledLeads.leads[0].firma, "Dvorak Labs");
  assert.equal(pulledLeads.leads[0].stav, "replied");
});

test("subscriptions & focus helpers: validace, posun data, burn a efektivni hodinovka", () => {
  assert.deepEqual(validateSubscription({ nazev: "", castka: "0" }), {
    nazev: "Enter a subscription name.",
    castka: "Amount must be a number greater than 0.",
  });
  assert.equal(advanceSubscriptionDate("2026-01-31", "monthly"), "2026-02-28");
  assert.equal(advanceSubscriptionDate("2026-11-19", "yearly"), "2027-11-19");

  const burn = monthlySubscriptionBurn([
    { id: "s1", castka: 1000, data: { cyklus: "monthly", mena: "CZK" }, smazano: false },
    { id: "s2", castka: 12000, data: { cyklus: "yearly", mena: "CZK" }, smazano: false },
    { id: "s3", castka: 999, data: { cyklus: "monthly", mena: "CZK" }, smazano: true },
  ]);
  assert.equal(burn.totalCzk, 2000);
  assert.equal(burn.count, 2);

  const job = { id: "j-1", data: {} };
  const updatedData = appendFocusSession(job, { minutes: 120, note: "API" });
  const jobWithTime = { ...job, data: updatedData };
  assert.equal(jobFocusMinutes(jobWithTime), 120);
  const payments = [
    { id: "p1", zakazka: "j-1", castka: 3000, typ: "in", data: { faktura: "f1" }, smazano: false },
  ];
  const invoices = [
    { id: "f1", zakazka: "j-1", castka: 3000, stav: "paid", smazano: false },
    { id: "f2", zakazka: "j-1", castka: 1000, stav: "paid", smazano: false },
  ];
  assert.equal(jobPaidAmount(jobWithTime, payments, invoices), 4000);
  assert.equal(jobEffectiveHourlyRate(jobWithTime, payments, invoices), 2000);
});

test("activities (aktivity): round-trip druh/typ, kdy/cas/datum a bezpecne FK", () => {
  const rec = {
    id: "act-1",
    klient: "c-1",
    typ: "Call",
    text: "Agreed next milestone",
    datum: "2026-11-20T15:30:00.000Z",
    kdy: "2026-11-20",
    cas: "15:30",
    smazano: false,
    zmeneno: "2026-11-20T15:30:00.000Z",
  };
  const db = toDbRow("activities", rec, { knownIds: { clients: ["c-1"] } });
  assert.equal(db.klient, "c-1");
  assert.equal(db.druh, "hovor");
  assert.equal(db.kdy, "2026-11-20");
  assert.equal(db.cas, "15:30");
  assert.equal(db.data.typ, "Call");
  assert.equal("typ" in db, false);

  const ui = fromDbRow("activities", db);
  assert.equal(ui.typ, "Call");
  assert.equal(ui.datum, "2026-11-20T15:30:00.000Z");

  const orphanDb = toDbRow("activities", { ...rec, klient: "c-missing" }, { knownIds: { clients: ["c-1"] } });
  assert.equal(orphanDb.klient, "c-missing");
});

test("flushOutbox refuses to send unless the caller binds a user identity", async () => {
  let upserts = 0;
  const queue = enqueueOutbox([], {
    collection: "notes", id: "guest-note", op: "create",
    record: { id: "guest-note", text: "Guest data" },
  });
  const client = {
    auth: { getSession: async () => ({ data: { session: { user: { id: "user-a" } } }, error: null }) },
    from: () => ({
      insert: async () => { upserts += 1; return { error: null }; },
      upsert: async () => { upserts += 1; return { error: null }; },
    }),
  };
  const result = await flushOutbox(client, queue);
  assert.equal(result.ok, false);
  assert.equal(result.reason, "user-unverified");
  assert.deepEqual(result.remaining, queue);
  assert.equal(upserts, 0);
});

test("flushOutbox stops before later table writes if the active UID changes", async () => {
  const storage = memoryStorage();
  const userA = scopedStorage(storage, "user-a");
  const guest = scopedStorage(storage, null);
  let sessionChecks = 0;
  let queue = [];
  queue = enqueueOutbox(queue, {
    collection: "clients", id: "client-a", op: "create", record: { id: "client-a", jmeno: "A" },
  });
  queue = enqueueOutbox(queue, {
    collection: "jobs", id: "job-a", op: "create", record: { id: "job-a", nazev: "A job" },
  });
  writeOutbox(queue, userA);
  const srv = lwwMockServer({}, {
    auth: {
      getSession: async () => ({
        data: { session: { user: { id: sessionChecks++ < 2 ? "user-a" : "user-b" } } },
        error: null,
      }),
    },
  });

  const result = await flushOutbox(srv.client, queue, { storage: userA, expectedUserId: "user-a" });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "user-mismatch");
  const writtenTables = [...new Set(srv.calls.map((c) => c.table))];
  assert.deepEqual(writtenTables, [SYNC_TABLES.clients]);
  assert.deepEqual(result.remaining.map((item) => item.id), ["job-a"]);
  assert.deepEqual(readOutbox(userA).map((item) => item.id), ["job-a"]);
  assert.deepEqual(readOutbox(guest), []);
});

/* === Regression testy issue #54 (review 2026-11) === */

test("enqueueOutbox: remove po create se degraduje na plain remove - in-flight create nesmi zresurrectovat", () => {
  /* PR61 review: create muze byt in-flight v bezici flushi; zruseni paru by
     nechalo zivy zaznam na serveru. Tombstone je bezpecny v obou scenarich:
     create ve fronte -> no-op UPDATE, create na serveru -> skutecny delete. */
  let box = [];
  box = enqueueOutbox(box, {
    collection: "notes", id: "n-1", op: "create",
    record: { id: "n-1", text: "x" },
  });
  assert.equal(box.length, 1);
  box = enqueueOutbox(box, {
    collection: "notes", id: "n-1", op: "remove",
    record: { id: "n-1", text: "x", smazano: true },
  });
  assert.equal(box.length, 1);
  assert.equal(box[0].op, "remove");
  assert.equal(box[0].record.smazano, true);
});

test("enqueueOutbox: remove nemuze byt prepsan pozdejsim updatem (resurrection guard)", () => {
  let box = [];
  box = enqueueOutbox(box, {
    collection: "notes", id: "n-1", op: "create",
    record: { id: "n-1", text: "x" },
  });
  // create se flushl (simulace: nova fronta s remove po upsertu)
  box = [];
  box = enqueueOutbox(box, {
    collection: "notes", id: "n-1", op: "remove",
    record: { id: "n-1", text: "x", smazano: true },
  });
  box = enqueueOutbox(box, {
    collection: "notes", id: "n-1", op: "update",
    record: { id: "n-1", text: "zpetna zmena" },
  });
  assert.equal(box.length, 1);
  assert.equal(box[0].op, "remove");
  assert.equal(box[0].record.smazano, true);
});

test("enqueueOutbox: queuedAt se zachova pri re-enqueue stejne polozky (snapshot verze)", () => {
  let box = [];
  box = enqueueOutbox(box, {
    collection: "notes", id: "n-1", op: "update",
    record: { id: "n-1", text: "v1" },
  }, new Date("2026-01-01T10:00:00Z"));
  const first = box[0].queuedAt;
  // coalesce simuluje flush read pass
  box = enqueueOutbox(box, box[0]);
  assert.equal(box[0].queuedAt, first);
});

test("flushOutbox: remove se posila jako tombstone-only UPDATE, nikdy upsert celeho radku", async () => {
  const storage = memoryStorage();
  const updateCalls = [];
  const upsertCalls = [];
  const client = {
    auth: { getSession: async () => ({ data: { session: { user: { id: "u-1" } } }, error: null }) },
    from: (table) => ({
      upsert: async (rows) => { upsertCalls.push({ table, rows }); return { error: null }; },
      update: (row) => {
        const entry = { table, row, col: null, val: null };
        updateCalls.push(entry);
        const query = {
          eq: (col, val) => {
            entry.col = col;
            entry.val = val;
            return query;
          },
          lt: () => query,
          select: async () => ({ data: [{ id: "n-1" }], error: null }),
        };
        return query;
      },
      insert: async () => ({ error: null }),
      select: () => ({ eq: async () => ({ data: [], error: null }) }),
    }),
  };
  let box = [];
  box = enqueueOutbox(box, {
    collection: "notes", id: "n-1", op: "remove",
    record: { id: "n-1", text: "dlouhy text co nesmi na server", smazano: true, zmeneno: "2026-01-01T10:00:00Z" },
  });
  writeOutbox(box, storage);

  const res = await flushOutbox(client, box, { storage, expectedUserId: "u-1" });
  assert.equal(res.ok, true);
  assert.equal(upsertCalls.length, 0, "remove nesmi jit pres upsert");
  assert.equal(updateCalls.length, 1);
  const payloadKeys = Object.keys(updateCalls[0].row).sort();
  assert.deepEqual(payloadKeys, ["id", "smazano", "zmeneno"]);
  assert.equal(updateCalls[0].row.smazano, true);
  assert.equal(updateCalls[0].val, "n-1");
});

test("flushOutbox: ack reconciliace - mutace enqueueuta behem flush prezije", async () => {
  const storage = memoryStorage();
  let box = [];
  box = enqueueOutbox(box, {
    collection: "notes", id: "n-1", op: "create",
    record: { id: "n-1", text: "prvni" },
  }, new Date("2026-01-01T10:00:00Z"));
  writeOutbox(box, storage);

  const srv = lwwMockServer({}, {
    onInsert: () => {
      // Behem in-flight zapisu uzivatel prida novou mutaci do storage
      const current = readOutbox(storage);
      if (current.some((x) => x.id === "n-2")) return null;
      const next = enqueueOutbox(current, {
        collection: "notes", id: "n-2", op: "create",
        record: { id: "n-2", text: "behem flush" },
      });
      writeOutbox(next, storage);
      return null;
    },
  });
  const client = srv.client;

  const res = await flushOutbox(client, box, { storage, expectedUserId: "u-1" });
  assert.equal(res.ok, true);
  const finalBox = readOutbox(storage);
  assert.equal(finalBox.length, 1, "nova mutace musi prezit");
  assert.equal(finalBox[0].id, "n-2");
});

test("flushOutbox: poison row neblokuje zbytek davky - per-row CAS izoluje chyby", async () => {
  /* Davkovy upsert je zrusen (final review H1): kazdy radek se pise per-row
     CAS arbitraci, takze poison row z principu nemuze zablokovat ostatni. */
  const storage = memoryStorage();
  const srv = lwwMockServer({}, {
    onInsert: (row) => (row.text === "bad" ? { message: "row violates check" } : null),
  });
  let box = [];
  box = enqueueOutbox(box, {
    collection: "notes", id: "n-bad", op: "create", record: { id: "n-bad", text: "bad" },
  });
  box = enqueueOutbox(box, {
    collection: "notes", id: "n-good", op: "create", record: { id: "n-good", text: "good" },
  });
  writeOutbox(box, storage);

  const res = await flushOutbox(srv.client, box, { storage, expectedUserId: "u-1" });
  assert.equal(res.ok, false);
  assert.equal(res.flushedCount, 1, "dobra radka se flushne");
  assert.ok(srv.db.has("n-good"), "dobra radka je na serveru");
  assert.ok(!srv.db.has("n-bad"), "poison row se nezapsala");
  const finalBox = readOutbox(storage);
  assert.equal(finalBox.length, 1);
  assert.equal(finalBox[0].id, "n-bad", "jen poison row zustane");
});

test("flushOutbox: remove+update mix v jedne kolekci - tombstone update, create insert", async () => {
  const storage = memoryStorage();
  /* Server ma zivy radek n-del se starsim zmeneno - tombstone podmineny
     update musi vyhrat; create n-new se insertne. */
  const srv = lwwMockServer({
    "n-del": { id: "n-del", text: "stary", smazano: false, zmeneno: "2025-12-31T10:00:00.000Z" },
  });
  let box = [];
  /* Moderni removes vzdy nesou zmeneno (records.js stampuje pri kazde
     mutaci) - fixture bez zmeneno by sla legacy konzervativni cestou,
     ktera probe-only nikdy nepise tombstone primo. */
  box = enqueueOutbox(box, {
    collection: "notes", id: "n-del", op: "remove", record: { id: "n-del", smazano: true, zmeneno: "2026-01-01T10:00:00.000Z" },
  });
  box = enqueueOutbox(box, {
    collection: "notes", id: "n-new", op: "create", record: { id: "n-new", text: "nova", zmeneno: "2026-01-01T10:00:00.000Z" },
  });
  writeOutbox(box, storage);

  const res = await flushOutbox(srv.client, box, { storage, expectedUserId: "u-1" });
  assert.equal(res.ok, true);
  assert.equal(srv.db.get("n-del").smazano, true, "tombstone aplikovan na serveru");
  assert.equal(srv.db.get("n-new").text, "nova", "create insertnuta");
  assert.equal(readOutbox(storage).length, 0);
});

test("pullAllCollections a obnova: pres limit 1000 radku nevypadnou zaznamy ani pri zmene poradi", async () => {
  const notes = Array.from({ length: 1001 }, (_, i) => ({ id: "n-" + i, text: "x" }));
  const ranges = [];
  const mockSupabase = {
    from: (table) => ({
      select: () => ({ order: (key) => ({
        range: async (from, to) => {
          if (table !== "zapisy") return { data: [], error: null };
          ranges.push([from, to]);
          const rows = from ? [...notes].reverse() : [...notes];
          rows.sort((a, b) => String(a[key]).localeCompare(String(b[key])));
          return { data: rows.slice(from, to + 1), error: null };
        },
      }) }),
    }),
  };
  const pulled = await pullAllCollections(mockSupabase);
  assert.equal(pulled.collections.notes.length, 1001);
  assert.deepEqual(ranges, [[0, 999], [1000, 1999]]);
  const ids = new Set(notes.map((row) => row.id));
  assert.deepEqual(new Set(pulled.collections.notes.map((row) => row.id)), ids);
  const restored = await fetchServerIds(mockSupabase);
  assert.equal(restored.ok, true);
  assert.deepEqual(restored.ids.notes, ids);
});

test("toDbRow: zmeneno se nefabricuje na now - null pro chybejici/neplatny timestamp (issue #54)", () => {
  const bezCasu = toDbRow("notes", { id: "n-1", text: "x", smazano: false });
  assert.equal(bezCasu.zmeneno, null, "chybejici zmeneno nesmi fabricovat now - trigger doplni server-side");
  const neplatny = toDbRow("notes", { id: "n-2", text: "x", zmeneno: "not-a-date", smazano: false });
  assert.equal(neplatny.zmeneno, null, "neplatny timestamp nesmi fabricovat now");
  const validni = toDbRow("notes", { id: "n-3", text: "x", zmeneno: "2026-01-15T10:00:00Z", smazano: false });
  assert.equal(validni.zmeneno, "2026-01-15T10:00:00.000Z");
});

test("toDbRow: activities kdy se nefabricuje na dnes - null pro bezdatovou aktivitu", () => {
  const db = toDbRow("activities", { id: "a-1", typ: "Note", text: "x", smazano: false });
  assert.equal(db.kdy, null, "business datum nesmi vzniknout ze vzduchu");
  const legacy = toDbRow("activities", { id: "a-2", typ: "Note", text: "x", datum: "2026-01-15T10:00:00Z", smazano: false });
  assert.equal(legacy.kdy, "2026-01-15", "datum se mapuje na date-only kdy");
});

test("flushOutbox: dead-letter polozka se preskoci, zustane ve fronte a zbytek se flushne (issue #54)", async () => {
  const storage = memoryStorage();
  const srv = lwwMockServer({});
  const client = srv.client;
  let box = [];
  box = enqueueOutbox(box, {
    collection: "notes", id: "n-dead", op: "create", record: { id: "n-dead", text: "bad" },
  });
  box[0] = { ...box[0], attempts: 25 };
  box = enqueueOutbox(box, {
    collection: "notes", id: "n-live", op: "create", record: { id: "n-live", text: "ok" },
  });
  writeOutbox(box, storage);

  const res = await flushOutbox(client, box, { storage, expectedUserId: "u-1" });
  assert.equal(res.deadLetterCount, 1);
  assert.equal(res.flushedCount, 1, "ziva polozka se flushne");
  const finalBox = readOutbox(storage);
  assert.equal(finalBox.length, 1);
  assert.equal(finalBox[0].id, "n-dead", "mrtva polozka zustava ve fronte k oprave");
});

test("flushOutbox: failed single-row upsert inkrementuje attempts (poison tracking)", async () => {
  const storage = memoryStorage();
  const client = {
    auth: { getSession: async () => ({ data: { session: { user: { id: "u-1" } } }, error: null }) },
    from: () => ({ upsert: async () => ({ error: new Error("constraint violation") }) }),
  };
  let box = [];
  box = enqueueOutbox(box, {
    collection: "notes", id: "n-1", op: "create", record: { id: "n-1", text: "x" },
  });
  writeOutbox(box, storage);
  await flushOutbox(client, box, { storage, expectedUserId: "u-1" });
  const finalBox = readOutbox(storage);
  assert.equal(finalBox.length, 1);
  assert.equal(finalBox[0].attempts, 1, "jeden failed pokus zapocitan");
});

test("invoices: zaporna castka (credit note) si zachova znamenko pres round-trip", () => {
  const db = toDbRow("invoices", {
    id: "cn-1", cislo: "CN-1", castka: -5000, stav: "unpaid",
    smazano: false, zmeneno: "2026-11-20T10:00:00.000Z",
  });
  assert.equal(db.castka, -5000, "credit note nesmi ztratit znamenko");
  const ui = fromDbRow("invoices", db);
  assert.equal(ui.castka, -5000);
});

test("promises: legacy splneno=true fallbackuje na zmeneno, ne na sync-time now", () => {
  const db = toDbRow("promises", {
    id: "pr-1", text: "Dodat report", splneno: true,
    smazano: false, zmeneno: "2026-10-05T09:00:00.000Z",
  });
  assert.equal(db.splneno, "2026-10-05", "deterministicky fallback z zmeneno");
});

test("activities: zakazka prochazi FK-konzistentni cestou fkOrNull (truthful, ne textOrNull)", () => {
  const db = toDbRow("activities", {
    id: "act-1", klient: "c-1", typ: "Call", text: "x", zakazka: "j-1",
    smazano: false, zmeneno: "2026-11-20T10:00:00.000Z",
  });
  assert.equal(db.zakazka, "j-1", "platny FK se zachova");
  const empty = toDbRow("activities", {
    id: "act-2", klient: "c-1", typ: "Call", text: "x", zakazka: "",
    smazano: false, zmeneno: "2026-11-20T10:00:00.000Z",
  });
  assert.equal(empty.zakazka, null, "prazdny string je null FK");
});

/* --- mergeOutboxEntries: cross-tab merge outboxu (review sync high 2026-11) --- */

test("mergeOutboxEntries: soubezne zapisy dvou tabu se slouci by-key bez ztrat", () => {
  /* Tab A precetl prazdnou frontu a chce zapsat svuj create; tab B mezitim
     zapsal svuj update. Merge tesne pred zapisem musi zachovat obe polozky. */
  const tabBWrite = enqueueOutbox([], {
    collection: "jobs",
    id: "j-2",
    op: "update",
    record: { id: "j-2", nazev: "Tab B edit" },
  });
  const tabAPending = enqueueOutbox([], {
    collection: "jobs",
    id: "j-1",
    op: "create",
    record: { id: "j-1", nazev: "Tab A create" },
  });
  const merged = mergeOutboxEntries(tabBWrite, tabAPending);
  assert.equal(merged.length, 2);
  const ids = merged.map((x) => x.key).sort();
  assert.deepEqual(ids, ["jobs:j-1", "jobs:j-2"]);
  /* Stored polozky zachovavaji poradi pred pending-only novinkami. */
  assert.equal(merged[0].key, "jobs:j-2");
  assert.equal(merged[1].key, "jobs:j-1");
});

test("mergeOutboxEntries: pending polozka vyhrava nad stored pri stejnem klici", () => {
  const stored = enqueueOutbox([], {
    collection: "jobs",
    id: "j-1",
    op: "update",
    record: { id: "j-1", nazev: "Stara verze" },
  });
  const pending = enqueueOutbox([], {
    collection: "jobs",
    id: "j-1",
    op: "update",
    record: { id: "j-1", nazev: "Novejsi verze" },
  });
  const merged = mergeOutboxEntries(stored, pending);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].record.nazev, "Novejsi verze");
});

test("mergeOutboxEntries: remove ve stored ma prednost pred pozdejsim update", () => {
  /* Tombstone nikdy nesmi byt prepsan updatem - resurrection ochrana z
     enqueueOutbox se prenasi i pres cross-tab merge. */
  const stored = enqueueOutbox([], {
    collection: "clients",
    id: "c-1",
    op: "remove",
    record: { id: "c-1", jmeno: "Mazany" },
  });
  const pending = enqueueOutbox([], {
    collection: "clients",
    id: "c-1",
    op: "update",
    record: { id: "c-1", jmeno: "Zombie edit" },
  });
  const merged = mergeOutboxEntries(stored, pending);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].op, "remove");
});

test("mergeOutboxEntries: create+remove z jineho tabu se degraduje na tombstone", () => {
  const stored = enqueueOutbox([], {
    collection: "jobs",
    id: "j-1",
    op: "create",
    record: { id: "j-1", nazev: "Novy job" },
  });
  const pending = enqueueOutbox([], {
    collection: "jobs",
    id: "j-1",
    op: "remove",
    record: { id: "j-1", smazano: true },
  });
  const merged = mergeOutboxEntries(stored, pending);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].op, "remove");
});

test("mergeOutboxEntries: deterministicke poradi a dedupe pri prazdnych vstupech", () => {
  assert.deepEqual(mergeOutboxEntries([], []), []);
  assert.deepEqual(mergeOutboxEntries(null, undefined), []);
  const only = enqueueOutbox([], {
    collection: "notes",
    id: "n-1",
    op: "create",
    record: { id: "n-1", text: "x" },
  });
  const merged = mergeOutboxEntries(only, []);
  assert.equal(merged.length, 1);
  /* Opakovany merge stejnych vstupu je idempotentni - zadne duplikaty. */
  const remerged = mergeOutboxEntries(merged, merged);
  assert.equal(remerged.length, 1);
});

test("mergeOutboxEntries: nepopsane/starsi polozky bez key se dedupe pres collection+id", () => {
  /* Legacy polozky v localStorage nemusi mit key - merge nesmi zduplikovat
     entry, kdyz je stejna polozka v obou seznamech. */
  const legacy = {
    collection: "jobs",
    id: "j-9",
    op: "update",
    record: { id: "j-9" },
    queuedAt: "2026-11-01T00:00:00.000Z",
  };
  const merged = mergeOutboxEntries([legacy], [legacy]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].key, "jobs:j-9");
});

test("promises fromDbRow: legacy boolean true fallbackuje na zmeneno, ne na den syncu", () => {
  /* Symetrie s toDbRow: boolean true v datech znamena "splneno, datum nezname".
     Materializace na den pullu by pri kazdem syncu posouvala datum dopredu. */
  const ui = fromDbRow("promises", {
    id: "pr-9",
    text: "Legacy",
    splneno: true,
    zmeneno: "2026-10-05T09:00:00.000Z",
  });
  assert.equal(ui.splneno, "2026-10-05", "fallback z zmeneno, ne now()");
});

test("writeOutbox: selhani persistence se oznami console.warn (quota/private mode)", () => {
  const brokenStorage = {
    getItem: () => null,
    setItem: () => { throw new Error("QuotaExceededError"); },
    removeItem: () => {},
  };
  const originalWarn = console.warn;
  const warnings = [];
  console.warn = (...args) => { warnings.push(args.join(" ")); };
  try {
    const ok = writeOutbox(
      [{ collection: "jobs", id: "j-1", op: "update", record: { id: "j-1" } }],
      brokenStorage
    );
    assert.equal(ok, false, "zapis sehlasi jako neuspesny");
    assert.equal(warnings.length, 1, "varovani se zaloguje");
    assert.match(warnings[0], /outbox/i);
  } finally {
    console.warn = originalWarn;
  }
});

/* --- Invariant testy row mapping a outboxu (vlna 10) --- */

test("invoices/payments: orphan FK se posila pravdive, nesmi se tise znullifiat", () => {
  /* Stejna invarianta jako jobs.klient: vazba na neexistujici/zastaraly cil
     je uzivatelova data. Tise nullifikovana vazba je neopravitelna ztrata -
     server-side FK constraint je jediny spravny arbit (issue #54). */
  const inv = toDbRow("invoices", {
    id: "inv-orph", cislo: "INV-1", zakazka: "j-zmizela", klient: "c-zmizely",
    castka: 5000, stav: "unpaid", zmeneno: "2026-03-01T10:00:00.000Z",
  }, { knownIds: { clients: [], jobs: [] } });
  assert.equal(inv.zakazka, "j-zmizela", "orphan zakazka zustane v rows");
  assert.equal(inv.klient, "c-zmizely", "orphan klient zustane v rows");

  const pay = toDbRow("payments", {
    id: "pay-orph", zakazka: "j-neexistuje", castka: 1000, druh: "prijem",
    zaplaceno: "2026-03-01", zmeneno: "2026-03-01T10:00:00.000Z",
  }, { knownIds: { jobs: ["j-jiny"] } });
  assert.equal(pay.zakazka, "j-neexistuje", "orphan zakazka platby se nestripne");

  const dl = toDbRow("deadlines", {
    id: "d-orph", text: "Ukol", deadline: "2026-04-01", zakazka: "j-gone", klient: "c-gone",
    zmeneno: "2026-03-01T10:00:00.000Z",
  }, { knownIds: { clients: [], jobs: [] } });
  assert.equal(dl.zakazka, "j-gone");
  assert.equal(dl.klient, "c-gone");
});

test("payments: orphan vazba data.faktura prezije round-trip i kdyz faktura v kolekci neni", () => {
  /* Faktura mohla byt smazana na jinem zarizeni nebo import prisel bez ni.
     Vazba v data payloadu neni FK sloupec, takze ji zadna cast pipeline
     nesmi stripnout - pro uzivatele je to jedina stopa, ke ktere fature
     platba patrila. */
  const payment = {
    id: "pay-link", castka: 2500, druh: "prijem", zaplaceno: "2026-03-05",
    data: { faktura: "inv-smazana", mena: "CZK" },
    smazano: false, zmeneno: "2026-03-05T10:00:00.000Z",
  };
  const roundTripped = fromDbRow("payments", toDbRow("payments", payment));
  assert.equal(roundTripped.data.faktura, "inv-smazana", "orphan faktura link se zachova");
  assert.equal(roundTripped.data.mena, "CZK", "ostatni data payload se nemichaji");
});

test("readOutbox: vadny JSON a polozky bez collection/id se zahodi bez vyjimky", () => {
  /* Korumpovane localStorage (ruční editace, castecny zapis) nesmi shodit
     boot aplikace - fronta se cte jako prazdna a do ni se nepropaguji
     zmetky, ktere by pak flush posilal na server. */
  const storage = memoryStorage();
  storage.setItem("papayai-outbox-v1", "{{{not json");
  assert.deepEqual(readOutbox(storage), []);

  storage.setItem("papayai-outbox-v1", JSON.stringify({ notAnArray: true }));
  assert.deepEqual(readOutbox(storage), []);

  storage.setItem("papayai-outbox-v1", JSON.stringify([
    { collection: "jobs", id: "j-1", op: "update" },
    { id: "j-bez-kolekce" },
    { collection: "jobs" },
    null,
    { collection: "jobs", id: "j-2", op: "remove" },
  ]));
  const entries = readOutbox(storage);
  assert.equal(entries.length, 2, "jen validni polozky preziji");
  assert.deepEqual(entries.map((e) => e.id), ["j-1", "j-2"]);
});

test("enqueueOutbox: neznama kolekce se zahodi a numericke id se koalescuje se stringovym", () => {
  /* Kolekce mimo SYNC_TABLES by se nikdy neflushla a hnila by ve fronte
     vecne - enqueue ji rovnou zahodi. Id v klici je stringove, takze
     ciselne id z API a textove z UI musi skoncit v jedne polozce, ne ve
     dvou duplicitnich mutacich. */
  const unknown = enqueueOutbox([], { collection: "neexistuje", id: "x-1", op: "update" });
  assert.equal(unknown.length, 0, "neznama kolekce se nezaradi");

  let box = enqueueOutbox([], { collection: "jobs", id: 42, op: "update", record: { id: 42, nazev: "A" } });
  box = enqueueOutbox(box, { collection: "jobs", id: "42", op: "update", record: { id: "42", nazev: "B" } });
  assert.equal(box.length, 1, "ciselne a stringove id je jedna mutace");
  assert.equal(box[0].key, "jobs:42");
  assert.equal(box[0].record.nazev, "B", "novejsi mutace vyhrava v koalescenci");
});

test("outboxBackoffMs: roste exponencialne a je capnuty na max", () => {
  assert.equal(outboxBackoffMs(0), OUTBOX_BACKOFF_BASE_MS);
  assert.equal(outboxBackoffMs(1), OUTBOX_BACKOFF_BASE_MS * 2);
  assert.equal(outboxBackoffMs(2), OUTBOX_BACKOFF_BASE_MS * 4);
  assert.equal(outboxBackoffMs(99), OUTBOX_BACKOFF_MAX_MS);
});

test("withOutboxLock: serializuje soubezne tasky, kdyz jsou locks dostupne", async () => {
  const chains = new Map();
  const locks = {
    request(name, fn) {
      const prev = chains.get(name) || Promise.resolve();
      const run = prev.then(fn, fn);
      chains.set(name, run.then(() => undefined, () => undefined));
      return run;
    },
  };
  const events = [];
  let releaseFirst;
  const firstGate = new Promise((resolve) => { releaseFirst = resolve; });
  const first = withOutboxLock(async () => {
    events.push("a-start");
    await firstGate;
    events.push("a-end");
    return "a";
  }, { locks });
  const second = withOutboxLock(async () => {
    events.push("b-start");
    events.push("b-end");
    return "b";
  }, { locks });

  await Promise.resolve();
  assert.deepEqual(events, ["a-start"], "druhy task ceka na prvni lock");
  releaseFirst();
  assert.deepEqual(await Promise.all([first, second]), ["a", "b"]);
  assert.deepEqual(events, ["a-start", "a-end", "b-start", "b-end"]);
});

test("withOutboxLock: bez Web Locks spusti task primo a vrati jeho vysledek", async () => {
  let calls = 0;
  const result = await withOutboxLock(async () => {
    calls += 1;
    return 42;
  }, { locks: {} });
  assert.equal(result, 42);
  assert.equal(calls, 1);
  assert.equal(OUTBOX_LOCK_NAME, "papayai-outbox-flush");
});

test("flushOutbox: polozka v backoffu se neodesle, zustane ve fronte a vraci reason backoff", async () => {
  const storage = memoryStorage();
  let writes = 0;
  /* Retried create (attempts > 0) jde CAS cestou, ne davkovym upsertem
     (review H1) - mock proto pokryva update/insert/select chain. */
  const client = {
    auth: { getSession: async () => ({ data: { session: { user: { id: "u-1" } } }, error: null }) },
    from: () => ({
      upsert: async () => { writes += 1; return { error: null }; },
      insert: async () => { writes += 1; return { error: null }; },
      update: () => {
        const query = {
          eq: () => query,
          lt: () => query,
          select: async () => { writes += 1; return { data: [{ id: "n-1" }], error: null }; },
        };
        return query;
      },
      select: () => ({ eq: async () => ({ data: [], error: null }) }),
    }),
  };
  const queue = enqueueOutbox([], {
    collection: "notes", id: "n-1", op: "create", record: { id: "n-1", text: "x" },
  }).map((x) => ({ ...x, attempts: 2, nextAttemptAt: "2026-01-01T00:05:00.000Z" }));
  writeOutbox(queue, storage);

  const res = await flushOutbox(client, queue, {
    storage, expectedUserId: "u-1", now: new Date("2026-01-01T00:00:00Z"),
  });
  assert.equal(res.ok, false);
  assert.equal(res.reason, "backoff");
  assert.equal(res.flushedCount, 0);
  assert.equal(res.remaining.length, 1);
  assert.equal(writes, 0);
  assert.equal(readOutbox(storage).length, 1, "backoff polozka se z fronty neodstrani");

  const forced = await flushOutbox(client, queue, {
    storage, expectedUserId: "u-1", now: new Date("2026-01-01T00:00:00Z"), force: true,
  });
  assert.equal(forced.ok, true, "manualni sync backoff obchazi");
  assert.equal(writes, 1);
  assert.deepEqual(readOutbox(storage), []);
});

test("flushOutbox: ready polozka se flushne i kdyz jina ceka v backoffu", async () => {
  const storage = memoryStorage();
  const srv = lwwMockServer({});
  const client = srv.client;
  let queue = enqueueOutbox([], {
    collection: "notes", id: "ready", op: "create", record: { id: "ready", text: "a" },
  });
  queue = enqueueOutbox(queue, {
    collection: "notes", id: "waiting", op: "create", record: { id: "waiting", text: "b" },
  }).map((x) => (x.id === "waiting" ? { ...x, attempts: 1, nextAttemptAt: "2026-01-01T01:00:00.000Z" } : x));
  writeOutbox(queue, storage);

  const res = await flushOutbox(client, queue, {
    storage, expectedUserId: "u-1", now: new Date("2026-01-01T00:00:00Z"),
  });
  assert.deepEqual(srv.calls.filter((c) => c.op === "insert").map((c) => c.id), ["ready"]);
  assert.equal(res.flushedCount, 1);
  assert.equal(res.remaining.length, 1);
  assert.equal(res.remaining[0].id, "waiting");
  assert.equal(readOutbox(storage).length, 1);
});

test("flushOutbox: selhani nastavi nextAttemptAt a dalsi pokus ma vetsi backoff", async () => {
  const storage = memoryStorage();
  const now = new Date("2026-01-01T00:00:00Z");
  /* Realisticky insert failure pres CAS cestu - upsert-only mock by nic
     netestoval, protoze CAS upsert vubec nevolá. */
  const srvFail = lwwMockServer({}, {
    onInsert: () => ({ message: "down" }),
  });
  const failing = srvFail.client;
  const queue = enqueueOutbox([], {
    collection: "notes", id: "n-1", op: "create", record: { id: "n-1", text: "x" },
  });

  const first = await flushOutbox(failing, queue, { storage, expectedUserId: "u-1", now });
  assert.equal(first.remaining[0].attempts, 1);
  const firstAt = Date.parse(first.remaining[0].nextAttemptAt);
  assert.equal(firstAt, now.getTime() + outboxBackoffMs(1));

  const stillWaiting = await flushOutbox(failing, first.remaining, {
    storage, expectedUserId: "u-1", now,
  });
  assert.equal(stillWaiting.reason, "backoff");

  const later = await flushOutbox(failing, first.remaining, {
    storage, expectedUserId: "u-1", now: new Date(firstAt),
  });
  assert.equal(later.remaining[0].attempts, 2);
  assert.ok(Date.parse(later.remaining[0].nextAttemptAt) > firstAt);
});

test("enqueueOutbox: novy edit stejne polozky resetuje backoff", () => {
  const failed = enqueueOutbox([], {
    collection: "notes", id: "n-1", op: "update", record: { id: "n-1", text: "v1" },
  }).map((x) => ({ ...x, attempts: 3, nextAttemptAt: "2026-01-01T00:10:00.000Z" }));
  const next = enqueueOutbox(failed, {
    collection: "notes", id: "n-1", op: "update", record: { id: "n-1", text: "v2" },
  });
  assert.equal(next.length, 1);
  assert.equal(next[0].attempts, undefined);
  assert.equal(next[0].nextAttemptAt, undefined);
  assert.equal(next[0].record.text, "v2");
});

/* --- initial-backfill klasifikace (planBackfillEntries) ------------------
   Kriticka cesta pro preziti lokalnich dat: user bezel tydny v guest rezimu,
   po prihlaseni se musi vsechno nahrat. Regrese 2026-11-28: bez backfillu
   zustala data navzdy jen lokalni. */

test("planBackfillEntries: prazdny server = vsechny lokalni radky se frontuji", () => {
  /* Scenar produkcni situace 2026-12-09: user 14 dni v guest rezimu,
     server nema zadna data. */
  const state = {
    clients: [{ id: "c1", jmeno: "Klient A" }, { id: "c2", jmeno: "Klient B" }],
    payments: [{ id: "p1", castka: 100 }],
    jobs: [],
  };
  const pulled = { clients: [], payments: [], jobs: [] };
  const entries = planBackfillEntries(state, pulled, []);
  assert.equal(entries.length, 3);
  assert.deepEqual(
    entries.map((e) => e.collection + ":" + e.id).sort(),
    ["clients:c1", "clients:c2", "payments:p1"]
  );
  assert.ok(entries.every((e) => e.op === "update"));
  assert.equal(entries.find((e) => e.id === "c1").record.jmeno, "Klient A");
});

test("planBackfillEntries: radky ktere server ma se neposilaji", () => {
  const state = {
    clients: [{ id: "c1", jmeno: "A" }, { id: "c2", jmeno: "B" }],
  };
  const pulled = { clients: [{ id: "c1", jmeno: "A" }] };
  const entries = planBackfillEntries(state, pulled, []);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].id, "c2");
});

test("planBackfillEntries: radek uz cekajici v outboxu se neduplikuje", () => {
  const state = { clients: [{ id: "c1", jmeno: "A" }] };
  const pulled = { clients: [] };
  const outbox = [{ key: "clients:c1", collection: "clients", id: "c1", op: "update" }];
  const entries = planBackfillEntries(state, pulled, outbox);
  assert.equal(entries.length, 0);
});

test("planBackfillEntries: tombstoned radky se neposilaji", () => {
  /* Smazane radky na serveru nikdy neexistovaly - poslat je znamena
     vzkrisit smazana data na serveru. */
  const state = {
    clients: [
      { id: "c1", jmeno: "A", smazano: true },
      { id: "c2", jmeno: "B" },
    ],
  };
  const pulled = { clients: [] };
  const entries = planBackfillEntries(state, pulled, []);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].id, "c2");
});

test("planBackfillEntries: kolekce bez pull vysledku se preskoci (neznama server strana)", () => {
  /* Kdyz pull kolekce selhal (undefined misto pole), nesmime nic poslat -
     nezname serverovy stav a mohli bychom zpusobit konflikty. */
  const state = { clients: [{ id: "c1", jmeno: "A" }] };
  const entries = planBackfillEntries(state, {}, []);
  assert.equal(entries.length, 0);
});

test("planBackfillEntries: radky bez id a null vstupy se toleruji", () => {
  const state = { clients: [{ jmeno: "bez id" }, null, { id: "c1" }] };
  const pulled = { clients: [] };
  const entries = planBackfillEntries(state, pulled, []);
  assert.equal(entries.length, 1);
  assert.equal(planBackfillEntries(null, null, null).length, 0);
});

test("planBackfillEntries: idempotence - druhy pruchod po flushi nenajde nic noveho", () => {
  /* Po uspesnem flushi serverova id obsahuji vsechno z prvniho pruchodu. */
  const state = { payments: [{ id: "p1", castka: 50 }] };
  const first = planBackfillEntries(state, { payments: [] }, []);
  assert.equal(first.length, 1);
  /* Simulace stavu po flushi: server radek ma. */
  const second = planBackfillEntries(state, { payments: [{ id: "p1" }] }, []);
  assert.equal(second.length, 0);
  /* Simulace selhaneho flushe: radek zustal v outboxu - neduplikuje se. */
  const third = planBackfillEntries(state, { payments: [] }, [
    { key: "payments:p1", collection: "payments", id: "p1" },
  ]);
  assert.equal(third.length, 0);
});

test("leads: round-trip toDbRow/fromDbRow zachova kanonicke hodnoty", () => {
  const lead = {
    id: "l1",
    jmeno: "Jan Novak",
    firma: "Acme sro",
    role: "CEO",
    kontakt: "jan@acme.cz",
    stav: "meeting",
    hodnota: 48000,
    zdroj: "LinkedIn",
    poznamka: "schuzka v lednu",
    data: { nextContactAt: "2027-01-10", custom: "x" },
    zmeneno: "2026-12-09T10:00:00.000Z",
  };
  const db = toDbRow("leads", lead);
  assert.equal(db.data.stav, "meeting");
  assert.equal(db.data.jmeno, "Jan Novak");
  assert.equal(db.data.hodnota, 48000);
  assert.equal(db.data.nextContactAt, "2027-01-10", "volitelna data klice preziji");
  const back = fromDbRow("leads", db);
  assert.equal(back.jmeno, "Jan Novak");
  assert.equal(back.stav, "meeting");
  assert.equal(back.hodnota, 48000);
  assert.equal(back.firma, "Acme sro");
  assert.equal(back.zmeneno, "2026-12-09T10:00:00.000Z");
});

test("leads: neplatny stav a zaporna hodnota se normalizuji", () => {
  const db = toDbRow("leads", { id: "l2", jmeno: "X", stav: "nesmysl", hodnota: -50 });
  assert.equal(db.data.stav, "new");
  assert.equal(db.data.hodnota, 0);
});

test("outbox: li_leads mirror se nikdy nezafrontuje (issue #66)", () => {
  /* Backfill i import zalohy vidi v leads kolekci read-only kopie li_leads
     radku. Kdyby se dostaly do outboxu, duplikovala by se data na serveru. */
  const liRow = {
    id: "li-42",
    jmeno: "Pipeline Osoba",
    stav: "contacted",
    data: { sourceTable: "li_leads", stage: "MSG1" },
  };
  const box = enqueueOutbox([], { collection: "leads", id: "li-42", op: "update", record: liRow });
  assert.equal(box.length, 0, "li-sourced radek se zahodi");
  const userLead = { id: "u-1", jmeno: "Rucni lead", stav: "new", data: {} };
  const box2 = enqueueOutbox([], { collection: "leads", id: "u-1", op: "create", record: userLead });
  assert.equal(box2.length, 1, "uzivatelsky lead projde");
});

test("flushOutbox: mutace behem flushe se stejnym queuedAt se nezahodi (opId)", async () => {
  /* Core review medium #8: dve mutace tehoz radku ve stejne millisekunde
     sdilely queuedAt - po ack flushe reconcile ztotoznil fresh mutaci s
     in-flight verzi a zahodil ji. opId je unikatni bez ohledu na cas. */
  const storage = memoryStorage();
  const sharedNow = new Date("2026-12-01T10:00:00.000Z");

  /* M1: prvni mutace, ta pujde do flushe. */
  /* zmeneno v recordu - moderni mutace ho maji vzdy; bez nej by sla
     legacy probe-only cestou a test by netestoval ack mechaniku. */
  let box = enqueueOutbox([], {
    collection: "payments", id: "p-1", op: "update",
    record: { id: "p-1", castka: 100, zmeneno: "2026-12-01T09:00:00.000Z" },
  }, sharedNow);
  writeOutbox(box, storage);
  const snapshot = readOutbox(storage);

  let resolveUpsert;
  const gate = new Promise((resolve) => { resolveUpsert = resolve; });
  /* CAS chain: gate blokuje podmineny update - v te chvili flush spi
     uvnitr zapisu a mutace M2 se zapise do fronty za nim. */
  const mockSupabase = {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: "u-1" } } }, error: null }),
    },
    from: () => ({
      upsert: async () => ({ error: null }),
      insert: async () => ({ error: null }),
      update: () => {
        const query = {
          eq: () => query,
          lt: () => query,
          select: async () => {
            await gate;
            return { data: [{ id: "p-1" }], error: null };
          },
        };
        return query;
      },
      select: () => ({ eq: async () => ({ data: [], error: null }) }),
    }),
  };

  const flushPromise = flushOutbox(mockSupabase, snapshot, { storage, expectedUserId: "u-1" });

  /* M2: mutace BEHEM flushe, VE STEJNE milisekunde jako M1. */
  await new Promise((resolve) => setTimeout(resolve, 10));
  const currentBox = readOutbox(storage);
  const nextBox = enqueueOutbox(currentBox, {
    collection: "payments", id: "p-1", op: "update",
    record: { id: "p-1", castka: 200, zmeneno: "2026-12-01T09:30:00.000Z" },
  }, sharedNow);
  writeOutbox(nextBox, storage);

  resolveUpsert();
  const res = await flushPromise;
  assert.equal(res.ok, true);
  const after = readOutbox(storage);
  /* M2 musi zustat ve fronte k dalsimu flushi - je to nova logicka operace. */
  assert.equal(after.length, 1);
  assert.equal(after[0].record.castka, 200);
  assert.notEqual(after[0].opId, snapshot[0].opId);
});

/* Stateful mock serveru s LWW semantikou zmeneno pro CAS testy. */
function lwwMockServer(initialRows, options = {}) {
  const db = new Map(Object.entries(initialRows));
  const calls = [];
  const auth = options.auth || { getSession: async () => ({ data: { session: { user: { id: "u-1" } } }, error: null }) };
  return {
    db,
    calls,
    client: {
      auth,
      from: (table) => ({
        update: (row) => {
          let ltVal = null, idVal = null;
          const query = {
            eq: (c, v) => { idVal = v; return query; },
            lt: (c, v) => { ltVal = v; return query; },
            select: async () => {
              calls.push({ op: "update", table, id: String(idVal) });
              const existing = db.get(String(idVal));
              if (!existing) return { data: [], error: null };
              if (ltVal && existing.zmeneno && String(existing.zmeneno) >= String(ltVal)) {
                return { data: [], error: null };
              }
              db.set(String(idVal), { ...existing, ...row });
              return { data: [{ id: idVal }], error: null };
            },
          };
          return query;
        },
        insert: async (row) => {
          calls.push({ op: "insert", table, id: String(row.id) });
          if (typeof options.onInsert === "function") {
            const injected = options.onInsert(row, table);
            if (injected) return { error: injected };
          }
          if (db.has(String(row.id))) return { error: { code: "23505", message: "duplicate" } };
          db.set(String(row.id), { ...row });
          return { error: null };
        },
        upsert: async (rows) => {
          for (const row of rows) db.set(String(row.id), { ...(db.get(String(row.id)) || {}), ...row });
          return { error: null };
        },
        select: () => {
          /* Chainable + thenable query: probe cte pres await eq, workspace
             lookup pres eq().limit(1). */
          const state = { rows: [] };
          const query = {
            eq: (c, v) => {
              if (table === "workspace_clen") {
                state.rows = (options.workspaceRows || []).filter((r) => r.uzivatel_id === v);
              } else {
                const row = db.get(String(v));
                state.rows = row ? [{ id: row.id, zmeneno: row.zmeneno }] : [];
              }
              return query;
            },
            limit: async (n) => ({ data: state.rows.slice(0, n), error: null }),
            then: (resolve, reject) => Promise.resolve({ data: state.rows, error: null }).then(resolve, reject),
          };
          return query;
        },
      }),
    },
  };
}

test("flushOutbox LWW: zpozdeny update prohraje proti novejsimu serverovemu tombstonu", async () => {
  /* Core review critical #1: server tombstone 01-02, offline update 01-01 -
     po flushi server zustane tombstone a fronta se korektne vyprazdni. */
  const srv = lwwMockServer({ "n-1": { id: "n-1", smazano: true, zmeneno: "2026-01-02T10:00:00.000Z", text: "orig" } });
  const box = enqueueOutbox([], {
    collection: "notes", id: "n-1", op: "update",
    record: { id: "n-1", text: "offline edit", zmeneno: "2026-01-01T10:00:00.000Z", smazano: false },
  });
  const storage = memoryStorage();
  writeOutbox(box, storage);
  const res = await flushOutbox(srv.client, box, { storage, expectedUserId: "u-1" });
  const row = srv.db.get("n-1");
  assert.equal(row.smazano, true, "tombstone prezil");
  assert.ok(String(row.zmeneno).startsWith("2026-01-02"), "zmeneno neprepsano");
  assert.equal(res.ok, true, "drop je korektni vysledek, ne chyba");
  assert.equal(readOutbox(storage).length, 0, "fronta se vyprazdni");
});

test("flushOutbox LWW: zpozdeny tombstone nepreppise novejsi zivou editaci", async () => {
  const srv = lwwMockServer({ "n-2": { id: "n-2", smazano: false, zmeneno: "2026-01-02T10:00:00.000Z", text: "live" } });
  const box = enqueueOutbox([], {
    collection: "notes", id: "n-2", op: "remove",
    record: { id: "n-2", smazano: true, zmeneno: "2026-01-01T10:00:00.000Z" },
  });
  const storage = memoryStorage();
  writeOutbox(box, storage);
  await flushOutbox(srv.client, box, { storage, expectedUserId: "u-1" });
  assert.equal(srv.db.get("n-2").smazano, false, "ziva radka prezila");
});

test("flushOutbox LWW: novejsi update vyhraje pres podmineny update a backfill insertuje", async () => {
  const srv = lwwMockServer({ "n-3": { id: "n-3", smazano: false, zmeneno: "2026-01-01T10:00:00.000Z", text: "old" } });
  const box = enqueueOutbox([], {
    collection: "notes", id: "n-3", op: "update",
    record: { id: "n-3", text: "newer", zmeneno: "2026-01-03T10:00:00.000Z", smazano: false },
  });
  const storage = memoryStorage();
  writeOutbox(box, storage);
  await flushOutbox(srv.client, box, { storage, expectedUserId: "u-1" });
  assert.equal(srv.db.get("n-3").text, "newer");
  /* Backfill: update neexistujici radky skonci insertem. */
  const box2 = enqueueOutbox([], {
    collection: "notes", id: "n-4", op: "update",
    record: { id: "n-4", text: "backfill", zmeneno: "2026-01-01T10:00:00.000Z", smazano: false },
  });
  writeOutbox(box2, storage);
  await flushOutbox(srv.client, box2, { storage, expectedUserId: "u-1" });
  assert.equal(srv.db.get("n-4") && srv.db.get("n-4").text, "backfill");
});

test("flushOutbox LWW H1: retry create po nejednoznacnem commitu nepreppise novejsi serverovou edici", async () => {
  /* Scenar: create commitoval na serveru (nebo ne), ale klient nevidi odpoved
     (network error po commitu). Mezitim jine zarizeni edituje. Retry create
     s puvodnim snapshotem NESMI prepsat novejsi verzi - retried creates
     proto jdou CAS cestou, ne davkovym upsertem. */
  const srv = lwwMockServer({ "c-h1": { id: "c-h1", jmeno: "ServerEdit", zmeneno: "2026-12-10T10:00:00.000Z" } });
  let box = enqueueOutbox([], {
    collection: "clients", id: "c-h1", op: "create",
    record: { id: "c-h1", jmeno: "Klient", zmeneno: "2026-12-01T10:00:00.000Z" },
  });
  box = box.map((x) => ({ ...x, attempts: 1 })); // retry - batch upsert cesta je zamitnuta
  const storage = memoryStorage();
  writeOutbox(box, storage);
  await flushOutbox(srv.client, box, { storage, expectedUserId: "u-1" });
  const row = srv.db.get("c-h1");
  assert.equal(row.jmeno, "ServerEdit", "novejsi serverova edice prezila");
  assert.ok(String(row.zmeneno).startsWith("2026-12-10"), "server timestamp nezmenen");
  assert.equal(readOutbox(storage).length, 0, "drop je korektni ack");
});

test("flushOutbox LWW H1b: retry shodneho commitu je idempotentni ack", async () => {
  /* Server ma presne nas commit (create probehl, klient to nevi). Retry
     dostane insert-conflict, probe ukaze shodny/novy stav -> drop bez zmeny. */
  const srv = lwwMockServer({ "c-h1b": { id: "c-h1b", jmeno: "Klient", zmeneno: "2026-12-01T10:00:00.000Z" } });
  let box = enqueueOutbox([], {
    collection: "clients", id: "c-h1b", op: "create",
    record: { id: "c-h1b", jmeno: "Klient", zmeneno: "2026-12-01T10:00:00.000Z" },
  });
  box = box.map((x) => ({ ...x, attempts: 1 }));
  const storage = memoryStorage();
  writeOutbox(box, storage);
  const res = await flushOutbox(srv.client, box, { storage, expectedUserId: "u-1" });
  assert.equal(res.ok, true);
  assert.equal(srv.db.get("c-h1b").jmeno, "Klient");
  assert.equal(readOutbox(storage).length, 0);
});

test("flushOutbox LWW H2: probe->write race - soubezna novejsi editace prezije", async () => {
  /* Konflikt cte starsi server v probe, ale jeste pred nasim zapisem pristane
     atomicka novejsi editace z jineho zarizeni. Force zapis MUSI byt podmineny
     re-write se stejnym predicatem - jinak bychom 10.12 verzi ztraceli. */
  const db = new Map(Object.entries({ "n-h2": { id: "n-h2", text: "serverova 27.11", zmeneno: "2026-11-27T10:00:00.000Z" } }));
  let condAttempts = 0;
  let probedOnce = false;
  const client = {
    auth: { getSession: async () => ({ data: { session: { user: { id: "u-1" } } }, error: null }) },
    from: () => ({
      update: (row) => {
        let ltVal = null, idVal = null;
        const query = {
          eq: (c, v) => { idVal = v; return query; },
          lt: (c, v) => { ltVal = v; return query; },
          select: async () => {
            condAttempts += 1;
            if (condAttempts === 1) return { data: [], error: null }; // race entry
            const existing = db.get(String(idVal));
            if (!existing) return { data: [], error: null };
            if (ltVal && existing.zmeneno && String(existing.zmeneno) >= String(ltVal)) {
              return { data: [], error: null };
            }
            db.set(String(idVal), { ...existing, ...row });
            return { data: [{ id: idVal }], error: null };
          },
        };
        return query;
      },
      insert: async () => ({ error: { code: "23505", message: "duplicate" } }),
      select: () => ({
        eq: async (c, v) => {
          if (c === "uzivatel_id") return { data: [], error: null };
          if (!probedOnce) {
            probedOnce = true;
            // probe cte starsi snapshot 27.11 a BEZPROSTREDNE pote soubezne
            // jine zarizeni atomicky zapise 10.12 - drive nez nas force write
            db.set(String(v), { ...db.get(String(v)), text: "soubezna 10.12", zmeneno: "2026-12-10T10:00:00.000Z" });
            return { data: [{ id: v, zmeneno: "2026-11-27T10:00:00.000Z" }], error: null };
          }
          const row = db.get(String(v));
          return { data: row ? [{ id: row.id, zmeneno: row.zmeneno }] : [], error: null };
        },
      }),
    }),
  };
  const box = enqueueOutbox([], {
    collection: "notes", id: "n-h2", op: "update",
    record: { id: "n-h2", text: "nase 1.12", zmeneno: "2026-12-01T10:00:00.000Z" },
  });
  const storage = memoryStorage();
  writeOutbox(box, storage);
  await flushOutbox(client, box, { storage, expectedUserId: "u-1" });
  const row = db.get("n-h2");
  assert.equal(row.text, "soubezna 10.12", "soubezna novejsi editace NEprepsana");
  assert.ok(String(row.zmeneno).startsWith("2026-12-10"), "novejsi timestamp zachovan");
  assert.ok(condAttempts >= 2, "re-arbitrace probehla atomicky (loop)");
});

test("flushOutbox LWW M3: tombstone probe error zustava ve fronte, nesmi byt ack", async () => {
  /* Probe po cond missu selze (network). Puvodni implementace to brala jako
     neexistujici radku a tombstone dropovala - delete by se nikdy nezapsal.
     Probe error je nedoznan stav = retry, ne ack. */
  const storage = memoryStorage();
  const client = {
    auth: { getSession: async () => ({ data: { session: { user: { id: "u-1" } } }, error: null }) },
    from: () => ({
      update: () => {
        const query = {
          eq: () => query, lt: () => query,
          select: async () => ({ data: [], error: null }),
        };
        return query;
      },
      select: () => ({ eq: async () => ({ data: null, error: { message: "probe network down" } }) }),
    }),
  };
  const box = enqueueOutbox([], {
    collection: "notes", id: "n-m3", op: "remove",
    record: { id: "n-m3", smazano: true, zmeneno: "2026-12-01T10:00:00.000Z" },
  });
  writeOutbox(box, storage);
  const res = await flushOutbox(client, box, { storage, expectedUserId: "u-1" });
  assert.equal(res.flushedCount, 0, "nic se neflushlo");
  assert.equal(readOutbox(storage).length, 1, "tombstone zustal ve fronte k retry");
});

test("flushOutbox LWW M4: legacy write bez zmeneno se dropuje konzervativne, absent insertuje", async () => {
  /* Pre-migracni fronta (pred 2026-11) mohla mit radky bez zmeneno. Kausalita
     je neznama - konzervativni drop chrani serverova data, dokumentovany
     kompromis pro temer mrtvy legacy stav. */
  const srv = lwwMockServer({ "n-m4": { id: "n-m4", text: "serverovy", zmeneno: "2026-11-27T10:00:00.000Z" } });
  const box = enqueueOutbox([], {
    collection: "notes", id: "n-m4", op: "update",
    record: { id: "n-m4", text: "legacy edit" }, // BEZ zmeneno
  });
  const storage = memoryStorage();
  writeOutbox(box, storage);
  const res = await flushOutbox(srv.client, box, { storage, expectedUserId: "u-1" });
  assert.equal(srv.db.get("n-m4").text, "serverovy", "server neprepsan");
  assert.equal(res.ok, true, "drop je definitivni ack");
  /* Absent varianta: legacy write na neexistujici radek insertne. */
  const box2 = enqueueOutbox([], {
    collection: "notes", id: "n-m4b", op: "update",
    record: { id: "n-m4b", text: "legacy insert" },
  });
  writeOutbox(box2, storage);
  await flushOutbox(srv.client, box2, { storage, expectedUserId: "u-1" });
  assert.equal(srv.db.get("n-m4b") && srv.db.get("n-m4b").text, "legacy insert");
});

test("flushOutbox M7: backfill expectAbsent jde insert-first jedinym roundtripem", async () => {
  /* planBackfillEntries vi z pull snapshotu, ze radek server nema - insert
     rovnou, bez zbytecneho cond update + conflict + probe cyklu. Spatny hint
     (radek mezitim vznikl) bezpecne padne do CAS arbitrace. */
  let inserts = 0, condUpdates = 0, probes = 0;
  const db = new Map();
  const client = {
    auth: { getSession: async () => ({ data: { session: { user: { id: "u-1" } } }, error: null }) },
    from: () => ({
      update: (row) => {
        let idVal = null, ltVal = null;
        const query = {
          eq: (c, v) => { idVal = v; return query; },
          lt: (c, v) => { ltVal = v; return query; },
          select: async () => {
            condUpdates += 1;
            const ex = db.get(String(idVal));
            if (!ex) return { data: [], error: null };
            if (ltVal && ex.zmeneno && String(ex.zmeneno) >= String(ltVal)) return { data: [], error: null };
            db.set(String(idVal), { ...ex, ...row });
            return { data: [{ id: idVal }], error: null };
          },
        };
        return query;
      },
      insert: async (row) => {
        inserts += 1;
        if (db.has(String(row.id))) return { error: { code: "23505", message: "duplicate" } };
        db.set(String(row.id), { ...row });
        return { error: null };
      },
      select: () => ({
        eq: async (c, v) => {
          if (c !== "uzivatel_id") probes += 1;
          const row = db.get(String(v));
          return { data: row ? [{ id: row.id, zmeneno: row.zmeneno }] : [], error: null };
        },
      }),
    }),
  };
  const box = enqueueOutbox([], {
    collection: "clients", id: "c-m7", op: "update",
    record: { id: "c-m7", jmeno: "Backfill", zmeneno: "2026-12-01T10:00:00.000Z" },
    expectAbsent: true,
  });
  const storage = memoryStorage();
  writeOutbox(box, storage);
  await flushOutbox(client, box, { storage, expectedUserId: "u-1" });
  const total = inserts + condUpdates + probes;
  assert.equal(total, 1, "jediný roundtrip, byl " + total);
  assert.equal(inserts, 1, "insert-first");
  assert.ok(db.get("c-m7"), "radek insertovan");
});

test("planBackfillEntries: absent radky nesou expectAbsent hint", () => {
  const state = { clients: [{ id: "c-1", jmeno: "X" }] };
  const pulled = { clients: [] }; // server prazdny => absent
  const entries = planBackfillEntries(state, pulled, []);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].expectAbsent, true, "hint pritomen");
});

test("flushOutbox R1: restore tombstone se zmeneno zapise smazano na zivy serverovy radek", async () => {
  /* Final review high #1: restore tombstone proti existujicimu serverovemu
     radku musi skoncit smazano=true na serveru, ne konzervativnim dropem. */
  const srv = lwwMockServer({
    "c-1": { id: "c-1", jmeno: "Zivy", smazano: false, zmeneno: "2026-12-10T10:00:00.000Z" },
  });
  const box = enqueueOutbox([], {
    collection: "clients", id: "c-1", op: "remove",
    record: { id: "c-1", smazano: true, zmeneno: "2026-12-11T10:00:00.000Z" },
  });
  const storage = memoryStorage();
  writeOutbox(box, storage);
  const res = await flushOutbox(srv.client, box, { storage, expectedUserId: "u-1" });
  assert.equal(res.ok, true);
  assert.equal(srv.db.get("c-1").smazano, true, "delete se propsal na server");
  assert.equal(readOutbox(storage).length, 0, "fronta se vyprazdni");
});

test("flushOutbox R2: retry commitnuteho create neprepise novejsi serverovou verzi", async () => {
  /* Final review high #2 (H1 uzavreni): create se commitl na serveru, klient
     ale zaznamenal chybu/pad. Mezitim jine zarizeni radek noveji editovalo.
     Retry create (davkovy upsert by prepsal) musi prohrat CAS arbitraci. */
  const srv = lwwMockServer({
    /* Serverova verze je NOVEJSI nez create snapshot - editace z jineho
       zarizeni po commitu puvodniho create. */
    "n-1": { id: "n-1", text: "novejsi edit z jineho zarizeni", zmeneno: "2026-12-11T12:00:00.000Z", smazano: false },
  });
  const box = enqueueOutbox([], {
    collection: "notes", id: "n-1", op: "create",
    record: { id: "n-1", text: "puvodni create snapshot", zmeneno: "2026-12-11T10:00:00.000Z", smazano: false },
  });
  const storage = memoryStorage();
  writeOutbox(box, storage);
  const res = await flushOutbox(srv.client, box, { storage, expectedUserId: "u-1" });
  assert.equal(res.ok, true, "drop je korektni LWW vysledek");
  assert.equal(srv.db.get("n-1").text, "novejsi edit z jineho zarizeni", "novejsi serverova verze prezila");
  assert.ok(String(srv.db.get("n-1").zmeneno).startsWith("2026-12-11T12"), "zmeneno neprepsano");
});

test("flushOutbox R2b: create pro opravdu novy radek je 1-roundtrip insert-first", async () => {
  const srv = lwwMockServer({});
  const box = enqueueOutbox([], {
    collection: "notes", id: "n-1", op: "create",
    record: { id: "n-1", text: "novy", zmeneno: "2026-12-11T10:00:00.000Z", smazano: false },
  });
  const storage = memoryStorage();
  writeOutbox(box, storage);
  const res = await flushOutbox(srv.client, box, { storage, expectedUserId: "u-1" });
  assert.equal(res.ok, true);
  assert.equal(srv.db.get("n-1").text, "novy");
  const writes = srv.calls.filter((c) => c.op === "insert" || c.op === "update");
  assert.equal(writes.length, 1, "happy path insert-first = jeden zapis");
  assert.equal(writes[0].op, "insert");
});

test("flushOutbox R3: absent tombstone zapise trvaly tombstone insertem", async () => {
  /* Final review #3: delete radku, ktery na serveru nikdy neexistoval, musi
     zanechat trvaly tombstone - jinak by pozde doruceny create/backfill tehoz
     id (restore stejne zalohy na jinem zarizeni) radek vzkrisil. */
  const srv = lwwMockServer({});
  const box = enqueueOutbox([], {
    collection: "notes", id: "n-x", op: "remove",
    record: { id: "n-x", smazano: true, zmeneno: "2026-12-11T10:00:00.000Z" },
  });
  const storage = memoryStorage();
  writeOutbox(box, storage);
  const res = await flushOutbox(srv.client, box, { storage, expectedUserId: "u-1" });
  assert.equal(res.ok, true);
  const tomb = srv.db.get("n-x");
  assert.ok(tomb, "trvaly tombstone existuje na serveru");
  assert.equal(tomb.smazano, true);
  /* A starsi backfill tehoz id proti nemu prohraje. */
  const box2 = enqueueOutbox([], {
    collection: "notes", id: "n-x", op: "create",
    record: { id: "n-x", text: "starsi backfill", zmeneno: "2026-12-10T10:00:00.000Z", smazano: false },
  });
  const res2 = await flushOutbox(srv.client, box2, { storage, expectedUserId: "u-1" });
  assert.equal(res2.ok, true);
  assert.equal(srv.db.get("n-x").smazano, true, "resurrection zabraneno");
  assert.notEqual(srv.db.get("n-x").text, "starsi backfill");
});

test("flushOutbox R5: dead-letter-only flush hlasi chybu, ne prazdny uspech", async () => {
  /* Final review #5: fronta jen s dead-letter polozkami nesmi vratit ok=true -
     UI by smazalo sync error a pending spadl na 0, pritom data nedorazi. */
  const srv = lwwMockServer({});
  let box = enqueueOutbox([], {
    collection: "notes", id: "n-dead", op: "create", record: { id: "n-dead", text: "x" },
  });
  box = box.map((x) => ({ ...x, attempts: 25 }));
  const storage = memoryStorage();
  writeOutbox(box, storage);
  const res = await flushOutbox(srv.client, box, { storage, expectedUserId: "u-1" });
  assert.equal(res.ok, false, "dead-letter-only flush neni uspech");
  assert.equal(res.deadLetterCount, 1);
  assert.ok(res.errors.length > 0, "errors nesou dead-letter zpravu");
  assert.ok(/permanently failing/.test(res.errors[0]));
  assert.equal(readOutbox(storage).length, 1, "dead-letter zustava ve fronte");
});

test("flushOutbox R5b: cista prazdna fronta hlasi ok empty bez dead-letter sumu", async () => {
  const srv = lwwMockServer({});
  const storage = memoryStorage();
  const res = await flushOutbox(srv.client, [], { storage, expectedUserId: "u-1" });
  assert.equal(res.ok, true);
  assert.equal(res.reason, "empty");
  assert.equal(res.deadLetterCount, 0);
});

test("flushOutbox R7b: rotace session uprostred kolekce zastavi flush, zbytek zustane ve fronte", async () => {
  /* Final review round-2 high: user A odhlasen + user B prihlasen v jinem tabu
     behem flushe. Per-row verifyActiveUser zastavi flush pred zapisem do
     workspace B - zbyvajici polozky zustanou ve fronte, nic se neackuje. */
  const storage = memoryStorage();
  let userReads = 0;
  const srv = lwwMockServer({}, {
    auth: {
      getSession: async () => {
        userReads += 1;
        /* Prvni 2 cteni (verify + workspace lookup faze) jako u-a, pak rotace na u-b. */
        const uid = userReads <= 2 ? "u-a" : "u-b";
        return { data: { session: { user: { id: uid } } }, error: null };
      },
    },
    workspaceRows: [{ uzivatel_id: "u-a", workspace_id: "w-a" }],
  });
  const box = enqueueOutbox([], {
    collection: "notes", id: "n-1", op: "create",
    record: { id: "n-1", text: "prvni", zmeneno: "2026-01-01T10:00:00.000Z" },
  });
  box.push({ collection: "notes", id: "n-2", op: "create", key: "notes:n-2:create",
    record: { id: "n-2", text: "druhy", zmeneno: "2026-01-01T10:00:01.000Z" } });
  writeOutbox(box, storage);
  const res = await flushOutbox(srv.client, box, { storage, expectedUserId: "u-a" });
  assert.equal(res.ok, false, "flush se nepovedl cely");
  assert.equal(res.reason, "user-mismatch");
  const left = readOutbox(storage).map((it) => it.id);
  assert.ok(left.includes("n-2"), "druha polozka zustala ve fronte, dostala: " + JSON.stringify(left));
  assert.equal(srv.db.has("n-2"), false, "n-2 se nesmela zapsat");
});

test("flushOutbox R7c: radky nesou pinned workspace_id z membership", async () => {
  /* Server-side closure check-then-act mezery: explicitni workspace_id v rade
     + RLS with check odmitne zapis pod cizim tokenem hlasite. */
  const storage = memoryStorage();
  const srv = lwwMockServer({}, {
    workspaceRows: [{ uzivatel_id: "u-1", workspace_id: "w-1" }],
  });
  const box = enqueueOutbox([], {
    collection: "notes", id: "n-9", op: "create",
    record: { id: "n-9", text: "pinned", zmeneno: "2026-01-01T10:00:00.000Z" },
  });
  writeOutbox(box, storage);
  const res = await flushOutbox(srv.client, box, { storage, expectedUserId: "u-1" });
  assert.equal(res.ok, true);
  assert.equal(srv.db.get("n-9").workspace_id, "w-1", "radek nese pinned workspace");
});

test("flushOutbox R7d: bez membership radky pinning nemaji ale flush projde", async () => {
  /* Fallback: lookup workspace selze/prazdny (novy user bez clenstvi) - sync
     se nesmi zablokovat; RLS by stejne vsechno odmitl. */
  const storage = memoryStorage();
  const srv = lwwMockServer({}, { workspaceRows: [] });
  const box = enqueueOutbox([], {
    collection: "notes", id: "n-10", op: "create",
    record: { id: "n-10", text: "unpinned", zmeneno: "2026-01-01T10:00:00.000Z" },
  });
  writeOutbox(box, storage);
  const res = await flushOutbox(srv.client, box, { storage, expectedUserId: "u-1" });
  assert.equal(res.ok, true, "flush projde i bez membership");
  assert.equal(srv.db.get("n-10").workspace_id, undefined, "bez pinnuti");
});

test("flushOutbox R3 schema-aware: durable tombstone insert radky nesou jen id/smazano/zmeneno/workspace", async () => {
  /* Tombstone insert nesmi obsahovat domenova data - schema defaulty je doplni. */
  const storage = memoryStorage();
  const srv = lwwMockServer({}, {
    workspaceRows: [{ uzivatel_id: "u-1", workspace_id: "w-1" }],
  });
  const box = enqueueOutbox([], {
    collection: "notes", id: "n-del", op: "remove",
    record: { id: "n-del", zmeneno: "2026-01-01T10:00:00.000Z" },
  });
  writeOutbox(box, storage);
  const res = await flushOutbox(srv.client, box, { storage, expectedUserId: "u-1" });
  assert.equal(res.ok, true);
  const row = srv.db.get("n-del");
  assert.ok(row, "durable tombstone insertnut");
  assert.equal(row.smazano, true);
  assert.deepEqual(Object.keys(row).sort(), ["id", "smazano", "workspace_id", "zmeneno"],
    "tombstone nese jen minimalni sloupce");
});
