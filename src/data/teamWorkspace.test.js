/* D110 C3 - testy team workspace domeny.
   Spusteni: node --test src/data/teamWorkspace.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { buildInviteLink, parseInviteToken, resolveRowConflict, mergeWorkspaceCollections } from "./teamWorkspace.js";

test("buildInviteLink: hash route s tokenem", () => {
  assert.equal(
    buildInviteLink("https://dawe583.github.io/Papayai/", "abc123"),
    "https://dawe583.github.io/Papayai/#invite/abc123"
  );
  assert.equal(buildInviteLink("", "abc"), null);
  assert.equal(buildInviteLink("https://x.cz", ""), null);
});

test("parseInviteToken: z linku, plaintextu, blbosti", () => {
  assert.equal(parseInviteToken("https://dawe583.github.io/Papayai/#invite/" + "a".repeat(48)), "a".repeat(48));
  assert.equal(parseInviteToken("ab12cd"), null, "kratky hex neni token");
  assert.equal(parseInviteToken(""), null);
  assert.equal(parseInviteToken(null), null);
  assert.equal(parseInviteToken("  "), null);
});

test("resolveRowConflict: novejsi zmeneno vyhrava, shoda = server", () => {
  const older = { id: "1", zmeneno: "2026-11-01T10:00:00Z" };
  const newer = { id: "1", zmeneno: "2026-11-02T10:00:00Z" };
  assert.equal(resolveRowConflict(older, newer).winner, "server");
  assert.equal(resolveRowConflict(newer, older).winner, "local");
  assert.equal(resolveRowConflict(older, { ...older }).winner, "server", "shoda casu -> server");
  assert.equal(resolveRowConflict(null, newer).winner, "server");
  assert.equal(resolveRowConflict(newer, null).winner, "local");
});

test("mergeWorkspaceCollections: cross-user merge podle zmeneno", () => {
  /* Simulace: user A upravil zakazku lokalne (novejsi zmeneno), user B mezitim
     zapsal starsi verzi na server. Pri pullu vyhrava nova lokalni - presne
     jak vyzaduje roadmap konfliktova synchronizace. */
  const server = [
    { id: "j1", nazev: "Server verze", zmeneno: "2026-11-27T08:00:00Z" },
    { id: "j2", nazev: "Jen server", zmeneno: "2026-11-27T08:00:00Z" },
  ];
  const local = [
    { id: "j1", nazev: "Local verze", zmeneno: "2026-11-28T10:00:00Z" },
    { id: "j3", nazev: "Jen local", zmeneno: "2026-11-28T09:00:00Z" },
  ];
  const merged = mergeWorkspaceCollections(local, server);
  const j1 = merged.find((r) => r.id === "j1");
  assert.equal(j1.nazev, "Local verze", "novejsi lokalni vyhrava");
  assert.equal(merged.length, 3);
  assert.ok(merged.some((r) => r.id === "j2"));
  assert.ok(merged.some((r) => r.id === "j3"));
});
