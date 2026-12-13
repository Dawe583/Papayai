import test from "node:test";
import assert from "node:assert/strict";
import { createKeyedCache, createResource } from "./marketCache.js";

/* Injektovane casovace: rucne spousteny interval, zadne skutecne casovani. */
function fakeTimers() {
  const cbs = new Map();
  let seq = 0;
  return {
    setIntervalFn(fn) {
      seq += 1;
      cbs.set(seq, fn);
      return seq;
    },
    clearIntervalFn(id) {
      cbs.delete(id);
    },
    tickAll() {
      for (const fn of [...cbs.values()]) fn();
    },
    active() {
      return cbs.size;
    },
  };
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

test("createResource: first subscriber starts polling, last unsubscribe stops it", async () => {
  const timers = fakeTimers();
  const res = createResource({
    fetcher: () => Promise.resolve(1),
    intervalMs: 60000,
    ...timers,
    isHidden: () => false,
  });
  assert.equal(timers.active(), 0);
  const off1 = res.subscribe(() => {});
  assert.equal(timers.active(), 1);
  const off2 = res.subscribe(() => {});
  assert.equal(timers.active(), 1);
  off1();
  assert.equal(timers.active(), 1);
  off2();
  assert.equal(timers.active(), 0);
});

test("odmitnuti po poslednim odhlaseni neobnovi interval", async () => {
  const timers = fakeTimers();
  const pending = deferred();
  const resource = createResource({ fetcher: () => pending.promise, ...timers });
  const off = resource.subscribe(() => {});
  const finished = resource.refresh();
  off();
  pending.reject(new Error("offline"));
  await finished;
  assert.equal(timers.active(), 0);
  const again = resource.subscribe(() => {});
  assert.equal(timers.active(), 1);
  again();
  await resource.refresh();
  assert.equal(timers.active(), 0);
});

test("synchronni chyba neblokuje dalsi obnoveni", async () => {
  let first = true;
  const resource = createResource({ intervalMs: 0, fetcher() {
    if (first) {
      first = false;
      throw new Error("offline");
    }
    return 42;
  } });
  await resource.refresh();
  assert.equal(resource.snapshot().error.message, "offline");
  await resource.refresh();
  assert.equal(resource.snapshot().data, 42);
});

test("createResource: one fetch serves all subscribers, no duplicate traffic", async () => {
  const timers = fakeTimers();
  let calls = 0;
  const res = createResource({
    fetcher: () => {
      calls += 1;
      return Promise.resolve("markets");
    },
    intervalMs: 60000,
    ...timers,
    isHidden: () => false,
  });
  res.subscribe(() => {});
  res.subscribe(() => {});
  res.subscribe(() => {});
  await res.snapshot();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(calls, 1);
  assert.equal(res.snapshot().data, "markets");
});

test("createResource: overlapping ticks never run - slow fetcher is not duplicated", async () => {
  const timers = fakeTimers();
  const gate = deferred();
  let calls = 0;
  const res = createResource({
    fetcher: () => {
      calls += 1;
      return gate.promise;
    },
    intervalMs: 60000,
    ...timers,
    isHidden: () => false,
  });
  res.subscribe(() => {});
  assert.equal(calls, 1);
  timers.tickAll();
  timers.tickAll();
  /* Refresh behem leticiho dotazu se pripoji na stejny slib - zadny novy fetch. */
  const inflightWait = res.refresh();
  assert.equal(calls, 1);
  assert.equal(typeof inflightWait.then, "function");
  gate.resolve("done");
  await gate.promise;
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(res.snapshot().data, "done");
});

test("createResource: hidden document skips the tick entirely", async () => {
  const timers = fakeTimers();
  let calls = 0;
  let hiddenNow = true;
  const res = createResource({
    fetcher: () => {
      calls += 1;
      return Promise.resolve(2);
    },
    intervalMs: 60000,
    ...timers,
    isHidden: () => hiddenNow,
  });
  res.subscribe(() => {});
  assert.equal(calls, 0);
  hiddenNow = false;
  timers.tickAll();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(calls, 1);
});
test("createResource: visible-again event runs an immediate tick while subscribed", async () => {
  /* Review low: skryty tab tick preskoci, takze po navratu byvaji data
     zastarala bez indikace. Zviditelneni tabu ma spustit okamzity refresh,
     ne cekat az na dalsi interval. */
  let hiddenNow = true;
  let visibilityHandler = null;
  let calls = 0;
  const res = createResource({
    fetcher: () => {
      calls += 1;
      return Promise.resolve(calls);
    },
    intervalMs: 60000,
    setIntervalFn: () => 1,
    clearIntervalFn: () => {},
    isHidden: () => hiddenNow,
    addVisibilityListener: (fn) => {
      visibilityHandler = fn;
      return () => {
        visibilityHandler = null;
      };
    },
  });
  const off = res.subscribe(() => {});
  assert.equal(calls, 0, "hidden tab nic nestahuje");
  hiddenNow = false;
  assert.equal(typeof visibilityHandler, "function", "listener je registrovan se subscription");
  visibilityHandler();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(calls, 1, "zviditelneni okamzite fetchnuje");
  assert.equal(res.snapshot().data, 1);
  visibilityHandler();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(calls, 2);
  off();
  assert.equal(visibilityHandler, null, "posledni unsubscribe odhlasi listener");
});

test("createResource: visible-again event is a no-op while still hidden", async () => {
  /* visibilitychange se muze vyvolat i pri prechodu mezi stavy pozadi;
     ve skrytem tabu se tick spoustet nesmi. */
  let hiddenNow = true;
  let visibilityHandler = null;
  let calls = 0;
  const res = createResource({
    fetcher: () => {
      calls += 1;
      return Promise.resolve(1);
    },
    intervalMs: 60000,
    setIntervalFn: () => 1,
    clearIntervalFn: () => {},
    isHidden: () => hiddenNow,
    addVisibilityListener: (fn) => {
      visibilityHandler = fn;
      return () => {};
    },
  });
  res.subscribe(() => {});
  visibilityHandler();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(calls, 0);
});

test("createResource: fetch failure lands in error, data stays untouched", async () => {
  const res = createResource({
    fetcher: () => Promise.reject(new Error("boom")),
    intervalMs: 60000,
    setIntervalFn: () => 1,
    clearIntervalFn: () => {},
    isHidden: () => false,
  });
  res.subscribe(() => {});
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(res.snapshot().error.message, "boom");
  assert.equal(res.snapshot().data, null);
  assert.equal(res.snapshot().loading, false);
});

test("createResource: listeners fire exactly on state change with fresh snapshot", async () => {
  const res = createResource({
    fetcher: () => Promise.resolve([1, 2]),
    intervalMs: 0,
    setIntervalFn: () => 1,
    clearIntervalFn: () => {},
    isHidden: () => false,
  });
  const seen = [];
  res.subscribe(() => seen.push(res.snapshot().data));
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(seen.length >= 1, true);
  assert.deepEqual(seen[seen.length - 1], [1, 2]);
});

test("createKeyedCache: one resource per key, never re-created", () => {
  let made = 0;
  const cache = createKeyedCache((key) => {
    made += 1;
    return { key, id: made };
  });
  const a1 = cache.get("bitcoin:7");
  const a2 = cache.get("bitcoin:7");
  const b = cache.get("ethereum:7");
  assert.equal(a1, a2);
  assert.notEqual(a1, b);
  assert.equal(made, 2);
  assert.equal(cache.size(), 2);
});

test("createKeyedCache: keys for different coins stay isolated", () => {
  const cache = createKeyedCache((key) => ({ key }));
  cache.get("bitcoin:7");
  cache.get("bitcoin:30");
  assert.equal(cache.get("bitcoin:7").key, "bitcoin:7");
  assert.equal(cache.get("bitcoin:30").key, "bitcoin:30");
  assert.equal(cache.size(), 2);
});

test("createResource: persistKey hydratuje posledni data z localStorage pri cold startu", async () => {
  const saved = globalThis.localStorage;
  const mem = new Map();
  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k),
  };
  try {
    mem.set("papayai-marketcache:test-hydrate", JSON.stringify({ data: [{ id: "btc" }], updatedAt: 12345 }));
    const res = createResource({
      fetcher: async () => [{ id: "eth" }],
      intervalMs: 0,
      persistKey: "test-hydrate",
    });
    /* Boot stav: data z localStorage jeste pred prvnim fetche. */
    assert.deepEqual(res.snapshot().data, [{ id: "btc" }]);
    assert.equal(res.snapshot().updatedAt, 12345);
  } finally {
    if (saved === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = saved;
  }
});

