/* D96 - testy IndexedDB vrstvy, slouceni ulozist, StorageManager a App Badging API.
   Jen node:test a node:assert/strict, zadne externi zavislosti. */
import test from "node:test";
import assert from "node:assert/strict";
import {
  IDB_NAME,
  IDB_VERSION,
  IDB_STORE,
  WORKSPACE_KEY,
  readWorkspaceIDB,
  writeWorkspaceIDB,
  clearWorkspaceIDB,
  reconcileWorkspace,
  requestPersistentStorage,
  readStorageStatus,
  computeAttentionCount,
  syncAppBadge,
} from "./idb.js";
import { accountStorageKey } from "./storageScope.js";

/* Jednoduche pametove IndexedDB pro testy v Node. */
function vytvoritFakeIDB() {
  const databases = new Map();

  return {
    databases,
    open(name, version) {
      const req = {
        result: null,
        onupgradeneeded: null,
        onsuccess: null,
        onerror: null,
        onblocked: null,
      };
      queueMicrotask(() => {
        let entry = databases.get(name);
        const isNew = !entry || entry.version < version;
        if (!entry) {
          entry = { version, stores: new Map(), closed: false };
          databases.set(name, entry);
        } else {
          entry.version = version;
        }
        const db = {
          name,
          version,
          objectStoreNames: {
            contains(storeName) {
              return entry.stores.has(storeName);
            },
          },
          createObjectStore(storeName) {
            if (!entry.stores.has(storeName)) {
              entry.stores.set(storeName, new Map());
            }
            return {};
          },
          transaction(storeName) {
            if (!entry.stores.has(storeName)) {
              throw new Error("Missing object store: " + storeName);
            }
            const map = entry.stores.get(storeName);
            const tx = {
              oncomplete: null,
              onabort: null,
              onerror: null,
              objectStore() {
                return {
                  get(key) {
                    const r = { result: undefined, onsuccess: null, onerror: null };
                    queueMicrotask(() => {
                      r.result = map.has(key) ? structuredClone(map.get(key)) : undefined;
                      if (r.onsuccess) r.onsuccess();
                      if (tx.oncomplete) tx.oncomplete();
                    });
                    return r;
                  },
                  put(val, key) {
                    const r = { result: key, onsuccess: null, onerror: null };
                    queueMicrotask(() => {
                      map.set(key, structuredClone(val));
                      if (r.onsuccess) r.onsuccess();
                      if (tx.oncomplete) tx.oncomplete();
                    });
                    return r;
                  },
                  delete(key) {
                    const r = { result: undefined, onsuccess: null, onerror: null };
                    queueMicrotask(() => {
                      map.delete(key);
                      if (r.onsuccess) r.onsuccess();
                      if (tx.oncomplete) tx.oncomplete();
                    });
                    return r;
                  },
                };
              },
            };
            return tx;
          },
          close() {
            entry.closed = true;
          },
        };
        req.result = db;
        if (isNew && req.onupgradeneeded) req.onupgradeneeded();
        if (req.onsuccess) req.onsuccess();
      });
      return req;
    },
  };
}

test("IndexedDB: chybejici nebo vadne API vraci null/false bez vyjimky", async () => {
  assert.equal(await readWorkspaceIDB(undefined), null);
  assert.equal(await readWorkspaceIDB(null), null);
  assert.equal(await writeWorkspaceIDB({ jobs: [] }, null), false);
  assert.equal(await writeWorkspaceIDB(null, vytvoritFakeIDB()), false);
  assert.equal(await clearWorkspaceIDB(undefined), false);

  const throwingIdb = {
    open() {
      throw new Error("SecurityError");
    },
  };
  assert.equal(await readWorkspaceIDB(throwingIdb), null);
  assert.equal(await writeWorkspaceIDB({ jobs: [] }, throwingIdb), false);
  assert.equal(await clearWorkspaceIDB(throwingIdb), false);

  const erroringIdb = {
    open() {
      const req = { onerror: null, onsuccess: null, onupgradeneeded: null };
      queueMicrotask(() => {
        if (req.onerror) req.onerror();
      });
      return req;
    },
  };
  assert.equal(await readWorkspaceIDB(erroringIdb), null);
  assert.equal(await writeWorkspaceIDB({ jobs: [] }, erroringIdb), false);
});

