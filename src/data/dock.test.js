/* D105 - testy pro konfiguraci spodniho mobilniho doku. */
import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_DOCK,
  DOCK_EVENT,
  DOCK_KEY,
  DOCK_SCREENS,
  getDockScreenMeta,
  isDefaultDock,
  normalizeDock,
  readDock,
  resetDock,
  setDockSlot,
  writeDock,
} from "./dock.js";

function makeMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => {
      map.set(key, String(value));
    },
  };
}

test("DEFAULT_DOCK and DOCK_SCREENS expose valid defaults", () => {
  assert.deepEqual(DEFAULT_DOCK, ["dashboard", "jobs", "cash", "markets"]);
  assert.ok(DOCK_SCREENS.length >= 10);
  for (const key of DEFAULT_DOCK) {
    assert.ok(getDockScreenMeta(key));
  }
});

test("normalizeDock deduplicates, drops invalid keys, and pads to 4", () => {
  assert.deepEqual(normalizeDock(null), ["dashboard", "jobs", "cash", "markets"]);
  assert.deepEqual(normalizeDock(["tasks", "tasks", "unknown"]), [
    "tasks",
    "dashboard",
    "jobs",
    "cash",
  ]);
  assert.deepEqual(
    normalizeDock(["clients", "insights", "portfolio", "settings", "markets"]),
    ["clients", "insights", "portfolio", "settings"]
  );
});

test("pripnuti drive nedostupnych obrazovek prezije nacteni i prohozeni", () => {
  const storage = makeMemoryStorage();
  const keys = ["collections", "tax", "documents", "expenses"];
  writeDock(keys, storage);
  assert.deepEqual(readDock(storage), keys);
  assert.deepEqual(setDockSlot(readDock(storage), 1, "expenses"), ["collections", "expenses", "documents", "tax"]);
});

test("readDock and writeDock persist to papayai-dock-v1 and emit papayai-dock-change", () => {
  const storage = makeMemoryStorage();
  const events = [];
  const target = {
    dispatchEvent: (ev) => events.push(ev),
  };

  assert.deepEqual(readDock(storage), [...DEFAULT_DOCK]);

  const saved = writeDock(["tasks", "clients", "insights", "settings"], storage, target);
  assert.deepEqual(saved, ["tasks", "clients", "insights", "settings"]);
  assert.equal(
    storage.getItem(DOCK_KEY),
    JSON.stringify(["tasks", "clients", "insights", "settings"])
  );
  assert.deepEqual(readDock(storage), ["tasks", "clients", "insights", "settings"]);
  assert.equal(events.length, 1);
  assert.equal(events[0].type, DOCK_EVENT);

  const reset = resetDock(storage, target);
  assert.deepEqual(reset, [...DEFAULT_DOCK]);
  assert.equal(isDefaultDock(reset), true);
  assert.equal(events.length, 2);
});

test("readDock safely handles corrupted JSON in storage", () => {
  const storage = makeMemoryStorage({ [DOCK_KEY]: "{bad json" });
  assert.deepEqual(readDock(storage), [...DEFAULT_DOCK]);
});

test("setDockSlot replaces a slot or swaps when screen is already pinned", () => {
  const base = ["dashboard", "jobs", "cash", "markets"];
  assert.deepEqual(setDockSlot(base, 1, "tasks"), [
    "dashboard",
    "tasks",
    "cash",
    "markets",
  ]);
  assert.deepEqual(setDockSlot(base, 0, "markets"), [
    "markets",
    "jobs",
    "cash",
    "dashboard",
  ]);
  assert.deepEqual(setDockSlot(base, 9, "tasks"), base);
  assert.deepEqual(setDockSlot(base, 0, "invalid"), base);
  assert.equal(isDefaultDock(["dashboard", "tasks", "cash", "markets"]), false);
});
