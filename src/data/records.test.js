/* D95 - testy ciste logiky zaznamu. Jen node:test a node:assert, zadne zavislosti.
   Spusteni: node --test src/data/records.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
    clientNoteFields,
  clientTimelineWithNotes,
  deadlinesToICS,
  foldIcsLine,
  postponeDeadlinePatch,
  bulkDeadlinePatch,
  jobTemplatePayload,
  recurringDeadlineSpawn,
    buildRestoreOutboxPlan,
  buildRestoreData,
  newId,
  localDate,
  createRecord,
  updateRecord,
  softDeleteRecord,
  softDeleteRecords,
  mergeCollection,
  mergeCollectionWipeAware,
  validateJob,
  validateClient,
  validatePayment,
  validateInvoice,
  validateDeadline,
  validatePromise,
  jobFields,
  addChecklistItem,
  applyChecklistPreset,
  CHECKLIST_PRESETS,
  toggleChecklistItem,
  removeChecklistItem,
  clientFields,
  contactFields,
  paymentFields,
  invoiceFields,
  invoiceFieldsWithDefaults,
  shouldMarkInvoicePaid,
  parseLegacyContact,
  deadlineFields,
  promiseFields,
  parseCashCSV,
  cashCsvNeedsCzkConfirmation,
  confirmCashCsvRowsAsCzk,
  createCashCsvReadGuard,
  cashCsvUndoIds,
  findCashCsvDuplicateCandidates,
  findCashCsvInvoiceCandidates,
  validateWorkspaceBackup,
} from "./records.js";
import { focusScore, strainScore, runwayScore } from "./metrics.js";

const T1 = new Date("2026-03-04T10:00:00.000Z");
const T2 = new Date("2026-03-05T12:30:00.000Z");

/* --- id a datum --- */

test("newId: prefix local- a unikatni hodnota", () => {
  const a = newId();
  const b = newId();
  assert.match(a, /^local-[0-9a-f-]{36}$/);
  assert.notEqual(a, b);
});

test("newId: fallback bez randomUUID stale vraci unikatni local- id", () => {
  const a = newId({});
  const b = newId(undefined);
  assert.match(a, /^local-.{8,}$/);
  assert.match(b, /^local-.{8,}$/);
  assert.notEqual(a, b);
});

test("localDate: RRRR-MM-DD v mistnim case", () => {
  assert.equal(localDate(new Date(2026, 0, 9, 23, 59)), "2026-01-09");
  assert.equal(localDate(new Date(2026, 11, 31, 0, 0)), "2026-12-31");
});

/* --- create --- */

test("createRecord: id, zmeneno, smazano a predana pole", () => {
  const rec = createRecord("jobs", { nazev: "Web", faze: 2 }, T1);
  assert.match(rec.id, /^local-/);
  assert.equal(rec.zmeneno, "2026-03-04T10:00:00.000Z");
  assert.equal(rec.smazano, false);
  assert.equal(rec.nazev, "Web");
  assert.equal(rec.faze, 2);
  assert.equal("prvni" in rec, false);
});

test("createRecord: klient dostane prvni = dnesni mistni datum", () => {
  const rec = createRecord("clients", { jmeno: "Acme" }, T1);
  assert.equal(rec.prvni, localDate(T1));
  assert.equal(rec.jmeno, "Acme");
});

test("createRecord: predana pole nemohou prepsat id, zmeneno ani smazano", () => {
  const rec = createRecord("jobs", { id: "x", zmeneno: "1999-01-01", smazano: true, nazev: "A" }, T1);
  assert.match(rec.id, /^local-/);
  assert.equal(rec.zmeneno, T1.toISOString());
  assert.equal(rec.smazano, false);
});

test("createRecord: bez casu pouzije aktualni ISO cas a nemeni vstup", () => {
  const fields = { nazev: "A" };
  const rec = createRecord("jobs", fields);
  assert.equal(new Date(rec.zmeneno).toISOString(), rec.zmeneno);
  assert.deepEqual(fields, { nazev: "A" });
});

/* --- update --- */

test("updateRecord: zmeni jen cilovy radek a posune zmeneno", () => {
  const list = [
    { id: "a", nazev: "A", faze: 1, zmeneno: T1.toISOString(), smazano: false },
    { id: "b", nazev: "B", zmeneno: T1.toISOString(), smazano: false },
  ];
  const next = updateRecord(list, "a", { nazev: "A2" }, T2);
  assert.equal(next.length, 2);
  assert.deepEqual(next[0], { id: "a", nazev: "A2", faze: 1, zmeneno: T2.toISOString(), smazano: false });
  assert.equal(next[1], list[1]);
  /* puvodni pole ani radek se nemeni */
  assert.equal(list[0].nazev, "A");
  assert.equal(list[0].zmeneno, T1.toISOString());
});

test("updateRecord: patch nemuze zmenit id", () => {
  const next = updateRecord([{ id: "a", nazev: "A" }], "a", { id: "zzz", nazev: "B" }, T2);
  assert.equal(next[0].id, "a");
  assert.equal(next[0].nazev, "B");
});

test("updateRecord: nezname id vraci stejny seznam", () => {
  const list = [{ id: "a", nazev: "A" }];
  assert.equal(updateRecord(list, "nope", { nazev: "B" }, T2), list);
});

test("updateRecord: chybejici seznam je prazdne pole", () => {
  assert.deepEqual(updateRecord(undefined, "a", { nazev: "B" }, T2), []);
});

/* --- soft delete --- */

test("softDeleteRecord: radek zustava, jen smazano a zmeneno", () => {
  const list = [
    { id: "a", nazev: "A", zmeneno: T1.toISOString(), smazano: false },
    { id: "b", nazev: "B", zmeneno: T1.toISOString(), smazano: false },
  ];
  const next = softDeleteRecord(list, "b", T2);
  assert.equal(next.length, 2);
  assert.equal(next[1].smazano, true);
  assert.equal(next[1].zmeneno, T2.toISOString());
  assert.equal(next[1].nazev, "B");
  assert.equal(next[0], list[0]);
  assert.equal(list[1].smazano, false);
});

test("softDeleteRecords removes only selected active IDs in one immutable batch", () => {
  const list = [
    { id: "keep", zmeneno: T1.toISOString(), smazano: false },
    { id: "import-1", zmeneno: T1.toISOString(), smazano: false },
    { id: "import-2", zmeneno: T1.toISOString(), smazano: false },
    { id: "already-deleted", zmeneno: T1.toISOString(), smazano: true },
  ];
  const result = softDeleteRecords(list, ["import-1", "import-2", "missing"], T2);

  assert.deepEqual(result.deleted.map((row) => row.id), ["import-1", "import-2"]);
  assert.deepEqual(result.deleted.map((row) => row.zmeneno), [T2.toISOString(), T2.toISOString()]);
  assert.equal(result.rows[0], list[0]);
  assert.equal(result.rows[3], list[3]);
  assert.equal(list[1].smazano, false);
  assert.equal(result.rows[1].smazano, true);
  assert.equal(result.rows[2].smazano, true);
});

test("softDeleteRecord: nezname id vraci stejny seznam", () => {
  const list = [{ id: "a" }];
  assert.equal(softDeleteRecord(list, "x", T2), list);
});

/* --- merge --- */

test("mergeCollection: radek jen v lokalu zustava", () => {
  const local = [{ id: "local-1", nazev: "L", zmeneno: T1.toISOString() }];
  const server = [{ id: "s1", nazev: "S", zmeneno: T1.toISOString() }];
  const out = mergeCollection(local, server);
  assert.deepEqual(out.map((r) => r.id).sort(), ["local-1", "s1"]);
});

test("mergeCollection: radek jen na serveru se prida", () => {
  const out = mergeCollection([], [{ id: "s1", zmeneno: T1.toISOString() }]);
  assert.deepEqual(out, [{ id: "s1", zmeneno: T1.toISOString() }]);
});

test("mergeCollection: novejsi lokalni radek vyhrava", () => {
  const local = [{ id: "a", nazev: "local", zmeneno: T2.toISOString() }];
  const server = [{ id: "a", nazev: "server", zmeneno: T1.toISOString() }];
  const out = mergeCollection(local, server);
  assert.equal(out.length, 1);
  assert.equal(out[0].nazev, "local");
});

test("mergeCollection: novejsi serverovy radek vyhrava", () => {
  const local = [{ id: "a", nazev: "local", zmeneno: T1.toISOString() }];
  const server = [{ id: "a", nazev: "server", zmeneno: T2.toISOString() }];
  const out = mergeCollection(local, server);
  assert.equal(out.length, 1);
  assert.equal(out[0].nazev, "server");
});

test("mergeCollection: porovnava cas, ne text (posun pasma a mikrosekundy)", () => {
  /* 12:00+02:00 je 10:00Z, tedy starsi nez lokalnich 11:00Z, i kdyz textove je vetsi. */
  const local = [{ id: "a", nazev: "local", zmeneno: "2026-03-04T11:00:00.000Z" }];
  const server = [{ id: "a", nazev: "server", zmeneno: "2026-03-04T12:00:00.123456+02:00" }];
  assert.equal(mergeCollection(local, server)[0].nazev, "local");
});

test("mergeCollection: pri shode nebo chybejicim zmeneno vyhrava server", () => {
  const same = mergeCollection(
    [{ id: "a", nazev: "local", zmeneno: T1.toISOString() }],
    [{ id: "a", nazev: "server", zmeneno: T1.toISOString() }]
  );
  assert.equal(same[0].nazev, "server");
  const missing = mergeCollection([{ id: "a", nazev: "local" }], [{ id: "a", nazev: "server" }]);
  assert.equal(missing[0].nazev, "server");
});

test("mergeCollection: lokalne smazany novejsi radek zustava smazany", () => {
  const local = [{ id: "a", smazano: true, zmeneno: T2.toISOString() }];
  const server = [{ id: "a", smazano: false, zmeneno: T1.toISOString() }];
  assert.equal(mergeCollection(local, server)[0].smazano, true);
});

test("mergeCollection: null ze serveru (nacteni selhalo) necha lokal beze zmeny", () => {
  const local = [{ id: "a" }, { id: "b" }];
  assert.equal(mergeCollection(local, null), local);
  assert.equal(mergeCollection(local, undefined), local);
});

test("mergeCollection: prazdny server neni chyba, lokalni radky zustavaji", () => {
  const local = [{ id: "local-1", zmeneno: T1.toISOString() }];
  assert.deepEqual(mergeCollection(local, []), local);
});

test("mergeCollection: chybejici lokal je prazdne pole", () => {
  assert.deepEqual(mergeCollection(undefined, null), []);
  assert.deepEqual(mergeCollection(null, [{ id: "s" }]), [{ id: "s" }]);
});

/* --- validace zakazky --- */

const OK_JOB = { nazev: "Web", klient: "", faze: 0, cena: "", termin: "" };

test("validateJob: platny vstup nema chyby", () => {
  assert.deepEqual(validateJob(OK_JOB), {});
  assert.deepEqual(validateJob({ nazev: "Web", faze: "7", cena: "12500.5", termin: "2026-12-31" }), {});
  assert.deepEqual(validateJob({ nazev: "Web", faze: 3, cena: 0, termin: null }), {});
});

test("validateJob: prazdny a mezerovy nazev", () => {
  assert.ok(validateJob({ ...OK_JOB, nazev: "" }).nazev);
  assert.ok(validateJob({ ...OK_JOB, nazev: "   \t" }).nazev);
  assert.ok(validateJob({ faze: 0 }).nazev);
  assert.ok(validateJob(undefined).nazev);
});

test("validateJob: zaporna cena", () => {
  assert.ok(validateJob({ ...OK_JOB, cena: "-1" }).cena);
  assert.ok(validateJob({ ...OK_JOB, cena: -0.01 }).cena);
});

test("validateJob: nenumericka nebo nekonecna cena", () => {
  assert.ok(validateJob({ ...OK_JOB, cena: "abc" }).cena);
  assert.ok(validateJob({ ...OK_JOB, cena: "12abc" }).cena);
  assert.ok(validateJob({ ...OK_JOB, cena: "12,5" }).cena);
  assert.ok(validateJob({ ...OK_JOB, cena: "Infinity" }).cena);
  assert.ok(validateJob({ ...OK_JOB, cena: NaN }).cena);
});

test("validateJob: prazdna cena je v poradku", () => {
  assert.equal(validateJob({ ...OK_JOB, cena: "   " }).cena, undefined);
  assert.equal(validateJob({ ...OK_JOB, cena: null }).cena, undefined);
  assert.equal(validateJob({ ...OK_JOB, cena: undefined }).cena, undefined);
});

test("validateJob: faze mimo rozsah nebo necela", () => {
  assert.ok(validateJob({ ...OK_JOB, faze: -1 }).faze);
  assert.ok(validateJob({ ...OK_JOB, faze: 8 }).faze);
  assert.ok(validateJob({ ...OK_JOB, faze: 2.5 }).faze);
  assert.ok(validateJob({ ...OK_JOB, faze: "x" }).faze);
  assert.ok(validateJob({ ...OK_JOB, faze: "" }).faze);
  assert.ok(validateJob({ ...OK_JOB, faze: null }).faze);
  assert.equal(validateJob({ ...OK_JOB, faze: 0 }).faze, undefined);
  assert.equal(validateJob({ ...OK_JOB, faze: 7 }).faze, undefined);
});

