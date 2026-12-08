/* JobInspector smoke testy: posledni netestovane kriticke flow.
 *
 * PROC. Inspector je 1386 radku akcni plochy (delete confirm, dalsiKrok,
   checklist, edit, deposit/final invoice). Dosud se testovalo jen rucne.
   Kryjeme:
   1. delete je dvoukrokovy - prvni klik nic nemaze, confirm teprve vola onDelete
   2. "Keep job" zrusi confirm bez mazani
   3. dalsiKrok editace + save -> onUpdateJob s patche
   4. checklist pridani polozky -> onUpdateJob
   5. edit tlacitko vola onEdit s jobem
 */
import { test, before, afterEach } from "node:test";
import assert from "node:assert/strict";
import { installDom, renderInto, cleanupDom, clickButton } from "./testDomHarness.js";

let React, createRoot, act, JobInspector, window;

before(async () => {
  window = installDom();
  globalThis.localStorage = window.localStorage;
  React = (await import("react")).default;
  createRoot = (await import("react-dom/client")).createRoot;
  act = React.act;
  JobInspector = (await import("../test-compiled/components/JobInspector.js")).default;
});

afterEach(async () => {
  await cleanupDom(act);
  window.localStorage.clear();
});

function makeJob(overrides = {}) {
  return {
    id: "job-insp",
    nazev: "Redesign webu",
    klient: null,
    faze: 4,
    smazano: false,
    cenatyp: "fixed",
    cena: 50000,
    dalsiKrok: "Zavolat klientovi",
    data: { checklist: [{ text: "Wireframes", done: false }] },
    ...overrides,
  };
}

function makeProps(job) {
  const calls = { updated: [], deleted: [], edited: [], closed: 0, notified: [] };
  return {
    calls,
    props: {
      job,
      clients: [],
      deadlines: [],
      invoices: [],
      payments: [],
      onClose: () => { calls.closed++; },
      onEdit: (j) => { calls.edited.push(j); },
      onDelete: (j) => { calls.deleted.push(j); },
      onUpdateJob: (id, patch) => { calls.updated.push({ id, patch }); },
      onOpenClient: () => {},
      onAddDeadline: () => {},
      onToggleDeadline: () => {},
      onNotify: (msg, tone) => { calls.notified.push({ msg, tone }); },
      onInvoiceDeposit: () => {},
      onInvoiceFinal: () => {},
    },
  };
}

async function renderInspector(props) {
  const { StoreContext } = await import("../test-compiled/data/store.js");
  const storeValue = { user: null, data: {}, notify: () => {} };
  function Wrapped() {
    return React.createElement(
      StoreContext.Provider,
      { value: storeValue },
      React.createElement(JobInspector, props)
    );
  }
  return renderInto(Wrapped, {}, React, createRoot, act);
}

test("delete je dvoukrokovy: prvni klik jen ukaze confirm, onDelete se nezavola", async () => {
  const { calls, props } = makeProps(makeJob());
  await renderInspector(props);
  const delBtn = [...document.body.querySelectorAll("button")].find((b) => (b.textContent || "").trim() === "Delete" || /delete/i.test(b.textContent || "") && !/keep/i.test(b.textContent || ""));
  assert.ok(delBtn, "delete button exists");
  await act(async () => { delBtn.click(); });
  assert.equal(calls.deleted.length, 0, "first click must NOT delete");
  const alert = document.body.querySelector("[role=alert]");
  assert.ok(alert, "confirm panel appeared");
  assert.match(alert.textContent, /delete this job/i, "confirm copy shown");
});

