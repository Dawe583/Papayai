/* store: integrovane testy React StoreProvider/useStore v happy-dom.
 *
 * PROC. store.js drzi cely pracovni stav, offline outbox, restore s tombstony,
 * wipe timestamp i per-account localStorage scoping. Regrese v nekterem z
 * techto toku by znamenaly tichou ztratu dat nebo unik mezi ucty.
 */
import { test, before, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { installDom, renderInto, cleanupDom } from "../testDomHarness.js";
import { accountStorageKey, scopedStorage } from "./storageScope.js";
import { readOutbox, enqueueOutbox, writeOutbox } from "./supabaseSync.js";
import {
  buildDemoDataset,
  DEMO_LOAD_WAVES,
  resolveRecordRefs,
  countDemoRecords,
} from "./demoData.js";

const win = installDom();
globalThis.localStorage = win.localStorage;

/* Toast auto-dismiss v store.js spousti 3600ms window.setTimeout; sledovanim
 * a cistenim v afterEach se test runner neblokuje cekanim na timeouty. */
const pendingTimers = new Set();
const rawSetTimeout = win.setTimeout.bind(win);
const rawClearTimeout = win.clearTimeout.bind(win);
win.setTimeout = (fn, ms, ...args) => {
  const id = rawSetTimeout(() => {
    pendingTimers.delete(id);
    fn(...args);
  }, ms);
  pendingTimers.add(id);
  return id;
};
win.clearTimeout = (id) => {
  pendingTimers.delete(id);
  return rawClearTimeout(id);
};

let StoreProvider;
let useStore;
before(async () => {
  const mod = await import("../../test-compiled/data/store.js");
  StoreProvider = mod.StoreProvider;
  useStore = mod.useStore;
});

beforeEach(() => {
  win.localStorage.clear();
});

afterEach(async () => {
  await cleanupDom(act);
  for (const id of [...pendingTimers]) {
    rawClearTimeout(id);
    pendingTimers.delete(id);
  }
});

async function mountStore() {
  let api = null;
  function Probe() {
    api = useStore();
    return null;
  }
  await renderInto(
    () => React.createElement(StoreProvider, null, React.createElement(Probe)),
    {},
    React,
    createRoot,
    act
  );
  for (let i = 0; i < 15 && !api?.scopeLoaded; i += 1) {
    await act(async () => {
      await new Promise((r) => rawSetTimeout(r, 0));
    });
  }
  assert.equal(api.scopeLoaded, true, "StoreProvider scopeLoaded se musi dokoncit");
  return () => api;
}

test("useStore: volani mimo StoreProvider vyhodi chybu", async () => {
  let caught = null;
  function Orphan() {
    try {
      useStore();
    } catch (err) {
      caught = err;
    }
    return null;
  }
  await renderInto(Orphan, {}, React, createRoot, act);
  assert.ok(caught instanceof Error);
  assert.match(caught.message, /useStore outside StoreProvider/);
});

test("addRecord -> updateRecord -> removeRecord: soft delete, zmeneno a outbox", async () => {
  const getStore = await mountStore();
  const guestStorage = scopedStorage(win.localStorage, null);

  let created = null;
  let invalid = "sentinel";
  await act(async () => {
    created = getStore().addRecord("jobs", { nazev: "Web redesign", cena: 45000 });
    invalid = getStore().addRecord("unknown_collection", { nazev: "Bad" });
  });

  assert.equal(invalid, null);
  assert.ok(created && created.id);
  assert.equal(created.smazano, false);
  assert.ok(!Number.isNaN(Date.parse(created.zmeneno)));
  assert.equal(getStore().data.jobs.length, 1);
  assert.equal(getStore().pendingCount, 1);

  let box = readOutbox(guestStorage);
  assert.equal(box.length, 1);
  assert.equal(box[0].collection, "jobs");
  assert.equal(box[0].id, created.id);
  assert.equal(box[0].op, "create");

  /* Aktualizace existujiciho a neexistujiciho zaznamu. */
  const createdZmeneno = created.zmeneno;
  let updatedOk = false;
  let missingOk = true;
  await act(async () => {
    updatedOk = getStore().updateRecord("jobs", created.id, { nazev: "Web redesign v2", cena: 60000 });
    missingOk = getStore().updateRecord("jobs", "missing-id", { nazev: "Nope" });
  });

  assert.equal(updatedOk, true);
  assert.equal(missingOk, false);
  const afterUpdate = getStore().data.jobs.find((j) => j.id === created.id);
  assert.equal(afterUpdate.nazev, "Web redesign v2");
  assert.equal(afterUpdate.cena, 60000);
  assert.ok(Date.parse(afterUpdate.zmeneno) >= Date.parse(createdZmeneno));

  box = readOutbox(guestStorage);
  assert.equal(box.length, 1);
  assert.equal(box[0].op, "update");
  assert.equal(box[0].record.nazev, "Web redesign v2");

  /* Mekke smazani zachova radek se smazano=true a zaradi remove do outboxu. */
  let removedOk = false;
  let removeMissingOk = true;
  await act(async () => {
    removedOk = getStore().removeRecord("jobs", created.id);
    removeMissingOk = getStore().removeRecord("jobs", "missing-id");
  });

  assert.equal(removedOk, true);
  assert.equal(removeMissingOk, false);
  const afterDelete = getStore().data.jobs.find((j) => j.id === created.id);
  assert.ok(afterDelete);
  assert.equal(afterDelete.smazano, true);
  assert.ok(Date.parse(afterDelete.zmeneno) >= Date.parse(afterUpdate.zmeneno));

  const cached = JSON.parse(guestStorage.getItem("papayai-cache-v2"));
  assert.equal(cached.jobs.find((j) => j.id === created.id).smazano, true);

  box = readOutbox(guestStorage);
  assert.equal(box.length, 1);
  assert.equal(box[0].op, "remove");
  assert.equal(box[0].record.smazano, true);
});

test("demo dataset pres addRecords + clearAllData: naplni kolekce a wipe vse smaze s timestampem", async () => {
  const getStore = await mountStore();
  const guestStorage = scopedStorage(win.localStorage, null);

  /* Stejny tok jako Dashboard.jsx loadDemo: store.js nema primo loadDemoData. */
  const ds = buildDemoDataset("2026-12-09");
  await act(async () => {
    const idMap = {};
    for (const wave of DEMO_LOAD_WAVES) {
      const rows = ds[wave.key] || [];
      if (rows.length === 0) continue;
      const fields = resolveRecordRefs(rows, wave, idMap);
      const created = getStore().addRecords(wave.collection, fields);
      rows.forEach((row, idx) => {
        if (created[idx] && created[idx].id) idMap[row.key] = created[idx].id;
      });
    }
  });

  assert.ok(getStore().data.clients.length > 0);
  assert.ok(getStore().data.jobs.length > 0);
  assert.ok(getStore().data.invoices.length > 0);
  assert.ok(getStore().data.payments.length > 0);
  assert.ok(countDemoRecords(getStore().data) > 0);
  assert.ok(getStore().pendingCount > 0);

  await act(async () => {
    getStore().clearAllData();
  });

  for (const key of Object.keys(getStore().data)) {
    assert.deepEqual(getStore().data[key], []);
  }
  assert.equal(countDemoRecords(getStore().data), 0);
  assert.equal(getStore().pendingCount, 0);
  assert.deepEqual(readOutbox(guestStorage), []);

  const wipeIso = guestStorage.getItem("papayai-cache-wipe-v1");
  assert.ok(wipeIso, "wipe timestamp musi byt zapsany");
  assert.ok(!Number.isNaN(Date.parse(wipeIso)));

  const cachedAfterWipe = JSON.parse(guestStorage.getItem("papayai-cache-v2"));
  assert.deepEqual(cachedAfterWipe.jobs, []);
  assert.deepEqual(cachedAfterWipe.clients, []);
});

test("obnova potvrzena pro jiny ucet nesmi prepsat lokalni data ani frontu", async () => {
  const getStore = await mountStore();
  await act(async () => { getStore().addRecord("jobs", { nazev: "Local" }); });
  const storage = scopedStorage(win.localStorage, null);
  const before = readOutbox(storage);
  assert.throws(() => getStore().replaceAllData({ jobs: [] }, { expectedUserId: "other" }), /account/i);
  assert.equal(getStore().data.jobs[0].nazev, "Local");
  assert.deepEqual(readOutbox(storage), before);
});

test("replaceAllData: preznaci zmeneno a vytvori tombstony v outboxu pro smazane syncovane zaznamy", async () => {
  const getStore = await mountStore();
  const guestStorage = scopedStorage(win.localStorage, null);

  let oldClient = null;
  let oldJob = null;
  await act(async () => {
    oldClient = getStore().addRecord("clients", { jmeno: "Existing Client" });
    oldJob = getStore().addRecord("jobs", { nazev: "Removed In Backup" });
  });

  const staleTs = "2020-01-01T00:00:00.000Z";
  await act(async () => {
    getStore().replaceAllData(
      {
        clients: [{ id: oldClient.id, jmeno: "Restored Client", zmeneno: staleTs }],
        jobs: [{ id: "job-restored-1", nazev: "Restored Job", zmeneno: staleTs }],
      },
      {
        serverIds: {
          jobs: new Set(["job-server-only"]),
        },
      }
    );
  });

  const restoredClient = getStore().data.clients.find((c) => c.id === oldClient.id);
  const restoredJob = getStore().data.jobs.find((j) => j.id === "job-restored-1");
  assert.ok(restoredClient);
  assert.ok(restoredJob);
  assert.notEqual(restoredClient.zmeneno, staleTs);
  assert.notEqual(restoredJob.zmeneno, staleTs);
  assert.ok(Date.parse(restoredClient.zmeneno) > Date.parse("2025-01-01T00:00:00.000Z"));
  assert.equal(getStore().data.jobs.some((j) => j.id === oldJob.id), false);

  const box = readOutbox(guestStorage);
  const clientEntry = box.find((x) => x.collection === "clients" && x.id === oldClient.id);
  const jobUpdate = box.find((x) => x.collection === "jobs" && x.id === "job-restored-1");
  const localTombstone = box.find((x) => x.collection === "jobs" && x.id === oldJob.id);
  const serverTombstone = box.find((x) => x.collection === "jobs" && x.id === "job-server-only");

  assert.equal(clientEntry.op, "update");
  assert.equal(jobUpdate.op, "update");
  assert.equal(localTombstone.op, "remove");
  assert.equal(localTombstone.record.smazano, true);
  assert.equal(serverTombstone.op, "remove");
  assert.equal(serverTombstone.record.smazano, true);
});

test("scopedStorage izolace: guest vs userId neprenasi data ani mutace mezi ucty", async () => {
  const guestScope = scopedStorage(win.localStorage, null);
  const userAScope = scopedStorage(win.localStorage, "user-alpha");
  const userBScope = scopedStorage(win.localStorage, "user-beta");

  userAScope.setItem(
    "papayai-cache-v2",
    JSON.stringify({ clients: [{ id: "c-alpha", jmeno: "Alpha Secret", zmeneno: "2026-12-01T10:00:00Z" }] })
  );
  userBScope.setItem(
    "papayai-cache-v2",
    JSON.stringify({ clients: [{ id: "c-beta", jmeno: "Beta Corp", zmeneno: "2026-12-01T10:00:00Z" }] })
  );

  assert.equal(guestScope.getItem("papayai-cache-v2"), null);
  assert.match(userAScope.getItem("papayai-cache-v2"), /Alpha Secret/);
  assert.match(userBScope.getItem("papayai-cache-v2"), /Beta Corp/);

  const getStore = await mountStore();
  assert.deepEqual(getStore().data.clients, []);

  await act(async () => {
    getStore().addRecord("clients", { jmeno: "Guest Only" });
  });

  assert.equal(getStore().data.clients.length, 1);
  assert.equal(getStore().data.clients[0].jmeno, "Guest Only");
  assert.match(userAScope.getItem("papayai-cache-v2"), /Alpha Secret/);
  assert.doesNotMatch(userAScope.getItem("papayai-cache-v2"), /Guest Only/);
  assert.equal(readOutbox(userAScope).length, 0);
  assert.equal(readOutbox(guestScope).length, 1);
});

test("cross-tab storage event: aktualizuje aktivni scope a ignoruje cizi ucty", async () => {
  const getStore = await mountStore();
  const guestScope = scopedStorage(win.localStorage, null);

  /* Event pro jiny ucet nesmi ovlivnit aktivni guest stav. */
  scopedStorage(win.localStorage, "other-user").setItem(
    "papayai-cache-v2",
    JSON.stringify({ clients: [{ id: "c-other", jmeno: "Other", zmeneno: "2026-12-09T10:00:00.000Z", smazano: false }] })
  );
  await act(async () => {
    const ev = Object.assign(new win.Event("storage"), {
      key: accountStorageKey("papayai-cache-v2", "other-user"),
    });
    win.dispatchEvent(ev);
  });
  assert.deepEqual(getStore().data.clients, []);

  /* Event pro aktivni guest scope slouci novy radek z druheho tabu. */
  guestScope.setItem(
    "papayai-cache-v2",
    JSON.stringify({
      clients: [
        {
          id: "c-tab2",
          jmeno: "From Tab 2",
          zmeneno: "2026-12-09T12:00:00.000Z",
          smazano: false,
        },
      ],
    })
  );
  await act(async () => {
    const ev = Object.assign(new win.Event("storage"), {
      key: accountStorageKey("papayai-cache-v2", null),
    });
    win.dispatchEvent(ev);
  });
  assert.equal(getStore().data.clients.length, 1);
  assert.equal(getStore().data.clients[0].jmeno, "From Tab 2");
});

test("retryDeadLetter R6: retry maze nextAttemptAt, backoff brana ho znovu nepreskoci", async () => {
  /* Final review medium #6: retry bez smazani nextAttemptAt je no-op - backoff
     brana v supabaseSync polozku vzdy znovu preskoci. */
  const getStore = await mountStore();
  const guestStorage = scopedStorage(win.localStorage, null);
  let box = [];
  box = enqueueOutbox(box, {
    collection: "notes", id: "n-dead", op: "create",
    record: { id: "n-dead", text: "dead" },
  });
  /* Dead-letter stav: attempts na capu, nextAttemptAt v budoucnosti. */
  box = box.map((it) => ({ ...it, attempts: 5, nextAttemptAt: "2027-01-01T00:00:00.000Z" }));
  writeOutbox(box, guestStorage);

  const key = box[0].key;
  let res;
  await act(async () => {
    res = getStore().retryDeadLetter(key);
  });
  assert.equal(res.ok, true);
  const after = readOutbox(guestStorage);
  const item = after.find((it) => it && it.key === key);
  assert.ok(item, "polozka zustala ve fronte");
  assert.equal(item.attempts, 0, "attempts vynulovany");
  assert.ok(!item.nextAttemptAt, "nextAttemptAt smazan - backoff brana propusti");
});