test("validateJob: spatne datum", () => {
  assert.ok(validateJob({ ...OK_JOB, termin: "31.12.2026" }).termin);
  assert.ok(validateJob({ ...OK_JOB, termin: "2026-1-5" }).termin);
  assert.ok(validateJob({ ...OK_JOB, termin: "2026-13-01" }).termin);
  assert.ok(validateJob({ ...OK_JOB, termin: "2026-02-30" }).termin);
  assert.ok(validateJob({ ...OK_JOB, termin: "2026-03-04T10:00:00Z" }).termin);
  assert.equal(validateJob({ ...OK_JOB, termin: "2028-02-29" }).termin, undefined);
});

test("validateJob: zpravy jsou anglicke texty a hlasi vsechna pole najednou", () => {
  const errors = validateJob({ nazev: " ", cena: "-5", faze: 9, termin: "x" });
  assert.deepEqual(Object.keys(errors).sort(), ["cena", "faze", "nazev", "termin"]);
  for (const message of Object.values(errors)) {
    assert.equal(typeof message, "string");
    assert.match(message, /^[A-Z][ -~]+\.$/);
  }
});

/* --- validace klienta --- */

test("validateClient: jmeno je povinne", () => {
  assert.deepEqual(validateClient({ jmeno: "Acme" }), {});
  assert.ok(validateClient({ jmeno: "" }).jmeno);
  assert.ok(validateClient({ jmeno: "   " }).jmeno);
  assert.ok(validateClient({}).jmeno);
  assert.ok(validateClient(null).jmeno);
  assert.match(validateClient({}).jmeno, /^[A-Z][ -~]+\.$/);
});

/* --- tvar radku podle sloupcu databaze --- */

test("jobFields: jen sloupce tabulky zakazky, typy jako v databazi", () => {
  const out = jobFields({ nazev: "  Web  ", klient: "k1", faze: "3", cena: " 12500 ", termin: "2026-06-01", cokoli: 1 });
  assert.deepEqual(out, {
    nazev: "Web",
    klient: "k1",
    faze: 3,
    cena: 12500,
    termin: "2026-06-01",
    dalsiKrok: null,
    checklist: [],
    cenatyp: null,
    odhad: null,
    zaloha: null,
    data: { vytvoreno: localDate(new Date()) },
  });
});

test("jobFields: prazdne volitelne hodnoty jsou null", () => {
  const out = jobFields({ nazev: "Web", klient: "", faze: 0, cena: "", termin: "" });
  assert.deepEqual(out, {
    nazev: "Web",
    klient: null,
    faze: 0,
    cena: null,
    termin: null,
    dalsiKrok: null,
    checklist: [],
    cenatyp: null,
    odhad: null,
    zaloha: null,
    data: { vytvoreno: localDate(new Date()) },
  });
});

test("jobFields: normalizuje dalsiKrok a checklist a pri undefined zachova existingJob", () => {
  const normalized = jobFields({
    nazev: "App",
    faze: 2,
    dalsiKrok: "  Send wireframes  ",
    checklist: [
      { id: "c1", text: "  Discovery ", done: 1 },
      { id: "", text: "Prototype", done: 0 },
      { id: "c3", text: "   ", done: true },
    ],
  });
  assert.equal(normalized.dalsiKrok, "Send wireframes");
  assert.equal(normalized.checklist.length, 2);
  assert.deepEqual(normalized.checklist[0], { id: "c1", text: "Discovery", done: true });
  assert.match(normalized.checklist[1].id, /^local-/);
  assert.equal(normalized.checklist[1].text, "Prototype");
  assert.equal(normalized.checklist[1].done, false);

  const preserved = jobFields(
    { nazev: "App v2", faze: 3 },
    { dalsiKrok: "QA review", checklist: [{ id: "c1", text: "Tests", done: true }] }
  );
  assert.equal(preserved.dalsiKrok, "QA review");
  assert.deepEqual(preserved.checklist, [{ id: "c1", text: "Tests", done: true }]);

  const cleared = jobFields(
    { nazev: "App v2", faze: 3, dalsiKrok: "   ", checklist: [] },
    { dalsiKrok: "QA review", checklist: [{ id: "c1", text: "Tests", done: true }] }
  );
  assert.equal(cleared.dalsiKrok, null);
  assert.deepEqual(cleared.checklist, []);
});

test("jobFields: hourlyRate se uklada do data a sessions zustavaji zachovany (D110 A2)", () => {
  const existing = { data: { sessions: [{ id: "s1", minutes: 30 }], hourlyRate: 900 } };
  const out = jobFields({ nazev: "Web", faze: 2, hourlyRate: "1500" }, existing);
  assert.equal(out.data.hourlyRate, 1500);
  assert.deepEqual(out.data.sessions, [{ id: "s1", minutes: 30 }], "sessions se nemaze");

  const clearedRate = jobFields({ nazev: "Web", faze: 2, hourlyRate: "0" }, existing);
  assert.equal("hourlyRate" in clearedRate.data, false, "0 maze sazbu");

  const noInput = jobFields({ nazev: "Web", faze: 2 }, existing);
  assert.equal(noInput.data.hourlyRate, 900, "bez vstupu sazba zustava");
});

test("checklist helpery: pridani, prepnuti a odebrani bez mutace vstupu", () => {
  const puvodni = [{ id: "i1", text: "Brief", done: false }];
  const sNovou = addChecklistItem(puvodni, "  Kickoff call  ");
  assert.equal(puvodni.length, 1);
  assert.equal(sNovou.length, 2);
  assert.equal(sNovou[1].text, "Kickoff call");
  assert.equal(sNovou[1].done, false);
  assert.match(sNovou[1].id, /^local-/);

  const prazdna = addChecklistItem(sNovou, "   ");
  assert.equal(prazdna.length, 2);

  const prepnuto = toggleChecklistItem(sNovou, "i1");
  assert.equal(prepnuto[0].done, true);
  assert.equal(sNovou[0].done, false);
  assert.equal(toggleChecklistItem(sNovou, "neexistuje"), sNovou);

  const odebrano = removeChecklistItem(prepnuto, "i1");
  assert.equal(odebrano.length, 1);
  assert.equal(odebrano[0].text, "Kickoff call");
  assert.equal(removeChecklistItem(odebrano, "neexistuje"), odebrano);

  assert.equal(CHECKLIST_PRESETS.length, 3);
  const seeded = applyChecklistPreset(
    [{ id: "x1", text: "  discovery & architecture scope  ", done: true }],
    "web-launch"
  );
  assert.equal(seeded.length, 6);
  assert.equal(seeded[0].done, true);
  const repeated = applyChecklistPreset(seeded, "web-launch");
  assert.equal(repeated.length, 6);
  assert.equal(applyChecklistPreset(seeded, "unknown").length, 6);
});

test("clientFields: web jde do data.web, ostatni jsou sloupce klienti", () => {
  const out = clientFields({ jmeno: " Acme ", kontakt: " a@b.cz ", mesto: "Brno", poznamka: "", web: " acme.cz " });
  assert.deepEqual(out, {
    jmeno: "Acme",
    kontakt: "a@b.cz",
    mesto: "Brno",
    poznamka: null,
    data: { web: "acme.cz" },
  });
  assert.equal("web" in out, false);
});

test("clientFields: zachova ostatni klice v data a prazdny web odstrani", () => {
  const existing = { email: "x@y.cz", web: "old.cz" };
  const kept = clientFields({ jmeno: "A", web: "new.cz" }, existing);
  assert.deepEqual(kept.data, { email: "x@y.cz", web: "new.cz" });
  const cleared = clientFields({ jmeno: "A", web: "  " }, existing);
  assert.deepEqual(cleared.data, { email: "x@y.cz" });
  /* vstupni objekt se nemeni */
  assert.deepEqual(existing, { email: "x@y.cz", web: "old.cz" });
});

/* --- platby (platby) --- */

const OK_PAYMENT = {
  popis: "Design deposit",
  castka: "15000",
  druh: "income",
  zaplaceno: "2026-03-04",
  zakazka: "",
  cislo: "",
};

test("validatePayment: platny prijem i vydaj nema chyby", () => {
  assert.deepEqual(validatePayment(OK_PAYMENT), {});
  assert.deepEqual(validatePayment({ ...OK_PAYMENT, druh: "expense", castka: 499.5 }), {});
});

test("validatePayment: kontroluje popis, kladnou castku, druh a datum", () => {
  const bad = validatePayment({ popis: "  ", castka: "0", druh: "other", zaplaceno: "04.03.2026" });
  assert.deepEqual(Object.keys(bad).sort(), ["castka", "druh", "popis", "zaplaceno"]);
  assert.ok(validatePayment({ ...OK_PAYMENT, castka: "-10" }).castka);
  assert.ok(validatePayment({ ...OK_PAYMENT, castka: "NaN" }).castka);
  assert.ok(validatePayment(null).popis);
});

test("paymentFields: sloupce platby se znamenkem a data.popis + kompatibilita s metrics", () => {
  const dnes = localDate(new Date());
  const prijem = paymentFields(
    { popis: " Retainer ", castka: "20000", druh: "income", zaplaceno: dnes, zakazka: "j1", cislo: "2026-01" },
    { custom: 1 }
  );
  assert.deepEqual(prijem, {
    zakazka: "j1",
    cislo: "2026-01",
    castka: 20000,
    druh: "income",
    zaplaceno: dnes,
    zaklad: null,
    sazba: null,
    dph: null,
    data: { custom: 1, popis: "Retainer", typ: "income" },
  });

  const vydaj = paymentFields({
    popis: "Hosting",
    castka: "5000",
    druh: "expense",
    zaplaceno: dnes,
    zakazka: "",
    cislo: "",
  });
  assert.equal(vydaj.castka, -5000);
  assert.equal(vydaj.druh, "expense");
  assert.equal(vydaj.zakazka, null);
  assert.equal(vydaj.cislo, null);
  assert.deepEqual(vydaj.data, { popis: "Hosting", typ: "expense" });

  /* metrics.js musi rozpoznat prijem i vydaj bez dalsi upravy */
  assert.equal(strainScore({ payments: [prijem, vydaj] }), 20);
  /* runway z jednoho dne dat je No data (pod 7d pokryti se burn neodhaduje) */
  assert.equal(runwayScore({ payments: [prijem, vydaj] }), null);
  /* s daty rozprostrenymi pres tydny uz runway spocitat jde - sign recognition
     staci, zadna dalsi adaptace zaznamu */
  const prijemStary = { ...prijem, zaplaceno: "2026-10-15" };
  const vydajStary = { ...vydaj, zaplaceno: "2026-11-15" };
  const score = runwayScore({ payments: [prijemStary, vydajStary] }, { today: "2026-12-09" });
  assert.ok(typeof score === "number" && score > 0, "runway pozna prijem i vydaj, melo " + score);
});

test("paymentFields: DPH rozpad se sazbou (D110 B2)", () => {
  const vat = paymentFields({ popis: "Konzultace", castka: "12100", druh: "income", zaplaceno: "2026-11-28", sazba: "21" });
  assert.equal(vat.castka, 12100, "castka zustava vcetne DPH");
  assert.equal(vat.sazba, 21);
  assert.equal(vat.zaklad, 10000, "zaklad = castka / 1.21");
  assert.equal(vat.dph, 2100, "dph = rozdil");

  const noVat = paymentFields({ popis: "X", castka: "1000", druh: "income", zaplaceno: "2026-11-28", sazba: "" });
  assert.equal(noVat.sazba, null, "bez sazby se rozpad neeviduje (neplatce)");
  assert.equal(noVat.zaklad, null);
  assert.equal(noVat.dph, null);

  const zeroRate = paymentFields({ popis: "X", castka: "1000", druh: "income", zaplaceno: "2026-11-28", sazba: "0" });
  assert.equal(zeroRate.zaklad, null, "sazba 0 = bez rozpadu");
});

/* --- faktury (invoices) --- */

const OK_INVOICE = {
  cislo: "2026-001",
  popis: "Web phase 1",
  klient: "c1",
  zakazka: "j1",
  castka: "32000",
  stav: "unpaid",
  vystaveno: "2026-03-01",
  splatnost: "2026-03-15",
  zaplaceno: "",
};

test("validateInvoice: nezaplacena i zaplacena faktura", () => {
  assert.deepEqual(validateInvoice(OK_INVOICE), {});
  assert.deepEqual(
    validateInvoice({ ...OK_INVOICE, cislo: "", popis: "Consulting", stav: "paid", zaplaceno: "2026-03-10" }),
    {}
  );
});

test("validateInvoice: foreign currency requires a valid locked historical rate", () => {
  assert.ok(validateInvoice({ ...OK_INVOICE, mena: "GBP" }).mena);
  assert.ok(validateInvoice({ ...OK_INVOICE, mena: "EUR" }).mena);
  assert.deepEqual(validateInvoice({
    ...OK_INVOICE, mena: "EUR", kurzDatum: "2026-02-27", kurzProDatum: "2026-03-01", kurzCzk: 25.2,
  }), {});
});

test("validateInvoice: chybejici cislo i popis, spatna castka a chybejici datum uhrady", () => {
  const bad = validateInvoice({
    cislo: " ",
    popis: "",
    castka: "-5",
    stav: "paid",
    vystaveno: "bad",
    splatnost: "2026-02-30",
    zaplaceno: "",
  });
  assert.deepEqual(Object.keys(bad).sort(), ["castka", "cislo", "splatnost", "vystaveno", "zaplaceno"]);
  assert.ok(validateInvoice({ ...OK_INVOICE, stav: "draft" }).stav);
});

