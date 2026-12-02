/* Vlna 16 - testy idle detection pro focus timer. Jen node:test a
   node:assert, zadne zavislosti.
   Spusteni: node --test src/data/timerIdle.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { idleStatus } from "./timerIdle.js";

const MIN = 60 * 1000;

test("pod prahem je uzivatel aktivni", () => {
  const now = 1_000_000_000;
  const s = idleStatus(now - 5 * MIN, now, 10);
  assert.equal(s.idle, false);
  assert.equal(s.idleMinutes, 5);
  assert.equal(s.thresholdExceeded, false);
});

test("nad prahem je uzivatel idle", () => {
  const now = 1_000_000_000;
  const s = idleStatus(now - 12 * MIN, now, 10);
  assert.equal(s.idle, true);
  assert.equal(s.idleMinutes, 12);
  assert.equal(s.thresholdExceeded, true);
});

test("presne na prahu je idle hranice prekrocena", () => {
  const now = 1_000_000_000;
  const s = idleStatus(now - 10 * MIN, now, 10);
  assert.equal(s.idle, true);
  assert.equal(s.idleMinutes, 10);
  assert.equal(s.thresholdExceeded, true);
});
