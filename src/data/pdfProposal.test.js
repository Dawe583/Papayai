/* Testy PDF generatoru cenovych nabidek. Overuji strukturu PDF 1.4
   (hlavicka, A4 MediaBox, EOF, xref), pritomnost nazvu/castky/klienta v hex
   UTF-16BE streamu a edge cases (bez klienta, bez poznamky, diakritika).
   Ciste node testy bez DOM. */
import test from "node:test";
import assert from "node:assert/strict";
import { buildProposalPdf } from "./pdfProposal.js";

const PROPOSAL = {
  nazev: "Web redesign",
  klient: "Klient s.r.o.",
  castka: 42000.5,
  stav: "sent",
  platnost: "2026-12-31",
  poznamka: "Cena zahrnuje analyza, design i implementaci.",
};

const PROFILE = {
  companyName: "Jan Novak",
  ico: "12345678",
  dic: "CZ12345678",
  address: "Vodickova 1, 110 00 Praha 1",
  email: "jan@example.com",
};

function latin1(bytes) {
  return new TextDecoder("latin1").decode(bytes);
}

function hexOf(str) {
  return Buffer.from(str, "utf16le").swap16().toString("hex").toUpperCase();
}

test("buildProposalPdf vraci validni PDF 1.4 s hlavickou a EOF", () => {
  const bytes = buildProposalPdf(PROPOSAL, { profile: PROFILE });
  assert.ok(bytes instanceof Uint8Array);
  assert.equal(latin1(bytes.slice(0, 8)), "%PDF-1.4");
  const tail = latin1(bytes.slice(-64));
  assert.ok(tail.includes("%%EOF"), "PDF konci EOF");
  assert.ok(tail.includes("startxref"), "PDF ma startxref");
});

test("PDF ma A4 MediaBox a jednu stranku", () => {
  const latin = latin1(buildProposalPdf(PROPOSAL, { profile: PROFILE }));
  assert.ok(latin.includes("/MediaBox [0 0 595.28 841.89]"), "A4 MediaBox");
  assert.ok(latin.includes("/Count 1"), "jedna stranka");
});

test("xref offsety ukazuji na zacatky objektu i pres binarni font stream", () => {
  const latin = latin1(buildProposalPdf(PROPOSAL, { profile: PROFILE }));
  const m = /startxref\s*(\d+)\s*%%EOF/.exec(latin);
  assert.ok(m, "startxref parsable");
  assert.equal(latin.slice(Number(m[1]), Number(m[1]) + 4), "xref");
  const entries = [...latin.matchAll(/^(\d{10}) 00000 n\s*$/gm)];
  assert.ok(entries.length >= 9, "aspon 9 objektu");
  for (const entry of entries) {
    const head = latin.slice(Number(entry[1]), Number(entry[1]) + 16);
    assert.ok(/^\d+ 0 obj/.test(head), "offset ukazuje na objekt: " + head);
  }
});

test("nazev nabidky a castka jsou v content streamu jako hex UTF-16BE", () => {
  const latin = latin1(buildProposalPdf(PROPOSAL, { profile: PROFILE }));
  assert.ok(latin.includes(hexOf("Web redesign")), "nazev v hex");
  assert.ok(latin.includes(hexOf("42 000,50")), "formatovana castka v hex");
  assert.ok(latin.includes(hexOf("Price quote")), "titulek dokumentu");
});

test("klient a platnost jsou v streamu", () => {
  const latin = latin1(buildProposalPdf(PROPOSAL, { profile: PROFILE }));
  assert.ok(latin.includes(hexOf("Klient s.r.o.")), "jmeno klienta");
  assert.ok(latin.includes(hexOf("2026-12-31")), "platnost do");
});

test("nabidka bez klienta se vygeneruje (klient je optional)", () => {
  const bytes = buildProposalPdf({ ...PROPOSAL, klient: null }, { profile: PROFILE, client: null });
  assert.ok(bytes instanceof Uint8Array);
  const latin = latin1(bytes);
  assert.ok(latin.includes(hexOf("Price quote")), "dokument se postavi i bez klienta");
  assert.ok(!latin.includes(hexOf("Klient s.r.o.")), "jmeno klienta chybi");
});

test("nabidka bez poznamky nema poznamkovou sekci", () => {
  const latin = latin1(buildProposalPdf({ ...PROPOSAL, poznamka: null }, { profile: PROFILE }));
  assert.ok(!latin.includes(hexOf("Pozn")), "nadpis Poznamka se nerendruje");
  const withNote = latin1(buildProposalPdf(PROPOSAL, { profile: PROFILE }));
  assert.ok(withNote.includes(hexOf("implementaci")), "poznamka se rendruje kdyz je");
});

test("ceska diakritika v nazvu je v hex streamu", () => {
  const latin = latin1(
    buildProposalPdf({ ...PROPOSAL, nazev: "Žluťoučký koníček Řehoře" }, { profile: PROFILE })
  );
  assert.ok(latin.includes("0159"), "codepoint ř v hex");
  assert.ok(latin.includes("016E"), "codepoint Ů v hex");
  assert.ok(latin.includes(hexOf("koníček")), "cast nazvu v hex");
});

test("klient z client objektu ma prednost pred plaintext proposal.klient", () => {
  const latin = latin1(
    buildProposalPdf(PROPOSAL, { profile: PROFILE, client: { jmeno: "Firma a.s." } })
  );
  assert.ok(latin.includes(hexOf("Firma a.s.")), "jmeno z client objektu");
  assert.ok(!latin.includes(hexOf("Klient s.r.o.")), "plaintext klient se nepouzije");
});

test("nabidka neobsahuje QR platbu (zadne rect ops SPD)", () => {
  const latin = latin1(buildProposalPdf(PROPOSAL, { profile: PROFILE }));
  assert.ok(!latin.includes("SPD"), "zadny SPD text");
  assert.ok(!/ re f/.test(latin), "zadne vektorove QR ctverce");
});

test("vadne vstupy hazi srozumitelnou chybu", () => {
  assert.throws(() => buildProposalPdf(null, { profile: PROFILE }), /proposal/i);
  assert.throws(() => buildProposalPdf({}, { profile: PROFILE }), /nazev|title/i);
  assert.throws(
    () => buildProposalPdf({ nazev: "X", castka: "abc" }, { profile: PROFILE }),
    /amount/i
  );
});

test("datum vystaveni se bere z lokalniho kalendare, ne z UTC", () => {
  /* Lokalne je 1. 1. 2027, UTC jeste 31. 12. 2026. */
  const RealDate = Date;
  class FakeDate extends RealDate {
    constructor(...args) {
      super(...(args.length ? args : ["2026-12-31T23:30:00.000Z"]));
      this.fakeNow = args.length === 0;
    }
    getFullYear() { return this.fakeNow ? 2027 : super.getFullYear(); }
    getMonth() { return this.fakeNow ? 0 : super.getMonth(); }
    getDate() { return this.fakeNow ? 1 : super.getDate(); }
  }
  globalThis.Date = FakeDate;
  try {
    const latin = latin1(buildProposalPdf({ nazev: "Nabidka", castka: 1000 }, { profile: PROFILE }));
    assert.ok(latin.includes(hexOf("2027-01-01")), "vystaveno je lokalni datum");
    assert.ok(!latin.includes(hexOf("2026-12-31")), "UTC datum se nepouzije");
  } finally {
    globalThis.Date = RealDate;
  }
});
