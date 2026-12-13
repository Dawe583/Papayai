/* D110 B4 - testy ISDOC exportu. Bez site, validace struktury textove.
   Spusteni: node --test src/data/isdoc.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { buildIsdocInvoice, invoiceAmountCzk } from "./isdoc.js";

const PROFILE = {
  companyName: "David Novak",
  ico: "12345678",
  dic: "CZ12345678",
  iban: "CZ6508000000192000145399",
  address: "Hlavni 1, 110 00 Praha 1",
  vatPayer: false,
};

const INVOICE = {
  id: "inv-1",
  cislo: "2026/007",
  castka: 12500,
  vystaveno: "2026-11-15",
  splatnost: "2026-11-29",
  stav: "unpaid",
  data: { popis: "SEO retainer - November" },
};

const BUYER = { name: "Klient s.r.o.", ico: "87654321", dic: "CZ87654321", address: "Vedlejsi 2, 602 00 Brno" };

test("buildIsdocInvoice: validni ISDOC pro neplatce DPH", () => {
  const out = buildIsdocInvoice(INVOICE, PROFILE, BUYER);
  assert.equal(out.ok, true);
  assert.match(out.xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(out.xml, /<Invoice xmlns="http:\/\/isdoc\.cz\/namespace\/2013" version="6\.0\.2">/);
  assert.match(out.xml, /<ID>2026\/007<\/ID>/);
  assert.match(out.xml, /<IssueDate>2026-11-15<\/IssueDate>/);
  assert.match(out.xml, /<VATApplicable>false<\/VATApplicable>/);
  /* XSD 6.0.2 struktura (audit 2026-12): Percent + VATCalculationMethod povinne,
     PercentInvoiced v XSD vubec neexistuje. */
  assert.match(out.xml, /<Percent>0\.00<\/Percent>/);
  assert.match(out.xml, /<VATCalculationMethod>1<\/VATCalculationMethod>/);
  /* povinne XSD elementy rootu a adresy */
  assert.match(out.xml, /<UUID>[0-9a-f-]{36}<\/UUID>/i);
  assert.match(out.xml, /<LocalCurrencyCode>CZK<\/LocalCurrencyCode>/);
  assert.match(out.xml, /<CurrRate>1<\/CurrRate>/);
  assert.match(out.xml, /<BuildingNumber>/);
  assert.match(out.xml, /<IdentificationCode>CZ<\/IdentificationCode><Name>Czech Republic<\/Name>/);
  assert.match(out.xml, /<PayableAmount>12500\.00<\/PayableAmount>/);
  assert.match(out.xml, /<Name>David Novak<\/Name>/);
  assert.match(out.xml, /<Name>Klient s\.r\.o\.<\/Name>/);
  /* XSD BankAccount grupa: IBAN patri do IBAN elementu, ne ID (drive chybne). */
  assert.match(out.xml, /<IBAN>CZ6508000000192000145399<\/IBAN>/);
  /* variabilni symbol: cislice z cisla, max 10 - 2026007 */
  assert.match(out.xml, /<VariableSymbol>2026007<\/VariableSymbol>/);
  assert.match(out.xml, /<PaymentDueDate>2026-11-29<\/PaymentDueDate>/);
});

test("buildIsdocInvoice: XML escaping specialnich znaku", () => {
  const inv = { ...INVOICE, data: { popis: 'Sluzba <A&B> "test"' } };
  const out = buildIsdocInvoice(inv, PROFILE, BUYER);
  assert.match(out.xml, /Sluzba &lt;A&amp;B&gt; &quot;test&quot;/);
  assert.ok(!out.xml.includes("<A&B>"));
});

test("buildIsdocInvoice: VAT payer s explicitni sazbou", () => {
  const vatProfile = { ...PROFILE, vatPayer: true };
  const inv = { ...INVOICE, castka: 12100, data: { popis: "Prace", dphSazba: 21 } };
  const out = buildIsdocInvoice(inv, vatProfile, BUYER);
  assert.equal(out.ok, true);
  assert.match(out.xml, /<VATApplicable>true<\/VATApplicable>/);
  /* 12100 s DPH 21% -> zaklad 10000, dan 2100 */
  assert.match(out.xml, /<TaxableAmount>10000\.00<\/TaxableAmount>/);
  assert.match(out.xml, /<TaxAmount>2100\.00<\/TaxAmount>/);
});

test("buildIsdocInvoice: chybejici minimum = error, ne vadne XML", () => {
  assert.equal(buildIsdocInvoice(null, PROFILE, BUYER).ok, false);
  assert.equal(buildIsdocInvoice({ ...INVOICE, cislo: null }, PROFILE, BUYER).ok, false);
  assert.equal(buildIsdocInvoice({ ...INVOICE, vystaveno: null }, PROFILE, BUYER).ok, false);
  assert.equal(buildIsdocInvoice({ ...INVOICE, castka: 0 }, PROFILE, BUYER).ok, false);
  assert.equal(buildIsdocInvoice(INVOICE, { ...PROFILE, companyName: "", ownerName: "" }, BUYER).ok, false);
});

test("buildIsdocInvoice: bez klienta unnamed, bez IBANu bez ID", () => {
  const out = buildIsdocInvoice(INVOICE, { ...PROFILE, iban: "" }, null);
  assert.equal(out.ok, true);
  assert.match(out.xml, /<Name>Unnamed customer<\/Name>/);
  assert.ok(!out.xml.includes("<ID>CZ6508000000192000145399</ID>"));
});

