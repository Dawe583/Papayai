/* D108 - testy pro cisty generator ranniho briefingu a jeho planovani. */
import test from "node:test";
import assert from "node:assert/strict";
import {
  BRIEF_KEY,
  buildMorningBrief,
  nextBriefAt,
  readBriefPreference,
  getBriefDeliveryDate,
  updateBriefTime,
  writeBriefPreference,
} from "./brief.js";

test("delivery date is returned only once the configured local wall time is due", () => {
  const preference = { enabled: true, hour: 9, minute: 0 };
  const instant = new Date("2026-06-04T12:00:00Z");
  assert.equal(getBriefDeliveryDate(preference, instant, "America/New_York"), null);
  assert.equal(getBriefDeliveryDate(preference, instant, "Asia/Tokyo"), "2026-06-04");
  assert.equal(getBriefDeliveryDate(preference, new Date("2026-06-04T13:00:00Z"), "America/New_York"), "2026-06-04");
  assert.equal(getBriefDeliveryDate(preference, instant, "Asia/Tokyo", "2026-06-04"), null);
});

test("delivery date rejects invalid timezone, disabled preference, and invalid time", () => {
  const instant = new Date("2026-06-04T12:00:00Z");
  assert.equal(getBriefDeliveryDate({ enabled: true, hour: 8, minute: 0 }, instant, "Not/AZone"), null);
  assert.equal(getBriefDeliveryDate({ enabled: false, hour: 8, minute: 0 }, instant, "UTC"), null);
  assert.equal(getBriefDeliveryDate({ enabled: true, hour: 24, minute: 0 }, instant, "UTC"), null);
});

test("delivery date prevents duplicate delivery during DST fallback", () => {
  const preference = { enabled: true, hour: 1, minute: 30 };
  const first = new Date("2026-11-01T05:30:00Z");
  const second = new Date("2026-11-01T06:30:00Z");
  assert.equal(getBriefDeliveryDate(preference, first, "America/New_York"), "2026-11-01");
  assert.equal(getBriefDeliveryDate(preference, second, "America/New_York", "2026-11-01"), null);
});

test("late scheduled delivery deduplicates by the actual local date", () => {
  const preference = { enabled: true, hour: 23, minute: 50 };
  const target = new Date("2026-06-04T06:50:00Z");
  const fired = new Date("2026-06-04T07:10:00Z");
  assert.equal(
    getBriefDeliveryDate(preference, fired, "America/Los_Angeles", null, target),
    "2026-06-04"
  );
  assert.equal(
    getBriefDeliveryDate(preference, fired, "America/Los_Angeles", "2026-06-04", target),
    null
  );
});

test("delivery after timezone change is evaluated against current local time", () => {
  const preference = { enabled: true, hour: 23, minute: 50 };
  const fired = new Date("2026-06-04T07:10:00Z");
  assert.equal(getBriefDeliveryDate(preference, fired, "America/Phoenix"), null);
});

test("updateBriefTime rejects invalid input without changing preference", () => {
  const preference = { enabled: true, hour: 8, minute: 0 };
  for (const [field, raw] of [
    ["hour", ""],
    ["hour", "8.5"],
    ["hour", "-1"],
    ["hour", "24"],
    ["minute", "60"],
    ["second", "1"],
  ]) {
    assert.equal(updateBriefTime(preference, field, raw), preference);
  }
});

test("updateBriefTime returns a copy for valid integer hour and minute", () => {
  const preference = { enabled: true, hour: 8, minute: 0 };
  const hour = updateBriefTime(preference, "hour", "9");
  const minute = updateBriefTime(preference, "minute", "30");
  assert.deepEqual(hour, { enabled: true, hour: 9, minute: 0 });
  assert.deepEqual(minute, { enabled: true, hour: 8, minute: 30 });
  assert.notEqual(hour, preference);
  assert.notEqual(minute, preference);
});

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
  };
}

test("buildMorningBrief pouzije jen data z feedu a oznaci urgentni polozky", () => {
  const feed = [
    { id: "a", title: "Send contract", detail: "2d overdue", severity: "high", route: "tasks" },
    { id: "b", title: "Call client", detail: "Due today", severity: "medium", route: "tasks" },
    { id: "c", title: "Invoice 2026-011", detail: "5d overdue", severity: "high", route: "cash" },
    { id: "d", title: "Watch BTC", detail: "Target reached", severity: "low", route: "markets" },
  ];
  const brief = buildMorningBrief(feed, { limit: 2 });
  assert.equal(brief.count, 4);
  assert.equal(brief.high, 2);
  assert.equal(brief.title, "Papayai: 2 urgent items");
  assert.deepEqual(brief.items.map((item) => item.id), ["a", "b"]);
  assert.match(brief.body, /Send contract \(2d overdue\)/);
  assert.match(brief.body, /4 open items/);
  assert.doesNotMatch(brief.body, /Invoice 2026-011/);
});

test("buildMorningBrief zvladne prazdny a poskozeny vstup bez vymyslenych udaju", () => {
  const empty = buildMorningBrief([]);
  assert.equal(empty.count, 0);
  assert.equal(empty.high, 0);
  assert.equal(empty.title, "Papayai morning brief");
  assert.equal(empty.body, "No open items for today.");
  assert.deepEqual(empty.items, []);

  const dirty = buildMorningBrief([null, 42, { title: "Only title" }, undefined]);
  assert.equal(dirty.count, 1);
  assert.equal(dirty.items[0].title, "Only title");
  assert.equal(dirty.items[0].detail, "");
  assert.equal(dirty.items[0].severity, "low");
});

test("nextBriefAt vraci dalsi 8:00 v mistnim case", () => {
  assert.equal(
    new Date(nextBriefAt(new Date(2026, 10, 20, 7, 59, 0))).getHours(),
    8,
  );
  assert.equal(
    new Date(nextBriefAt(new Date(2026, 10, 20, 7, 59, 0))).getDate(),
    20,
  );
  const atEight = new Date(nextBriefAt(new Date(2026, 10, 20, 8, 0, 0)));
  assert.equal(atEight.getDate(), 21);
  assert.equal(atEight.getHours(), 8);
  assert.equal(new Date(nextBriefAt(new Date(2026, 10, 20, 23, 0, 0))).getDate(), 21);
});

test("preference ranniho briefingu se cte a zapisuje bez cizich klicu", () => {
  const storage = memoryStorage();
  assert.deepEqual(readBriefPreference(storage), {
    enabled: false,
    hour: 8,
    minute: 0,
  });

  writeBriefPreference(storage, { enabled: true, hour: 7, minute: 30, extra: "ignore" });
  assert.deepEqual(JSON.parse(storage.getItem(BRIEF_KEY)), {
    enabled: true,
    hour: 7,
    minute: 30,
  });
  assert.deepEqual(readBriefPreference(storage), {
    enabled: true,
    hour: 7,
    minute: 30,
  });
});

test("poskozena preference vrati bezpecny vychozi stav", () => {
  const storage = memoryStorage();
  storage.setItem(BRIEF_KEY, "{not-json");
  assert.deepEqual(readBriefPreference(storage), {
    enabled: false,
    hour: 8,
    minute: 0,
  });
  writeBriefPreference(storage, { enabled: true, hour: 99, minute: -5 });
  assert.deepEqual(readBriefPreference(storage), {
    enabled: false,
    hour: 8,
    minute: 0,
  });
});