test("invoiceFields: persists original currency and locked CZK conversion in data", () => {
  const fields = invoiceFields({
    ...OK_INVOICE, mena: "EUR", kurzDatum: "2026-02-27", kurzProDatum: "2026-03-01", kurzCzk: 25.2,
  }, { note: "keep" });
  assert.equal(fields.castka, 32000);
  assert.equal(fields.data.mena, "EUR");
  assert.equal(fields.data.kurzDatum, "2026-02-27");
  assert.equal(fields.data.kurzProDatum, "2026-03-01");
  assert.equal(fields.data.kurzCzk, 25.2);
  assert.equal(fields.data.castkaCzk, 806400);
  assert.equal(fields.data.note, "keep");
});

test("invoiceFields: nezaplacena faktura vynuluje zaplaceno, zaplacena je zachova", () => {
  const unpaid = invoiceFields({ ...OK_INVOICE, zaplaceno: "2026-03-10" }, { note: "x" });
  assert.equal(unpaid.zaplaceno, null);
  assert.equal(unpaid.castka, 32000);
  assert.equal(unpaid.stav, "unpaid");
  assert.deepEqual(unpaid.data, { note: "x", popis: "Web phase 1" });

  const paid = invoiceFields({ ...OK_INVOICE, popis: "", stav: "paid", zaplaceno: "2026-03-10" }, unpaid.data);
  assert.equal(paid.zaplaceno, "2026-03-10");
  assert.equal(paid.popis, null);
  assert.deepEqual(paid.data, { note: "x" });
});

/* --- terminy / ukoly (ukoly -> deadlines) --- */

test("validateDeadline: vyzaduje text a kontroluje datum i prioritu", () => {
  assert.deepEqual(validateDeadline({ text: "Ship release", deadline: "2026-04-01", priorita: "1" }), {});
  assert.deepEqual(validateDeadline({ nazev: "Alias title", termin: "" }), {});
  assert.ok(validateDeadline({ text: "  " }).text);
  assert.ok(validateDeadline({ text: "A", deadline: "2026-99-01" }).deadline);
  assert.ok(validateDeadline({ text: "A", priorita: "0" }).priorita);
  assert.ok(validateDeadline({ text: "A", priorita: "4" }).priorita);
});

test("deadlineFields: sloupce ukoly + vazby zakazka/klient + kompatibilita s focusScore", () => {
  const open = deadlineFields(
    { text: " Send proposal ", deadline: "2026-04-10", priorita: "2", hotovo: false, zakazka: "j1", klient: "", poznamka: "PDF" },
    { tag: "sales" }
  );
  assert.deepEqual(open, {
    text: "Send proposal",
    priorita: 2,
    deadline: "2026-04-10",
    hotovo: false,
    zakazka: "j1",
    klient: null,
    data: { tag: "sales", poznamka: "PDF" },
  });
  const done = deadlineFields({ text: "Kickoff", hotovo: true });
  assert.equal(done.hotovo, true);
  assert.equal(done.priorita, null);
  assert.equal(done.deadline, null);
  assert.equal(focusScore({ jobs: [], deadlines: [open, done] }), 50);
});

/* --- sliby (sliby -> promises) --- */

test("validatePromise a promiseFields: sloupce tabulky sliby", () => {
  assert.deepEqual(validatePromise({ text: "Deliver audit", komu: "Acme", termin: "2026-04-15", splneno: "" }), {});
  assert.ok(validatePromise({ text: "" }).text);
  assert.ok(validatePromise({ text: "X", termin: "15/04/2026" }).termin);
  assert.ok(validatePromise({ text: "X", splneno: "nope" }).splneno);

  const rec = promiseFields({
    text: " Deliver audit ",
    komu: " Acme ",
    termin: "2026-04-15",
    splneno: "",
    poznamka: "By Friday",
  });
  assert.deepEqual(rec, {
    text: "Deliver audit",
    komu: "Acme",
    termin: "2026-04-15",
    splneno: null,
    data: { poznamka: "By Friday" },
  });
});

/* --- CSV import plateb --- */

test("synthetic generic CSV sample parses as explicit CZK rows", () => {
  const csv = readFileSync(
    new URL("../../docs/examples/cash-import-synthetic-generic.csv", import.meta.url),
    "utf8"
  );
  const out = parseCashCSV(csv);

  assert.deepEqual(out.errors, []);
  assert.equal(out.skipped, 0);
  assert.deepEqual(
    out.rows.map((row) => [
      row.castka,
      row.druh,
      row.zaplaceno,
      row.data.importReference,
      row.data.mena,
    ]),
    [
      [12500.5, "income", "2026-11-20", "SYN-IN-001", "CZK"],
      [-349.9, "expense", "2026-11-21", "SYN-OUT-001", "CZK"],
    ]
  );
  assert.equal(cashCsvNeedsCzkConfirmation(out.rows), false);
});

test("parseCashCSV keeps external references separate from invoice numbers", () => {
  const csv = [
    "\uFEFFDate,Description,Amount,Reference",
    '2026-03-01T14:22:00Z,"Acme, Inc. - ""Phase 1""",25000,INV-01',
    '2026-03-02,"Cloud hosting",-1250.50,',
  ].join("\r\n");

  const out = parseCashCSV(csv);
  assert.equal(out.skipped, 0);
  assert.deepEqual(out.errors, []);
  assert.equal(out.rows.length, 2);
  /* platby_cislo_key je unique - importovana reference nesmi do cislo,
     zije jen v data.importReference (E6 politika). */
  assert.deepEqual(out.rows[0], {
    zakazka: null,
    cislo: null,
    castka: 25000,
    druh: "income",
    zaplaceno: "2026-03-01",
    zaklad: null,
    sazba: null,
    dph: null,
    data: {
      popis: 'Acme, Inc. - "Phase 1"',
      typ: "income",
      mena: "CZK",
      importKey: out.rows[0].data.importKey,
      importSource: "cash-csv",
      importReference: "INV-01",
    },
  });
  assert.deepEqual(out.rows[1], {
    zakazka: null,
    cislo: null,
    castka: -1250.5,
    druh: "expense",
    zaplaceno: "2026-03-02",
    zaklad: null,
    sazba: null,
    dph: null,
    data: {
      popis: "Cloud hosting",
      typ: "expense",
      mena: "CZK",
      importKey: out.rows[1].data.importKey,
      importSource: "cash-csv",
    },
  });
});

test("parseCashCSV imports mixed currencies EUR and USD explicitly", () => {
  const out = parseCashCSV(
    [
      "Date,Description,Amount,Currency",
      "2026-03-01,Euro purchase,100,EUR",
      "2026-03-02,Dollar subscription,25,USD",
      "2026-03-03,Czech fee,50,CZK",
    ].join("\n")
  );

  assert.deepEqual(out.errors, []);
  assert.equal(out.skipped, 0);
  assert.deepEqual(
    out.rows.map((row) => [row.data.mena, row.castka, !!row.data.currencyExplicit]),
    [["EUR", 100, true], ["USD", 25, true], ["CZK", 50, true]]
  );
  assert.equal(cashCsvNeedsCzkConfirmation(out.rows), false);
});

test("parseCashCSV recognizes compound currency headers", () => {
  for (const header of ["OriginalCurrency", "CurrencyCode"]) {
    const out = parseCashCSV(
      `Date,Description,Amount,${header}\n2026-03-01,Euro purchase,50,EUR`
    );

    assert.deepEqual(out.errors, []);
    assert.equal(out.rows.length, 1);
    assert.equal(out.rows[0].data.mena, "EUR");
    assert.equal(out.rows[0].data.currencyExplicit, true);
  }
});

test("parseCashCSV parses currency embedded in the amount", () => {
  const out = parseCashCSV(
    [
      "Date,Description,Amount",
      "2026-03-01,Euro suffix,100EUR",
      "2026-03-02,Euro prefix,EUR200",
      "2026-03-03,Czech fee,50CZK",
      "2026-03-04,Dollar fee,\"$99\"",
    ].join("\n")
  );

  assert.deepEqual(out.errors, []);
  assert.equal(out.rows.length, 4);
  assert.deepEqual(
    out.rows.map((row) => [row.data.mena, row.castka]),
    [["EUR", 100], ["EUR", 200], ["CZK", 50], ["USD", 99]]
  );
  assert.ok(out.rows.every((row) => row.data.currencyExplicit));
});

test("parseCashCSV skips rows with unsupported currency individually", () => {
  const out = parseCashCSV(
    [
      "Date,Description,Amount,Currency",
      "2026-03-01,Pound purchase,100,GBP",
      "2026-03-02,Czech fee,50,CZK",
    ].join("\n")
  );

  assert.equal(out.rows.length, 1);
  assert.equal(out.rows[0].data.mena, "CZK");
  assert.equal(out.skipped, 1);
  assert.deepEqual(out.errors, ["Row 2: unsupported currency GBP."]);
});

test("parseCashCSV rejects rows with conflicting currency labels", () => {
  const out = parseCashCSV(
    [
      "Date,Description,Amount,Currency",
      "2026-03-01,Conflicting labels,50EUR,CZK",
    ].join("\n")
  );

  assert.deepEqual(out.rows, []);
  assert.equal(out.skipped, 1);
  assert.deepEqual(out.errors, ["Row 2: conflicting currency labels CZK and EUR."]);
});

test("parseCashCSV dedupe key separates currencies and uses transaction ids", () => {
  const out = parseCashCSV(
    [
      "Date,Description,Amount,Currency,Transaction ID",
      "2026-03-01,Fee,50,CZK,tx-1",
      "2026-03-01,Fee,50,CZK,tx-1",
    ].join("\n")
  );

  assert.equal(out.rows.length, 2);
  assert.equal(out.rows[0].data.importKey, "bank:tx-1");
  assert.equal(out.rows[1].data.importKey, "bank:tx-1");
});

test("parseCashCSV retains explicit Czech-crown amounts as CZK", () => {
  const out = parseCashCSV("Date,Description,Amount\n2026-03-01,Fee,50 Kč");

  assert.equal(out.skipped, 0);
  assert.equal(out.rows.length, 1);
  assert.equal(out.rows[0].castka, 50);
  assert.equal(out.rows[0].data.mena, "CZK");
});

test("currencyless CSV rows require explicit CZK confirmation", () => {
  const explicitCzk = parseCashCSV("Date,Description,Amount,Currency\n2026-03-01,Fee,50,CZK").rows;
  const noCurrency = parseCashCSV("Date,Description,Amount\n2026-03-01,Fee,50").rows;

  assert.equal(cashCsvNeedsCzkConfirmation(explicitCzk), false);
  assert.equal(cashCsvNeedsCzkConfirmation(noCurrency), true);
  assert.equal(cashCsvNeedsCzkConfirmation([]), false);
});

test("cash CSV read guard ignores completions from previous file selections", () => {
  const guard = createCashCsvReadGuard();
  const firstRead = guard.begin();
  const secondRead = guard.begin();

  assert.equal(guard.isCurrent(firstRead), false);
  assert.equal(guard.isCurrent(secondRead), true);
  guard.invalidate();
  assert.equal(guard.isCurrent(secondRead), false);
});

test("confirmCashCsvRowsAsCzk returns copied rows and preserves existing metadata", () => {
  const rows = [{ castka: 50, data: { popis: "Fee", importSource: "cash-csv" } }];
  const confirmed = confirmCashCsvRowsAsCzk(rows);

  assert.notEqual(confirmed, rows);
  assert.notEqual(confirmed[0], rows[0]);
  assert.deepEqual(confirmed[0], {
    castka: 50,
    data: { popis: "Fee", importSource: "cash-csv", mena: "CZK" },
  });
  assert.equal(rows[0].data.mena, undefined);
});

test("findCashCsvInvoiceCandidates suggests only exact trimmed references to active invoices", () => {
  const rows = [
    { data: { importReference: " INV-001 " } },
    { data: { importReference: "inv-001" } },
    { data: { importReference: "REF-OTHER" } },
    { data: {} },
  ];
  const invoices = [
    { id: "invoice-1", cislo: "INV-001", smazano: false },
    { id: "invoice-deleted", cislo: "INV-001", smazano: true },
    { id: "invoice-2", cislo: "REF-OTHER", smazano: false },
    { cislo: "INV-001", smazano: false },
  ];
  const beforeRows = structuredClone(rows);
  const beforeInvoices = structuredClone(invoices);

  assert.deepEqual(findCashCsvInvoiceCandidates(rows, invoices), [
    { rowIndex: 0, reference: "INV-001", invoices: [{ id: "invoice-1", cislo: "INV-001" }] },
    { rowIndex: 2, reference: "REF-OTHER", invoices: [{ id: "invoice-2", cislo: "REF-OTHER" }] },
  ]);
  assert.deepEqual(rows, beforeRows);
  assert.deepEqual(invoices, beforeInvoices);
});


test("cashCsvUndoIds returns only IDs from records created by the import", () => {
  const created = [{ id: "payment-1" }, null, {}, { id: "payment-2" }, { id: "" }];
  const before = structuredClone(created);

  assert.deepEqual(cashCsvUndoIds(created), ["payment-1", "payment-2"]);
  assert.deepEqual(cashCsvUndoIds(null), []);
  assert.deepEqual(created, before);
});