test("IndexedDB: zapis, cteni a vymazani v papayai-db-v1 / kv / workspace", async () => {
  const fake = vytvoritFakeIDB();
  assert.equal(await readWorkspaceIDB(fake), null);

  const sample = {
    jobs: [{ id: "j1", nazev: "Design system", zmeneno: "2026-03-05T10:00:00.000Z" }],
    invoices: [],
    clients: [],
    notes: [],
    promises: [],
    deadlines: [],
    payments: [],
  };

  const okWrite = await writeWorkspaceIDB(sample, fake);
  assert.equal(okWrite, true);
  assert.equal(fake.databases.has(IDB_NAME), true);
  assert.equal(fake.databases.get(IDB_NAME).version, IDB_VERSION);
  assert.equal(fake.databases.get(IDB_NAME).stores.has(IDB_STORE), true);
  assert.equal(fake.databases.get(IDB_NAME).stores.get(IDB_STORE).has(WORKSPACE_KEY), true);

  const record = await readWorkspaceIDB(fake);
  assert.ok(record);
  assert.equal(typeof record.updatedAt, "string");
  assert.deepEqual(record.data, sample);

  const okClear = await clearWorkspaceIDB(fake);
  assert.equal(okClear, true);
  assert.equal(await readWorkspaceIDB(fake), null);
});

test("IndexedDB: workspace records are isolated by account key and legacy data stays quarantined", async () => {
  const fake = vytvoritFakeIDB();
  const legacy = { jobs: [{ id: "legacy-private" }] };
  const keyGuest = accountStorageKey(WORKSPACE_KEY, null);
  const keyA = accountStorageKey(WORKSPACE_KEY, "user-a");
  const keyB = accountStorageKey(WORKSPACE_KEY, "user-b");
  const a = { jobs: [{ id: "a-job" }] };
  const b = { jobs: [{ id: "b-job" }] };
  assert.equal(await writeWorkspaceIDB(legacy, fake, WORKSPACE_KEY), true);
  assert.equal(await readWorkspaceIDB(fake, keyGuest), null);
  assert.deepEqual((await readWorkspaceIDB(fake, WORKSPACE_KEY)).data, legacy);
  assert.equal(await writeWorkspaceIDB(a, fake, keyA), true);
  assert.equal(await writeWorkspaceIDB(b, fake, keyB), true);
  assert.deepEqual((await readWorkspaceIDB(fake, keyA)).data, a);
  assert.deepEqual((await readWorkspaceIDB(fake, keyB)).data, b);
  assert.equal(await clearWorkspaceIDB(fake, keyA), true);
  assert.equal(await readWorkspaceIDB(fake, keyA), null);
  assert.deepEqual((await readWorkspaceIDB(fake, keyB)).data, b);
});

test("reconcileWorkspace: prvni start migruje data z localStorage kdyz IndexedDB je prazdne", () => {
  const localCache = {
    jobs: [{ id: "j1", nazev: "Migration job", zmeneno: "2026-03-01T10:00:00.000Z" }],
    payments: [{ id: "p1", castka: 12000, zmeneno: "2026-03-01T10:00:00.000Z" }],
  };
  const merged = reconcileWorkspace(localCache, null);
  assert.equal(merged.jobs.length, 1);
  assert.equal(merged.jobs[0].nazev, "Migration job");
  assert.equal(merged.payments.length, 1);
  assert.deepEqual(merged.clients, []);
  assert.deepEqual(merged.invoices, []);
});

test("reconcileWorkspace: obnovi data z IndexedDB po promazani localStorage a zachova novejsi zmeneno", () => {
  const tOld = "2026-03-01T08:00:00.000Z";
  const tMid = "2026-03-02T08:00:00.000Z";
  const tNew = "2026-03-03T08:00:00.000Z";

  const localCache = {
    jobs: [
      { id: "j1", nazev: "Newer in cache", zmeneno: tNew, smazano: false },
      { id: "j2", nazev: "Older in cache", zmeneno: tOld, smazano: false },
      { id: "j-local-only", nazev: "Only cache", zmeneno: tMid, smazano: false },
    ],
    notes: [],
  };

  const idbRecord = {
    updatedAt: tNew,
    data: {
      jobs: [
        { id: "j1", nazev: "Older in IDB", zmeneno: tMid, smazano: false },
        { id: "j2", nazev: "Newer in IDB", zmeneno: tNew, smazano: false },
        { id: "j-idb-only", nazev: "Only IDB", zmeneno: tOld, smazano: false },
      ],
      notes: [{ id: "n1", text: "Durable note", zmeneno: tMid, smazano: false }],
    },
  };

  const merged = reconcileWorkspace(localCache, idbRecord);
  const byId = new Map(merged.jobs.map((j) => [j.id, j]));
  assert.equal(byId.get("j1").nazev, "Newer in cache");
  assert.equal(byId.get("j2").nazev, "Newer in IDB");
  assert.equal(byId.get("j-local-only").nazev, "Only cache");
  assert.equal(byId.get("j-idb-only").nazev, "Only IDB");
  assert.equal(merged.notes.length, 1);
  assert.equal(merged.notes[0].text, "Durable note");
});

