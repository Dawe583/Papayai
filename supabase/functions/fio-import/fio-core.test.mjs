/* D110 B1 - test-first kontrakt fio mapovaci logiky. Pure funkce, zadne IO. */
import test from "node:test";
import assert from "node:assert/strict";
import {
  movementToPayment,
  movementsToPaymentRows,
  extractTransactions,
} from "./fio-core.mjs";

function movement(overrides = {}) {
  return {
    column0: { value: "2026-11-28+0100" },
    column1: { value: 15000 },
    column5: { value: "2026001" },
    column10: { value: "Klient s.r.o." },
    column16: { value: "Faktura 2026/001" },
    column22: { value: 24811333777 },
    ...overrides,
  };
}

test("movementToPayment: prijem se spravnym mapovanim poli", () => {
  const row = toPayment(movement());
  assert.equal(row.id, "fio:24811333777");
  assert.equal(row.castka, 15000);
  assert.equal(row.druh, "prijem");
  assert.equal(row.zaplaceno, "2026-11-28");
  assert.equal(row.data.typ, "in");
  assert.equal(row.data.vs, "2026001");
  assert.equal(row.data.importReference, "2026001");
  assert.equal(row.data.importKey, "fio:24811333777");
  assert.equal(row.data.importSource, "fio-api");
  assert.equal(row.data.counterparty, "Klient s.r.o.");
  assert.equal(row.data.popis, "Klient s.r.o. - Faktura 2026/001");
});

test("movementToPayment: vydaj zaporne castky je abs s druhem vydaj", () => {
  const row = toPayment(movement({ column1: { value: -3500.5 } }));
  assert.equal(row.castka, 3500.5);
  assert.equal(row.druh, "vydaj");
  assert.equal(row.data.typ, "out");
});

test("movementToPayment: nulova castka vraci null", () => {
  assert.equal(toPayment(movement({ column1: { value: 0 } })), null);
});

test("movementToPayment: NaN castka vraci null", () => {
  assert.equal(toPayment(movement({ column1: { value: "abc" } })), null);
  assert.equal(toPayment(movement({ column1: null })), null);
});

test("movementToPayment: chybejici datum vraci null", () => {
  assert.equal(toPayment(movement({ column0: null })), null);
  assert.equal(toPayment(movement({ column0: { value: 42 } })), null);
});

test("pohyb s neexistujicim datem neznehodnoti celou davku", () => {
  const rows = toRows(["2026-02-29+0100", "2026-13-40", "2024-02-29+0100"].map(
    (value, id) => movement({ column0: { value }, column22: { value: id + 1 } })
  ));
  assert.deepEqual(rows.map((row) => row.zaplaceno), ["2024-02-29"]);
});

test("movementToPayment: chybejici transaction id vraci null", () => {
  assert.equal(toPayment(movement({ column22: null })), null);
  assert.equal(toPayment(movement({ column22: { value: null } })), null);
});

test("movementToPayment: null/undefined pohyb vraci null", () => {
  assert.equal(toPayment(null), null);
  assert.equal(toPayment(undefined), null);
  assert.equal(toPayment("string"), null);
});

test("movementToPayment: bez protistranky a zpravy je fallback popis", () => {
  const row = toPayment(movement({ column10: null, column16: null }));
  assert.equal(row.data.popis, "Fio payment");
  assert.equal(row.data.counterparty, undefined);
});

test("movementToPayment: bez vs nema importReference klic", () => {
  const row = toPayment(movement({ column5: null }));
  assert.equal(row.data.vs, undefined);
  assert.equal(row.data.importReference, undefined);
  assert.equal(row.id, "fio:24811333777");
});

test("movementToPayment: jen protistranka bez zpravy", () => {
  const row = toPayment(movement({ column16: null }));
  assert.equal(row.data.popis, "Klient s.r.o.");
});

test("movementToPayment: dlouhy popis se orizne na 500 znaku", () => {
  const longMsg = "x".repeat(600);
  const row = toPayment(movement({ column16: { value: longMsg } }));
  assert.ok(row.data.popis.length <= 500);
});

test("movementToPayment: transaction id jako string se zachova", () => {
  const row = toPayment(movement({ column22: { value: "abc123" } }));
  assert.equal(row.id, "fio:abc123");
});

test("movementsToPaymentRows: deduplikuje podle transaction id", () => {
  const dup = movement();
  const rows = toRows([movement(), dup, movement({ column22: { value: 999 } })]);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].id, "fio:24811333777");
  assert.equal(rows[1].id, "fio:999");
});

test("movementsToPaymentRows: nevalidni pohyby se preskoci", () => {
  const rows = toRows([
    movement(),
    movement({ column1: { value: 0 } }),
    null,
    movement({ column22: null }),
  ]);
  assert.equal(rows.length, 1);
});

test("movementsToPaymentRows: nepole a prazdne vstupy", () => {
  assert.deepEqual(toRows(null), []);
  assert.deepEqual(toRows(undefined), []);
  assert.deepEqual(toRows("x"), []);
  assert.deepEqual(toRows([]), []);
});

test("extractTransactions: vytahne list z realne Fio struktury", () => {
  const fioRes = {
    accountStatement: {
      transactionList: {
        transaction: [movement(), movement()],
      },
    },
  };
  assert.equal(extractTransactions(fioRes).length, 2);
});

test("extractTransactions: chybejici urovne vraci prazdne pole", () => {
  assert.deepEqual(extractTransactions(null), []);
  assert.deepEqual(extractTransactions({}), []);
  assert.deepEqual(extractTransactions({ accountStatement: {} }), []);
  assert.deepEqual(extractTransactions({ accountStatement: { transactionList: { transaction: null } } }), []);
});

/* Cilovy workspace je povinny: radek bez nej by RLS po service insertu skryla. */
const WS = "4079f6ca-98a6-4dea-a0b7-ccf77a8d86ec";
const toPayment = (m) => movementToPayment(m, WS);
const toRows = (txs) => movementsToPaymentRows(txs, WS);

test("workspace_id se propise do kazdeho radku", () => {
  const rows = toRows([movement(), movement({ column22: { value: 2 } })]);
  assert.deepEqual(rows.map((row) => row.workspace_id), [WS, WS]);
});

test("movementToPayment: bez ciloveho workspace vraci null", () => {
  assert.equal(movementToPayment(movement(), ""), null);
  assert.equal(movementToPayment(movement(), null), null);
});
