/* D110 B5 - testy upominkove logiky.
   Spusteni: node --test src/data/reminders.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { isReminderCandidate, buildReminderEmail, reminderMailto, buildReminderActivity, extractEmail } from "./reminders.js";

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