test("findCashCsvDuplicateCandidates flags matching existing and repeated imported rows only", () => {
  const rows = [
    { zaplaceno: "2026-03-01", castka: -50, druh: "expense", data: { popis: "Nájem" } },
    { zaplaceno: "2026-03-01", castka: -50, druh: "expense", data: { popis: "Najem" } },
    { zaplaceno: "2026-03-02", castka: 50, druh: "income", data: { popis: "Client A" } },
  ];
  const existing = [
    { id: "existing-1", zaplaceno: "2026-03-01", castka: -50, druh: "expense", data: { popis: "Najem" } },
    { id: "existing-2", zaplaceno: "2026-03-02", castka: 50, druh: "income", data: { popis: "Other client" } },
  ];
  const candidates = findCashCsvDuplicateCandidates(rows, existing);

  assert.deepEqual(candidates, [
    {
      rowIndex: 0,
      existingMatches: [
        { date: "2026-03-01", amount: 50, direction: "expense", description: "Najem", currency: "CZK" },
      ],
      earlierImportIndexes: [],
    },
    {
      rowIndex: 1,
      existingMatches: [
        { date: "2026-03-01", amount: 50, direction: "expense", description: "Najem", currency: "CZK" },
      ],
      earlierImportIndexes: [0],
    },
    { rowIndex: 2, existingMatches: [], earlierImportIndexes: [] },
  ]);
  assert.equal(rows[0].data.popis, "Nájem");
});

test("findCashCsvDuplicateCandidates ignores deleted payments and separates currencies", () => {
  const rows = [{ zaplaceno: "2026-03-01", castka: 50, druh: "income", data: { popis: "Fee", mena: "CZK" } }];
  const existing = [
    { zaplaceno: "2026-03-01", castka: 50, druh: "income", smazano: "2026-03-02", data: { popis: "Fee" } },
    { zaplaceno: "2026-03-01", castka: 50, druh: "income", data: { popis: "Fee", mena: "EUR" } },
    { zaplaceno: "2026-03-01", castka: -50, druh: "expense", data: { popis: "Fee" } },
  ];

  assert.deepEqual(findCashCsvDuplicateCandidates(rows, existing), [
    { rowIndex: 0, existingMatches: [], earlierImportIndexes: [] },
  ]);
});

test("parseCashCSV: strednik, ceske datum, desetinna carka a sloupec druh", () => {
  const csv = [
    "Datum;Popis;Castka;Druh",
    "4. 3. 2026;Faktura 12;12 500,00;prijem",
    "05.03.2026;Kancelar;3 200,50;expense",
  ].join("\n");

  const out = parseCashCSV(csv);
  assert.equal(out.skipped, 0);
  assert.equal(out.rows.length, 2);
  assert.equal(out.rows[0].zaplaceno, "2026-03-04");
  assert.equal(out.rows[0].castka, 12500);
  assert.equal(out.rows[0].druh, "income");
  assert.equal(out.rows[1].zaplaceno, "2026-03-05");
  assert.equal(out.rows[1].castka, -3200.5);
  assert.equal(out.rows[1].druh, "expense");
});

test("parseCashCSV: uchova menu a identifikator bankovni transakce pro opakovany import", () => {
  const csv = [
    "Transaction ID,Date,Description,Amount,Currency,Reference",
    "tx-123,2026-03-01,Retainer,100,EUR,INV-1",
  ].join("\n");
  const [row] = parseCashCSV(csv).rows;
  assert.equal(row.castka, 100);
  assert.equal(row.data.mena, "EUR");
  assert.equal(row.data.importKey, "bank:tx-123");
  /* platby_cislo_key unique - reference nikdy v cislo, jen v importReference. */
  assert.equal(row.cislo, null);
  assert.equal(row.data.importReference, "INV-1");
});

test("parseCashCSV: fallback identity is deterministic but keeps repeated same-day transactions distinct", () => {
  const csv = [
    "date,description,amount,currency",
    "2026-03-01,Same transfer,100,USD",
    "2026-03-01,Same transfer,100,USD",
  ].join("\n");
  const first = parseCashCSV(csv).rows.map((row) => row.data.importKey);
  const second = parseCashCSV(csv).rows.map((row) => row.data.importKey);
  assert.deepEqual(first, second);
  assert.equal(new Set(first).size, 2);
});

test("parseCashCSV: unsupported currency is rejected instead of treated as CZK", () => {
  const out = parseCashCSV("date,description,amount,currency\n2026-03-01,Payment,100,GBP");
  assert.equal(out.rows.length, 0);
  assert.equal(out.skipped, 1);
  assert.match(out.errors[0], /unsupported currency/i);
});

test("parseCashCSV: preskoci vadne radky a nikdy nevymysli popis ani castku", () => {
  const csv = [
    "date,title,amount",
    "bad-date,Valid title,100",
    "2026-03-01,Zero row,0",
    "2026-03-01,   ,500",
    "2026-03-03,Real payment,900",
  ].join("\n");

  const out = parseCashCSV(csv);
  assert.equal(out.rows.length, 1);
  assert.equal(out.skipped, 3);
  assert.equal(out.errors.length, 3);
  assert.equal(out.rows[0].data.popis, "Real payment");
});

test("parseCashCSV: prazdny vstup, chybejici hlavicka a neuzavrena uvozovka", () => {
  assert.deepEqual(parseCashCSV(""), { rows: [], skipped: 0, errors: [] });
  assert.deepEqual(parseCashCSV("   \n  "), { rows: [], skipped: 0, errors: [] });
  assert.equal(parseCashCSV("foo,bar\n1,2").errors.length, 1);
  assert.equal(parseCashCSV('date,description,amount\n2026-03-01,"unclosed,100').errors.length, 1);
});

/* --- bankovni CSV export (guest-mode bankovni import bez edge fn) --- */

test("parseCashCSV: bankovni export - diakritika v hlavickach a ceske formaty", () => {
  /* Bankovni export: stredniky, cp1250-friendly diakritika,
     ceska datova a ciselna formatovani, sloupce Popis casto prazdne. */
  const bankCsv = [
    '"Datum";"Objem";"Měna";"Protiúčet";"Název protiúčtu";"VS";"Popis";"Zpráva pro příjemce";"ID pokynu"',
    '"05.12.2026";"15 000,00";"CZK";"123456789";"Jan Novák";"20261201";"";"Faktura 2026-04";"271828"',
    '"07.12.2026";"-349,90";"CZK";"987654321";"Alza.cz s.r.o.";"";"";"Nákup kancelář";"271829"',
  ].join("\n");
  const res = parseCashCSV(bankCsv);
  assert.equal(res.skipped, 0);
  assert.equal(res.rows.length, 2);
  const [prijem, vydaj] = res.rows;
  assert.equal(prijem.data.popis, "Faktura 2026-04");
  assert.equal(prijem.druh, "income");
  assert.equal(prijem.zaplaceno, "2026-12-05");
  assert.equal(prijem.data.mena, "CZK");
  assert.equal(prijem.data.importReference, "20261201");
  assert.equal(vydaj.data.popis, "Nákup kancelář");
  assert.equal(vydaj.druh, "expense");
  assert.equal(vydaj.data.mena, "CZK");
});

test("parseCashCSV: popis fallback - zprava pred prazdnym popisem, nazev protiuctu jako posledni zachrana", () => {
  const csv = [
    '"Datum";"Objem";"Měna";"Protiúčet";"Název protiúčtu";"Popis";"Zpráva pro příjemce"',
    '"05.12.2026";"100,00";"CZK";"111";"Lidl";"";""',
    '"06.12.2026";"200,00";"CZK";"222";"Kaufland";"";"Potraviny týden"',
    '"07.12.2026";"300,00";"CZK";"333";"Shell";"Tankování firemní";"Za benzín"',
  ].join("\n");
  const res = parseCashCSV(csv);
  assert.equal(res.rows.length, 3);
  /* Obe prazdne -> jmeno protistrany, ne cislo uctu. */
  assert.equal(res.rows[0].data.popis, "Lidl");
  /* Popis prazdny -> zprava pro prijemce. */
  assert.equal(res.rows[1].data.popis, "Potraviny týden");
  /* Popis vyplneny -> ma prednost (v ramci primarni skupiny poradi sloupcu). */
  assert.equal(res.rows[2].data.popis, "Tankování firemní");
});

test("parseCashCSV: Stripe/en formaty zustavaji netknute po rozsireni fallbacku", () => {
  const csv = "date,description,amount,currency\n2026-03-01,Stripe payout,1500,CZK";
  const res = parseCashCSV(csv);
  assert.equal(res.rows.length, 1);
  assert.equal(res.rows[0].data.popis, "Stripe payout");
});

/* --- validace JSON zalohy pracovniho prostoru --- */

test("validateWorkspaceBackup: plna obalka s marketData a portfolioHoldings", () => {
  const payload = JSON.stringify({
    version: 1,
    exportedAt: "2026-03-05T10:00:00.000Z",
    storeData: {
      jobs: [{ id: "j1", nazev: "Web" }],
      payments: [{ id: "p1", castka: 1000 }],
    },
    marketData: {
      watchlist: ["bitcoin"],
      alerts: [{ id: "a1", coinId: "bitcoin", target: 90000 }],
    },
    portfolioHoldings: [{ id: "h1", coinId: "bitcoin", amount: 0.5, priceBuy: 60000 }],
  });

  const res = validateWorkspaceBackup(payload);
  assert.equal(res.ok, true);
  assert.equal(res.storeData.jobs.length, 1);
  assert.equal(res.storeData.payments.length, 1);
  assert.deepEqual(res.storeData.clients, []);
  assert.deepEqual(res.marketData.watchlist, ["bitcoin"]);
  assert.equal(res.portfolioHoldings.length, 1);
});

test("validateWorkspaceBackup: growth kolekce preziji roundtrip - data-loss regrese", () => {
  /* Regrese: KOLEKCE_ZALOHY kdysi chybely proposals/contracts/leads/contacts,
     takze restore zalohy TISE mazal celou CRM pipeline. Test pokryva vsechny
     growth kolekce najednou - kdyby nektera vypadla ze seznamu, spadne. */
  const payload = {
    version: 1,
    storeData: {
      jobs: [],
      leads: [{ id: "l1", jmeno: "Tereza", stav: "won" }],
      proposals: [{ id: "p1", nazev: "Web redesign", castka: 120000 }],
      contracts: [{ id: "c1", nazev: "Retainer", cyklus: "monthly" }],
      contacts: [{ id: "k1", jmeno: "Kontakt A" }],
    },
  };
  const res = validateWorkspaceBackup(JSON.stringify(payload));
  assert.equal(res.ok, true);
  assert.equal(res.storeData.leads.length, 1);
  assert.equal(res.storeData.leads[0].jmeno, "Tereza");
  assert.equal(res.storeData.proposals.length, 1);
  assert.equal(res.storeData.contracts.length, 1);
  assert.equal(res.storeData.contacts.length, 1);
});

test("validateWorkspaceBackup: kryje vsechny store kolekce - udrzba parity s EMPTY", () => {
  /* Paritni hlidac: EMPTY v store.js definuje kolekce workspace. Kdyz pribyde
     nova kolekce a KOLEKCE_ZALOHY se neudrzi, tento test spadne drive, nez
     se data-loss zopakuje. store.js nemuze importovat records (cyklus), takze
     kontrola zije v testu - jedinem miste, kde oba moduly muzeme nacist. */
  const payload = { version: 1, storeData: {} };
  const klice = ["jobs", "invoices", "clients", "notes", "promises", "deadlines",
    "payments", "subscriptions", "activities", "proposals", "contracts", "leads", "contacts"];
  for (const klic of klice) {
    payload.storeData[klic] = [{ id: "x" }];
  }
  const res = validateWorkspaceBackup(JSON.stringify(payload));
  assert.equal(res.ok, true);
  for (const klic of klice) {
    assert.equal(res.storeData[klic].length, 1, "kolekce " + klic + " musi prezit validaci");
  }
});

test("validateWorkspaceBackup: prijima i samotny storeData objekt", () => {
  const res = validateWorkspaceBackup({ clients: [{ id: "c1", jmeno: "Acme" }] });
  assert.equal(res.ok, true);
  assert.equal(res.storeData.clients[0].jmeno, "Acme");
  assert.deepEqual(res.storeData.jobs, []);
  assert.equal(res.marketData, null);
  assert.equal(res.portfolioHoldings, null);
});

test("validateWorkspaceBackup: odmitne poskozeny JSON, cizi soubor i vadne kolekce", () => {
  assert.equal(validateWorkspaceBackup("").ok, false);
  assert.equal(validateWorkspaceBackup("{broken").ok, false);
  assert.equal(validateWorkspaceBackup("[]").ok, false);
  assert.equal(validateWorkspaceBackup({ name: "unrelated-package", version: "1.0.0" }).ok, false);
  assert.equal(validateWorkspaceBackup({ storeData: {} }).ok, false);
  assert.equal(validateWorkspaceBackup({ storeData: { other: [] } }).ok, false);
  assert.equal(validateWorkspaceBackup({ storeData: { jobs: [] } }).ok, true);
  assert.equal(validateWorkspaceBackup({ storeData: { jobs: "not-array" } }).ok, false);
  assert.equal(validateWorkspaceBackup({ storeData: { jobs: [null] } }).ok, false);
  assert.equal(validateWorkspaceBackup({ storeData: { jobs: [] }, portfolioHoldings: "bad" }).ok, false);
});

