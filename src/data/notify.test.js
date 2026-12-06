/* notify: wrapper nad Notification API se silent-fail designem.
 *
 * PROC. Notifikace jsou nice-to-have; jejich selhani NESMI nikdy shodit
 aplikaci ani probublat ven jako neodchycena vyjimka (timer dokonceni,
 morning brief). Testy kryji vsechny degradacni vetve. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { notificationsSupported, requestNotificationPermission, showNotification } from "./notify.js";

function mockWindow(notificationImpl) {
  const prev = globalThis.window;
  if (notificationImpl === undefined) {
    globalThis.window = {};
  } else {
    globalThis.window = { Notification: notificationImpl };
  }
  return () => {
    if (prev === undefined) delete globalThis.window;
    else globalThis.window = prev;
  };
}

test("bez window je API nepodporovane (node prostredi)", () => {
  const prev = globalThis.window;
  delete globalThis.window;
  try {
    assert.equal(notificationsSupported(), false);
  } finally {
    if (prev !== undefined) globalThis.window = prev;
  }
});

test("window bez Notification konstruktoru -> nepodporovane", async () => {
  const restore = mockWindow(undefined);
  try {
    assert.equal(notificationsSupported(), false);
    assert.equal(await requestNotificationPermission(), "unsupported");
    // showNotification tise no-op
    assert.doesNotThrow(() => showNotification("a", "b"));
  } finally {
    restore();
  }
});

test("permission pending - requestPermission vrati vysledek z API", async () => {
  let requested = false;
  function FakeNotification() {}
  FakeNotification.permission = "default";
  FakeNotification.requestPermission = async () => {
    requested = true;
    return "granted";
  };
  const restore = mockWindow(FakeNotification);
  try {
    assert.equal(notificationsSupported(), true);
    assert.equal(await requestNotificationPermission(), "granted");
    assert.ok(requested);
  } finally {
    restore();
  }
});

test("requestPermission hazejici API -> unsupported misto vyjimky", async () => {
  function FakeNotification() {}
  FakeNotification.requestPermission = async () => {
    throw new Error("user agent odmítl");
  };
  const restore = mockWindow(FakeNotification);
  try {
    assert.equal(await requestNotificationPermission(), "unsupported");
  } finally {
    restore();
  }
});

test("showNotification zobrazi jen pri granted", () => {
  let constructed = 0;
  function FakeNotification(title, opts) {
    constructed += 1;
    this.title = title;
    this.opts = opts;
  }
  FakeNotification.permission = "granted";
  const restore = mockWindow(FakeNotification);
  try {
    showNotification("Timer", "Hotovo");
    assert.equal(constructed, 1);
  } finally {
    restore();
  }
});

test("showNotification pri denied/default nic nekonstruuje", () => {
  let constructed = 0;
  function FakeNotification() {
    constructed += 1;
  }
  FakeNotification.permission = "denied";
  const restore = mockWindow(FakeNotification);
  try {
    showNotification("x", "y");
    assert.equal(constructed, 0);
  } finally {
    restore();
  }
});

test("showNotification polyka chybu konstruktoru - ven neutece vyjimka", () => {
  function FakeNotification() {
    throw new Error("blocked");
  }
  FakeNotification.permission = "granted";
  const restore = mockWindow(FakeNotification);
  try {
    assert.doesNotThrow(() => showNotification("x", "y"));
  } finally {
    restore();
  }
});
