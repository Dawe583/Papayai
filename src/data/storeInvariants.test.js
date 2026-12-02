/* Vlna 28 R5#inv6 - smoke invarianty merge/outbox vrstvy store.
   Tyto funkce nesou sync kontrakt: LWW merge, dedupe, pending protection,
   restore tombstones. Spusteni: node --test src/data/storeInvariants.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { mergeCollection, buildRestoreOutboxPlan, createRecord, updateRecord, softDeleteRecord } from "./records.js";

test("mergeCollection: novejsi lokalni zaznam vyhrava nad serverovym", () => {
  const local = [{ id: "a", nazev: "local-new", zmeneno: "2026-02-01T10:00:00Z" }];
  const server = [{ id: "a", nazev: "server-old", zmeneno: "2026-01-01T10:00:00Z" }];
  const out = mergeCollection(local, server);
  assert.equal(out.find((r) => r.id === "a").nazev, "local-new");
});

test("mergeCollection: novejsi serverovy zaznam vyhrava nad lokalnim", () => {
  const local = [{ id: "a", nazev: "local-old", zmeneno: "2026-01-01T10:00:00Z" }];
  const server = [{ id: "a", nazev: "server-new", zmeneno: "2026-02-01T10:00:00Z" }];
  const out = mergeCollection(local, server);
  assert.equal(out.find((r) => r.id === "a").nazev, "server-new");
});

test("mergeCollection: pending lokalni zaznam se nesmi prepsat serverem", () => {
  const local = [{ id: "a", nazev: "local-pending", zmeneno: "2026-01-01T10:00:00Z" }];
  const server = [{ id: "a", nazev: "server-newer", zmeneno: "2026-03-01T10:00:00Z" }];
  const out = mergeCollection(local, server, {
    collection: "jobs",
    pendingKeys: new Set(["jobs:a"]),
  });
  assert.equal(out.find((r) => r.id === "a").nazev, "local-pending");
});

test("mergeCollection: duplicitni id v serverovych datech se dedupe - zadne zdvojene radky", () => {
  const local = [];
  const server = [
    { id: "a", nazev: "v1", zmeneno: "2026-01-01T10:00:00Z" },
    { id: "a", nazev: "v2", zmeneno: "2026-02-01T10:00:00Z" },
  ];
  const out = mergeCollection(local, server);
  assert.equal(out.filter((r) => r.id === "a").length, 1);
  assert.equal(out.find((r) => r.id === "a").nazev, "v2");
});

test("mergeCollection: lokalni zaznam bez serveroveho protejsku prezije merge", () => {
  const local = [{ id: "local-only", nazev: "x", zmeneno: "2026-01-01T10:00:00Z" }];
  const server = [{ id: "server-only", nazev: "y", zmeneno: "2026-01-01T10:00:00Z" }];
  const out = mergeCollection(local, server);
  assert.ok(out.some((r) => r.id === "local-only"));
  assert.ok(out.some((r) => r.id === "server-only"));
});

test("buildRestoreOutboxPlan: radek chybejici v zaloze dostane tombstone remove", () => {
  const previous = { jobs: [{ id: "j1" }, { id: "j2" }] };
  const restored = { jobs: [{ id: "j1" }] };
  const plan = buildRestoreOutboxPlan(previous, restored, ["jobs"], null);
  const tombstone = plan.find((p) => p.id === "j2");
  assert.equal(tombstone.op, "remove");
  assert.equal(tombstone.record.smazano, true);
});

test("buildRestoreOutboxPlan: smazany radek v zaloze se pushuje jako remove ne update", () => {
  const previous = { jobs: [] };
  const restored = { jobs: [{ id: "j1", smazano: true }] };
  const plan = buildRestoreOutboxPlan(previous, restored, ["jobs"], null);
  assert.equal(plan.find((p) => p.id === "j1").op, "remove");
});

test("createRecord/updateRecord/softDelete: zmeneno se aktualizuje pri kazde mutaci", () => {
  const t1 = new Date("2026-01-01T10:00:00Z");
  const t2 = new Date("2026-01-02T10:00:00Z");
  const rec = createRecord("jobs", { nazev: "x" }, t1);
  assert.equal(rec.zmeneno, t1.toISOString());
  const updated = updateRecord([rec], rec.id, { nazev: "y" }, t2);
  assert.equal(updated[0].zmeneno, t2.toISOString());
  const deleted = softDeleteRecord([rec], rec.id, t2);
  assert.equal(deleted[0].smazano, true);
  assert.equal(deleted[0].zmeneno, t2.toISOString());
});