test("validateWorkspaceBackup: odmitne zkorumpovane typy klicovych poli", () => {
  /* castka jako neciselny text by se po restore dostala do reportu a rozpadla
     by finance prepocty - zaloha se musi zamitnout se srozumitelnou chybou */
  const badAmount = { storeData: { payments: [{ id: "p1", castka: "abc" }] } };
  const res = validateWorkspaceBackup(badAmount);
  assert.equal(res.ok, false);
  assert.match(res.error, /castka/);
  assert.match(res.error, /payments/);

  /* ciselne retezce jsou zpetne kompatibilni, zaloha projde */
  assert.equal(validateWorkspaceBackup({ storeData: { payments: [{ id: "p1", castka: "1200" }] } }).ok, true);
  assert.equal(validateWorkspaceBackup({ storeData: { payments: [{ id: "p1", castka: 1200 }] } }).ok, true);
  assert.equal(validateWorkspaceBackup({ storeData: { payments: [{ id: "p1", castka: null }] } }).ok, true);
  assert.equal(validateWorkspaceBackup({ storeData: { payments: [{ id: "p1" }] } }).ok, true);

  /* numericke pole jako objekt nebo boolean = zkorumpovana zaloha */
  assert.equal(validateWorkspaceBackup({ storeData: { jobs: [{ id: "j1", odhad: { x: 1 } }] } }).ok, false);
  assert.equal(validateWorkspaceBackup({ storeData: { jobs: [{ id: "j1", zaloha: true }] } }).ok, false);
  assert.equal(validateWorkspaceBackup({ storeData: { invoices: [{ id: "i1", castka: NaN }] } }).ok, false);

  /* minuty v timesheet datach */
  assert.equal(validateWorkspaceBackup({ storeData: { jobs: [{ id: "j1", minutes: "abc" }] } }).ok, false);
  assert.equal(validateWorkspaceBackup({ storeData: { jobs: [{ id: "j1", minutes: 90 }] } }).ok, true);
});

test("validateWorkspaceBackup: odmitne poskozena datumova pole a cenatyp", () => {
  /* zaplaceno musi byt textova datumova hodnota, ne cislo */
  const badDate = validateWorkspaceBackup({ storeData: { invoices: [{ id: "i1", zaplaceno: 42 }] } });
  assert.equal(badDate.ok, false);
  assert.match(badDate.error, /zaplaceno/);

  /* nevalidni kalendarni text je take zkorumpovany */
  assert.equal(validateWorkspaceBackup({ storeData: { jobs: [{ id: "j1", termin: "nevim" }] } }).ok, false);
  assert.equal(validateWorkspaceBackup({ storeData: { jobs: [{ id: "j1", termin: "2026-02-30" }] } }).ok, false);

  /* platne hodnoty projdou vcetne ISO timestampu a null */
  assert.equal(validateWorkspaceBackup({ storeData: { jobs: [{ id: "j1", termin: "2026-11-29" }] } }).ok, true);
  assert.equal(validateWorkspaceBackup({ storeData: { jobs: [{ id: "j1", termin: "2026-11-29T10:00:00.000Z" }] } }).ok, true);
  assert.equal(validateWorkspaceBackup({ storeData: { jobs: [{ id: "j1", termin: null }] } }).ok, true);

  /* cenatyp zna jen fixed/hourly (stejne jako jobFields), jine hodnoty zamitnout */
  assert.equal(validateWorkspaceBackup({ storeData: { jobs: [{ id: "j1", cenatyp: "monthly" }] } }).ok, false);
  assert.equal(validateWorkspaceBackup({ storeData: { jobs: [{ id: "j1", cenatyp: "fixed" }] } }).ok, true);
  assert.equal(validateWorkspaceBackup({ storeData: { jobs: [{ id: "j1", cenatyp: "hourly" }] } }).ok, true);
  assert.equal(validateWorkspaceBackup({ storeData: { jobs: [{ id: "j1" }] } }).ok, true);
});

test("validateWorkspaceBackup: platne plne zalohy projdou beze zmeny", () => {
  const res = validateWorkspaceBackup({
    storeData: {
      invoices: [{ id: "i1", cislo: "2026-001", castka: 12000, zaplaceno: "2026-11-01", vystaveno: "2026-10-01" }],
      clients: [{ id: "c1", jmeno: "Acme" }],
      activities: [{ id: "a1", minutes: 45, datum: "2026-11-20" }],
    },
  });
  assert.equal(res.ok, true);
  assert.equal(res.storeData.invoices[0].castka, 12000);
});

test("buildRestoreData: re-stampuje znemeno na cas obnovy a zachova obsah radku", () => {
  const backup = {
    jobs: [
      { id: "j1", nazev: "Web", zmeneno: "2025-01-01T00:00:00.000Z", smazano: false },
      { id: "j2", nazev: "Logo", zmeneno: "2024-06-15T10:00:00.000Z", smazano: true },
    ],
    clients: [{ id: "c1", jmeno: "Acme", zmeneno: "2025-03-01T00:00:00.000Z" }],
  };
  const restored = buildRestoreData(backup, ["jobs", "clients", "invoices"], new Date("2026-11-27T12:00:00.000Z"));
  assert.equal(restored.jobs[0].zmeneno, "2026-11-27T12:00:00.000Z");
  assert.equal(restored.jobs[1].zmeneno, "2026-11-27T12:00:00.000Z");
  assert.equal(restored.clients[0].zmeneno, "2026-11-27T12:00:00.000Z");
  /* obsah radku zustava nedotcen - jen znemeno se prepisuje */
  assert.equal(restored.jobs[0].nazev, "Web");
  assert.equal(restored.jobs[1].smazano, true);
  /* chybejici kolekce v zaloze je prazdne pole, ne chyba */
  assert.deepEqual(restored.invoices, []);
  /* radky bez id nechteji zmeny - nemaji co syncovat */
  const noId = buildRestoreData({ jobs: [{ nazev: "orphan", zmeneno: "2020-01-01T00:00:00.000Z" }] }, ["jobs"], new Date("2026-11-27T12:00:00.000Z"));
  assert.equal(noId.jobs[0].zmeneno, "2020-01-01T00:00:00.000Z");
});

test("buildRestoreData: cerstve znemeno vyhraje merge proti starsi serverove verzi", () => {
  /* presne scenar ztraty pred opravou: server ma novejsi verzi radku nez zaloha,
     obnova ale musi vyhrat, protoze uzivatel explicitne zvolil obsah zalohy */
  const backupRow = { id: "x1", text: "from-backup", zmeneno: "2025-01-01T00:00:00.000Z" };
  const serverRow = { id: "x1", text: "on-server", zmeneno: "2026-06-01T00:00:00.000Z" };
  const [restored] = buildRestoreData({ jobs: [backupRow] }, ["jobs"], new Date("2026-11-27T12:00:00.000Z")).jobs;
  const merged = mergeCollection([restored], [serverRow]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].text, "from-backup");
});

test("mergeCollection: pending outbox keys vyhravaji lokalni verzi i proti novejsimu server zmeneno", () => {
  const local = [
    { id: "j-1", nazev: "Lokalni edit", zmeneno: "2026-01-01T10:00:00Z" },
    { id: "j-2", nazev: "Bez pending", zmeneno: "2026-01-01T10:00:00Z" },
  ];
  const server = [
    { id: "j-1", nazev: "Server verze", zmeneno: "2026-06-01T10:00:00Z" },
    { id: "j-2", nazev: "Server verze", zmeneno: "2026-06-01T10:00:00Z" },
  ];
  const pendingKeys = new Set(["jobs:j-1"]);
  const merged = mergeCollection(local, server, { collection: "jobs", pendingKeys });
  const j1 = merged.find((r) => r.id === "j-1");
  const j2 = merged.find((r) => r.id === "j-2");
  assert.equal(j1.nazev, "Lokalni edit", "pending radek drzi lokal");
  assert.equal(j2.nazev, "Server verze", "bez pending klasicke LWW - server novejsi");
});

test("mergeCollection: bez pendingKeys zustava ciste LWW (backward compat)", () => {
  const local = [{ id: "j-1", nazev: "Lokal", zmeneno: "2026-01-01T10:00:00Z" }];
  const server = [{ id: "j-1", nazev: "Server", zmeneno: "2026-06-01T10:00:00Z" }];
  const merged = mergeCollection(local, server);
  assert.equal(merged[0].nazev, "Server");
});

test("buildRestoreOutboxPlan: radky zalohy jdou jako update, chybejici jako tombstone, fronta od nuly", () => {
  const previous = {
    clients: [
      { id: "c-keep", jmeno: "Stary" },
      { id: "c-gone", jmeno: "Zmizi" },
    ],
    jobs: [],
  };
  const restored = {
    clients: [
      { id: "c-keep", jmeno: "Stary", zmeneno: "2026-11-28T00:00:00.000Z" },
      { id: "c-new", jmeno: "Novy", zmeneno: "2026-11-28T00:00:00.000Z" },
    ],
    jobs: [],
  };
  const plan = buildRestoreOutboxPlan(previous, restored, ["clients", "jobs"]);
  const ops = plan.map((p) => p.op + ":" + p.id);
  assert.deepEqual(ops.sort(), ["remove:c-gone", "update:c-keep", "update:c-new"].sort());
  const tombstone = plan.find((p) => p.id === "c-gone");
  assert.equal(tombstone.op, "remove");
  assert.equal(tombstone.record.smazano, true);
  /* Radek oznaceny smazano v zaloze jde jako remove, ne update. */
  const plan2 = buildRestoreOutboxPlan(
    { clients: [] },
    { clients: [{ id: "c-del", smazano: true }] },
    ["clients"]
  );
  assert.equal(plan2[0].op, "remove");
});

test("buildRestoreOutboxPlan: serverIds generuji tombstony za server-only radky", () => {
  const restored = {
    clients: [{ id: "c-keep", jmeno: "Stary", zmeneno: "2026-11-28T00:00:00.000Z" }],
  };
  const serverIds = {
    clients: new Set(["c-keep", "c-cloud-only"]),
  };
  const plan = buildRestoreOutboxPlan({ clients: [] }, restored, ["clients"], serverIds);
  const ops = plan.map((p) => p.op + ":" + p.id).sort();
  assert.deepEqual(ops, ["remove:c-cloud-only", "update:c-keep"]);
  /* Bez serverIds se chovani nemeni - zadny tombstone za cloud-only. */
  const planBez = buildRestoreOutboxPlan({ clients: [] }, restored, ["clients"]);
  assert.deepEqual(planBez.map((p) => p.op + ":" + p.id), ["update:c-keep"]);
  /* Server radek, ktery v zaloze je, tombstone nedostane. */
  const planZachovany = buildRestoreOutboxPlan({ clients: [] }, restored, ["clients"], {
    clients: new Set(["c-keep"]),
  });
  assert.deepEqual(planZachovany.map((p) => p.op + ":" + p.id), ["update:c-keep"]);
});

test("validateWorkspaceBackup: vaultAttachments validace - pole, id, dataBase64", () => {
  const validni = JSON.stringify({
    storeData: { clients: [] },
    vaultAttachments: [{ id: "att-1", entityType: "job", entityId: "j-1", dataBase64: "QUJD" }],
  });
  const overeno = validateWorkspaceBackup(validni);
  assert.equal(overeno.ok, true);
  assert.equal(overeno.vaultAttachments.length, 1);
  /* Zaloha bez vaultAttachments (stary format) projde s null. */
  const stara = validateWorkspaceBackup(JSON.stringify({ storeData: { clients: [] } }));
  assert.equal(stara.ok, true);
  assert.equal(stara.vaultAttachments, null);
  /* Vadne tvary se zamitnou. */
  for (const vadny of [
    { storeData: { clients: [] }, vaultAttachments: "neni-pole" },
    { storeData: { clients: [] }, vaultAttachments: [{ entityType: "job" }] },
    { storeData: { clients: [] }, vaultAttachments: [{ id: "x" }] },
  ]) {
    assert.equal(validateWorkspaceBackup(JSON.stringify(vadny)).ok, false);
  }
});

test("mergeCollection: duplicitni id se dedupluji, vyhrava novejsi zmeneno", () => {
  const local = [
    { id: "x", nazev: "stara", zmeneno: "2026-01-01T00:00:00.000Z" },
    { id: "x", nazev: "nova", zmeneno: "2026-06-01T00:00:00.000Z" },
  ];
  const merged = mergeCollection(local, []);
  assert.equal(merged.filter((r) => r && r.id === "x").length, 1);
  assert.equal(merged.find((r) => r && r.id === "x").nazev, "nova");
  const mergedSrv = mergeCollection([], [
    { id: "y", nazev: "srv-stara", zmeneno: "2026-01-01T00:00:00.000Z" },
    { id: "y", nazev: "srv-nova", zmeneno: "2026-07-01T00:00:00.000Z" },
  ]);
  assert.equal(mergedSrv.length, 1);
  assert.equal(mergedSrv[0].nazev, "srv-nova");
});

