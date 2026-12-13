import test from "node:test";
import assert from "node:assert/strict";
import { readAppearance, writeAppearance, resetAppearance, DEFAULT_APPEARANCE, APPEARANCE_KEY } from "../themeData.js";

function storage() {
  const data = new Map();
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
}

test("prvni volba materialu prezije prvni cteni, prepnuti svetla i reset", () => {
  const store = storage();
  writeAppearance({ surface: "prism", density: "compact" }, store);
  assert.equal(readAppearance(store).surface, "prism");
  writeAppearance({ mode: "light" }, store);
  assert.deepEqual(readAppearance(store), { ...DEFAULT_APPEARANCE, surface: "prism", density: "compact", mode: "light" });
  resetAppearance(store);
  assert.deepEqual(readAppearance(store), DEFAULT_APPEARANCE);
});

test("starsimu ulozenemu materialu zustane volba, neznamy se vrati na vychozi", () => {
  const store = storage();
  store.setItem(APPEARANCE_KEY, JSON.stringify({ surface: "matte" }));
  assert.equal(readAppearance(store).surface, "matte");
  store.setItem(APPEARANCE_KEY, JSON.stringify({ surface: "obsolete" }));
  assert.equal(readAppearance(store).surface, DEFAULT_APPEARANCE.surface);
});