test("requestPersistentStorage a readStorageStatus: bezpecne volani i bez navigatoru", async () => {
  assert.equal(await requestPersistentStorage(undefined), false);
  assert.equal(await requestPersistentStorage({}), false);
  assert.equal(
    await requestPersistentStorage({
      storage: {
        persist: async () => true,
      },
    }),
    true
  );
  assert.equal(
    await requestPersistentStorage({
      storage: {
        persist: async () => {
          throw new Error("Blocked");
        },
      },
    }),
    false
  );

  const emptyStatus = await readStorageStatus(undefined, undefined);
  assert.deepEqual(emptyStatus, {
    indexedDBAvailable: false,
    persisted: null,
    usageBytes: null,
    quotaBytes: null,
  });

  const fullStatus = await readStorageStatus(
    {
      storage: {
        persisted: async () => true,
        estimate: async () => ({ usage: 2048, quota: 1048576 }),
      },
    },
    vytvoritFakeIDB()
  );
  assert.deepEqual(fullStatus, {
    indexedDBAvailable: true,
    persisted: true,
    usageBytes: 2048,
    quotaBytes: 1048576,
  });
});

test("computeAttentionCount: pocita jen zive nesplnene terminy a nezaplacene faktury pred dneskem", () => {
  const today = "2026-03-10";
  const data = {
    deadlines: [
      { id: "d1", text: "Overdue active", deadline: "2026-03-09", hotovo: false, smazano: false },
      { id: "d2", text: "Due today", deadline: "2026-03-10", hotovo: false, smazano: false },
      { id: "d3", text: "Overdue done", deadline: "2026-03-01", hotovo: true, smazano: false },
      { id: "d4", text: "Overdue deleted", deadline: "2026-03-01", hotovo: false, smazano: true },
      { id: "d5", text: "No date", deadline: null, hotovo: false, smazano: false },
    ],
    invoices: [
      { id: "i1", stav: "unpaid", splatnost: "2026-03-01", smazano: false },
      { id: "i2", status: "unpaid", splatnost: "2026-03-09T12:00:00Z", smazano: false },
      { id: "i3", stav: "paid", splatnost: "2026-03-01", smazano: false },
      { id: "i4", stav: "unpaid", splatnost: "2026-03-10", smazano: false },
      { id: "i5", stav: "unpaid", splatnost: "2026-03-01", smazano: true },
    ],
  };

  assert.equal(computeAttentionCount(data, today), 3);
  assert.equal(computeAttentionCount(null, today), 0);
});

test("odznak preskoci neplatna data a dobropisy, zapocita starsi termin", () => {
  const data = {
    deadlines: [{ deadline: "2026-02-29" }, { termin: "2026-02-28" }],
    invoices: [
      { stav: "unpaid", splatnost: "2026-02-30" },
      { stav: "unpaid", splatnost: "2026-02-25", data: { creditNoteFor: "f1" } },
    ],
  };
  assert.equal(computeAttentionCount(data, "2026-03-01"), 1);
  assert.equal(computeAttentionCount(data, "2026-02-29"), 0);
});

test("syncAppBadge: nastavuje a maze odznak ikony a pohlcuje chyby", async () => {
  const calls = [];
  const mockNav = {
    setAppBadge(n) {
      calls.push(["set", n]);
      return Promise.resolve();
    },
    clearAppBadge() {
      calls.push(["clear"]);
      return Promise.resolve();
    },
  };

  assert.equal(syncAppBadge(4, mockNav), true);
  assert.equal(syncAppBadge(0, mockNav), true);
  assert.equal(syncAppBadge(-2, mockNav), true);
  assert.deepEqual(calls, [["set", 4], ["clear"], ["clear"]]);

  assert.equal(syncAppBadge(3, undefined), false);
  assert.equal(syncAppBadge(3, {}), false);

  const rejectingNav = {
    setAppBadge() {
      return Promise.reject(new Error("NotAllowedError"));
    },
    clearAppBadge() {
      throw new Error("Sync error");
    },
  };
  assert.equal(syncAppBadge(2, rejectingNav), true);
  assert.equal(syncAppBadge(0, rejectingNav), false);
  await new Promise((r) => setTimeout(r, 10));
});

/* --- Invariant testy reconcile (vlna 10) --- */

