/* backupMeta: staleness verdikty pro guest-mode backup safety. */
import test from "node:test";
import assert from "node:assert/strict";
import { backupStaleness, backupStalenessLabel, readLastBackupAt, writeLastBackupAt, BACKUP_STALE_DAYS } from "./backupMeta.js";

test("backupStaleness: prazdny workspace je no-data bez ohledu na historii", () => {
  assert.equal(backupStaleness(null, 0).state, "no-data");
  assert.equal(backupStaleness("2026-01-01T00:00:00.000Z", 0).state, "no-data");
});

test("backupStaleness: data bez zalohy je never - nejvetsi riziko", () => {
  assert.equal(backupStaleness(null, 5).state, "never");
  assert.equal(backupStaleness("vadny-string", 5).state, "never");
});

test("backupStaleness: cerstvi podle hranice BACKUP_STALE_DAYS", () => {
  const now = new Date("2026-12-09T12:00:00.000Z");
  const fresh = new Date(now.getTime() - 3 * 86400000).toISOString();
  assert.deepEqual(backupStaleness(fresh, 5, now), { state: "fresh", daysSince: 3 });
  const edge = new Date(now.getTime() - BACKUP_STALE_DAYS * 86400000).toISOString();
  assert.equal(backupStaleness(edge, 5, now).state, "fresh");
  const stale = new Date(now.getTime() - (BACKUP_STALE_DAYS + 1) * 86400000).toISOString();
  assert.equal(backupStaleness(stale, 5, now).state, "stale");
});

test("backupStalenessLabel: never je error s akcnim textem, fresh ok", () => {
  assert.equal(backupStalenessLabel({ state: "never", daysSince: null }).tone, "error");
  assert.match(backupStalenessLabel({ state: "never" }).text, /No backup/i);
  assert.equal(backupStalenessLabel({ state: "stale", daysSince: 14 }).tone, "warning");
  assert.match(backupStalenessLabel({ state: "stale", daysSince: 14 }).text, /14 days old/);
  assert.equal(backupStalenessLabel({ state: "fresh", daysSince: 0 }).tone, "ok");
  assert.equal(backupStalenessLabel({ state: "no-data" }).text, "");
});

test("read/write roundtrip pres localStorage mock", () => {
  const map = new Map();
  const original = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
  try {
    assert.equal(readLastBackupAt(), null);
    writeLastBackupAt(new Date("2026-12-09T10:00:00.000Z"));
    assert.equal(readLastBackupAt(), "2026-12-09T10:00:00.000Z");
    assert.equal(readLastBackupAt("a"), null);
    writeLastBackupAt(new Date("2026-12-10T11:00:00Z"), "a");
    assert.equal(readLastBackupAt("a"), "2026-12-10T11:00:00.000Z");
    assert.equal(readLastBackupAt("b"), null);
    assert.equal(readLastBackupAt(), "2026-12-09T10:00:00.000Z");
  } finally {
    if (original === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = original;
  }
});