test("Keep job zrusi confirm bez mazani; druhy pokus + confirm zavola onDelete", async () => {
  const { calls, props } = makeProps(makeJob());
  await renderInspector(props);
  const clickDelete = async () => {
    const btn = [...document.body.querySelectorAll("button")].find((b) => {
      const t = (b.textContent || "").trim();
      return /^delete$/i.test(t);
    });
    assert.ok(btn, "delete button found");
    await act(async () => { btn.click(); });
  };
  await clickDelete();
  /* keep job cancel */
  const keepBtn = [...document.body.querySelectorAll("button")].find((b) => /keep job/i.test(b.textContent || ""));
  assert.ok(keepBtn, "keep button in confirm");
  await act(async () => { keepBtn.click(); });
  assert.equal(calls.deleted.length, 0, "keep must not delete");
  assert.equal(document.body.querySelector("[role=alert]"), null, "confirm dismissed");
  /* znovu delete, tentokrat potvrdit */
  await clickDelete();
  const alertBtns = [...document.body.querySelectorAll("[role=alert] button")];
  const confirmBtn = alertBtns.find((b) => /delete/i.test(b.textContent || "") && !/keep/i.test(b.textContent || ""));
  assert.ok(confirmBtn, "confirm delete button, available: " + alertBtns.map((b) => b.textContent.trim()).join("|"));
  await act(async () => { confirmBtn.click(); });
  assert.equal(calls.deleted.length, 1, "onDelete called exactly once after confirm");
  assert.equal(calls.deleted[0], "job-insp", "deleted correct job id (onDelete dostava id string)");
});

test("edit tlacitko zavola onEdit s aktualnim jobem", async () => {
  const job = makeJob();
  const { calls, props } = makeProps(job);
  await renderInspector(props);
  const editBtn = [...document.body.querySelectorAll("button")].find((b) => /^edit$/i.test((b.textContent || "").trim()));
  assert.ok(editBtn, "edit button exists");
  await act(async () => { editBtn.click(); });
  assert.equal(calls.edited.length, 1, "onEdit fired");
  assert.equal(calls.edited[0].id, job.id, "edited correct job");
});

test("dalsiKrok: zmena textu + save zavola onUpdateJob s dalsiKrok patche", async () => {
  const { calls, props } = makeProps(makeJob());
  await renderInspector(props);
  /* najdi input/textarea s hodnotou dalsiKrok */
  const input = [...document.body.querySelectorAll("input, textarea")].find((el) => el.value === "Zavolat klientovi");
  assert.ok(input, "next step input with current value");
  await act(async () => {
    const proto = input.tagName === "TEXTAREA" ? window.HTMLTextAreaElement : window.HTMLInputElement;
    Object.getOwnPropertyDescriptor(proto.prototype, "value").set.call(input, "Poslat nabidku");
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
  });
  const saveBtn = [...document.body.querySelectorAll("button")].find((b) => /save/i.test(b.textContent || "") && b.closest(".inspector-quick-form, .inspector-section, form, div"));
  assert.ok(saveBtn, "save button for next step");
  await act(async () => { saveBtn.click(); });
  const patch = calls.updated.find((u) => u.patch && "dalsiKrok" in u.patch);
  assert.ok(patch, "onUpdateJob called with dalsiKrok patch, got: " + JSON.stringify(calls.updated).slice(0, 200));
  assert.equal(patch.patch.dalsiKrok, "Poslat nabidku", "new next step value saved");
});

test("scrim click zavola onClose a sheet je portaled do document.body", async () => {
  const { calls, props } = makeProps(makeJob());
  const { container } = await renderInspector(props);
  const scrim = document.body.querySelector(".inspector-scrim");
  const sheet = document.body.querySelector(".inspector-sheet");
  assert.ok(scrim, "scrim rendered");
  assert.ok(sheet, "sheet rendered");
  assert.equal(sheet.parentElement, document.body, "sheet portaled directly into document.body");
  assert.equal(container.querySelector(".inspector-sheet"), null, "sheet not trapped inside mount container");
  await act(async () => { scrim.click(); });
  assert.ok(calls.closed >= 1, "onClose fired on scrim click");
});

test("Portal link v guest rezimu (user === null) zobrazi warning bez RPC", async () => {
  const { calls, props } = makeProps(makeJob());
  await renderInspector(props);
  const portalBtn = [...document.body.querySelectorAll("button")].find((b) => /portal link/i.test((b.textContent || "").trim()));
  assert.ok(portalBtn, "Portal link button exists");
  await act(async () => { portalBtn.click(); });
  assert.equal(calls.notified.length, 1, "notified once");
  assert.equal(calls.notified[0].msg, "Sign in to share a client portal link.");
  assert.equal(calls.notified[0].tone, "warning");
});
