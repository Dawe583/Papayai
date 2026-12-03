/* D110 C2 - test-first kontrakt li-core pomocnych funkci. Pure, zadne IO. */
import test from "node:test";
import assert from "node:assert/strict";
import { sameSecret, readBody, BODY_LIMIT_BYTES } from "./li-core.mjs";

function jsonRequest(body, headers = {}) {
  return new Request("https://fn.invalid", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

test("sameSecret: identicka tajemstvi jsou true", async () => {
  assert.equal(await sameSecret("scheduler-fixture", "scheduler-fixture"), true);
});

test("sameSecret: ruzna tajemstvi jsou false", async () => {
  assert.equal(await sameSecret("scheduler-fixture", "scheduler-other"), false);
  assert.equal(await sameSecret("abc", "abd"), false);
});

test("sameSecret: prazdne nebo chybejici je vzdy false", async () => {
  assert.equal(await sameSecret("", "x"), false);
  assert.equal(await sameSecret("x", ""), false);
  assert.equal(await sameSecret("", ""), false);
  assert.equal(await sameSecret(null, "x"), false);
  assert.equal(await sameSecret("x", undefined), false);
});

test("sameSecret: ruzna delka je false bez leak", async () => {
  assert.equal(await sameSecret("short", "short-but-longer"), false);
});

test("readBody: validni JSON objekt projde", async () => {
  const body = await readBody(jsonRequest({ action: "run" }));
  assert.deepEqual(body, { action: "run" });
});

test("readBody: prazdne body je prazdny objekt", async () => {
  const req = new Request("https://fn.invalid", { method: "POST" });
  assert.deepEqual(await readBody(req), {});
});

test("readBody: pole je zamitnuto jako json", async () => {
  await assert.rejects(() => readBody(jsonRequest("[1,2]")), /json/);
});

test("readBody: scalar a null jsou zamitnute", async () => {
  await assert.rejects(() => readBody(jsonRequest("null")), /json/);
  await assert.rejects(() => readBody(jsonRequest("42")), /json/);
  await assert.rejects(() => readBody(jsonRequest('"str"')), /json/);
});

test("readBody: neparsovatelne json je json chyba", async () => {
  await assert.rejects(() => readBody(jsonRequest("{broken")), /json|SyntaxError/);
});

test("readBody: content-length nad limitem je large", async () => {
  const big = "x".repeat(BODY_LIMIT_BYTES + 100);
  const req = new Request("https://fn.invalid", {
    method: "POST",
    headers: { "content-length": String(BODY_LIMIT_BYTES + 1) },
    body: big,
  });
  await assert.rejects(() => readBody(req), /large/);
});

test("readBody: stream nad limitem bez hlavicky je large", async () => {
  const payload = JSON.stringify({ pad: "x".repeat(BODY_LIMIT_BYTES) });
  await assert.rejects(() => readBody(jsonRequest(payload)), /large/);
});

test("readBody: body tesne pod limitem projde", async () => {
  const obj = { pad: "y".repeat(BODY_LIMIT_BYTES - 200) };
  const body = await readBody(jsonRequest(obj));
  assert.equal(typeof body.pad, "string");
});

test("readBody: unicode obsah prezije roundtrip", async () => {
  const body = await readBody(jsonRequest({ zprava: "Příliš žluťoučký kůň" }));
  assert.equal(body.zprava, "Příliš žluťoučký kůň");
});
