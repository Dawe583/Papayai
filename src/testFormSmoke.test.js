/* Form smoke testy: kazdy dialog formular se musi dat vyplnit a odeslat.
 *
 * PROC. MUI teardown (2026-12) zlomil odesilani vsech formularu najednou
 * (PaperProps). Unit testy validaci prochazely dal - zadna ochrana. Tyto
 * testy renderuji skutecne komponenty v happy-dom, vyplni povinna pole
 * a kliknou save - onSave musi byt zavolan. Kryje regressed tridu:
 * submit wiring, controlled inputy, select nativni prepinani.
 */
import { test, before, afterEach } from "node:test";
import assert from "node:assert/strict";
import { installDom, renderInto, cleanupDom, clickButton, fillField } from "./testDomHarness.js";

let React, createRoot, act, StoreContext;
const forms = {};

before(async () => {
  installDom();
  React = (await import("react")).default;
  createRoot = (await import("react-dom/client")).createRoot;
  act = React.act;
  StoreContext = (await import("../test-compiled/data/store.js")).StoreContext;
  forms.JobForm = (await import("../test-compiled/components/JobForm.js")).default;
  forms.ClientForm = (await import("../test-compiled/components/ClientForm.js")).default;
  forms.InvoiceForm = (await import("../test-compiled/components/InvoiceForm.js")).default;
  forms.PaymentForm = (await import("../test-compiled/components/PaymentForm.js")).default;
  forms.TaskForm = (await import("../test-compiled/components/TaskForm.js")).default;
  forms.MileageForm = (await import("../test-compiled/components/MileageForm.js")).default;
  forms.PromiseForm = (await import("../test-compiled/components/PromiseForm.js")).default;
  forms.SubscriptionForm = (await import("../test-compiled/components/SubscriptionForm.js")).default;
});

afterEach(async () => {
  await cleanupDom(act);
});

function storeMock() {
  /* Minimalni store pro JobForm inline client creation - ve smoke scenari
     se nepouzije, ale musi existovat. */
  return {
    addRecord: () => ({ id: "mock-client" }),
    data: {},
    notify: () => {},
  };
}

function wrapInStore(node) {
  return React.createElement(StoreContext.Provider, { value: storeMock() }, node);
}

async function renderForm(FormComponent, props) {
  function Wrapped() {
    return wrapInStore(React.createElement(FormComponent, props));
  }
  /* renderInto registruje do harness cleanup - bez toho zustavaji stare
     dialogy v dokumentu a querySelector("[role=dialog]") chyta cizi panel
     z predchoziho testu (realna kontaminace z prvniho behu). */
  const out = await renderInto(Wrapped, {}, React, createRoot, act);
  return { ...out, panel: document.querySelector("[role=dialog]") };
}

const PHASES = ["Inquiry", "Call", "Proposal", "Deposit", "In build", "In delivery", "Paid", "Care"];

test("JobForm: vyplneny nazev + save -> onSave zavolan", async () => {
  let saved = null;
  await renderForm(forms.JobForm, {
    job: null,
    clients: [],
    phases: PHASES,
    onSave: (payload) => { saved = payload; },
    onClose: () => {},
  });
  const panel = document.querySelector("[role=dialog]");
  assert.ok(panel, "dialog rendered");
  await fillField(panel, "nazev", "Smoke Test Job", act);
  await clickButton(panel, /save job/i, act);
  assert.ok(saved, "onSave was called");
  assert.equal(saved.nazev, "Smoke Test Job");
});

test("ClientForm: jmeno + save -> onSave zavolan", async () => {
  let saved = null;
  await renderForm(forms.ClientForm, {
    client: null,
    onSave: (payload) => { saved = payload; },
    onClose: () => {},
  });
  const panel = document.querySelector("[role=dialog]");
  assert.ok(panel, "dialog rendered");
  await fillField(panel, "jmeno", "Smoke Client", act);
  await clickButton(panel, /save client/i, act);
  assert.ok(saved, "onSave was called");
});

test("InvoiceForm: castka + save -> onSave zavolan", async () => {
  let saved = null;
  await renderForm(forms.InvoiceForm, {
    invoice: null,
    invoices: [],
    clients: [],
    jobs: [],
    onSave: (payload) => { saved = payload; },
    onClose: () => {},
  });
  const panel = document.querySelector("[role=dialog]");
  assert.ok(panel, "dialog rendered");
  await fillField(panel, "castka", "10000", act);
  await clickButton(panel, /save invoice|add invoice/i, act);
  assert.ok(saved, "onSave was called, validation errors: " + JSON.stringify(panel.querySelectorAll(".ui-field.is-error").length));
});

