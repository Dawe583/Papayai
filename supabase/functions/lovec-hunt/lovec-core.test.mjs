/* OPS09 - kontrakt vypnute legacy cesty. Kdyby nekdo endpoint oživil
   nebo zmenil shape, stare klienty by ztichly bez diagnostickeho kodu. */
import test from "node:test";
import assert from "node:assert/strict";
import { legacyDisabledPayload, legacyDisabledResponse } from "./lovec-core.mjs";

test("legacyDisabledPayload: stabilni machine-readable shape", () => {
  assert.deepEqual(legacyDisabledPayload(), { disabled: true, code: "LEGACY_HUNT_DISABLED" });
});

test("legacyDisabledResponse: status 410 Gone", async () => {
  const res = legacyDisabledResponse();
  assert.equal(res.status, 410);
});

test("legacyDisabledResponse: content type je json s utf-8", () => {
  const res = legacyDisabledResponse();
  assert.match(res.headers.get("content-type"), /application\/json/);
  assert.match(res.headers.get("content-type"), /utf-8/);
});

test("legacyDisabledResponse: telo se parsuje na payload", async () => {
  const res = legacyDisabledResponse();
  const body = await res.json();
  assert.equal(body.disabled, true);
  assert.equal(body.code, "LEGACY_HUNT_DISABLED");
});
