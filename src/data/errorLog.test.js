import test from "node:test";
import assert from "node:assert/strict";
import { formatErrorReport, logBoundaryError, readErrorLog } from "./errorLog.js";

function memoryStorage() {
  const mem = {};
  return {
    getItem: (k) => (mem[k] ?? null),
    setItem: (k, v) => { mem[k] = v; },
    removeItem: (k) => { delete mem[k]; },
  };
}

test("errorLog: ring buffer drzi max 10 zaznamu a formatuje report", () => {
  const storage = memoryStorage();
  globalThis.localStorage = storage;
  for (let i = 0; i < 12; i++) {
    logBoundaryError(new Error("crash " + i), { boundary: "route" });
  }
  const entries = readErrorLog();
  assert.equal(entries.length, 10);
  assert.equal(entries[0].message, "crash 11", "nejnovejsi je prvni");
  const report = formatErrorReport();
  assert.ok(report.includes("crash 11"));
  assert.ok(report.includes("route"));
  delete globalThis.localStorage;
});

test("errorLog: poskozeny storage nehodi vyjimku", () => {
  globalThis.localStorage = {
    getItem: () => { throw new Error("denied"); },
    setItem: () => { throw new Error("denied"); },
  };
  logBoundaryError(new Error("x"), {});
  assert.deepEqual(readErrorLog(), []);
  delete globalThis.localStorage;
});