test("validateWorkspaceBackup: radky bez id dostanou cerstve id misto zamitnuti", () => {
  const backup = JSON.stringify({ clients: [{ jmeno: "Bez id" }] });
  const res = validateWorkspaceBackup(backup);
  assert.equal(res.ok, true);
  assert.equal(typeof res.storeData.clients[0].id, "string");
  assert.ok(res.storeData.clients[0].id.length > 0);
});

test("validateJob: zaloha a odhad se validuji jako nezaporna cisla", () => {
  const errors = validateJob({ nazev: "Job", faze: "1", zaloha: "abc", odhad: "-50" });
  assert.equal(errors.zaloha, "Deposit must be a number, 0 or more.");
  assert.equal(errors.odhad, "Estimate must be a number, 0 or more.");
  const ok = validateJob({ nazev: "Job", faze: "1", zaloha: "1500", odhad: "8000" });
  assert.deepEqual(ok, {});
});

test("jobFields: cenatyp fixed/hourly a odhad jako cislo", () => {
  const out = jobFields({ nazev: "Web", faze: "3", cenatyp: "hourly", odhad: " 40 " });
  assert.equal(out.cenatyp, "hourly");
  assert.equal(out.odhad, 40);
  const fixed = jobFields({ nazev: "Web", faze: "3", cenatyp: "fixed", odhad: "" });
  assert.equal(fixed.cenatyp, "fixed");
  assert.equal(fixed.odhad, null);
  /* neznamy cenatyp se nezapise - sync kontrakt zna jen fixed/hourly */
  const bad = jobFields({ nazev: "Web", faze: "3", cenatyp: "nonsense" });
  assert.equal(bad.cenatyp, null);
});

test("jobFields: zaloha se normalizuje a persistuje, editace zachova pri undefined", () => {
  /* E2E 2026-12: form zalohu zahazoval, protoze jobFields ji neznal - deposit
     invoicing byl pro realne zakazky nedostupny. */
  const out = jobFields({ nazev: "Web", faze: "1", zaloha: " 5000 " });
  assert.equal(out.zaloha, 5000);
  const empty = jobFields({ nazev: "Web", faze: "1", zaloha: "" });
  assert.equal(empty.zaloha, null);
  const bad = jobFields({ nazev: "Web", faze: "1", zaloha: "abc" });
  assert.equal(bad.zaloha, null);
  const existing = { zaloha: 9000, checklist: [], data: {} };
  const kept = jobFields({ nazev: "Web", faze: "1" }, existing);
  assert.equal(kept.zaloha, 9000, "undefined pri editaci zachova existujici zalohu");
  const cleared = jobFields({ nazev: "Web", faze: "1", zaloha: "" }, existing);
  assert.equal(cleared.zaloha, null, "explicitni smazani vrati null");
});

test("jobFields: editace zachova odhad i cenatyp z existingJob pri undefined", () => {
  const existing = { cenatyp: "fixed", odhad: 8000, dalsiKrok: "x", checklist: [], data: {} };
  const out = jobFields({ nazev: "Web", faze: "3" }, existing);
  assert.equal(out.cenatyp, "fixed");
  assert.equal(out.odhad, 8000);
  /* explicitni zmena prepise */
  const changed = jobFields({ nazev: "Web", faze: "3", cenatyp: "hourly", odhad: "12" }, existing);
  assert.equal(changed.cenatyp, "hourly");
  assert.equal(changed.odhad, 12);
});

/* D110 A6: vazba platba -> faktura pres paymentFields. */
test("paymentFields prenasi vazbu faktura a umi ji odebrat", () => {
  const base = { popis: "Prijem", druh: "income", castka: "100", zaplaceno: "2026-11-01" };
  const linked = paymentFields({ ...base, faktura: "inv-1" }, {});
  assert.equal(linked.data.faktura, "inv-1", "vazba se ulozi do data.faktura");
  const cleared = paymentFields({ ...base, faktura: "" }, { faktura: "inv-1", popis: "x" });
  assert.ok(!("faktura" in cleared.data), "prazdna volba vazbu odebere");
  const untouched = paymentFields(base, { faktura: "inv-1" });
  assert.equal(untouched.data.faktura, "inv-1", "vstup bez klice faktura vazbu zachova");
});

test("paymentFields: variabilni symbol nezavisi na pritomnosti vazby faktury", () => {
  assert.equal(paymentFields({ vs: "00123" }).data.vs, "00123");
  assert.equal(paymentFields({ vs: "" }, { vs: "00123" }).data.vs, undefined);
});

/* D110 B2-faktury: sazba DPH na fakture se persistuje v data.dphSazba,
   dopocitane hodnoty v data.zakladDph a data.dphCastka; bez sazby se klice maze. */
test("invoiceFields: dph sazba se persistuje a dopocita zaklad", () => {
  const fields = invoiceFields({ ...OK_INVOICE, dphSazba: "21" }, {});
  assert.equal(fields.data.dphSazba, 21);
  assert.equal(fields.data.zakladDph, 26446.28);
  assert.equal(fields.data.dphCastka, 5553.72);

  const noRate = invoiceFields({ ...OK_INVOICE, dphSazba: "" }, { dphSazba: 21, zakladDph: 1, dphCastka: 1 });
  assert.equal(noRate.data.dphSazba, undefined);
  assert.equal(noRate.data.zakladDph, undefined);
  assert.equal(noRate.data.dphCastka, undefined);

  const existing = invoiceFields({ ...OK_INVOICE }, { dphSazba: 12, zakladDph: 100, dphCastka: 12 });
  assert.equal(existing.data.dphSazba, 12, "bez klice ve vstupu se existujici sazba zachova");
});

/* D110 B6-ico: ICO/DIC klienta se persistuji v data - potrebne pro ceske
   faktury (odberatel s ICO je povinna nalexitost danoveho dokladu). */
test("clientFields: ico a dic se persistuji v data, prazdne se maze", () => {
  const fields = clientFields({ jmeno: "Klient", ico: "12345678", dic: "CZ12345678" }, {});
  assert.equal(fields.data.ico, "12345678");
  assert.equal(fields.data.dic, "CZ12345678");

  const cleared = clientFields({ jmeno: "Klient", ico: "", dic: "", web: "w.cz" }, { ico: "1", dic: "X" });
  assert.equal(cleared.data.ico, undefined);
  assert.equal(cleared.data.dic, undefined);
  assert.equal(cleared.data.web, "w.cz", "ostatni data zustavaji");

  const noKeys = clientFields({ jmeno: "Klient", web: "w.cz" }, { ico: "111", dic: "CZ1" });
  assert.equal(noKeys.data.ico, "111", "bez klicu ve vstupu se existujici ico zachova");
});

/* Vychozi sazba 21% pro platce: nova faktura vytvarena programove (time
   billing, recurring) dostane sazbu, pokud ji uzivatel nezmenil. Aplikuje
   se jen kdyz se klic ve vstupu vubec nevyskytuje. */
test("invoiceFieldsWithDefaults: nova faktura pro platce dostane sazbu 21", () => {
  const fields = invoiceFieldsWithDefaults({ cislo: "X", castka: 12100, stav: "unpaid" }, {}, { vatPayer: true });
  assert.equal(fields.data.dphSazba, 21);
  assert.equal(fields.data.zakladDph, 10000);

  const explicit = invoiceFieldsWithDefaults({ cislo: "X", castka: 12100, stav: "unpaid", dphSazba: "12" }, {}, { vatPayer: true });
  assert.equal(explicit.data.dphSazba, 12, "explicitni volba uzivatele vitezi");

  const cleared = invoiceFieldsWithDefaults({ cislo: "X", castka: 100, stav: "unpaid", dphSazba: "" }, {}, { vatPayer: true });
  assert.equal(cleared.data.dphSazba, undefined, "uzivatel muze rozpad zrusit");

  const nonPayer = invoiceFieldsWithDefaults({ cislo: "X", castka: 100, stav: "unpaid" }, {}, { vatPayer: false });
  assert.equal(nonPayer.data.dphSazba, undefined);
});

/* D110 A6-fix: auto-reconcile pri editaci navazane platby nesmi zapocitat
   jeji castku dvakrat (snapshot obsahuje starou hodnotu, fields novou). */

test("shouldMarkInvoicePaid: editace navazane platby nepocita castku dvakrat", () => {
  const invId = "inv-1";
  const invoice = { id: invId, castka: 1000, stav: "unpaid", data: { mena: "CZK" } };
  const existing = [
    { id: "pay-1", castka: 600, data: { faktura: invId } },
    { id: "pay-2", castka: 50, data: { faktura: invId } },
  ];

  /* editace pay-1 z 600 na 900: skutecny soucet 900+50=950 < 1000, faktura
     se NESMI oznacit (double-count by dal 600+50+900=1550). */
  const result = shouldMarkInvoicePaid(invoice, existing, { id: "pay-1", castka: 900, data: { faktura: invId } });
  assert.equal(result, false);

  /* editace pay-1 na 950: skutecny soucet 950+50=1000 - oznaci se. */
  const covered = shouldMarkInvoicePaid(invoice, existing, { id: "pay-1", castka: 950, data: { faktura: invId } });
  assert.equal(covered, true);

  /* nova platba (bez id shody) pokryje zbytek: 600+50+400=1050. */
  const fresh = shouldMarkInvoicePaid(invoice, existing, { id: null, castka: 400, data: { faktura: invId } });
  assert.equal(fresh, true);

  /* cizi mena se neresolvuje nominalne. */
  const eur = { ...invoice, data: { mena: "EUR" } };
  assert.equal(shouldMarkInvoicePaid(eur, existing, { id: null, castka: 5000, data: { faktura: invId } }), false);
});

/* D110 B6-migrace: stary plaintext kontakt ("Jana Novakova, jana@firma.cz,
   +420 777 123 456") se jednim klikem prevede na strukturovanou osobu. */

test("parseLegacyContact: pozna mail, tel a zbytek jako jmeno", () => {
  const parsed = parseLegacyContact("Jana Novakova, jana@firma.cz, +420 777 123 456");
  assert.equal(parsed.jmeno, "Jana Novakova");
  assert.equal(parsed.mail, "jana@firma.cz");
  assert.equal(parsed.tel, "+420 777 123 456");
});

test("parseLegacyContact: jen mail bez jmena vrati null jmeno oznacitelne", () => {
  const parsed = parseLegacyContact("info@firma.cz");
  assert.equal(parsed.mail, "info@firma.cz");
  assert.equal(parsed.jmeno, "");
});

test("parseLegacyContact: prazdny vstup vraci null", () => {
  assert.equal(parseLegacyContact(""), null);
  assert.equal(parseLegacyContact(null), null);
  assert.equal(parseLegacyContact("   "), null);
});

test("parseLegacyContact: telefon bez mezer a s pomlckami", () => {
  const parsed = parseLegacyContact("Petr - 777123456");
  assert.equal(parsed.jmeno, "Petr");
  assert.equal(parsed.tel, "777123456");
});

/* Duplicate faktury (Cash.duplikovatFakturu): kopie musi mit vynulovane
   id/cislo/datumy/stav, aby ulozeni slo cestou create a sekvence pridelila
   nove cislo. Data (popis, mena, polozky) se kopiruji z puvodni faktury. */
test("duplicate invoice kopie: vynulovane identifikatory a stav", () => {
  const zdroj = {
    id: "inv-1",
    cislo: "2026-0042",
    klient: "c-9",
    castka: 25000,
    vystaveno: "2026-11-01",
    splatnost: "2026-11-15",
    zaplaceno: "2026-11-14",
    stav: "paid",
    data: { popis: "Konzultace listopad", mena: "CZK" },
  };
  // tvar z Cash.duplikovatFakturu - presna kopie handler logiky
  const kopie = {
    ...zdroj,
    id: null,
    cislo: "",
    vystaveno: localDate(),
    splatnost: "",
    zaplaceno: "",
    stav: "unpaid",
  };
  assert.equal(kopie.id, null);
  assert.equal(kopie.cislo, "");
  assert.equal(kopie.stav, "unpaid");
  assert.equal(kopie.zaplaceno, "");
  assert.equal(kopie.data.popis, "Konzultace listopad");
  assert.equal(kopie.castka, 25000);
  assert.equal(kopie.klient, "c-9");
  /* kopie projde validaci nove faktury (castka+klient pritomny) - save
     jde cestou addRecord, ne update. */
  const errs = validateInvoice({
    cislo: kopie.cislo,
    popis: kopie.data.popis,
    klient: kopie.klient,
    castka: String(kopie.castka),
    mena: "CZK",
    stav: kopie.stav,
    vystaveno: kopie.vystaveno,
    splatnost: kopie.splatnost,
    zaplaceno: kopie.zaplaceno,
  });
  assert.deepEqual(errs, {});
});

test("contactFields: poznamka zije v data bucketu a prazdna se maze", () => {
  const vytvoreno = contactFields({ jmeno: "Petr", klient: "c1", poznamka: "HLavni decision maker" });
  assert.equal(vytvoreno.data.poznamka, "HLavni decision maker");
  // edit bez poznamky ji nemaze - undefined znamena nemene se
  const bezPoznamky = contactFields({ jmeno: "Petr", klient: "c1" }, vytvoreno.data);
  assert.equal(bezPoznamky.data.poznamka, "HLavni decision maker");
  // explicitni prazdny retezec poznamku maze
  const smazano = contactFields({ jmeno: "Petr", klient: "c1", poznamka: "  " }, vytvoreno.data);
  assert.equal(smazano.data.poznamka, undefined);
});