test("PaymentForm: popis + castka + save -> onSave zavolan", async () => {
  let saved = null;
  await renderForm(forms.PaymentForm, {
    payment: null,
    jobs: [],
    invoices: [],
    payments: [],
    onSave: (payload) => { saved = payload; },
    onClose: () => {},
  });
  const panel = document.querySelector("[role=dialog]");
  assert.ok(panel, "dialog rendered");
  await fillField(panel, "popis", "Smoke payment", act);
  await fillField(panel, "castka", "500", act);
  await clickButton(panel, /save payment|add payment/i, act);
  assert.ok(saved, "onSave was called");
});

test("TaskForm: text + save -> onSave zavolan", async () => {
  let saved = null;
  await renderForm(forms.TaskForm, {
    task: null,
    jobs: [],
    clients: [],
    onSave: (payload) => { saved = payload; },
    onClose: () => {},
  });
  const panel = document.querySelector("[role=dialog]");
  assert.ok(panel, "dialog rendered");
  await fillField(panel, "text", "Smoke task", act);
  await clickButton(panel, /save deadline|save task|add task/i, act);
  assert.ok(saved, "onSave was called");
});

test("MileageForm: km + from + to + save -> onSave zavolan", async () => {
  let saved = null;
  await renderForm(forms.MileageForm, {
    onSave: (payload) => { saved = payload; },
    onClose: () => {},
  });
  const panel = document.querySelector("[role=dialog]");
  assert.ok(panel, "dialog rendered");
  await fillField(panel, "km", "42", act);
  await fillField(panel, "from", "Praha", act);
  await fillField(panel, "to", "Brno", act);
  await fillField(panel, "purpose", "Klient - konzultace", act);
  await fillField(panel, "vehicle", "1AB 2345", act);
  await fillField(panel, "date", "2024-12-04", act);
  assert.match(panel.querySelector('option[value="car_personal"]').textContent, /5\.6 CZK\/km/);
  assert.match(panel.querySelector('option[value="motorcycle"]').textContent, /1\.5 CZK\/km/);
  await clickButton(panel, /save|add/i, act);
  assert.equal(saved.mileage.vehicle, "1AB 2345");
  assert.equal(saved.mileage.rate, 5.6);
  assert.equal(saved.castka, "235.2");
});

test("PromiseForm: text + save -> onSave zavolan", async () => {
  let saved = null;
  await renderForm(forms.PromiseForm, {
    promise: null,
    onSave: (payload) => { saved = payload; },
    onClose: () => {},
  });
  const panel = document.querySelector("[role=dialog]");
  assert.ok(panel, "dialog rendered");
  await fillField(panel, "text", "Smoke promise", act);
  await clickButton(panel, /save/i, act);
  assert.ok(saved, "onSave was called");
});

test("SubscriptionForm: nazev + castka + save -> onSave zavolan", async () => {
  let saved = null;
  await renderForm(forms.SubscriptionForm, {
    subscription: null,
    onSave: (payload) => { saved = payload; },
    onClose: () => {},
  });
  const panel = document.querySelector("[role=dialog]");
  assert.ok(panel, "dialog rendered");
  await fillField(panel, "nazev", "Smoke sub", act);
  await fillField(panel, "castka", "199", act);
  await clickButton(panel, /save/i, act);
  assert.ok(saved, "onSave was called");
});

test("JobForm: prazdny nazev -> validace zablokuje save, onSave NENI zavolan", async () => {
  let saved = null;
  await renderForm(forms.JobForm, {
    job: null,
    clients: [],
    phases: PHASES,
    onSave: (payload) => { saved = payload; },
    onClose: () => {},
  });
  const panel = document.querySelector("[role=dialog]");
  await clickButton(panel, /save job/i, act);
  assert.equal(saved, null, "onSave must not fire for invalid form");
  /* validacni chyba je videt */
  await new Promise((r) => setTimeout(r, 100));
  const errCount = panel.querySelectorAll(".ui-field.is-error").length;
  assert.ok(errCount > 0, "validation error visible on name field");
});