test("createResource: uspesny fetch persistuje data i updatedAt", async () => {
  const saved = globalThis.localStorage;
  const mem = new Map();
  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k),
  };
  try {
    const res = createResource({
      fetcher: async () => ({ price: 42 }),
      intervalMs: 0,
      persistKey: "test-write",
    });
    const stop = res.subscribe(() => {});
    await res.refresh();
    stop();
    const raw = mem.get("papayai-marketcache:test-write");
    assert.ok(raw, "persistovany zaznam existuje");
    const parsed = JSON.parse(raw);
    assert.deepEqual(parsed.data, { price: 42 });
    assert.ok(Number.isFinite(parsed.updatedAt), "updatedAt je cislo");
  } finally {
    if (saved === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = saved;
  }
});

test("createResource: korumpovany persistovany zaznam neshodi boot", async () => {
  const saved = globalThis.localStorage;
  const mem = new Map();
  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k),
  };
  try {
    mem.set("papayai-marketcache:test-corrupt", "{{{not json");
    const res = createResource({
      fetcher: async () => null,
      intervalMs: 0,
      persistKey: "test-corrupt",
    });
    /* Zadna vyjimka, zdroj startuje cisty. */
    assert.equal(res.snapshot().data, null);
  } finally {
    if (saved === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = saved;
  }
});