test("reconcileWorkspace: prazdne vstupy vrati kompletni prazdny workspace", () => {
  /* Kontrakt pro boot: i bez jakychkoliv dat musi vysledek obsahovat vsechny
     kolekce jako pole - UI a agregace iteruji kolekce bez null-checku. */
  const merged = reconcileWorkspace(null, null);
  assert.equal(typeof merged, "object");
  for (const key of Object.keys(merged)) {
    assert.deepEqual(merged[key], [], "kolekce " + key + " je prazdne pole");
  }
  assert.ok(Object.keys(merged).length > 5, "workspace ma vsechny kolekce, ne jen par");
  const merged2 = reconcileWorkspace(undefined, undefined);
  assert.deepEqual(Object.keys(merged2).sort(), Object.keys(merged).sort());
});

test("reconcileWorkspace: hluboka data radku preziji a vstupy se nemutuji", () => {
  /* FX payloady, checklisty a sessions ziji v row.data/objektech. Reconcile
     je posledni brana pred hydrataci store - hluboka data nesmi zplostit
     ani se ztratit, vstupni struktury se nemutuji (React dify). */
  const localCache = {
    jobs: [{
      id: "j-1", nazev: "Hluboky", zmeneno: "2026-03-01T10:00:00Z",
      checklist: [{ id: "ch-1", text: "Krok", done: false }],
      data: { sessions: [{ start: "2026-03-01T09:00:00Z", minutes: 45 }] },
    }],
    invoices: [{
      id: "inv-1", castka: 100, zmeneno: "2026-03-01T10:00:00Z",
      data: { mena: "EUR", kurzProDatum: "2026-03-01", kurzCzk: 25.2 },
    }],
  };
  const snapshot = JSON.parse(JSON.stringify(localCache));
  const merged = reconcileWorkspace(localCache, null);
  assert.deepEqual(localCache, snapshot, "vstup zustava beze zmeny");
  assert.deepEqual(merged.jobs[0].checklist, snapshot.jobs[0].checklist, "checklist prezije");
  assert.deepEqual(merged.jobs[0].data.sessions, snapshot.jobs[0].data.sessions, "sessions v data preziji");
  assert.equal(merged.invoices[0].data.kurzProDatum, "2026-03-01", "zamceny FX kurz prezije");
});

test("reconcileWorkspace: prijme zaznam z IDB i bez data obalky (raw object)", () => {
  /* Defenzivni cteni: starsi zaznamy nebo prime test zapisy nemusi mit
     obalku { updatedAt, data } - reconcile ma zachovat radky v obou tvarech,
     ne je zahodit jako prazdne IDB. */
  const bare = {
    jobs: [{ id: "j-bare", nazev: "Bez obalky", zmeneno: "2026-03-01T10:00:00Z" }],
  };
  const mergedBare = reconcileWorkspace(null, bare);
  assert.equal(mergedBare.jobs.length, 1);
  assert.equal(mergedBare.jobs[0].id, "j-bare");

  const enveloped = {
    updatedAt: "2026-03-01T10:00:00Z",
    data: { jobs: [{ id: "j-env", nazev: "V obalce", zmeneno: "2026-03-01T10:00:00Z" }] },
  };
  const mergedEnv = reconcileWorkspace(null, enveloped);
  assert.equal(mergedEnv.jobs.length, 1);
  assert.equal(mergedEnv.jobs[0].id, "j-env");
});

test("reconcileWorkspace: nove kolekce (assets) se nezahazuji pri merge lokal+idb", () => {
  /* Regrese 2026-12: hardcoded WORKSPACE_COLLECTIONS bez assets znamenal,
     ze reconcile pri kazdem startu vymazal uzivateluv majetek - data-loss
     bug celeho modulu Assets. Test pini, ze kazda kolekce prezije merge. */
  const asset = { id: "a1", nazev: "MacBook", cena: 65000, porizeno: "2025-01-01", let: 3, zmeneno: "2026-01-01T00:00:00Z" };
  const local = { assets: [asset] };
  const idbRecord = { data: { assets: [] } };
  const merged = reconcileWorkspace(local, idbRecord);
  assert.ok(Array.isArray(merged.assets), "assets klice v merge vysledku");
  assert.equal(merged.assets.length, 1, "asset prezil merge");
  assert.equal(merged.assets[0].nazev, "MacBook");
  /* a obracene - asset v IDB bez lokalniho zaznamu taky prezije */
  const merged2 = reconcileWorkspace({ assets: [] }, { data: { assets: [asset] } });
  assert.equal(merged2.assets.length, 1, "asset z IDB prezije");
});
