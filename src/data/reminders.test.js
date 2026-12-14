/* D110 B5 - testy upominkove logiky.
   Spusteni: node --test src/data/reminders.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { isReminderCandidate, buildReminderEmail, reminderMailto, buildReminderActivity, extractEmail, buildSendInvoiceEmail, sendInvoiceMailto, buildSendInvoiceActivity, resolveClientEmail } from "./reminders.js";

const OVERDUE = {
  id: "inv-1",
  cislo: "2026/001",
  castka: 12500,
  splatnost: "2026-11-01",
  stav: "unpaid",
  klient: "k1",
  zakazka: "j1",
};

test("isReminderCandidate: overdue unpaid ano, paid/nezaplacena ne", () => {
  assert.equal(isReminderCandidate(OVERDUE, "2026-11-28"), true);
  assert.equal(isReminderCandidate({ ...OVERDUE, stav: "paid" }, "2026-11-28"), false);
  assert.equal(isReminderCandidate({ ...OVERDUE, zaplaceno: "2026-11-02" }, "2026-11-28"), false);
  assert.equal(isReminderCandidate({ ...OVERDUE, splatnost: "2026-12-01" }, "2026-11-28"), false, "pred splatnosti ne");
  assert.equal(isReminderCandidate({ ...OVERDUE, smazano: true }, "2026-11-28"), false);
});

test("buildReminderEmail: subject/body s poctem dni a castkou", () => {
  const mail = buildReminderEmail(OVERDUE, { clientName: "Klient A", issuerName: "David", today: "2026-11-28" });
  assert.match(mail.subject, /2026\/001/);
  assert.match(mail.subject, /overdue/);
  assert.match(mail.body, /27 days overdue/);
  assert.match(mail.body, /12[ ]500/);
  assert.match(mail.body, /2026-11-01/);
  assert.match(mail.body, /David/);
});

test("reminderMailto: encoded href, bez mailu null", () => {
  const href = reminderMailto(OVERDUE, { clientEmail: "klient@firma.cz", clientName: "Klient A", today: "2026-11-28" });
  assert.ok(href.startsWith("mailto:klient%40firma.cz"));
  assert.match(href, /subject=/);
  assert.match(href, /body=/);
  assert.equal(reminderMailto(OVERDUE, { clientEmail: "" }), null);
  assert.equal(reminderMailto(OVERDUE, {}), null);
});

test("buildReminderActivity: payload pro timeline", () => {
  const act = buildReminderActivity(OVERDUE, { clientId: "k1", today: "2026-11-28" });
  assert.equal(act.typ, "Email");
  assert.equal(act.klient, "k1");
  assert.equal(act.zakazka, "j1");
  assert.equal(act.data.reminderForInvoice, "inv-1");
  assert.match(act.text, /27 days overdue/);
});

test("extractEmail z plaintext kontaktu", () => {
  assert.equal(extractEmail("Jan Novak, jan@firma.cz, +420 111"), "jan@firma.cz");
  assert.equal(extractEmail("+420 777 123 456"), null);
  assert.equal(extractEmail(""), null);
  assert.equal(extractEmail(null), null);
});

test("buildSendInvoiceEmail: subject s cislem, body se splatnosti a VS", () => {
  const mail = buildSendInvoiceEmail(
    { cislo: "2026-007", castka: 12500, splatnost: "2026-11-15", data: { mena: "CZK" } },
    { clientName: "Firma", issuerName: "Jan", iban: "CZ6508000000192000145399" }
  );
  assert.equal(mail.subject, "Invoice 2026-007");
  assert.ok(mail.body.includes("12 500.00 CZK"), "castka v tele");
  assert.ok(mail.body.includes("Due date: 2026-11-15"), "splatnost");
  assert.ok(mail.body.includes("Variable symbol: 2026007"), "VS z cislic cisla");
  assert.ok(mail.body.includes("CZ6508000000192000145399"), "IBAN");
});

test("sendInvoiceMailto: encoded href, bez mailu null", () => {
  const inv = { cislo: "2026-007", castka: 100, splatnost: "2026-11-15" };
  assert.equal(sendInvoiceMailto(inv, {}), null);
  const href = sendInvoiceMailto(inv, { clientEmail: "a@b.cz", clientName: "Firma" });
  assert.ok(href.startsWith("mailto:a%40b.cz?subject="), "mailto href");
  assert.ok(href.includes("Invoice%20"), "encoded subject");
});

test("buildSendInvoiceActivity: payload pro timeline", () => {
  const act = buildSendInvoiceActivity({ id: "inv-1", cislo: "2026-007", klient: "k1" }, { today: new Date(0) });
  assert.equal(act.typ, "Email");
  assert.equal(act.klient, "k1");
  assert.equal(act.data.invoiceSent, "inv-1");
  assert.equal(buildSendInvoiceActivity({}), null);
});

/* Kontaktni osoby (kolekce contacts) maji prednost pred legacy plaintext
   kontaktem - peer finding: klient s osobou s mailem, ale prazdnym kontakt
   textem, by jinak dostal "Client has no email". */
