import test from "node:test";
import assert from "node:assert/strict";
import {
  portalShareLink,
  portalShareState,
  summarizePortalShares,
} from "./portalShares.js";

const NOW = new Date("2026-12-05T12:00:00Z");

test("portalShareState: revoked ma prednost pred expiraci i platnosti", () => {
  assert.equal(
    portalShareState({ expires_at: "2027-01-01T00:00:00Z", revoked_at: "2026-12-01T00:00:00Z" }, NOW),
    "revoked"
  );
});

test("portalShareState: expirace je hranicni - presne now je jiz expired", () => {
  assert.equal(portalShareState({ expires_at: NOW.toISOString() }, NOW), "expired");
  assert.equal(portalShareState({ expires_at: "2026-12-05T12:00:01Z" }, NOW), "active");
});

test("portalShareState: chybejici expirace se neprohlasi za expired", () => {
  assert.equal(portalShareState({ id: "s1" }, NOW), "active");
  assert.equal(portalShareState(null, NOW), "invalid");
});

test("summarizePortalShares: latestActive je nejnovejsi aktivni, nikdy expired/revoked", () => {
  const rows = [
    { id: "old", token: "a", expires_at: "2027-01-01T00:00:00Z", created_at: "2026-11-01T00:00:00Z" },
    { id: "new", token: "b", expires_at: "2027-02-01T00:00:00Z", created_at: "2026-12-01T00:00:00Z" },
    { id: "dead", token: "c", expires_at: "2027-03-01T00:00:00Z", created_at: "2026-12-02T00:00:00Z", revoked_at: "2026-12-03T00:00:00Z" },
    { id: "gone", token: "d", expires_at: "2026-01-01T00:00:00Z", created_at: "2026-12-03T00:00:00Z" },
  ];
  const summary = summarizePortalShares(rows, NOW);
  assert.equal(summary.latestActive.id, "new");
  assert.deepEqual(summary.active.map((s) => s.id), ["new", "old"]);
  assert.deepEqual(summary.expired.map((s) => s.id), ["gone"]);
  assert.deepEqual(summary.revoked.map((s) => s.id), ["dead"]);
  assert.equal(summary.all.length, 4);
});

test("summarizePortalShares: prazdny nebo vadny vstup vraci prazdne skupiny", () => {
  const summary = summarizePortalShares([null, "x", {}, undefined], NOW);
  assert.equal(summary.all.length, 1, "jen objektovy radek projde");
  assert.equal(summary.latestActive.id, undefined);
  assert.deepEqual(summarizePortalShares(null, NOW), {
    all: [], active: [], latestActive: null, expired: [], revoked: [],
  });
});

test("portalShareLink: sestavi hash routing tvar a odmitne prazdny token", () => {
  assert.equal(
    portalShareLink("abc123", "https://dsakapp.vercel.app/", "/"),
    "https://dsakapp.vercel.app/#portal/abc123"
  );
  assert.equal(portalShareLink("abc123", "", ""), "#portal/abc123");
  assert.equal(portalShareLink("", "https://x.test", "/"), "");
});
