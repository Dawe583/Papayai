/* scrollLock - kontrakt pocitadloveho zamku. Bez kopie implementace v testu
   by zamceni pri prekryti overlayu zustalo neregulovane (review shell medium). */
import test from "node:test";
import assert from "node:assert/strict";
import { lockScroll } from "./scrollLock.js";

/* Minimalni document stub: lockScroll cte a zapisuje jen body.style.overflow. */
function withBody(fn) {
  const originalOverflows = [];
  const body = {
    style: {
      get overflow() {
        return originalOverflows.length ? originalOverflows[originalOverflows.length - 1] : "";
      },
      set overflow(v) {
        originalOverflows.push(v);
      },
    },
  };
  const saved = globalThis.document;
  globalThis.document = { body };
  try {
    return fn(body, originalOverflows);
  } finally {
    globalThis.document = saved;
  }
}

test("jeden zamek: overflow se nastavi a release vrati puvodni", () =>
  withBody((body) => {
    body.style.overflow = "auto";
    const release = lockScroll();
    assert.equal(document.body.style.overflow, "hidden");
    release();
    assert.equal(document.body.style.overflow, "auto");
  }));

test("prekryti dvou overlayu: odemkne az posledni release", () =>
  withBody(() => {
    const r1 = lockScroll();
    const r2 = lockScroll();
    assert.equal(document.body.style.overflow, "hidden");
    r1();
    /* Prvni zavreni nesmi odemknout - druhy overlay stale zije (puvodni
       bug: ulozil si 'hidden' jako puvodni a stranka zustala zamcena
       nebo se odemkla brzy). */
    assert.equal(document.body.style.overflow, "hidden");
    r2();
    assert.equal(document.body.style.overflow, "");
  }));

test("release je idempotentni - dvojite zavolani nerozbije pocitadlo", () =>
  withBody(() => {
    const r1 = lockScroll();
    const r2 = lockScroll();
    r1();
    r1();
    r1();
    assert.equal(document.body.style.overflow, "hidden");
    r2();
    assert.equal(document.body.style.overflow, "");
  }));

test("poradi release nezalezi - prostredni overlay muze skoncit prvni", () =>
  withBody(() => {
    const r1 = lockScroll();
    const r2 = lockScroll();
    const r3 = lockScroll();
    r2();
    assert.equal(document.body.style.overflow, "hidden");
    r1();
    assert.equal(document.body.style.overflow, "hidden");
    r3();
    assert.equal(document.body.style.overflow, "");
  }));

test("prazdny puvodni overflow se obnovi jako prazdny string", () =>
  withBody(() => {
    const release = lockScroll();
    release();
    assert.equal(document.body.style.overflow, "");
  }));