test("resolveClientEmail: kontaktni osoba ma prednost pred plaintext kontaktem", () => {
  const client = { id: "k1", kontakt: "legacy@spad.cz" };
  const contacts = [
    { klient: "k1", jmeno: "Pavel", mail: "pavel@firma.cz" },
    { klient: "jiny", jmeno: "Cizi", mail: "cizi@firma.cz" },
  ];
  assert.equal(resolveClientEmail(client, contacts), "pavel@firma.cz");
  assert.equal(resolveClientEmail(client, []), "legacy@spad.cz", "fallback na plaintext");
  assert.equal(resolveClientEmail({ id: "k1", kontakt: "" }, contacts), "pavel@firma.cz", "hlavni scenar findingu");
  assert.equal(resolveClientEmail({ id: "k1", kontakt: "" }, []), null);
  assert.equal(resolveClientEmail(null, contacts), null);
  const smazane = [{ klient: "k1", jmeno: "X", mail: "x@x.cz", smazano: true }];
  assert.equal(resolveClientEmail(client, smazane), "legacy@spad.cz", "smazane kontakty se ignoruji");
  const bezMailu = [{ klient: "k1", jmeno: "X", mail: "" }];
  assert.equal(resolveClientEmail(client, bezMailu), "legacy@spad.cz", "kontakt bez mailu se preskoci");
});

/* Regresni test vlny 2026-12-09: demo klienti (a CSV importy) nesou e-mail
   ve strukturovanem poli email/mail, plaintext kontakt drzi jen jmeno osoby.
   Bez fallbacku na tato pole hlasil Remind "Client has no email" navzdory
   tomu, ze e-mail v zaznamu klienta existoval. */
test("resolveClientEmail: fallback na strukturovana email/mail pole klienta", () => {
  // Demo-data tvar: kontakt je jen jmeno osoby, email je extra pole.
  const demoClient = { id: "k2", kontakt: "Ing. Petr Ates", email: "invoices@ateso.example" };
  assert.equal(resolveClientEmail(demoClient, []), "invoices@ateso.example");
  // Vnorene data.email (starsi zaznamy a importy).
  const legacy = { id: "k3", kontakt: "Jana", data: { email: "jana@firma.example" } };
  assert.equal(resolveClientEmail(legacy, []), "jana@firma.example");
  // Plaintext kontakt s vypsanym e-mailem ma prednost pred polem email
  // (aktualni uzivatelsky zapis v detailu klienta).
  const both = { id: "k4", kontakt: "Petr, petr@aktualni.cz", email: "stary@import.cz" };
  assert.equal(resolveClientEmail(both, []), "petr@aktualni.cz");
  // Kontaktni osoba porad vyhrava nad vsemi poli klienta.
  const osoby = [{ klient: "k4", jmeno: "Sekretariat", mail: "podatelna@firma.cz" }];
  assert.equal(resolveClientEmail(both, osoby), "podatelna@firma.cz");
  // Klient bez jakehokoliv e-mailu vraci null.
  assert.equal(resolveClientEmail({ id: "k5", kontakt: "Jen jmeno" }, []), null);
});