test("paymentFields: kategorie zije v data bucketu, prazdna maze, undefined nemeni", () => {
  const vytvoreno = paymentFields({ popis: "VPS", druh: "expense", castka: "500", zaplaceno: "2026-12-01", kategorie: "infra" });
  assert.equal(vytvoreno.data.kategorie, "infra");
  const bezZmeny = paymentFields({ popis: "VPS", druh: "expense", castka: "500", zaplaceno: "2026-12-01" }, vytvoreno.data);
  assert.equal(bezZmeny.data.kategorie, "infra");
  const smazano = paymentFields({ popis: "VPS", druh: "expense", castka: "500", zaplaceno: "2026-12-01", kategorie: " " }, vytvoreno.data);
  assert.equal(smazano.data.kategorie, undefined);
});



test("recurringDeadlineSpawn: po dokonceni se zrodi dalsi instance", () => {
  const zdroj = {
    text: "Mesicni uzavierka",
    deadline: "2026-12-31",
    priorita: 2,
    zakazka: "j1",
    data: { repeat: "monthly" },
  };
  const dalsi = recurringDeadlineSpawn(zdroj);
  assert.equal(dalsi.text, "Mesicni uzavierka");
  assert.equal(dalsi.deadline, "2027-01-31");
  assert.equal(dalsi.hotovo, false);
  assert.equal(dalsi.zakazka, "j1");
  assert.equal(dalsi.data.repeat, "monthly");
  assert.equal(recurringDeadlineSpawn({ text: "x", deadline: "2026-12-31", data: {} }), null);
  assert.equal(recurringDeadlineSpawn(null), null);
});

test("recurringDeadlineSpawn: weekly posouva o 7 dni", () => {
  const dalsi = recurringDeadlineSpawn({ text: "Status call", deadline: "2026-12-01", data: { repeat: "weekly" } });
  assert.equal(dalsi.deadline, "2026-12-08");
});


test("jobTemplatePayload: sablona aplikuje checklist, cenatyp a sazbu", () => {
  const payload = jobTemplatePayload({
    nazev: "Web redesign",
    cenatyp: "hourly",
    sazba: 1200,
    checklist: [
      { text: "Kickoff call", done: false },
      { text: "Wireframes", done: false },
      { text: "Implementace", done: false },
    ],
  }, "Retainer klient");
  assert.equal(payload.nazev, "Retainer klient - Web redesign");
  assert.equal(payload.cenatyp, "hourly");
  assert.equal(payload.sazba, 1200);
  assert.equal(payload.checklist.length, 3);
  assert.equal(payload.checklist[0].text, "Kickoff call");
});

test("jobTemplatePayload: bez sablony null, fixed bez sazby", () => {
  assert.equal(jobTemplatePayload(null, "x"), null);
  const payload = jobTemplatePayload({ nazev: "Logo", cenatyp: "fixed", cena: 15000 }, "Klient");
  assert.equal(payload.cena, 15000);
  assert.equal(payload.sazba, undefined);
});


test("deadlinesToICS: validni iCalendar pro Google/Apple Calendar", () => {
  const ics = deadlinesToICS([
    { id: "d1", text: "Mesicni uzavierka", deadline: "2026-12-31", priorita: 2 },
    { id: "d2", text: "Status call", deadline: "2026-12-05", zakazka: "j1" },
  ]);
  assert.ok(ics.includes("BEGIN:VCALENDAR"));
  assert.ok(ics.includes("END:VCALENDAR"));
  assert.ok(ics.includes("BEGIN:VEVENT"));
  assert.ok(ics.includes("DTSTART;VALUE=DATE:20261231"));
  assert.ok(ics.includes("SUMMARY:Mesicni uzavierka"));
  assert.ok(ics.includes("UID:d1@papayai"));
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 2);
});

test("deadlinesToICS: escapuje specialni znaky a hotovo preskakuje", () => {
  const ics = deadlinesToICS([
    { id: "d1", text: "Call; s klientem, dulezite", deadline: "2026-12-31", hotovo: false },
    { id: "d2", text: "Hotovy ukol", deadline: "2026-12-30", hotovo: true },
    { id: "d3", text: "Bez terminu" },
  ]);
  assert.ok(ics.includes("SUMMARY:Call\\; s klientem\\, dulezite"));
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 1);
});

test("postponeDeadlinePatch: posun o 1 den a 7 dni od budouciho terminu", () => {
  assert.deepEqual(postponeDeadlinePatch({ deadline: "2027-06-15" }, 1), { deadline: "2027-06-16" });
  assert.deepEqual(postponeDeadlinePatch({ deadline: "2027-06-15" }, 7), { deadline: "2027-06-22" });
});

test("postponeDeadlinePatch: overdue termin se posouva od dneska", () => {
  const today = new Date();
  const expected = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));
  expected.setUTCDate(expected.getUTCDate() + 1);
  const iso = expected.toISOString().slice(0, 10);
  assert.deepEqual(postponeDeadlinePatch({ deadline: "2020-01-01" }, 1), { deadline: iso });
});

test("postponeDeadlinePatch: null pro bez-terminu a neplatny pocet dni", () => {
  assert.equal(postponeDeadlinePatch({}, 1), null);
  assert.equal(postponeDeadlinePatch({ deadline: "" }, 1), null);
  assert.equal(postponeDeadlinePatch(null, 1), null);
  assert.equal(postponeDeadlinePatch({ deadline: "2027-06-15" }, 0), null);
  assert.equal(postponeDeadlinePatch({ deadline: "2027-06-15" }, -3), null);
  assert.equal(postponeDeadlinePatch({ deadline: "2027-06-15" }, NaN), null);
});

test("bulkDeadlinePatch: hotovo toggle nastavi hotovo a zachova ostatni pole", () => {
  const zaznam = { id: "d1", text: "Ship it", zakazka: "j1", klient: "k1", poznamka: "PDF", deadline: "2027-01-10", hotovo: false };
  const patch = bulkDeadlinePatch(zaznam, { hotovo: true });
  assert.equal(patch.hotovo, true);
  assert.equal(patch.text, "Ship it");
  assert.equal(patch.zakazka, "j1");
  assert.equal(patch.klient, "k1");
  assert.equal(patch.poznamka, "PDF");
  assert.equal(patch.deadline, "2027-01-10");
});

test("bulkDeadlinePatch: deadline shift prepise termin", () => {
  const patch = bulkDeadlinePatch({ deadline: "2027-01-10", text: "A" }, { deadline: "2027-01-17" });
  assert.equal(patch.deadline, "2027-01-17");
  assert.equal(patch.text, "A");
});

test("bulkDeadlinePatch: merge zachova pole a null/undefined hodnoty ignoruje", () => {
  const zaznam = { deadline: "2027-01-10", priorita: "1", hotovo: false, text: "Keep me" };
  const patch = bulkDeadlinePatch(zaznam, { hotovo: true, deadline: null, priorita: undefined });
  assert.equal(patch.hotovo, true);
  assert.equal(patch.deadline, "2027-01-10");
  assert.equal(patch.priorita, "1");
  assert.equal(patch.text, "Keep me");
});

/* --- Invariant testy merge/restore (vlna 10) --- */

test("mergeCollection: novejsi serverovy tombstone vyhraje - zaznam se nevzkrisi", () => {
  /* Symetrie LWW pro smazane radky: tombstone z druheho zarizeni je novejsi
     nez lokalni aktivni verze, vysledek musi zustat smazano. Jinak by se
     smazana data po kazdem pullu znovu objevila. */
  const local = [{ id: "j-1", nazev: "Aktivni lokal", zmeneno: "2026-03-01T10:00:00Z", smazano: false }];
  const server = [{ id: "j-1", nazev: "Tombstone", zmeneno: "2026-04-01T10:00:00Z", smazano: true }];
  const merged = mergeCollection(local, server);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].smazano, true, "novejsi tombstone musi vyhrat");
  /* Opacny smer: starsi serverova aktivni verze nesmi zrusit lokalni smazani. */
  const localTomb = [{ id: "j-2", zmeneno: "2026-04-01T10:00:00Z", smazano: true }];
  const serverLive = [{ id: "j-2", nazev: "Stary aktivni", zmeneno: "2026-03-01T10:00:00Z", smazano: false }];
  const merged2 = mergeCollection(localTomb, serverLive);
  assert.equal(merged2[0].smazano, true, "starsi aktivni verze nesmi vzkrisit tombstone");
});

test("mergeCollection: duplicitni id se slouci do jedineho radku, vyhrava novejsi", () => {
  /* Duplicitni id ve vstupu (serverova migrace, vadny import) nesmi propasovat
     duplikaty do vystupu - zdvojene radky by se pocitaly dvakrat v agregacich. */
  const server = [
    { id: "j-1", nazev: "Starsi duplicita", zmeneno: "2026-01-01T10:00:00Z" },
    { id: "j-1", nazev: "Novejsi duplicita", zmeneno: "2026-02-01T10:00:00Z" },
    { id: "j-2", nazev: "Normalni", zmeneno: "2026-01-01T10:00:00Z" },
  ];
  const merged = mergeCollection([], server);
  assert.equal(merged.filter((r) => r && r.id === "j-1").length, 1, "jedno id = jeden radek");
  assert.equal(merged.find((r) => r.id === "j-1").nazev, "Novejsi duplicita");
  /* Stejna invarianta pro lokalni stranu. */
  const localDup = [
    { id: "j-9", nazev: "Stary lokal", zmeneno: "2026-01-01T10:00:00Z" },
    { id: "j-9", nazev: "Novy lokal", zmeneno: "2026-03-01T10:00:00Z" },
  ];
  const mergedLocal = mergeCollection(localDup, []);
  assert.equal(mergedLocal.length, 1);
  assert.equal(mergedLocal[0].nazev, "Novy lokal");
});

test("mergeCollection: vitezny radek vyhrava atomicky - zamceny FX kurz se nemicha mezi verzemi", () => {
  /* Faktura v cizi mene ma zamceny kurz k datu vystaveni. LWW porovnava cele
     radky: kdyz serverova verze vyhraje, musi prenest JEJI data payload komplet
     (kurzProDatum, kurzCzk, mena) - zadne michani poli z prohravajici verze,
     jinak by castka a kurz prestaly odpovidat. */
  const local = [{
    id: "inv-1",
    castka: 100,
    vystaveno: "2026-03-01",
    zmeneno: "2026-03-01T10:00:00Z",
    data: { mena: "EUR", kurzProDatum: "2026-03-01", kurzCzk: 25.2, castkaCzk: 2520 },
  }];
  const serverRow = {
    id: "inv-1",
    castka: 100,
    vystaveno: "2026-03-01",
    poznamka: "Upraveno na jinem zarizeni",
    zmeneno: "2026-03-02T10:00:00Z",
    data: { mena: "EUR", kurzProDatum: "2026-03-01", kurzCzk: 25.2, castkaCzk: 2520 },
  };
  const merged = mergeCollection(local, [serverRow]);
  assert.equal(merged.length, 1);
  assert.deepEqual(merged[0], serverRow, "vitezna verze prenese cely radek vcetne FX payloadu");
  /* A kdyz vyhraje lokal (editace vystaveno), data zustanou lokalni - ne serverova. */
  const localNewer = [{ ...local[0], vystaveno: "2026-02-15", zmeneno: "2026-03-05T10:00:00Z" }];
  const merged2 = mergeCollection(localNewer, [serverRow]);
  assert.deepEqual(merged2[0], localNewer[0]);
  assert.equal(merged2[0].data.kurzProDatum, "2026-03-01", "kurz zustane zamceny k puvodnimu datu");
});

test("mergeCollection: vstupni seznamy se nemutuji", () => {
  /* Merge je cista funkce - mutace vstupu by rozbila React memoizaci a dify
     v nadrazenem store. */
  const local = [{ id: "j-1", nazev: "Lokal", zmeneno: "2026-03-01T10:00:00Z" }];
  const server = [{ id: "j-1", nazev: "Server", zmeneno: "2026-02-01T10:00:00Z" }, { id: "j-2", zmeneno: "2026-01-01T10:00:00Z" }];
  const localCopy = JSON.parse(JSON.stringify(local));
  const serverCopy = JSON.parse(JSON.stringify(server));
  mergeCollection(local, server);
  assert.deepEqual(local, localCopy);
  assert.deepEqual(server, serverCopy);
});

test("buildRestoreOutboxPlan: plan neobsahuje dve polozky pro stejne collection+id", () => {
  /* Radek oznaceny smazano v zaloze a zaroven pritomny v previous nesmi dostat
     update i remove zaroven - dvojite mutace by zahlcovaly flush a poradi
     aplikace by bylo nahodne. */
  const previous = { clients: [{ id: "c-1", jmeno: "Stary" }] };
  const restored = { clients: [{ id: "c-1", jmeno: "Stary", smazano: true }] };
  const serverIds = { clients: new Set(["c-1"]) };
  const plan = buildRestoreOutboxPlan(previous, restored, ["clients"], serverIds);
  const keys = plan.map((p) => p.collection + ":" + p.id);
  assert.deepEqual(keys, [...new Set(keys)], "zadne duplicitni collection+id v planu");
  assert.equal(plan.length, 1);
  assert.equal(plan[0].op, "remove", "smazany radek zalohy jde jako jediny remove");
});

