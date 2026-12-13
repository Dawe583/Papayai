/* D108b - test-first kontrakt digest logiky. Pure funkce, zadne IO. */
import test from "node:test";
import assert from "node:assert/strict";
import {
  isSubscriptionDue,
  buildDigestContent,
  selectDueSubscriptions,
  markSentUpdate,
} from "./digest-core.mjs";

const INSTANT = new Date("2026-11-25T07:45:00Z"); // 8:45 v Europe/Prague (UTC+1)

test("isSubscriptionDue fires at or after local scheduled time", () => {
  const sub = { hour: 8, minute: 30, timezone: "Europe/Prague", enabled: true, last_sent_local_date: null };
  assert.equal(isSubscriptionDue(sub, INSTANT), true);
});

test("isSubscriptionDue waits before local scheduled time", () => {
  const sub = { hour: 9, minute: 0, timezone: "Europe/Prague", enabled: true, last_sent_local_date: null };
  assert.equal(isSubscriptionDue(sub, INSTANT), false);
});

test("isSubscriptionDue does not refire same local date", () => {
  const sub = { hour: 8, minute: 30, timezone: "Europe/Prague", enabled: true, last_sent_local_date: "2026-11-25" };
  assert.equal(isSubscriptionDue(sub, INSTANT), false);
});

test("isSubscriptionDue fires again next local date", () => {
  const sub = { hour: 8, minute: 30, timezone: "Europe/Prague", enabled: true, last_sent_local_date: "2026-11-24" };
  assert.equal(isSubscriptionDue(sub, INSTANT), true);
});

test("isSubscriptionDue respects disabled, malformed input and invalid timezone", () => {
  assert.equal(isSubscriptionDue({ hour: 8, minute: 0, timezone: "Europe/Prague", enabled: false }, INSTANT), false);
  assert.equal(isSubscriptionDue(null, INSTANT), false);
  assert.equal(isSubscriptionDue({ hour: 8, minute: 0, timezone: "Not/AZone", enabled: true }, INSTANT), false);
  assert.equal(isSubscriptionDue({ hour: 8, minute: 0, timezone: "Europe/Prague", enabled: true }, new Date("invalid")), false);
});

test("selectDueSubscriptions keeps only due enabled rows with local date", () => {
  const subs = [
    { id: "due", hour: 8, minute: 0, timezone: "Europe/Prague", enabled: true, last_sent_local_date: null },
    { id: "later", hour: 20, minute: 0, timezone: "Europe/Prague", enabled: true, last_sent_local_date: null },
    { id: "sent", hour: 8, minute: 0, timezone: "Europe/Prague", enabled: true, last_sent_local_date: "2026-11-25" },
    { id: "off", hour: 8, minute: 0, timezone: "Europe/Prague", enabled: false, last_sent_local_date: null },
  ];
  const due = selectDueSubscriptions(subs, INSTANT);
  assert.deepEqual(due.map((d) => d.subscription.id), ["due"]);
  assert.equal(due[0].localDate, "2026-11-25");
});

test("markSentUpdate stamps local date and timestamp", () => {
  const update = markSentUpdate("2026-11-25", INSTANT);
  assert.equal(update.last_sent_local_date, "2026-11-25");
  assert.equal(update.last_sent_at, INSTANT.toISOString());
});

test("buildDigestContent counts overdue invoices and caps lines", () => {
  const invoices = [
    { cislo: "INV-1", castka: 1000, splatnost: "2026-11-20", zaplaceno: null, stav: "neuhradena" },
    { cislo: "INV-2", castka: 2000, splatnost: "2026-11-10", zaplaceno: null, stav: null },
    { cislo: "INV-3", castka: 500, splatnost: "2026-12-01", zaplaceno: null, stav: null }, // not yet due
    { cislo: "INV-4", castka: 700, splatnost: "2026-11-01", zaplaceno: "2026-11-05", stav: null }, // paid
    { cislo: "INV-5", castka: 300, splatnost: null, zaplaceno: null, stav: null }, // no due date
  ];
  const digest = buildDigestContent(invoices, "2026-11-25");
  assert.equal(digest.count, 2);
  assert.equal(digest.title, "Papayai: 2 overdue invoices");
  assert.match(digest.body, /INV-1/);
  assert.match(digest.body, /INV-2/);
  assert.doesNotMatch(digest.body, /INV-3/);
  assert.match(digest.body, /15d/); // INV-2: 2026-11-10 -> 15 days overdue
});

test("neexistujici splatnost se nepresouva do dalsiho mesice", () => {
  const rows = [{ cislo: "bad", splatnost: "2026-02-29" }, { cislo: "ok", splatnost: "2024-02-29" }];
  const digest = buildDigestContent(rows, "2026-03-02");
  assert.equal(digest.count, 1);
  assert.match(digest.body, /ok:/);
});

test("buildDigestContent singular and empty states", () => {
  const one = buildDigestContent([{ cislo: "A", castka: 1, splatnost: "2026-11-24", zaplaceno: null }], "2026-11-25");
  assert.equal(one.title, "Papayai: 1 overdue invoice");
  const none = buildDigestContent([], "2026-11-25");
  assert.equal(none.count, 0);
  assert.equal(none.title, "Papayai morning brief");
  assert.equal(none.body, "No overdue invoices.");
});

test("buildDigestContent treats paid stav variants as settled", () => {
  const rows = [
    { cislo: "P1", castka: 1, splatnost: "2026-11-01", zaplaceno: null, stav: "zaplacena" },
    { cislo: "P2", castka: 1, splatnost: "2026-11-01", zaplaceno: null, stav: "paid" },
    { cislo: "U", castka: 1, splatnost: "2026-11-01", zaplaceno: null, stav: "neuhradena" },
  ];
  const digest = buildDigestContent(rows, "2026-11-25");
  assert.equal(digest.count, 1);
  assert.match(digest.body, /\bU\b/);
});
