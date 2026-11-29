/* D111 - testy doménove logiky invoice share: snapshot, link, aktivni vyber. */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildShareSnapshot, buildShareLink, pickActiveShare } from "./invoiceShares.js";

describe("buildShareSnapshot", () => {
  it("bere companyName pred ownerName a prenasi ico/dic/adresu", () => {
    const snap = buildShareSnapshot({
      companyName: "Studio s.r.o.",
      ownerName: "David",
      ico: "12345678",
      dic: "CZ12345678",
      address: "Praha 1",
      vatPayer: true,
    });
    assert.equal(snap.companyName, "Studio s.r.o.");
    assert.equal(snap.ico, "12345678");
    assert.equal(snap.dic, "CZ12345678");
    assert.equal(snap.address, "Praha 1");
    assert.equal(snap.vatPayer, true);
  });

  it("ownerName se pouzije kdyz companyName chybi", () => {
    const snap = buildShareSnapshot({ ownerName: "David" });
    assert.equal(snap.companyName, "David");
  });

  it("iban se zapise jen kdyz je validni", () => {
    const ok = buildShareSnapshot({}, { iban: "CZ6508000000192000145399", ibanValid: true });
    assert.equal(ok.iban, "CZ6508000000192000145399");
    const bad = buildShareSnapshot({}, { iban: "spatny", ibanValid: false });
    assert.equal(bad.iban, undefined);
  });

  it("prazdny profil vraci prazdny snapshot bez klicu", () => {
    assert.deepEqual(buildShareSnapshot(null), {});
    assert.deepEqual(buildShareSnapshot({ companyName: "  " }), {});
  });
});

describe("buildShareLink", () => {
  it("sklada hash link z origin a pathname", () => {
    const link = buildShareLink("abc123", { origin: "https://dskapp.vercel.app", pathname: "/" });
    assert.equal(link, "https://dskapp.vercel.app/#invoice/abc123");
  });

  it("bez tokenu vraci prazdny retezec", () => {
    assert.equal(buildShareLink("", { origin: "x", pathname: "/" }), "");
    assert.equal(buildShareLink(null, { origin: "x", pathname: "/" }), "");
  });

  it("bez location spadne na relativni hash", () => {
    assert.equal(buildShareLink("tok", null), "#invoice/tok");
  });
});

describe("pickActiveShare", () => {
  const base = { id: "s1", token: "t1", created_at: "2026-11-01T10:00:00Z", expires_at: "2027-02-01T00:00:00Z" };

  it("vraci aktivni share", () => {
    const now = new Date("2026-11-29T12:00:00Z");
    assert.equal(pickActiveShare([base], now).id, "s1");
  });

  it("preskoci odvolany share", () => {
    const now = new Date("2026-11-29T12:00:00Z");
    assert.equal(pickActiveShare([{ ...base, revoked_at: "2026-11-02T00:00:00Z" }], now), null);
  });

  it("preskoci expirovany share", () => {
    const now = new Date("2027-03-01T12:00:00Z");
    assert.equal(pickActiveShare([base], now), null);
  });

  it("z vice aktivnich vybere nejnovejsi", () => {
    const now = new Date("2026-11-29T12:00:00Z");
    const newer = { ...base, id: "s2", created_at: "2026-11-20T10:00:00Z" };
    assert.equal(pickActiveShare([base, newer], now).id, "s2");
    assert.equal(pickActiveShare([newer, base], now).id, "s2");
  });

  it("prazdny vstup je null", () => {
    assert.equal(pickActiveShare(null, new Date()), null);
    assert.equal(pickActiveShare([], new Date()), null);
  });
});
