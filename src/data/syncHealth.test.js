/* Testy ciste sumarizace stavu synchronizace a outboxu (syncHealth.js). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { summarizeSyncHealth, formatLastSynced, collectionLabel } from "./syncHealth.js";

test("ok stav s prazdnym outboxem a casem posledniho syncu", () => {
  const ts = "2026-12-08T10:15:00.000Z";
  const res = summarizeSyncHealth(
    { syncing: false, pendingCount: 0, syncError: "", online: true, lastSyncedAt: ts },
    []
  );
  assert.equal(res.tone, "ok");
  assert.equal(res.headline, "All synced");
  assert.equal(res.pendingCount, 0);
  assert.equal(res.deadLetterCount, 0);
  assert.deepEqual(res.byCollection, []);
  assert.notEqual(res.lastSyncedLabel, "Never synced");
  assert.ok(res.detail.includes(res.lastSyncedLabel));
});

test("prazdny outbox bez lastSyncedAt vraci Never synced a cisty ok stav", () => {
  const res = summarizeSyncHealth(
    { syncing: false, pendingCount: 0, syncError: "", online: true, lastSyncedAt: null },
    null
  );
  assert.equal(res.tone, "ok");
  assert.equal(res.pendingCount, 0);
  assert.equal(res.deadLetterCount, 0);
  assert.deepEqual(res.byCollection, []);
  assert.equal(res.lastSyncedLabel, "Never synced");
  assert.equal(res.detail, "All changes synced.");
});

test("syncing stav kdyz bezi synchronizace s cekajicimi zmenami i bez nich", () => {
  const withPending = summarizeSyncHealth(
    { syncing: true, pendingCount: 2, syncError: "", online: true, lastSyncedAt: null },
    [
      { key: "jobs:1", collection: "jobs", id: "1", attempts: 0 },
      { key: "clients:2", collection: "clients", id: "2", attempts: 0 },
    ]
  );
  assert.equal(withPending.tone, "syncing");
  assert.equal(withPending.headline, "Syncing...");
  assert.equal(withPending.pendingCount, 2);
  assert.ok(withPending.detail.includes("2 pending changes"));

  const emptySync = summarizeSyncHealth(
    { syncing: true, pendingCount: 0, syncError: "", online: true, lastSyncedAt: null },
    []
  );
  assert.equal(emptySync.tone, "syncing");
  assert.equal(emptySync.pendingCount, 0);
  assert.ok(emptySync.detail.includes("Refreshing"));
});

test("pending stav s rozpadem podle kolekce serazenym podle poctu sestupne", () => {
  const entries = [
    { key: "invoices:1", collection: "invoices", id: "1", attempts: 0 },
    { key: "jobs:1", collection: "jobs", id: "1", attempts: 0 },
    { key: "jobs:2", collection: "jobs", id: "2", attempts: 1 },
    { key: "jobs:3", collection: "jobs", id: "3", attempts: 0 },
    { key: "clients:1", collection: "clients", id: "1", attempts: 0 },
    { key: "clients:2", collection: "clients", id: "2", attempts: 0 },
  ];
  const res = summarizeSyncHealth(
    { syncing: false, pendingCount: 6, syncError: "", online: true, lastSyncedAt: null },
    entries
  );
  assert.equal(res.tone, "pending");
  assert.equal(res.headline, "6 pending");
  assert.equal(res.pendingCount, 6);
  assert.equal(res.deadLetterCount, 0);
  assert.ok(res.detail.includes("waiting to sync"));
  assert.deepEqual(res.byCollection, [
    { collection: "jobs", label: "Jobs", count: 3, deadLetters: 0 },
    { collection: "clients", label: "Clients", count: 2, deadLetters: 0 },
    { collection: "invoices", label: "Invoices", count: 1, deadLetters: 0 },
  ]);
});

test("dead-letter polozky prepinaji stav do error i bez syncError a pocitaji se pres isDeadLetter", () => {
  const entries = [
    { key: "jobs:1", collection: "jobs", id: "1", attempts: 25 },
    { key: "jobs:2", collection: "jobs", id: "2", attempts: 2 },
    { key: "payments:9", collection: "payments", id: "9", attempts: 30 },
  ];
  const res = summarizeSyncHealth(
    { syncing: false, pendingCount: 3, syncError: "", online: true, lastSyncedAt: null },
    entries
  );
  assert.equal(res.tone, "error");
  assert.equal(res.pendingCount, 3);
  assert.equal(res.deadLetterCount, 2);
  assert.ok(res.headline.includes("2 failing"));
  assert.deepEqual(res.byCollection, [
    { collection: "jobs", label: "Jobs", count: 2, deadLetters: 1 },
    { collection: "payments", label: "Payments", count: 1, deadLetters: 1 },
  ]);
});

test("offline stav ma prednost pred pending i syncError a zachovava rozpad outboxu", () => {
  const entries = [
    { key: "notes:1", collection: "notes", id: "1", attempts: 0 },
  ];
  const res = summarizeSyncHealth(
    { syncing: false, pendingCount: 1, syncError: "Failed to fetch", online: false, lastSyncedAt: null },
    entries
  );
  assert.equal(res.tone, "offline");
  assert.equal(res.headline, "Offline");
  assert.equal(res.pendingCount, 1);
  assert.equal(res.byCollection.length, 1);
  assert.ok(res.detail.includes("No network connection"));
  assert.ok(res.detail.includes("1 change queued locally"));
});

test("sync error stav kdyz online a server vratil chybu", () => {
  const res = summarizeSyncHealth(
    { syncing: false, pendingCount: 0, syncError: "HTTP 500 server error", online: true, lastSyncedAt: null },
    []
  );
  assert.equal(res.tone, "error");
  assert.equal(res.headline, "Sync error");
  assert.equal(res.deadLetterCount, 0);
  assert.ok(res.detail.includes("HTTP 500 server error"));
});

test("fallback na sync.pendingCount kdyz chybi lokalni outbox (napr. bez store provideru)", () => {
  const res = summarizeSyncHealth(
    { syncing: false, pendingCount: 4, syncError: "", online: true, lastSyncedAt: null },
    []
  );
  assert.equal(res.tone, "pending");
  assert.equal(res.pendingCount, 4);
  assert.deepEqual(res.byCollection, []);
});

test("formatLastSynced a collectionLabel osetruji neplatne a nezname vstupy", () => {
  assert.equal(formatLastSynced(null), "Never synced");
  assert.equal(formatLastSynced("not-a-date"), "Never synced");
  assert.equal(collectionLabel("deadlines"), "Deadlines");
  assert.equal(collectionLabel("customItems"), "CustomItems");
  assert.equal(collectionLabel(""), "Other");
});

test("signed-out stav: neprihlaseny user dostane varovny ton misto zklamajiciho ok", () => {
  /* Regrese produkcni stav 2026-12-09: user bezel 2 tydny v guest rezimu,
     data jen v IndexedDB, a pilulka ukazovala zelene Synced. */
  const res = summarizeSyncHealth(
    { syncing: false, pendingCount: 0, syncError: "", online: true, lastSyncedAt: null, signedIn: false },
    []
  );
  assert.equal(res.tone, "signed-out");
  assert.equal(res.headline, "Not signed in");
  assert.ok(res.detail.includes("only on this device"));
});

