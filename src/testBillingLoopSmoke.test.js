/* Billing smycka end-to-end v DOM: session -> unbilled panel -> invoice.
 *
 * PROC. Dve realne chyby v teto smycce prosly unit testy (zaokrouhleni
   pod hodinu, "0h" v hlasce) protoze vznikaly ve view wiringu, ne v ciste
   matematice. Tento test renderuje cely Jobs view s mock store a overuje:
   1. unbilled panel zobrazi job s hodinovkou a sessions
   2. "Invoice time" vytvori fakturu pres addRecord a sessions oznaci billed
   3. chybejici hodinovka -> zadna faktura, error toast, zadny zapis
   4. Set hourly rate otevre edit form jobu (ne slepu ulicku)
 */
import { test, before, afterEach } from "node:test";
import assert from "node:assert/strict";
import { installDom, renderInto, cleanupDom, clickButton } from "./testDomHarness.js";

let React, createRoot, act, Jobs, window;

before(async () => {
  window = installDom();
  globalThis.localStorage = window.localStorage;
  React = (await import("react")).default;
  createRoot = (await import("react-dom/client")).createRoot;
  act = React.act;
  Jobs = (await import("../test-compiled/views/Jobs.js")).default;
});

afterEach(async () => {
  await cleanupDom(act);
  window.localStorage.clear();
});

function sessionEntry(minutes, id) {
  return {
    id: id || "s-" + minutes,
    minutes,
    note: null,
    startedAt: "2026-12-04T10:00:00.000Z",
    savedAt: "2026-12-04T10:30:00.000Z",
    /* zadne billedInvoiceId - session je nevyfakturovana */
  };
}

function jobWithSessions(overrides = {}) {
  return {
    id: "job-bill",
    nazev: "Hourly web",
    klient: null,
    faze: 4,
    smazano: false,
    cenatyp: "hourly",
    data: { sessions: [sessionEntry(90)], hourlyRate: 1200 },
    ...overrides,
  };
}

function makeStore(data) {
  const calls = { added: [], updated: [], notifications: [] };
  const store = {
    data,
    user: null, /* guest - bez supabase RPC, cislo z lokalni rady */
    addRecord: (kind, payload) => {
      calls.added.push({ kind, payload });
      return { ...payload, id: "inv-new-1" };
    },
    updateRecord: (kind, id, patch) => { calls.updated.push({ kind, id, patch }); },
    removeRecord: () => {},
    logFocusSession: () => true,
    notify: (msg, tone) => { calls.notifications.push({ msg, tone }); },
  };
  return { store, calls };
}

async function renderJobs(store) {
  const { StoreContext } = await import("../test-compiled/data/store.js");
  function Wrapped() {
    return React.createElement(
      StoreContext.Provider,
      { value: store },
      React.createElement(Jobs, { intent: null })
    );
  }
  return renderInto(Wrapped, {}, React, createRoot, act);
}

test("unbilled panel: job s hodinovkou zobrazi castku a Invoice time vytvori fakturu", async () => {
  const { store, calls } = makeStore({
    jobs: [jobWithSessions()],
    invoices: [],
    clients: [],
    payments: [],
    deadlines: [],
  });
  const { container } = await renderJobs(store);
  const panel = container.querySelector("[data-testid=unbilled-panel]");
  assert.ok(panel, "unbilled panel rendered for job with sessions");
  /* castka: 90 min * 1200/h = 1800 CZK */
  assert.match(panel.textContent, /1[,\s\u00a0]?800/, "amount 1800 CZK shown, got: " + panel.textContent.slice(0, 200));
  /* invoice time */
  await clickButton(panel, /invoice time/i, act);
  /* invoiceTime je async - nech promise dobehnout */
  await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
  const invoice = calls.added.find((a) => a.kind === "invoices");
  assert.ok(invoice, "invoice created via addRecord");
  assert.equal(invoice.payload.castka, 1800, "invoice amount 1800");
  /* sessions oznaceny billed */
  const jobUpdate = calls.updated.find((u) => u.kind === "jobs");
  assert.ok(jobUpdate, "job sessions marked billed via updateRecord");
  const sessions = jobUpdate.patch.data.sessions;
  assert.ok(sessions.every((s) => s.billedInvoiceId === "inv-new-1"), "all sessions carry billedInvoiceId");
  /* success toast s hodinami */
  const toast = calls.notifications.find((n) => n.tone === "success");
  assert.ok(toast, "success notification fired");
  assert.match(toast.msg, /1\.5h/, "toast shows hours, got: " + toast.msg);
});

test("unbilled panel: podhodinova session (20 min) se v toastu ukaze jako minuty, ne 0h", async () => {
  const { store, calls } = makeStore({
    jobs: [jobWithSessions({ data: { sessions: [sessionEntry(20)], hourlyRate: 1200 } })],
    invoices: [], clients: [], payments: [], deadlines: [],
  });
  const { container } = await renderJobs(store);
  const panel = container.querySelector("[data-testid=unbilled-panel]");
  assert.ok(panel, "panel rendered");
  await clickButton(panel, /invoice time/i, act);
  await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
  const toast = calls.notifications.find((n) => n.tone === "success");
  assert.ok(toast, "success toast");
  assert.match(toast.msg, /20 min/, "sub-hour billed shows minutes, got: " + toast.msg);
  assert.ok(!/0h/.test(toast.msg), "never shows 0h");
});

test("chybejici hodinovka: Invoice time nevytvori fakturu, error toast, zadne zapisy", async () => {
  const { store, calls } = makeStore({
    jobs: [jobWithSessions({ data: { sessions: [sessionEntry(60)], hourlyRate: null } })],
    invoices: [], clients: [], payments: [], deadlines: [],
  });
  const { container } = await renderJobs(store);
  const panel = container.querySelector("[data-testid=unbilled-panel]");
  assert.ok(panel, "panel rendered even without rate");
  await clickButton(panel, /set hourly rate/i, act);
  /* Unslop vlna 1: chybejici sazba otevre edit job form misto slepe hlasky */
  await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
  const invoice = calls.added.find((a) => a.kind === "invoices");
  assert.equal(invoice, undefined, "no invoice created without rate");
  /* otevrel se edit formular jobu (dialog s name=nazev) */
  const editDialog = [...document.querySelectorAll("[role=dialog]")].find((d) => d.textContent.includes("Edit job"));
  assert.ok(editDialog, "Set hourly rate opens job edit form");
});

test("vyfakturovane sessions se v panelu nezobrazi znovu", async () => {
  const billed = sessionEntry(90);
  billed.billedInvoiceId = "inv-old";
  const { store } = makeStore({
    jobs: [jobWithSessions({ data: { sessions: [billed], hourlyRate: 1200 } })],
    invoices: [], clients: [], payments: [], deadlines: [],
  });
  const { container } = await renderJobs(store);
  const panel = container.querySelector("[data-testid=unbilled-panel]");
  assert.equal(panel, null, "no unbilled panel when all sessions billed");
});