test("buildIsdocInvoice: hodinova faktura z time trackingu ma HUR mnozstvi", () => {
  const inv = { ...INVOICE, data: { popis: "Time", hours: 3.5, hourlyRate: 1500 }, castka: 5250 };
  const out = buildIsdocInvoice(inv, PROFILE, BUYER);
  assert.match(out.xml, /<InvoicedQuantity unitCode="HUR">3\.5<\/InvoicedQuantity>/);
});

test("invoiceAmountCzk: FX faktura pouzije zamcenou castkaCzk", () => {
  const fx = { castka: 500, data: { mena: "EUR", castkaCzk: 12450.5 } };
  assert.equal(invoiceAmountCzk(fx), 12450.5);
  assert.equal(invoiceAmountCzk({ castka: 500, data: {} }), 500);
  assert.equal(invoiceAmountCzk({ castka: "abc" }), 0);
});

test("buildIsdocInvoice: FX faktura exportuje CZK hodnotu", () => {
  const fx = { ...INVOICE, castka: 500, data: { popis: "EUR work", mena: "EUR", castkaCzk: 12450 } };
  const out = buildIsdocInvoice(fx, PROFILE, BUYER);
  assert.match(out.xml, /<PayableAmount>12450\.00<\/PayableAmount>/);
});

test("dobropis: zaporna castka produkuje validni ISDOC s referenci", () => {
  const credit = {
    cislo: "DOB-2026-001",
    vystaveno: "2026-11-20",
    splatnost: "2026-12-04",
    castka: -5000,
    popis: "vraceni zalohy",
    data: { creditNoteFor: "FA-2026-042" },
  };
  const res = buildIsdocInvoice(credit, { companyName: "Test sro", vatPayer: false }, { name: "Klient" });
  assert.equal(res.ok, true, res.error || "dobropis musi projit");
  assert.ok(res.xml.includes("-5000"), "zaporna castka v XML");
  assert.ok(res.xml.includes("Credit note for FA-2026-042"), "reference na puvodni fakturu");
});

test("isdoc: nulova castka se poradi zamitne", () => {
  const res = buildIsdocInvoice({ cislo: "X-1", vystaveno: "2026-11-20", castka: 0 }, { companyName: "T" }, null);
  assert.equal(res.ok, false, "nulovy doklad je nesmysl");
});

test("buildIsdocInvoice: XSD poradi elementu - UUID pred IssueDate, mena pred strankami, payment az po total", () => {
  /* Poradi v XSD sequence je povinne - zamena = nevalidni doklad pro priznani
     (audit 2026-12: oficialni XSD validatorem overena varianta). */
  const out = buildIsdocInvoice(INVOICE, PROFILE, BUYER);
  const x = out.xml;
  const at = (re) => x.search(re);
  const uuid = at(/<UUID>/), issue = at(/<IssueDate>/), lcc = at(/<LocalCurrencyCode>/),
    supplier = at(/<AccountingSupplierParty>/), lines = at(/<InvoiceLines>/),
    taxTotal = at(/<TaxTotal>/), legal = at(/<LegalMonetaryTotal>/), payment = at(/<PaymentMeans>/);
  assert.ok(uuid > 0 && uuid < issue, "UUID pred IssueDate");
  assert.ok(lcc > issue && lcc < supplier, "mena mezi datumy a strankami");
  assert.ok(supplier < lines && lines < taxTotal && taxTotal < legal, "stranky -> lines -> taxtotal -> legal");
  assert.ok(payment > legal, "PaymentMeans az po LegalMonetaryTotal");
  /* PostalAddress vnitrni poradi: StreetName < BuildingNumber < CityName < PostalZone < Country */
  const sn = at(/<StreetName>/), bn = at(/<BuildingNumber>/), cn = at(/<CityName>/),
    pz = at(/<PostalZone>/), co = at(/<Country>/);
  assert.ok(sn < bn && bn < cn && cn < pz && pz < co, "adresa ve XSD poradi");
});

test("buildIsdocInvoice: PartyIdentification je vzdy pritomne i bez ICO klienta (XSD povinne)", () => {
  const inv = { ...INVOICE, cislo: "2026/500" };
  const buyerBezIco = { name: "Jan Novak", ico: null, dic: null, address: "Praha", fallbackId: "client-42" };
  const out = buildIsdocInvoice(inv, PROFILE, buyerBezIco);
  assert.equal(out.ok, true);
  /* XSD PartyType sequence: PartyIdentification je minOccurs=1 - bez nej
     importni software dokument odmitne (audit 2026-12: 3/5 demo faktur) */
  assert.match(out.xml, /<PartyIdentification>\s*<ID>client-42<\/ID>/);
  const custParty = out.xml.slice(out.xml.indexOf("AccountingCustomerParty"));
  assert.ok(
    custParty.indexOf("PartyIdentification") < custParty.indexOf("PartyName"),
    "PartyIdentification musi predchazet PartyName (XSD sekvence)"
  );
});

test("buildIsdocInvoice: faktura bez klienta ma validni fallback pres partyXml vcetne PostalAddress", () => {
  const inv = { ...INVOICE, cislo: "2026/501" };
  const out = buildIsdocInvoice(inv, PROFILE, null);
  assert.equal(out.ok, true);
  const custParty = out.xml.slice(out.xml.indexOf("AccountingCustomerParty"), out.xml.indexOf("InvoiceLines"));
  assert.match(custParty, /<Name>Unnamed customer<\/Name>/);
  assert.match(custParty, /<PostalAddress>/, "PostalAddress je v XSD povinna i pro fallback");
  assert.match(custParty, /<PartyIdentification>/, "PartyIdentification je povinne i pro fallback");
});
