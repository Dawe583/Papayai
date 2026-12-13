/* D106 - testy Offline Document & Receipt Vault, CRM timeline trideni a Smart Notes.
   Jen node:test a node:assert/strict, zadne externi zavislosti, pouze ASCII. */
import test from "node:test";
import assert from "node:assert/strict";
import {
  ALLOWED_MIME_TYPES,
  MAX_ATTACHMENT_BYTES,
  VAULT_DB_NAME,
  VAULT_INDEX_ENTITY,
  VAULT_STORE,
  cleanupOrphanAttachments,
  clearVaultAttachments,
  deleteAttachment,
  exportVaultAttachments,
  formatFileSize,
  getAttachment,
  importVaultAttachments,
  isPreviewableMime,
  listAllAttachments,
  listAttachments,
  makeEntityKey,
  normalizeMimeType,
  saveAttachment,
  validateAttachment,
} from "./vault.js";
import {
  ACTIVITY_TYPES,
  activityFields,
  clientActivityTimeline,
  isNotePinned,
  noteToDeadlinePayload,
  sortAndFilterNotes,
  toggleNotePinPatch,
} from "./records.js";

/* Pametove IndexedDB s podporou keyPath a indexu entityKey pro testy v Node. */
function createFakeVaultIDB() {
  const databases = new Map();

  return {
    databases,
    open(name, version) {
      const req = {
        result: null,
        transaction: null,
        onupgradeneeded: null,
        onsuccess: null,
        onerror: null,
        onblocked: null,
      };
      queueMicrotask(() => {
        let entry = databases.get(name);
        const isNew = !entry || entry.version < version;
        if (!entry) {
          entry = { version, stores: new Map(), indexes: new Map(), closed: false };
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
          createObjectStore(storeName, opts = {}) {
            if (!entry.stores.has(storeName)) {
              entry.stores.set(storeName, {
                keyPath: opts.keyPath || null,
                rows: new Map(),
              });
              entry.indexes.set(storeName, new Set());
            }
            return {
              indexNames: {
                contains(idxName) {
                  return entry.indexes.get(storeName).has(idxName);
                },
              },
              createIndex(idxName) {
                entry.indexes.get(storeName).add(idxName);
                return {};
              },
            };
          },
          transaction(storeName) {
            if (!entry.stores.has(storeName)) {
              throw new Error("Missing object store: " + storeName);
            }
            const storeDef = entry.stores.get(storeName);
            const tx = {
              oncomplete: null,
              onabort: null,
              onerror: null,
              objectStore() {
                return {
                  put(val) {
                    const key = storeDef.keyPath ? val[storeDef.keyPath] : val.id;
                    const r = { result: key, onsuccess: null, onerror: null };
                    queueMicrotask(() => {
                      storeDef.rows.set(key, structuredClone(val));
                      if (r.onsuccess) r.onsuccess();
                      if (tx.oncomplete) tx.oncomplete();
                    });
                    return r;
                  },
                  get(key) {
                    const r = { result: undefined, onsuccess: null, onerror: null };
                    queueMicrotask(() => {
                      r.result = storeDef.rows.has(key)
                        ? structuredClone(storeDef.rows.get(key))
                        : undefined;
                      if (r.onsuccess) r.onsuccess();
                      if (tx.oncomplete) tx.oncomplete();
                    });
                    return r;
                  },
                  getAll() {
                    const r = { result: [], onsuccess: null, onerror: null };
                    queueMicrotask(() => {
                      r.result = Array.from(storeDef.rows.values()).map((v) => structuredClone(v));
                      if (r.onsuccess) r.onsuccess();
                      if (tx.oncomplete) tx.oncomplete();
                    });
                    return r;
                  },
                  delete(key) {
                    const r = { result: undefined, onsuccess: null, onerror: null };
                    queueMicrotask(() => {
                      storeDef.rows.delete(key);
                      if (r.onsuccess) r.onsuccess();
                      if (tx.oncomplete) tx.oncomplete();
                    });
                    return r;
                  },
                  index(idxName) {
                    if (!entry.indexes.get(storeName).has(idxName)) {
                      throw new Error("Missing index: " + idxName);
                    }
                    return {
                      getAll(key) {
                        const r = { result: [], onsuccess: null, onerror: null };
                        queueMicrotask(() => {
                          r.result = Array.from(storeDef.rows.values())
                            .filter((row) => row && row[idxName] === key)
                            .map((v) => structuredClone(v));
                          if (r.onsuccess) r.onsuccess();
                          if (tx.oncomplete) tx.oncomplete();
                        });
                        return r;
                      },
                    };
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

test("vault validation: accepts allowed MIME types up to 8 MB and rejects oversized or unsafe types", () => {
  assert.equal(MAX_ATTACHMENT_BYTES, 8 * 1024 * 1024);
  assert.deepEqual(ALLOWED_MIME_TYPES, [
    "application/pdf",
    "image/png",
    "image/jpeg",
    "image/webp",
    "text/plain",
    "text/csv",
    "application/json",
  ]);

  const okPdf = validateAttachment({ name: "invoice.pdf", type: "application/pdf", size: 1024 });
  assert.equal(okPdf.ok, true);
  assert.equal(okPdf.mime, "application/pdf");

  const okCsvNoMime = validateAttachment({ name: "export.csv", type: "", size: 500 });
  assert.equal(okCsvNoMime.ok, true);
  assert.equal(okCsvNoMime.mime, "text/csv");

  const okCharset = validateAttachment({
    name: "notes.txt",
    type: "text/plain;charset=utf-8",
    size: 42,
  });
  assert.equal(okCharset.ok, true);
  assert.equal(okCharset.mime, "text/plain");

  const tooBig = validateAttachment({
    name: "huge.pdf",
    type: "application/pdf",
    size: MAX_ATTACHMENT_BYTES + 1,
  });
  assert.equal(tooBig.ok, false);
  assert.match(tooBig.error, /8 MB/);

  const exactLimit = validateAttachment({
    name: "limit.png",
    type: "image/png",
    size: MAX_ATTACHMENT_BYTES,
  });
  assert.equal(exactLimit.ok, true);

  const badType = validateAttachment({
    name: "payload.exe",
    type: "application/x-msdownload",
    size: 512,
  });
  assert.equal(badType.ok, false);
  assert.match(badType.error, /Unsupported file type/);

  const badSvg = validateAttachment({
    name: "icon.svg",
    type: "image/svg+xml",
    size: 200,
  });
  assert.equal(badSvg.ok, false);

  assert.equal(validateAttachment(null).ok, false);
  assert.equal(normalizeMimeType({ name: "photo.jpg", type: "image/jpg" }), "image/jpeg");
  assert.equal(isPreviewableMime("application/pdf"), true);
  assert.equal(isPreviewableMime("image/webp"), true);
  assert.equal(isPreviewableMime("text/csv"), false);
});

test("formatFileSize and makeEntityKey: deterministic human sizes and entity keys", () => {
  assert.equal(formatFileSize(0), "0 B");
  assert.equal(formatFileSize(-10), "0 B");
  assert.equal(formatFileSize(NaN), "0 B");
  assert.equal(formatFileSize(512), "512 B");
  assert.equal(formatFileSize(1024), "1 KB");
  assert.equal(formatFileSize(1536), "1.5 KB");
  assert.equal(formatFileSize(2 * 1024 * 1024), "2 MB");
  assert.equal(formatFileSize(5.25 * 1024 * 1024), "5.3 MB");

  assert.equal(makeEntityKey("JOB", "abc-1"), "job:abc-1");
  assert.equal(makeEntityKey("client", "c-9"), "client:c-9");
  assert.equal(makeEntityKey("", "c-9"), "");
  assert.equal(makeEntityKey("job", ""), "");
});

test("vault CRUD over mock IndexedDB (papayai-blobs-v1 / attachments / entityKey)", async () => {
  const fakeIdb = createFakeVaultIDB();
  const blobPdf = new Blob(["%PDF-1.4 receipt"], { type: "application/pdf" });
  const filePdf = {
    name: "receipt-01.pdf",
    type: "application/pdf",
    size: blobPdf.size,
    slice: (...args) => blobPdf.slice(...args),
  };

  const saved1 = await saveAttachment(
    { entityType: "job", entityId: "j-1", file: blobPdf, name: "receipt-01.pdf" },
    { idbFactory: fakeIdb, now: new Date("2026-11-20T10:00:00.000Z") }
  );
  assert.equal(saved1.ok, true);
  assert.equal(saved1.item.entityKey, "job:j-1");
  assert.equal(fakeIdb.databases.has(VAULT_DB_NAME), true);
  assert.equal(
    fakeIdb.databases.get(VAULT_DB_NAME).indexes.get(VAULT_STORE).has(VAULT_INDEX_ENTITY),
    true
  );

  const blobImg = new Blob(["png-bytes"], { type: "image/png" });
  const saved2 = await saveAttachment(
    { entityType: "job", entityId: "j-1", file: blobImg, name: "wireframe.png" },
    { idbFactory: fakeIdb, now: new Date("2026-11-20T12:00:00.000Z") }
  );
  assert.equal(saved2.ok, true);

  await saveAttachment(
    { entityType: "client", entityId: "c-1", file: blobImg, name: "logo.png" },
    { idbFactory: fakeIdb, now: new Date("2026-11-20T13:00:00.000Z") }
  );

  const jobList = await listAttachments("job", "j-1", { idbFactory: fakeIdb });
  assert.equal(jobList.length, 2);
  assert.equal(jobList[0].name, "wireframe.png");
  assert.equal(jobList[1].name, "receipt-01.pdf");

  const loaded = await getAttachment(saved1.item.id, { idbFactory: fakeIdb });
  assert.ok(loaded);
  assert.equal(loaded.mime, "application/pdf");

  const deleted = await deleteAttachment(saved1.item.id, { idbFactory: fakeIdb });
  assert.equal(deleted, true);
  const afterDelete = await listAttachments("job", "j-1", { idbFactory: fakeIdb });
  assert.equal(afterDelete.length, 1);
  assert.equal(afterDelete[0].id, saved2.item.id);
  assert.equal(filePdf.name, "receipt-01.pdf");
});

/* B7: uctenky u plateb - entityType "payment" je v generickem vaultu
   bez whitelistu, test kryje roundtrip save/list pro klic "payment:<id>". */
test("vault roundtrip for payment receipts (entityType payment)", async () => {
  const fakeIdb = createFakeVaultIDB();
  const blobPdf = new Blob(["%PDF-1.4 expense receipt"], { type: "application/pdf" });

  assert.equal(makeEntityKey("Payment", "p-42"), "payment:p-42");

  const saved = await saveAttachment(
    { entityType: "payment", entityId: "p-42", file: blobPdf, name: "receipt.pdf" },
    { idbFactory: fakeIdb, now: new Date("2026-11-29T10:00:00.000Z") }
  );
  assert.equal(saved.ok, true);
  assert.equal(saved.item.entityKey, "payment:p-42");
  assert.equal(saved.item.entityType, "payment");

  /* Izolace: jina entita se stejnym id nesmi uctenku videt. */
  await saveAttachment(
    { entityType: "job", entityId: "p-42", file: blobPdf, name: "job-file.pdf" },
    { idbFactory: fakeIdb, now: new Date("2026-11-29T11:00:00.000Z") }
  );

  const list = await listAttachments("payment", "p-42", { idbFactory: fakeIdb });
  assert.equal(list.length, 1);
  assert.equal(list[0].name, "receipt.pdf");

  const deleted = await deleteAttachment(saved.item.id, { idbFactory: fakeIdb });
  assert.equal(deleted, true);
  assert.equal((await listAttachments("payment", "p-42", { idbFactory: fakeIdb })).length, 0);
});

test("vault isolates attachments by account and leaves unscoped legacy blobs untouched", async () => {
  const fakeIdb = createFakeVaultIDB();
  const entityType = "job";
  const entityId = "shared-record";
  const blob = new Blob(["attachment"], { type: "text/plain" });
  const legacy = await saveAttachment(
    { entityType, entityId, file: blob, name: "legacy.txt" },
    { idbFactory: fakeIdb }
  );
  const rows = fakeIdb.databases.get(VAULT_DB_NAME).stores.get(VAULT_STORE).rows;
  const legacyRow = rows.get(legacy.item.id);
  delete legacyRow.accountScope;
  rows.set(legacy.item.id, legacyRow);

  const a = await saveAttachment(
    { entityType, entityId, file: blob, name: "a.txt" },
    { idbFactory: fakeIdb, userId: "user-a" }
  );
  const b = await saveAttachment(
    { entityType, entityId, file: blob, name: "b.txt" },
    { idbFactory: fakeIdb, userId: "user-b" }
  );

  assert.deepEqual((await listAttachments(entityType, entityId, { idbFactory: fakeIdb, userId: "user-a" })).map(row => row.name), ["a.txt"]);
  assert.deepEqual((await listAttachments(entityType, entityId, { idbFactory: fakeIdb, userId: "user-b" })).map(row => row.name), ["b.txt"]);
  assert.deepEqual(await listAttachments(entityType, entityId, { idbFactory: fakeIdb }), []);
  assert.equal(await getAttachment(a.item.id, { idbFactory: fakeIdb, userId: "user-b" }), null);
  assert.equal(await deleteAttachment(a.item.id, { idbFactory: fakeIdb, userId: "user-b" }), false);
  assert.equal((await getAttachment(a.item.id, { idbFactory: fakeIdb, userId: "user-a" })).name, "a.txt");
  assert.equal(await getAttachment(legacy.item.id, { idbFactory: fakeIdb, userId: "user-a" }), null);
  assert.equal(rows.has(legacy.item.id), true);
  assert.equal(await deleteAttachment(a.item.id, { idbFactory: fakeIdb, userId: "user-a" }), true);
  assert.deepEqual((await listAttachments(entityType, entityId, { idbFactory: fakeIdb, userId: "user-a" })).map(row => row.name), []);
  assert.deepEqual((await listAttachments(entityType, entityId, { idbFactory: fakeIdb, userId: "user-b" })).map(row => row.name), ["b.txt"]);

  const memoryStore = new Map([[
    "att-old",
    { id: "att-old", entityKey: "job:shared-record", name: "old-memory.txt", createdAt: "2026-01-01T00:00:00.000Z" },
  ]]);
  await saveAttachment({ entityType, entityId, file: blob, name: "memory-a.txt" }, { idbFactory: null, memoryStore, userId: "user-a" });
  await saveAttachment({ entityType, entityId, file: blob, name: "memory-b.txt" }, { idbFactory: null, memoryStore, userId: "user-b" });
  assert.deepEqual((await listAttachments(entityType, entityId, { idbFactory: null, memoryStore, userId: "user-a" })).map(row => row.name), ["memory-a.txt"]);
  assert.deepEqual((await listAttachments(entityType, entityId, { idbFactory: null, memoryStore, userId: "user-b" })).map(row => row.name), ["memory-b.txt"]);
  assert.equal(await getAttachment("att-old", { idbFactory: null, memoryStore, userId: "user-a" }), null);
  assert.equal(await deleteAttachment("att-old", { idbFactory: null, memoryStore, userId: "user-a" }), false);
  assert.equal(memoryStore.has("att-old"), true);
  const memoryA = (await listAttachments(entityType, entityId, { idbFactory: null, memoryStore, userId: "user-a" }))[0];
  assert.equal(await deleteAttachment(memoryA.id, { idbFactory: null, memoryStore, userId: "user-a" }), true);
  assert.deepEqual((await listAttachments(entityType, entityId, { idbFactory: null, memoryStore, userId: "user-a" })).map(row => row.name), []);
  assert.deepEqual((await listAttachments(entityType, entityId, { idbFactory: null, memoryStore, userId: "user-b" })).map(row => row.name), ["memory-b.txt"]);
});

test("vault CRUD falls back safely to in-memory Map when IndexedDB is missing or throws", async () => {
  const memoryStore = new Map();
  const throwingIdb = {
    open() {
      throw new Error("SecurityError");
    },
  };
  const blob = new Blob(["col1,col2\n1,2"], { type: "text/csv" });

  const saveRes = await saveAttachment(
    { entityType: "client", entityId: "c-42", file: blob, name: "ledger.csv" },
    { idbFactory: throwingIdb, memoryStore, now: new Date("2026-11-21T08:00:00.000Z") }
  );
  /* Memory fallback je docasne uloziste pro session, ale NE trvale - vysledek
     musi hlasit selhani permanentniho zapisu, jinak uzivatel veri, ze priloha
     existuje i po reloadu (issue #58). */
  assert.equal(saveRes.ok, false);
  assert.match(saveRes.error || "", /unavailable|permanently/i);
  assert.equal(memoryStore.size, 1);

  const list = await listAttachments("client", "c-42", { idbFactory: undefined, memoryStore });
  assert.equal(list.length, 1);
  assert.equal(list[0].name, "ledger.csv");

  const one = await getAttachment(saveRes.item.id, { idbFactory: null, memoryStore });
  assert.equal(one.id, saveRes.item.id);

  const badSave = await saveAttachment(
    {
      entityType: "client",
      entityId: "c-42",
      file: { name: "huge.pdf", type: "application/pdf", size: MAX_ATTACHMENT_BYTES + 10 },
    },
    { idbFactory: null, memoryStore }
  );
  assert.equal(badSave.ok, false);

  const removed = await deleteAttachment(saveRes.item.id, { idbFactory: null, memoryStore });
  assert.equal(removed, true);
  assert.equal(memoryStore.size, 0);
});

test("CRM timeline: activityFields validation and chronological sorting newest first", () => {
  assert.deepEqual(ACTIVITY_TYPES, ["Call", "Email", "Meeting", "Note"]);

  assert.equal(activityFields({ klient: "", typ: "Call", text: "Hi" }), null);
  assert.equal(activityFields({ klient: "c-1", typ: "Call", text: "   " }), null);

  const fields = activityFields(
    { klient: "c-1", typ: "Call", text: "Discussed Q4 retainer" },
    new Date("2026-11-20T14:05:00.000Z")
  );
  assert.equal(fields.klient, "c-1");
  assert.equal(fields.typ, "Call");
  assert.equal(fields.druh, "hovor");
  assert.equal(fields.text, "Discussed Q4 retainer");
  assert.equal(fields.data.typ, "Call");

  const rows = [
    {
      id: "a-old",
      klient: "c-1",
      typ: "Email",
      text: "Sent proposal",
      datum: "2026-11-18T09:00:00.000Z",
      smazano: false,
    },
    {
      id: "a-deleted",
      klient: "c-1",
      typ: "Call",
      text: "Deleted entry",
      datum: "2026-11-21T10:00:00.000Z",
      smazano: true,
    },
    {
      id: "a-other",
      klient: "c-2",
      typ: "Note",
      text: "Other client",
      datum: "2026-11-22T10:00:00.000Z",
      smazano: false,
    },
    {
      id: "a-new",
      klient: "c-1",
      druh: "schuzka",
      text: "Kickoff meeting",
      kdy: "2026-11-20",
      cas: "16:30",
      smazano: false,
    },
    {
      id: "a-mid",
      klient: "c-1",
      typ: "Note",
      text: "Midday note",
      kdy: "2026-11-20",
      cas: "09:15",
      smazano: false,
    },
  ];

  const timeline = clientActivityTimeline(rows, "c-1");
  assert.deepEqual(
    timeline.map((r) => r.id),
    ["a-new", "a-mid", "a-old"]
  );
});

test("Smart Notes: pinning puts pinned notes first, search filters text, and noteToDeadlinePayload converts to open task", () => {
  const n1 = {
    id: "n-1",
    text: "Call Acme about contract renewal",
    cas: "2026-11-20T10:00:00.000Z",
    smazano: false,
    data: {},
  };
  const n2 = {
    id: "n-2",
    text: "Buy studio monitor stand",
    cas: "2026-11-18T10:00:00.000Z",
    smazano: false,
    data: { pinned: true },
  };
  const n3 = {
    id: "n-3",
    text: "Prepare Q4 tax report",
    cas: "2026-11-21T10:00:00.000Z",
    smazano: false,
    data: {},
  };
  const nDel = {
    id: "n-4",
    text: "Deleted pinned note",
    cas: "2026-11-22T10:00:00.000Z",
    smazano: true,
    data: { pinned: true },
  };

  assert.equal(isNotePinned(n1), false);
  assert.equal(isNotePinned(n2), true);

  const pinPatch = toggleNotePinPatch(n1);
  assert.deepEqual(pinPatch, { data: { pinned: true } });
  const unpinPatch = toggleNotePinPatch(n2);
  assert.deepEqual(unpinPatch, { data: {} });

  const sorted = sortAndFilterNotes([n1, n2, n3, nDel], "");
  assert.deepEqual(
    sorted.map((n) => n.id),
    ["n-2", "n-3", "n-1"]
  );

  const filtered = sortAndFilterNotes([n1, n2, n3, nDel], "TAX");
  assert.deepEqual(
    filtered.map((n) => n.id),
    ["n-3"]
  );

  const deadlinePayload = noteToDeadlinePayload(n1);
  assert.deepEqual(deadlinePayload, {
    text: "Call Acme about contract renewal",
    priorita: null,
    deadline: null,
    hotovo: false,
    zakazka: null,
    klient: null,
    data: { fromNoteId: "n-1" },
  });
  assert.equal(noteToDeadlinePayload({ id: "n-empty", text: "   " }), null);
  assert.equal(noteToDeadlinePayload(null), null);
});

test("saveAttachment: selhany IDB write hlasi ok:false, ne tichy downgrade (issue #58)", async () => {
  const failingFactory = {
    open: () => {
      const req = {
        result: null,
        error: null,
        onsuccess: null,
        onerror: null,
        onupgradeneeded: null,
      };
      setTimeout(() => {
        req.error = new Error("quota");
        if (req.onerror) req.onerror();
      }, 0);
      return req;
    },
  };
  const memoryStore = new Map();
  const res = await saveAttachment(
    { entityType: "job", entityId: "j-1", file: new Blob(["x"], { type: "text/plain" }), name: "a.txt" },
    { idbFactory: failingFactory, memoryStore, userId: null }
  );
  assert.equal(res.ok, false, "trvale ulozeni selhalo - nesmi se tvdarit uspech");
  assert.match(res.error || "", /permanently|unavailable/i);
  assert.equal(res.storage, "memory");
});

test("saveAttachment: memory fallback zaloguje console.warn (neni tichy)", async () => {
  const failingFactory = {
    open: () => {
      const req = { result: null, error: null, onsuccess: null, onerror: null, onupgradeneeded: null };
      setTimeout(() => { if (req.onerror) req.onerror(); }, 0);
      return req;
    },
  };
  const originalWarn = console.warn;
  const warnings = [];
  console.warn = (...args) => { warnings.push(args.join(" ")); };
  try {
    const res = await saveAttachment(
      { entityType: "job", entityId: "j-2", file: new Blob(["x"], { type: "text/plain" }), name: "b.txt" },
      { idbFactory: failingFactory, memoryStore: new Map(), userId: null }
    );
    assert.equal(res.ok, false);
    assert.equal(warnings.length > 0, true, "fallback se zaloguje");
    assert.match(warnings.join("\n"), /vault|attachment/i);
  } finally {
    console.warn = originalWarn;
  }
});

test("listAllAttachments vrati vsechny prilohy napric entitami v scope", async () => {
  const fakeIdb = createFakeVaultIDB();
  const blob = new Blob(["x"], { type: "image/png" });
  await saveAttachment({ entityType: "job", entityId: "j-1", file: blob, name: "a.png" }, { idbFactory: fakeIdb });
  await saveAttachment({ entityType: "payment", entityId: "p-1", file: blob, name: "b.png" }, { idbFactory: fakeIdb });
  await saveAttachment({ entityType: "client", entityId: "c-1", file: blob, name: "c.png" }, { idbFactory: fakeIdb });
  const all = await listAllAttachments({ idbFactory: fakeIdb });
  assert.equal(all.length, 3);
  const keys = all.map((r) => r.entityKey).sort();
  assert.deepEqual(keys, ["client:c-1", "job:j-1", "payment:p-1"]);
});

test("cleanupOrphanAttachments maze jen prilohy bez zive entity", async () => {
  const fakeIdb = createFakeVaultIDB();
  const blob = new Blob(["x"], { type: "image/png" });
  const live = await saveAttachment({ entityType: "job", entityId: "j-live", file: blob, name: "live.png" }, { idbFactory: fakeIdb });
  const orphan1 = await saveAttachment({ entityType: "job", entityId: "j-dead", file: blob, name: "orphan1.png" }, { idbFactory: fakeIdb });
  const orphan2 = await saveAttachment({ entityType: "payment", entityId: "p-dead", file: blob, name: "orphan2.png" }, { idbFactory: fakeIdb });
  const orphan3 = await saveAttachment({ entityType: "client", entityId: "c-dead", file: blob, name: "orphan3.png" }, { idbFactory: fakeIdb });

  const data = {
    jobs: [{ id: "j-live", smazano: false }],
    payments: [],
    clients: [],
  };
  /* smazane entity se nepocitaji jako zive - jejich prilohy jsou taky orphans */
  const res = await cleanupOrphanAttachments(data, { idbFactory: fakeIdb });
  assert.equal(res.scanned, 4);
  assert.equal(res.removed, 3);
  assert.deepEqual(res.errors, []);

  const after = await listAllAttachments({ idbFactory: fakeIdb });
  assert.equal(after.length, 1);
  assert.equal(after[0].id, live.item.id);
});

test("cleanupOrphanAttachments: smazana (soft-deleted) entita drzi prilohy jako orphan", async () => {
  const fakeIdb = createFakeVaultIDB();
  const blob = new Blob(["x"], { type: "image/png" });
  await saveAttachment({ entityType: "job", entityId: "j-soft", file: blob, name: "soft.png" }, { idbFactory: fakeIdb });
  const data = { jobs: [{ id: "j-soft", smazano: true }], payments: [], clients: [] };
  const res = await cleanupOrphanAttachments(data, { idbFactory: fakeIdb });
  assert.equal(res.removed, 1);
});

test("cleanupOrphanAttachments: neznamy entityType se netyka - zustava zachovan", async () => {
  const fakeIdb = createFakeVaultIDB();
  const blob = new Blob(["x"], { type: "image/png" });
  await saveAttachment({ entityType: "invoice", entityId: "i-1", file: blob, name: "inv.png" }, { idbFactory: fakeIdb });
  const data = { jobs: [], payments: [], clients: [] };
  const res = await cleanupOrphanAttachments(data, { idbFactory: fakeIdb });
  assert.equal(res.removed, 0, "invoice entityType neni v cleanup mape - konzervativne zustava");
});

/* GAP #3: prilohy u proposals/contracts v Growth - entityType "proposal" a
   "contract" jsou v generickem vaultu bez whitelistu, kryti roundtripu a
   orphan cleanupu pro klice "proposal:<id>" a "contract:<id>". */
test("vault roundtrip for proposal and contract documents", async () => {
  const fakeIdb = createFakeVaultIDB();
  const blobPdf = new Blob(["%PDF-1.4 signed contract"], { type: "application/pdf" });

  assert.equal(makeEntityKey("Contract", "ct-7"), "contract:ct-7");
  assert.equal(makeEntityKey("Proposal", "pr-3"), "proposal:pr-3");

  const savedContract = await saveAttachment(
    { entityType: "contract", entityId: "ct-7", file: blobPdf, name: "signed-contract.pdf" },
    { idbFactory: fakeIdb, now: new Date("2026-12-09T10:00:00.000Z") }
  );
  assert.equal(savedContract.ok, true);
  assert.equal(savedContract.item.entityKey, "contract:ct-7");

  const savedProposal = await saveAttachment(
    { entityType: "proposal", entityId: "pr-3", file: blobPdf, name: "proposal-draft.pdf" },
    { idbFactory: fakeIdb, now: new Date("2026-12-09T11:00:00.000Z") }
  );
  assert.equal(savedProposal.ok, true);

  /* Izolace: priloha smlouvy nesmi byt videt u nabidky se stejnym id. */
  await saveAttachment(
    { entityType: "proposal", entityId: "ct-7", file: blobPdf, name: "other.pdf" },
    { idbFactory: fakeIdb, now: new Date("2026-12-09T12:00:00.000Z") }
  );

  const contractList = await listAttachments("contract", "ct-7", { idbFactory: fakeIdb });
  assert.equal(contractList.length, 1);
  assert.equal(contractList[0].name, "signed-contract.pdf");

  const proposalList = await listAttachments("proposal", "pr-3", { idbFactory: fakeIdb });
  assert.equal(proposalList.length, 1);
  assert.equal(proposalList[0].name, "proposal-draft.pdf");

  const deleted = await deleteAttachment(savedContract.item.id, { idbFactory: fakeIdb });
  assert.equal(deleted, true);
  assert.equal((await listAttachments("contract", "ct-7", { idbFactory: fakeIdb })).length, 0);
});

test("cleanupOrphanAttachments zna proposal/contract - maze osirele, zive necha", async () => {
  const fakeIdb = createFakeVaultIDB();
  const blob = new Blob(["x"], { type: "image/png" });
  const liveContract = await saveAttachment({ entityType: "contract", entityId: "ct-live", file: blob, name: "live.png" }, { idbFactory: fakeIdb });
  const liveProposal = await saveAttachment({ entityType: "proposal", entityId: "pr-live", file: blob, name: "live-p.png" }, { idbFactory: fakeIdb });
  await saveAttachment({ entityType: "contract", entityId: "ct-dead", file: blob, name: "orphan-c.png" }, { idbFactory: fakeIdb });
  await saveAttachment({ entityType: "proposal", entityId: "pr-dead", file: blob, name: "orphan-p.png" }, { idbFactory: fakeIdb });
  await saveAttachment({ entityType: "contract", entityId: "ct-soft", file: blob, name: "orphan-soft.png" }, { idbFactory: fakeIdb });

  const data = {
    jobs: [],
    payments: [],
    clients: [],
    contracts: [{ id: "ct-live", smazano: false }, { id: "ct-soft", smazano: true }],
    proposals: [{ id: "pr-live", smazano: false }],
  };
  const res = await cleanupOrphanAttachments(data, { idbFactory: fakeIdb });
  assert.equal(res.scanned, 5);
  assert.equal(res.removed, 3, "ct-dead, pr-dead i soft-smazany ct-soft jsou orphans");
  assert.deepEqual(res.errors, []);

  const after = await listAllAttachments({ idbFactory: fakeIdb });
  assert.equal(after.length, 2);
  const ids = after.map((r) => r.id).sort();
  assert.deepEqual(ids, [liveContract.item.id, liveProposal.item.id].sort());
});

/* --- backup export/import priloh (review misc medium) --- */

test("export/import vault priloh round-trip: blob prezije jako base64", async () => {
  const fakeIdb = createFakeVaultIDB();
  const obsah = "%PDF-1.4 uctenka zkusebni";
  const blob = new Blob([obsah], { type: "application/pdf" });
  const saved = await saveAttachment(
    { entityType: "job", entityId: "j-9", file: blob, name: "uctenka.pdf" },
    { idbFactory: fakeIdb, now: new Date("2026-11-29T10:00:00.000Z") }
  );
  assert.equal(saved.ok, true);

  const exported = await exportVaultAttachments({ idbFactory: fakeIdb });
  assert.equal(exported.errors.length, 0);
  assert.equal(exported.attachments.length, 1);
  const zaznam = exported.attachments[0];
  assert.equal(zaznam.name, "uctenka.pdf");
  assert.equal(zaznam.entityType, "job");
  assert.equal(zaznam.entityId, "j-9");
  assert.equal(typeof zaznam.dataBase64, "string");
  assert.equal(zaznam.blob, undefined, "serializovany zaznam nesmi nest zivy blob");

  /* Import do cerstve databaze simuluje obnovu na novem zarizeni. */
  const cilovaIdb = createFakeVaultIDB();
  const vysledek = await importVaultAttachments(exported.attachments, { idbFactory: cilovaIdb });
  assert.equal(vysledek.imported, 1);
  assert.equal(vysledek.errors.length, 0);

  const zpetne = await getAttachment(zaznam.id, { idbFactory: cilovaIdb });
  assert.ok(zpetne, "priloha po importu existuje");
  assert.equal(zpetne.name, "uctenka.pdf");
  assert.equal(zpetne.createdAt, zaznam.createdAt, "createdAt se zachova");
  const text = await zpetne.blob.text();
  assert.equal(text, obsah, "obsah blobu je identicky");
});

test("zaloha odlisuje nedostupnou databazi od prazdneho trezoru", async () => {
  const unavailable = { open() { throw new Error("blocked"); } };
  const result = await exportVaultAttachments({ idbFactory: unavailable, memoryStore: new Map() });
  assert.equal(result.errors.length, 1);
  const empty = await exportVaultAttachments({ idbFactory: createFakeVaultIDB(), memoryStore: new Map() });
  assert.deepEqual(empty.errors, []);
});

test("obnoveni stejneho id v jinem prostoru neprepise puvodni prilohu", async () => {
  const entry = { id: "doc", entityType: "job", entityId: "j", dataBase64: "QUJD" };
  for (const idbFactory of [createFakeVaultIDB(), null]) {
    const opts = { idbFactory, memoryStore: new Map(), userId: "first" };
    await importVaultAttachments([entry], opts);
    const changed = { ...entry, dataBase64: "REVG" };
    const other = await importVaultAttachments([changed], { ...opts, userId: "other" });
    assert.equal(other.imported, 0);
    assert.equal(other.errors.length, 1);
    assert.equal(await (await getAttachment(entry.id, opts)).blob.text(), "ABC");
    const same = await importVaultAttachments([changed], opts);
    assert.equal(same.imported, 1);
    assert.equal(await (await getAttachment(entry.id, opts)).blob.text(), "DEF");
  }
});

test("importVaultAttachments: vadne polozky se preskoci, validni projdou", async () => {
  const fakeIdb = createFakeVaultIDB();
  const vysledek = await importVaultAttachments(
    [
      { id: "att-ok", entityType: "job", entityId: "j-1", name: "a.pdf", mime: "application/pdf", size: 4, createdAt: "2026-11-29T10:00:00.000Z", dataBase64: "QUJD" },
      { id: "att-bezdat", entityType: "job", entityId: "j-1", name: "b.pdf" },
      null,
      "string-neni-zaznam",
    ],
    { idbFactory: fakeIdb }
  );
  assert.equal(vysledek.imported, 1);
  assert.equal(vysledek.skipped, 3);
});

test("importVaultAttachments: neexistujici vstup nepada", async () => {
  const vysledek = await importVaultAttachments(null, { idbFactory: createFakeVaultIDB() });
  assert.equal(vysledek.imported, 0);
});

test("clearVaultAttachments: smaze vsechny prilohy v account scope, cizi zachova", async () => {
  const fakeIdb = createFakeVaultIDB();
  /* Pozor: file musi byt realny Blob - structuredClone ve fake IDB nezklonuje
     hand-made wrappery s funkcemi (DataCloneError v microtasku = hang testu). */
  const blob = new Blob(["data"], { type: "application/pdf" });
  const savedGuest = await saveAttachment(
    { entityType: "job", entityId: "j-1", file: blob, name: "guest.pdf" },
    { idbFactory: fakeIdb }
  );
  assert.equal(savedGuest.ok, true);
  const rowsBefore = await listAllAttachments({ idbFactory: fakeIdb });
  assert.equal(rowsBefore.length >= 1, true, "priloha ulozena");
  const deleted = await clearVaultAttachments({ idbFactory: fakeIdb });
  assert.equal(deleted >= 1, true, "aspon jedna smazana");
  const rowsAfter = await listAllAttachments({ idbFactory: fakeIdb });
  assert.equal(rowsAfter.length, 0, "scope je prazdny po clear");
});

test("vault scoping: userId ridi scope, accountScope klic je mrtvy (regrese 2026-12)", async () => {
  /* Settings backup export/import posilal { accountScope: userId } - resolveOptions
     tento klic nikdy necetl, takze prilohy prihlasenych uzivatelu padaly do guest
     scope a backup je ztrazel. Test pini jediny spravny kanal: userId. */
  const fakeIdb = createFakeVaultIDB();
  const blob = new Blob(["x"], { type: "application/pdf" });
  const saved = await saveAttachment(
    { entityType: "job", entityId: "j-9", file: blob, name: "a.pdf" },
    { idbFactory: fakeIdb, userId: "user-abc" }
  );
  assert.equal(saved.ok, true);
  assert.equal(saved.item.accountScope, "user:user-abc", "userId produkuje user-scoped prilohu");
  /* cizi scope neviditelny: guest listing je prazdny */
  const guestRows = await listAllAttachments({ idbFactory: fakeIdb });
  assert.equal(guestRows.length, 0, "guest nevidi user prilohy");
  const userRows = await listAllAttachments({ idbFactory: fakeIdb, userId: "user-abc" });
  assert.equal(userRows.length, 1, "user scope vidi svou prilohu");
});
