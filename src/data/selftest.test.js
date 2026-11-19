/* D95 - spousti puvodni rucni sadu runSelfTests, kterou dosud nic nevolalo.
   Jen node:test a node:assert, zadne zavislosti.
   Spusteni: node --test src/data/selftest.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { runSelfTests } from "./selftest.js";

test("runSelfTests: no failed check", () => {
  const { results, failed } = runSelfTests();
  const spatne = results.filter((r) => r.passed !== true).map((r) => r.name);
  assert.deepEqual(spatne, [], "failed checks: " + spatne.join(", "));
  assert.equal(failed, 0);
});

test("runSelfTests: counts match the list of results", () => {
  const { results, passed, failed } = runSelfTests();
  assert.ok(results.length > 0);
  assert.equal(passed + failed, results.length);
  assert.equal(passed, results.length);
});
