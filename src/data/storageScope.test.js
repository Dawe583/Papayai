import test from "node:test";
import assert from "node:assert/strict";
import { accountStorageKey, scopedStorage } from "./storageScope.js";
import { readOutbox, writeOutbox } from "./supabaseSync.js";

function memoryStorage() {
  const values = new Map();
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
  };
}

test("accountStorageKey quarantines legacy keys and namespaces guest and account data", () => {
  assert.equal(accountStorageKey("papayai-cache-v2", null), "papayai-cache-v2::guest");
  assert.equal(accountStorageKey("papayai-cache-v2", "user-a"), "papayai-cache-v2::user:user-a");
  assert.notEqual(accountStorageKey("outbox", "user-a"), accountStorageKey("outbox", "user-b"));
});

test("scopedStorage hides ambiguous legacy data and isolates guest from accounts", () => {
  const storage = memoryStorage();
  storage.setItem("cache", "legacy-private");
  const guest = scopedStorage(storage, null);
  const userA = scopedStorage(storage, "user-a");
  const userB = scopedStorage(storage, "user-b");
  guest.setItem("cache", "guest");
  userA.setItem("cache", "A");
  assert.equal(guest.getItem("cache"), "guest");
  assert.equal(userA.getItem("cache"), "A");
  assert.equal(userB.getItem("cache"), null);
  assert.equal(storage.getItem("cache"), "legacy-private");
  userA.removeItem("cache");
  assert.equal(guest.getItem("cache"), "guest");
});

test("outbox stored in one account namespace is invisible to guest and other accounts", () => {
  const storage = memoryStorage();
  const guest = scopedStorage(storage, null);
  const userA = scopedStorage(storage, "user-a");
  const userB = scopedStorage(storage, "user-b");
  const legacyEntry = { collection: "notes", id: "legacy", op: "create", record: { id: "legacy" } };
  storage.setItem("papayai-outbox-v1", JSON.stringify([legacyEntry]));
  const entry = { collection: "notes", id: "a-1", op: "create", record: { id: "a-1" } };
  writeOutbox([entry], userA);
  assert.deepEqual(readOutbox(userA), [entry]);
  assert.deepEqual(readOutbox(guest), []);
  assert.deepEqual(readOutbox(userB), []);
  assert.deepEqual(readOutbox(guest), []);
  assert.deepEqual(JSON.parse(storage.getItem("papayai-outbox-v1")), [legacyEntry]);
});