test("signed-out ma prednost pred offline i pending stavy", () => {
  const offline = summarizeSyncHealth(
    { syncing: false, pendingCount: 0, syncError: "", online: false, lastSyncedAt: null, signedIn: false },
    []
  );
  assert.equal(offline.tone, "signed-out");

  const pending = summarizeSyncHealth(
    { syncing: false, pendingCount: 3, syncError: "", online: true, lastSyncedAt: null, signedIn: false },
    []
  );
  assert.equal(pending.tone, "signed-out");
  assert.ok(pending.detail.includes("3"));
});

test("signedIn null/undefined znamena nerozhodnuto - zadne varovani behem nacitani", () => {
  for (const flag of [null, undefined]) {
    const res = summarizeSyncHealth(
      { syncing: false, pendingCount: 0, syncError: "", online: true, lastSyncedAt: "2026-12-08T10:00:00.000Z", signedIn: flag },
      []
    );
    assert.equal(res.tone, "ok");
  }
});

test("signedIn true nemeni stavajici tony", () => {
  const res = summarizeSyncHealth(
    { syncing: false, pendingCount: 0, syncError: "", online: true, lastSyncedAt: "2026-12-08T10:00:00.000Z", signedIn: true },
    []
  );
  assert.equal(res.tone, "ok");
  const offline = summarizeSyncHealth(
    { syncing: false, pendingCount: 0, syncError: "", online: false, lastSyncedAt: null, signedIn: true },
    []
  );
  assert.equal(offline.tone, "offline");
});
