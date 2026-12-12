/* Invariant kolekcnich registru (2026-12): nova kolekce se musi registrovat
   na vsech techto mistech zaroven, jinak tise umira - assets v idb reconcile
   dokazal, ze bez pojistky se to stane. Test pini konzistenci napric vrstvami:
   - store EMPTY (znama kolekce pro store operace)
   - sync SYNC_TABLES/SYNC_ORDER (cloud sync mapping)
   - idb WORKSPACE_COLLECTIONS (IndexedDB reconcile - data-loss pri vynechani)
   - backup KOLEKCE_ZALOHY (obnova ze zalohy)
   Derivate registry (nabidky views, search grupy, settings pocitadla) jsou
   additive-only a test je nepini - jejich vynechani nikdy nezpusobi ztratu dat. */
import test from "node:test";
import assert from "node:assert/strict";
import { COLLECTION_KEYS, KOLEKCE_ZALOHY } from "./records.js";
import { SYNC_TABLES, SYNC_ORDER } from "./supabaseSync.js";
import { WORKSPACE_COLLECTIONS } from "./idb.js";

function sorted(list) {
  return [...list].sort();
}

test("invariant: store, sync, idb a backup registruji stejnou mnozinu kolekci", () => {
  const storeKeys = sorted(COLLECTION_KEYS);
  const syncTables = sorted(Object.keys(SYNC_TABLES));
  const syncOrder = sorted(SYNC_ORDER);
  const idbKeys = sorted(WORKSPACE_COLLECTIONS);
  const backupKeys = sorted(KOLEKCE_ZALOHY);

  assert.deepEqual(syncTables, storeKeys, "SYNC_TABLES chybi kolekce ze store (nebo navic): nova kolekce se nesyncuje");
  assert.deepEqual(syncOrder, storeKeys, "SYNC_ORDER chybi kolekce ze store - push/pull ji nikdy neprenese");
  assert.deepEqual(idbKeys, storeKeys, "WORKSPACE_COLLECTIONS chybi kolekce ze store - reconcile je pri startu ZAHOZI (data-loss)");
  assert.deepEqual(backupKeys, storeKeys, "KOLEKCE_ZALOHY chybi kolekce ze store - zaloha/obnova ji zahodi");
});

test("invariant: SYNC_ORDER obsahuje kazdy klic prave jednou", () => {
  assert.equal(new Set(SYNC_ORDER).size, SYNC_ORDER.length, "duplicitni kolekce v SYNC_ORDER");
});