test("clientNoteFields: validace vyzaduje text i klienta, vraci shape pro activities", () => {
  /* Rucni CRM poznamka ("klient slibil zaplatit do pateku") se uklada do
     kolekce activities s data.source=manual, aby sla odlisit od automatickych
     udalosti (faktura vytvorena, reminder odeslan). Bez textu nebo bez
     klienta nema smysl - vraci null misto zapisu prazdne sumiciho radku. */
  assert.equal(clientNoteFields({}), null);
  assert.equal(clientNoteFields({ clientId: "c-1" }), null);
  assert.equal(clientNoteFields({ text: "  ", clientId: "c-1" }), null);
  assert.equal(clientNoteFields({ text: "slibil zaplatit" }), null);

  const fields = clientNoteFields({ text: "Slibil zaplatit do pateku", clientId: "c-1" });
  assert.ok(fields, "validni vstup vraci fields objekt");
  assert.equal(fields.text, "Slibil zaplatit do pateku");
  assert.equal(fields.klient, "c-1");
  assert.equal(fields.typ, "Note");
  assert.equal(fields.data.source, "manual", "manual poznamka se pozna podle data.source");
  assert.ok(fields.datum, "datum je vyplnene pro chronologicke razeni");
});

test("clientTimelineWithNotes: sjednocena casova osa serazena desc, manual i automaticke", () => {
  /* Timeline micha manual notes a automaticke aktivity jednoho klienta
     chronologicky desc - nejnovejsi nahore. Ciziho klienta a smazane radky
     filtruje ven. */
  const activities = [
    { id: "a1", klient: "c-1", text: "Reminder sent", datum: "2026-11-20", kdy: "2026-11-20", data: { typ: "Email", datum: "2026-11-20" } },
    { id: "a2", klient: "c-1", text: "Slibil zaplatit", datum: "2026-11-25", kdy: "2026-11-25", data: { typ: "Note", datum: "2026-11-25", source: "manual" } },
    { id: "a3", klient: "c-2", text: "Cizi klient", datum: "2026-11-26", kdy: "2026-11-26", data: { typ: "Note", datum: "2026-11-26" } },
    { id: "a4", klient: "c-1", text: "Smazano", smazano: true, datum: "2026-11-28", kdy: "2026-11-28", data: { typ: "Note", datum: "2026-11-28" } },
    { id: "a5", klient: "c-1", text: "Invoice created", datum: "2026-11-30", kdy: "2026-11-30", data: { typ: "Email", datum: "2026-11-30" } },
  ];
  const timeline = clientTimelineWithNotes(activities, "c-1");
  assert.deepEqual(timeline.map((r) => r.id), ["a5", "a2", "a1"], "desc razeni, bez cizich a smazanych");
  const manual = timeline.find((r) => r.id === "a2");
  const auto = timeline.find((r) => r.id === "a5");
  assert.equal(manual.isManualNote, true, "manual note poznacena neblokove");
  assert.equal(auto.isManualNote, false, "automaticka udalost neni manual note");
});

test("clientTimelineWithNotes: prazdne vstupy vraci prazdne pole", () => {
  assert.deepEqual(clientTimelineWithNotes([], "c-1"), []);
  assert.deepEqual(clientTimelineWithNotes(null, "c-1"), []);
  assert.deepEqual(clientTimelineWithNotes(undefined, ""), []);
  assert.deepEqual(clientTimelineWithNotes([{ id: "a", klient: "c-1" }], null), []);
});

test("paymentFields: ceske formaty castky se normalizuji", () => {
  const comma = paymentFields({ popis: "x", druh: "income", castka: "1500,50", zaplaceno: "2026-12-01" });
  assert.equal(comma.castka, 1500.5);
  const spaces = paymentFields({ popis: "x", druh: "income", castka: "15 000", zaplaceno: "2026-12-01" });
  assert.equal(spaces.castka, 15000);
  const combined = paymentFields({ popis: "x", druh: "income", castka: "1 500,50", zaplaceno: "2026-12-01" });
  assert.equal(combined.castka, 1500.5);
  const dot = paymentFields({ popis: "x", druh: "income", castka: "1500.50", zaplaceno: "2026-12-01" });
  assert.equal(dot.castka, 1500.5);
  /* Nejednoznacne/neplatne zustavaji neplatne - zadne tiche Number() NaN. */
  const errors = validatePayment({ popis: "x", druh: "income", castka: "abc", zaplaceno: "2026-12-01" });
  assert.ok(errors.castka);
});


test("mergeCollectionWipeAware zahodi memory-only radky starsi nez wipe", () => {
  const stale = [
    { id: "a", zmeneno: "2026-12-01T10:00:00Z" },
    { id: "b", zmeneno: "2026-12-02T18:00:00Z" },
  ];
  /* Cache je po wipu prazdna; radek a vznikl pred wipem, b po nem. */
  const merged = mergeCollectionWipeAware(stale, [], Date.parse("2026-12-02T12:00:00Z"));
  assert.deepEqual(merged.map((r) => r.id), ["b"]);
});

test("mergeCollectionWipeAware bez wipe timestampu se chova jako mergeCollection", () => {
  const local = [{ id: "a", zmeneno: "2026-12-01T10:00:00Z" }];
  const merged = mergeCollectionWipeAware(local, [], 0);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].id, "a");
});

test("mergeCollectionWipeAware zachova radky pritomne v cache bez ohledu na wipe", () => {
  const local = [{ id: "a", zmeneno: "2026-12-01T10:00:00Z" }];
  const cache = [{ id: "a", zmeneno: "2026-12-01T10:00:00Z", popis: "v cache" }];
  const merged = mergeCollectionWipeAware(local, cache, Date.parse("2026-12-02T12:00:00Z"));
  assert.equal(merged.length, 1);
});


test("mergeCollection preferLocal: shoda razitek vyhraje lokalni zapis (batch loop fix)", () => {
  const now = new Date("2026-12-02T10:00:00.000Z");
  let cache = [{ id: "c1", data: { posledniFakturace: null }, zmeneno: "2026-12-01T00:00:00Z" }];
  let memory = [{ id: "c1", data: { posledniFakturace: null }, zmeneno: "2026-12-01T00:00:00Z" }];
  /* Simulace recurring auto-issue davky: 3 zapisy se stejnym ms razitkem.
     Bez preferLocal tie-breaku vyhrala prvni perioda a posledniFakturace
     zustala na rijnu - dalsi bez regeneroval duplicitni faktury. */
  for (const period of ["2026-10-01", "2026-11-01", "2026-12-01"]) {
    memory = updateRecord(memory, "c1", { data: { posledniFakturace: period } }, now);
    cache = mergeCollectionWipeAware(memory, cache, 0, { preferLocal: true });
  }
  assert.equal(cache.find((r) => r.id === "c1").data.posledniFakturace, "2026-12-01");
});

test("mergeCollection bez preferLocal: shoda razitek nechava server (pull autorita)", () => {
  const stamp = "2026-12-02T10:00:00Z";
  const merged = mergeCollection(
    [{ id: "x", zmeneno: stamp, data: { val: "local" } }],
    [{ id: "x", zmeneno: stamp, data: { val: "server" } }]
  );
  assert.equal(merged.find((r) => r.id === "x").data.val, "server");
});


test("recurringDeadlineSpawn monthly z 31.1. clampuje na 28.2., neskipuje unor", () => {
  const spawn = recurringDeadlineSpawn({ text: "VAT", deadline: "2026-01-31", hotovo: false, data: { repeat: "monthly" } });
  assert.equal(spawn.deadline, "2026-02-28");
});

test("recurringDeadlineSpawn monthly z 31.3. drzi 30.4. bez driftu", () => {
  const spawn = recurringDeadlineSpawn({ text: "VAT", deadline: "2026-03-31", hotovo: false, data: { repeat: "monthly" } });
  assert.equal(spawn.deadline, "2026-04-30");
});

test("recurringDeadlineSpawn monthly z normalniho data je nezmenen", () => {
  const spawn = recurringDeadlineSpawn({ text: "VAT", deadline: "2026-11-25", hotovo: false, data: { repeat: "monthly" } });
  assert.equal(spawn.deadline, "2026-12-25");
});

test("buildRestoreOutboxPlan: tombstony nesou cerstve zmeneno - restore delete se musi propsat (final review H1)", () => {
  /* Bez zmeneno sync tombstone povazuje za legacy bez kauzality, probe na
     zivem serverovem radku ho konzervativne dropne a pritom ackne - delete
     se na server nikdy nepropsal a radek se po pullu vzkrisil. */
  const previous = { clients: [{ id: "c-gone", jmeno: "Zmizi" }] };
  const restored = { clients: [] };
  const now = new Date("2026-12-11T10:00:00.000Z");
  const plan = buildRestoreOutboxPlan(previous, restored, ["clients"], null, now);
  const tombstone = plan.find((p) => p.id === "c-gone");
  assert.equal(tombstone.op, "remove");
  assert.equal(tombstone.record.smazano, true);
  assert.equal(tombstone.record.zmeneno, "2026-12-11T10:00:00.000Z", "tombstone nese cas restore");
  /* Server-only tombstones stejne. */
  const plan2 = buildRestoreOutboxPlan({ clients: [] }, { clients: [] }, ["clients"], { clients: new Set(["c-cloud"]) }, now);
  assert.equal(plan2[0].record.zmeneno, "2026-12-11T10:00:00.000Z");
  /* Bez now parametru se stampne aktualni cas - ne NaN/undefined. */
  const plan3 = buildRestoreOutboxPlan(previous, restored, ["clients"]);
  assert.ok(Number.isFinite(Date.parse(plan3[0].record.zmeneno)), "fallback stamp je validni ISO");
});

test("deadlinesToICS: invoices option prida splatnosti nezaplacenych faktur", () => {
  const ics = deadlinesToICS([], {
    invoices: [
      { id: "i1", cislo: "2026/015", castka: 20000, mena: "CZK", splatnost: "2026-12-30", zaplaceno: null, stav: "sent" },
      { id: "i2", cislo: "2026/014", splatnost: "2026-12-28", zaplaceno: "2026-12-01" },
      { id: "i3", cislo: "2026/013", splatnost: null },
      { id: "i4", cislo: "2026/012", splatnost: "2026-12-29", smazano: true },
    ],
  });
  assert.ok(ics.includes("SUMMARY:Invoice due: 2026/015"));
  assert.ok(ics.includes("DTSTART;VALUE=DATE:20261230"));
  assert.ok(ics.includes("UID:invoice-i1@papayai"), "prefixove UID nekoliduje s ukoly");
  assert.ok(ics.includes("DESCRIPTION:Amount: 20000 CZK"));
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 1, "zaplacene/smazane/bez splatnosti se preskoci");
});

test("deadlinesToICS: zpetna kompatibilita bez options - same jako drive", () => {
  const ics = deadlinesToICS([{ id: "d1", text: "Ukol", deadline: "2026-12-31" }]);
  assert.ok(!ics.includes("Invoice due"), "bez invoices zadne fakturove udalosti");
});

test("foldIcsLine: dlouhe radky se lomi na 75 oktetu, multibyte se netrhne", () => {
  assert.equal(foldIcsLine("SUMMARY:short"), "SUMMARY:short");
  const prefix = "SUMMARY:" + "x".repeat(66);
  const line = prefix + "ěščřžýáíé" + "y".repeat(90);
  const folded = foldIcsLine(line);
  const parts = folded.split("\r\n");
  assert.ok(parts.length > 1, "lomi se");
  for (const p of parts) {
    assert.ok(new TextEncoder().encode(p).length <= 75, "kazda radka do 75 oktetu");
    assert.ok(!p.includes("�"), "zadny broken replacement char");
  }
  assert.equal(parts[1].startsWith(" "), true, "pokracovaci radka mezerou");
  assert.equal(folded.replace(/\r\n /g, ""), line, "slepeni je identicke");
});

test("deadlinesToICS: dlouhy cesky nazev ukolu produkuje validni folding", () => {
  const ics = deadlinesToICS([
    { id: "d1", text: "Příprava podkladů pro účetní včetně vyúčtování všech meziročních položek a dodatečného přiznání", deadline: "2026-12-31" },
  ]);
  assert.ok(ics.includes("\r\n "), "obsahuje folded pokracovaci radku");
});

test("paymentFields: relink clears noInvoiceLink, unlink sets it, omitted faktura preserves it", () => {
  const existing = { id: "p1", castka: 100, data: { noInvoiceLink: true, importReference: "CZK-1", mena: "CZK" } };
  const linked = paymentFields({ castka: 100, faktura: "inv-1" }, existing.data);
  assert.equal(linked.data.faktura, "inv-1");
  assert.equal(linked.data.noInvoiceLink, undefined);
  assert.equal(linked.data.importReference, "CZK-1");
  const unlinked = paymentFields({ castka: 100, faktura: "" }, linked.data);
  assert.equal(unlinked.data.faktura, undefined);
  assert.equal(unlinked.data.noInvoiceLink, true);
  assert.equal(unlinked.data.importReference, "CZK-1");
  const preserved = paymentFields({ castka: 100 }, unlinked.data);
  assert.equal(preserved.data.faktura, undefined);
  assert.equal(preserved.data.noInvoiceLink, true);
  assert.equal(preserved.data.importReference, "CZK-1");
});