test("buildSendInvoiceEmail: share link se vlozi do tela mailu", () => {
  const mail = buildSendInvoiceEmail(
    { cislo: "2026-007", castka: 12500, splatnost: "2026-11-15", data: { mena: "CZK" } },
    { clientName: "Klient", issuerName: "David", shareLink: "https://app.example/#invoice/tok123" }
  );
  assert.match(mail.body, /View or download the invoice online: https:\/\/app\.example\/#invoice\/tok123/);
  const bez = buildSendInvoiceEmail(
    { cislo: "2026-007", castka: 12500, splatnost: "2026-11-15", data: { mena: "CZK" } },
    { clientName: "Klient", issuerName: "David" }
  );
  assert.doesNotMatch(bez.body, /View or download/);
});

test("buildReminderEmail: share link se vlozi do tela upominky", () => {
  const mail = buildReminderEmail(OVERDUE, {
    clientName: "Klient A",
    issuerName: "David",
    today: "2026-11-28",
    shareLink: "https://app.example/#invoice/tok123",
  });
  assert.match(mail.body, /View or download the invoice online: https:\/\/app\.example\/#invoice\/tok123/);
  const bez = buildReminderEmail(OVERDUE, { clientName: "Klient A", issuerName: "David", today: "2026-11-28" });
  assert.doesNotMatch(bez.body, /View or download/);
});

import { buildDigestEmail, groupOverdueByClient } from "./reminders.js";

test("groupOverdueByClient: overdue faktury seskupene per klient", () => {
  const groups = groupOverdueByClient([
    { id: "i1", klient: "c1", cislo: "2026/001", castka: 10000, splatnost: "2026-11-01" },
    { id: "i2", klient: "c1", cislo: "2026/002", castka: 5000, splatnost: "2026-11-10" },
    { id: "i3", klient: "c2", cislo: "2026/003", castka: 8000, splatnost: "2026-11-05" },
    { id: "i4", klient: "c3", cislo: "2026/004", castka: 3000, splatnost: "2027-01-05" },
  ], "2026-12-01");
  assert.equal(groups.length, 2);
  const c1 = groups.find((g) => g.klient === "c1");
  assert.equal(c1.invoices.length, 2);
  assert.equal(c1.totalCzk, 15000);
});

test("buildDigestEmail: subject a body se seznamem faktur", () => {
  const mail = buildDigestEmail({
    clientName: "Firma ABC",
    issuerName: "Jan Freelancer",
    invoices: [
      { cislo: "2026/001", castka: 10000, splatnost: "2026-11-01" },
      { cislo: "2026/002", castka: 5000, splatnost: "2026-11-10" },
    ],
  }, "2026-12-01");
  assert.ok(mail.subject.includes("2"));
  assert.ok(mail.body.includes("2026/001"));
  assert.ok(mail.body.includes("2026/002"));
  assert.ok(mail.body.includes("15 000") || mail.body.includes("15000"));
});

import { buildWinbackEmail } from "./reminders.js";

test("buildWinbackEmail: obsahuje jmeno klienta a dobu od posledni platby", () => {
  const mail = buildWinbackEmail(
    { jmeno: "Firma ABC", kontakt: "Jan Novak, jan@firma.cz" },
    { daysSinceLastPayment: 120, lastPaymentAt: "2026-08-01" },
    { senderName: "David" }
  );
  assert.ok(mail);
  assert.ok(mail.body.includes("Firma ABC"));
  assert.ok(mail.body.includes("4 months"));
  assert.ok(mail.body.includes("David"));
  assert.match(mail.subject, /Long time no hear/);
});

test("buildWinbackEmail: null kdyz klient nema email", () => {
  const mail = buildWinbackEmail(
    { jmeno: "Bez Mailu", kontakt: "tel 123456" },
    { daysSinceLastPayment: 100, lastPaymentAt: "2026-08-01" },
    { senderName: "David" }
  );
  assert.equal(mail, null);
});

test("buildWinbackEmail: mailto ma encodeURIComponent subject a body", () => {
  const mail = buildWinbackEmail(
    { jmeno: "Klient", kontakt: "klient@example.com" },
    { daysSinceLastPayment: 95, lastPaymentAt: "2026-08-01" },
    { senderName: "David" }
  );
  assert.ok(mail.mailto.startsWith("mailto:klient%40example.com"));
  assert.ok(mail.mailto.includes("subject=" + encodeURIComponent(mail.subject)));
  assert.ok(mail.mailto.includes("body=" + encodeURIComponent(mail.body)));
  assert.ok(!mail.mailto.includes("\n"));
});

test("buildWinbackEmail: zminek o mesicich odpovida daysSinceLastPayment", () => {
  const mail = buildWinbackEmail(
    { jmeno: "Klient", kontakt: "k@example.com" },
    { daysSinceLastPayment: 200, lastPaymentAt: "2026-05-01" },
    { senderName: "David" }
  );
  assert.ok(mail.body.includes("6 months"));
});

test("buildWinbackEmail: klient bez dormant dat - null", () => {
  const mail = buildWinbackEmail({ jmeno: "K", kontakt: "k@example.com" }, null, { senderName: "D" });
  assert.equal(mail, null);
});

/* Eskalacni serie upominek - cesky freelance standard: 1. upominka slusna,
   2. pevnejsi po 14 dnech overdue, final notice po 30+ dnech nebo po 2
   odeslanych upominkach. */
import { reminderEscalationLevel, buildEscalatedReminderEmail } from "./reminders.js";

const REM1 = { typ: "Email", data: { reminderForInvoice: "inv-1" } };

test("reminderEscalationLevel: 1 bez historie, 2 po jedne a 14+ dnech, 3 final", () => {
  /* zadny reminder zatim -> level 1, gentle */
  const l1 = reminderEscalationLevel(OVERDUE, [], { today: "2026-11-05" });
  assert.equal(l1.level, 1);
  assert.equal(l1.remindersSent, 0);
  assert.equal(l1.daysOverdue, 4);
  assert.equal(l1.recommendedAction, "gentle");
  /* uz byl 1 reminder a 14+ dni overdue -> level 2, firm */
  const l2 = reminderEscalationLevel(OVERDUE, [REM1], { today: "2026-11-20" });
  assert.equal(l2.level, 2);
  assert.equal(l2.remindersSent, 1);
  assert.equal(l2.recommendedAction, "firm");
  /* 30+ dni overdue -> level 3 final, i kdyz jen 1 reminder */
  const l3 = reminderEscalationLevel(OVERDUE, [REM1], { today: "2026-12-02" });
  assert.equal(l3.level, 3);
  assert.equal(l3.recommendedAction, "final");
  /* 2 odeslane upominky -> final bez ohledu na dny */
  const l3b = reminderEscalationLevel(OVERDUE, [REM1, { ...REM1 }], { today: "2026-11-06" });
  assert.equal(l3b.level, 3);
  /* aktivity jinych faktur se nepocitaji */
  const other = reminderEscalationLevel(OVERDUE, [{ typ: "Email", data: { reminderForInvoice: "inv-x" } }], { today: "2026-11-05" });
  assert.equal(other.remindersSent, 0);
  assert.equal(other.level, 1);
});

test("buildEscalatedReminderEmail: level 1 je existujici gentle template", () => {
  const mail = buildEscalatedReminderEmail(OVERDUE, { clientName: "Klient A", issuerName: "David", today: "2026-11-28", level: 1 });
  const gentle = buildReminderEmail(OVERDUE, { clientName: "Klient A", issuerName: "David", today: "2026-11-28" });
  assert.equal(mail.subject, gentle.subject);
  assert.equal(mail.body, gentle.body);
  assert.ok(mail.mailto.includes("mailto:"));
});

test("buildEscalatedReminderEmail: level 2 firm obsahuje explicitni deadline 7 dni", () => {
  const mail = buildEscalatedReminderEmail(OVERDUE, { clientName: "Klient A", issuerName: "David", today: "2026-11-28", level: 2 });
  assert.match(mail.subject, /[Ss]econd reminder/);
  assert.match(mail.body, /within 7 days/);
  assert.match(mail.body, /12[ ]500/);
});

test("buildEscalatedReminderEmail: level 3 final notice s final v subjectu", () => {
  const mail = buildEscalatedReminderEmail(OVERDUE, { clientName: "Klient A", issuerName: "David", today: "2026-11-28", level: 3 });
  assert.match(mail.subject, /[Ff]inal/);
  assert.match(mail.body, /final reminder/i);
  assert.match(mail.body, /further action/);
});

/* D-eskalace automatizace: pendingEscalations detekuje faktury ktere
   prekrocily threshold (14/30 dni overdue) a potrebuji novy reminder.
   Freelancer prokrastinuje vymahani - automation navrhne batch draft
   pri nacteni Cash view. Level se odvozuje z dni overdue: 14+ -> 2 firm,
   30+ -> 3 final, i bez predchozich upominek (klient plati pozde
   systematicky, nema smysl cekat na manualni prvni nudge). */
import { pendingEscalations } from "./reminders.js";

test("pendingEscalations: 20 dni overdue bez remindru je v seznamu na level 2", () => {
  const inv = { ...OVERDUE, splatnost: "2026-11-08" };
  const out = pendingEscalations([inv], [], { today: "2026-11-28", clients: [{ id: "k1", jmeno: "Klient A" }] });
  assert.equal(out.length, 1);
  assert.equal(out[0].invoice.id, "inv-1");
  assert.equal(out[0].daysOverdue, 20);
  assert.equal(out[0].level, 2);
  assert.equal(out[0].recommendedAction, "firm");
  assert.equal(out[0].clientId, "k1");
  assert.equal(out[0].clientName, "Klient A");
});

test("pendingEscalations: cerstvy reminder vylouci fakturu", () => {
  const inv = { ...OVERDUE, splatnost: "2026-11-08" };
  const fresh = { typ: "Email", datum: "2026-11-27", data: { reminderForInvoice: "inv-1" } };
  const out = pendingEscalations([inv], [fresh], { today: "2026-11-28" });
  assert.equal(out.length, 0);
});

test("pendingEscalations: 30+ dni overdue je level 3 final, stary reminder nevylucuje", () => {
  const inv = { ...OVERDUE, splatnost: "2026-10-25" };
  const old = { typ: "Email", datum: "2026-11-10", data: { reminderForInvoice: "inv-1" } };
  const out = pendingEscalations([inv], [old], { today: "2026-11-28" });
  assert.equal(out.length, 1);
  assert.equal(out[0].level, 3);
  assert.equal(out[0].recommendedAction, "final");
  assert.equal(out[0].daysOverdue, 34);
});

test("pendingEscalations: empty state a razeni podle daysOverdue desc", () => {
  assert.deepEqual(pendingEscalations([], [], { today: "2026-11-28" }), []);
  /* neoverdue a zaplacene nejsou v seznamu */
  const paid = { ...OVERDUE, splatnost: "2026-11-01", stav: "paid" };
  const notDue = { ...OVERDUE, splatnost: "2026-12-10" };
  const young = { ...OVERDUE, id: "inv-young", splatnost: "2026-11-20" };
  assert.deepEqual(pendingEscalations([paid, notDue, young], [], { today: "2026-11-28" }), []);
  /* razeni: vic overdue driv */
  const a = { ...OVERDUE, id: "inv-a", splatnost: "2026-11-10" };
  const b = { ...OVERDUE, id: "inv-b", splatnost: "2026-10-20" };
  const out = pendingEscalations([a, b], [], { today: "2026-11-28" });
  assert.equal(out.length, 2);
  assert.equal(out[0].invoice.id, "inv-b");
  assert.equal(out[1].invoice.id, "inv-a");
});


test("buildReminderActivity: Date objekt jako today nerozbije zapis (vlna 42 audit bug)", () => {
  const inv = { id: "i1", cislo: "2026/070", splatnost: "2026-10-15", stav: "unpaid" };
  /* Cash handler predava new Date() kvuli casu - drive today.slice() hodilo
     TypeError a reminder aktivita se nikdy nezapsala, eskalace stala na 1. */
  const act = buildReminderActivity(inv, { clientId: "c1", today: new Date("2026-12-02T10:00:00Z") });
  assert.ok(act, "aktivita se vytvori");
  assert.ok(act.text.includes("48 days overdue"), "overdue pocitano i z Date objektu: " + act.text);
});

test("reminderEscalationLevel: druha upominka po zapsane prvni eskaluje", () => {
  const inv = { id: "i2", cislo: "2026/071", splatnost: "2026-10-15", stav: "unpaid" };
  const first = buildReminderActivity(inv, { clientId: "c1", today: new Date("2026-11-01T10:00:00Z") });
  const esc = reminderEscalationLevel(inv, [first], { today: "2026-12-02" });
  assert.equal(esc.remindersSent, 1);
});

test("buildReminderEmail: EUR faktura ma EUR castku", () => {
  const eur = { ...OVERDUE, castka: 100, data: { ...(OVERDUE.data || {}), mena: "EUR" } };
  const mail = buildReminderEmail(eur, { clientName: "Klient A", issuerName: "David", today: "2026-11-28" });
  assert.match(mail.body, /100\.00 EUR/);
  assert.doesNotMatch(mail.body, /100\.00 CZK/);
});

test("buildEscalatedReminderEmail: EUR faktura ma EUR castku", () => {
  const eur = { ...OVERDUE, castka: 100, data: { ...(OVERDUE.data || {}), mena: "EUR" } };
  const mail = buildEscalatedReminderEmail(eur, { clientName: "Klient A", issuerName: "David", today: "2026-11-28", level: 2 });
  assert.match(mail.body, /100\.00 EUR/);
});

test("buildDigestEmail: per-currency totals", () => {
  const mail = buildDigestEmail({
    clientName: "Firma ABC",
    issuerName: "Jan",
    invoices: [
      { cislo: "EUR-1", castka: 100, splatnost: "2026-11-01", data: { mena: "EUR" } },
      { cislo: "CZK-1", castka: 5000, splatnost: "2026-11-10", data: { mena: "CZK" } },
    ],
  }, "2026-12-01");
  assert.match(mail.body, /100\.00 EUR/);
  assert.match(mail.body, /5 000\.00 CZK/);
  assert.match(mail.body, /Total outstanding: 100\.00 EUR \+ 5 000\.00 CZK/);
});

test("groupOverdueByClient: per-currency totals", () => {
  const groups = groupOverdueByClient([
    { id: "e", klient: "c1", cislo: "E", castka: 100, splatnost: "2026-11-01", data: { mena: "EUR" } },
    { id: "c", klient: "c1", cislo: "C", castka: 5000, splatnost: "2026-11-02", data: { mena: "CZK" } },
  ], "2026-12-01");
  const g = groups.find((x) => x.klient === "c1");
  assert.deepEqual(g.byCurrency, { EUR: 100, CZK: 5000 });
});

test("buildDigestEmail: partial payment uses remaining, not gross", () => {
  const mail = buildDigestEmail({
    clientName: "Firma",
    issuerName: "Jan",
    invoices: [
      { cislo: "EUR-1", castka: 100, remaining: 60, splatnost: "2026-11-01", data: { mena: "EUR" } },
    ],
  }, "2026-12-01");
  assert.match(mail.body, /60\.00 EUR/);
  assert.doesNotMatch(mail.body, /100\.00 EUR/);
  assert.match(mail.body, /Total outstanding: 60\.00 EUR/);
});

test("buildReminderEmail: partial payment uses remaining", () => {
  const eur = { ...OVERDUE, castka: 100, remaining: 60, data: { ...(OVERDUE.data || {}), mena: "EUR" } };
  const mail = buildReminderEmail(eur, { clientName: "Klient A", issuerName: "David", today: "2026-11-28" });
  assert.match(mail.body, /60\.00 EUR/);
  assert.doesNotMatch(mail.body, /100\.00 EUR/);
});

test("buildEscalatedReminderEmail: partial payment uses remaining", () => {
  const eur = { ...OVERDUE, castka: 100, remaining: 60, data: { ...(OVERDUE.data || {}), mena: "EUR" } };
  const mail = buildEscalatedReminderEmail(eur, { clientName: "Klient A", issuerName: "David", today: "2026-11-28", level: 2 });
  assert.match(mail.body, /60\.00 EUR/);
  assert.doesNotMatch(mail.body, /100\.00 EUR/);
});

test("buildEscalatedReminderEmail: partial balance omits interest estimate", () => {
  const partial = { ...OVERDUE, remaining: 6000 };
  const mail = buildEscalatedReminderEmail(partial, { clientName: "Klient A", issuerName: "David", today: "2026-11-28", level: 2 });
  assert.doesNotMatch(mail.body, /late payment interest/i);
  assert.doesNotMatch(mail.body, /approximately/);
});

test("buildEscalatedReminderEmail: untouched balance keeps interest estimate", () => {
  const untouched = { ...OVERDUE, remaining: 12500 };
  const mail = buildEscalatedReminderEmail(untouched, { clientName: "Klient A", issuerName: "David", today: "2026-11-28", level: 2 });
  assert.match(mail.body, /late payment interest/i);
});

test("buildEscalatedReminderEmail: FX partial omits interest, FX untouched keeps it", () => {
  const eur = { ...OVERDUE, castka: 100, remaining: 60, data: { mena: "EUR", kurzCzk: 25 } };
  const partial = buildEscalatedReminderEmail(eur, { clientName: "Klient A", issuerName: "David", today: "2026-11-28", level: 2 });
  assert.doesNotMatch(partial.body, /late payment interest/i);
  const untouched = buildEscalatedReminderEmail({ ...eur, remaining: 100 }, { clientName: "Klient A", issuerName: "David", today: "2026-11-28", level: 2 });
  assert.match(untouched.body, /late payment interest/i);
});
