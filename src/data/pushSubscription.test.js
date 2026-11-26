/* D108b - test-first kontrakt pro push subscription helpery.
   Zadne vymyslene hodnoty: kazda normalizace se overi na vystupu. */
import test from "node:test";
import assert from "node:assert/strict";

test("serializePushSubscription keeps endpoint, keys and schedule", async () => {
  const { serializePushSubscription } = await import("./pushSubscription.js");
  const subscription = {
    endpoint: "https://push.example.test/sub/1",
    keys: { p256dh: "key-p256dh", auth: "key-auth" },
  };
  const row = serializePushSubscription(subscription, {
    hour: 8, minute: 30, timeZone: "Europe/Prague", enabled: true,
  });
  assert.deepEqual(row, {
    endpoint: "https://push.example.test/sub/1",
    p256dh: "key-p256dh",
    auth: "key-auth",
    hour: 8,
    minute: 30,
    timezone: "Europe/Prague",
    enabled: true,
  });
});

test("serializePushSubscription rejects missing or malformed parts", async () => {
  const { serializePushSubscription } = await import("./pushSubscription.js");
  assert.equal(serializePushSubscription(null, { hour: 8, minute: 0, timeZone: "UTC", enabled: true }), null);
  assert.equal(serializePushSubscription({ endpoint: "" }, { hour: 8, minute: 0, timeZone: "UTC", enabled: true }), null);
  assert.equal(serializePushSubscription({ endpoint: "x", keys: {} }, { hour: 8, minute: 0, timeZone: "UTC", enabled: true }), null);
  assert.equal(serializePushSubscription({ endpoint: "x", keys: { p256dh: "a", auth: "b" } }, { hour: 99, minute: 0, timeZone: "UTC", enabled: true }), null);
  assert.equal(serializePushSubscription({ endpoint: "x", keys: { p256dh: "a", auth: "b" } }, { hour: 8, minute: 0, timeZone: "", enabled: true }), null);
});

test("serializePushSubscription normalizes browser subscription object shape", async () => {
  const { serializePushSubscription } = await import("./pushSubscription.js");
  /* Real PushSubscription.toJSON() shape: endpoint + keys nested; some browsers
     expose expirationTime null. Helper accepts object or its toJSON output. */
  const browserShape = {
    endpoint: "https://push.example.test/sub/2",
    expirationTime: null,
    keys: { p256dh: "a", auth: "b" },
    toJSON() {
      return { endpoint: this.endpoint, expirationTime: null, keys: this.keys };
    },
  };
  const row = serializePushSubscription(browserShape, { hour: 7, minute: 15, timeZone: "UTC", enabled: false });
  assert.deepEqual(row, {
    endpoint: "https://push.example.test/sub/2",
    p256dh: "a",
    auth: "b",
    hour: 7,
    minute: 15,
    timezone: "UTC",
    enabled: false,
  });
});

test("vapidPublicKeyToBytes decodes urlsafe base64 without padding", async () => {
  const { vapidPublicKeyToBytes } = await import("./pushSubscription.js");
  /* "ab" urlsafe base64 = "YWI" (no padding); standard decoder treats '-'/'_' the same way. */
  const bytes = vapidPublicKeyToBytes("YWI");
  assert.deepEqual([...bytes], [0x61, 0x62]);
  assert.equal(vapidPublicKeyToBytes(""), null);
  assert.equal(vapidPublicKeyToBytes("not valid base64!!!"), null);
  assert.equal(vapidPublicKeyToBytes(null), null);
});

test("pushSupported reports combined browser capability", async () => {
  const { pushSupported } = await import("./pushSubscription.js");
  assert.equal(pushSupported({}), false);
  assert.equal(pushSupported({ serviceWorker: {}, PushManager: {} }), false);
  assert.equal(pushSupported({ serviceWorker: {}, PushManager: {}, Notification: {} }), true);
  /* Regrese 2026-11-26: realny window ma serviceWorker na navigator, ne primo.
     Stara kontrola scope.serviceWorker vracela false v kazdem realnem browseru
     a server delivery nebylo mozne zapnout. */
  assert.equal(
    pushSupported({ navigator: { serviceWorker: {} }, PushManager: {}, Notification: {} }),
    true,
    "real browser window shape must be supported"
  );
  assert.equal(pushSupported(null), false);
});
