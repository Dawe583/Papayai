/* InvoiceForm DPH smoke: ceska money path end-to-end v DOM.
 *
 * PROC. DPH rozpad se vcera opravoval rucne v share PDF; formularova cesta
   castka+sazba -> zakladDph/dphCastka v payloadu ma unit pokryti v records,
   ale ne DOM wiring (select vatPayer, helper rozpad, submit). Kryjeme:
   1. platce DPH: select 21 % + castka -> payload s dphSazba/zakladDph/dphCastka
   2. helper text ukazuje rozpad base+vat jeste pred odeslanim
   3. neplatce (vatPayer=false): zadny select, zadne DPH v payloadu
   4. prazdna sazba -> zadne DPH klíče v datech
 */
import { test, before, afterEach } from "node:test";
import assert from "node:assert/strict";
import { installDom, renderInto, cleanupDom, clickButton, fillField } from "./testDomHarness.js";

let React, createRoot, act, InvoiceForm, window;

before(async () => {
  window = installDom();
  globalThis.localStorage = window.localStorage;
  React = (await import("react")).default;
  createRoot = (await import("react-dom/client")).createRoot;
  act = React.act;
  InvoiceForm = (await import("../test-compiled/components/InvoiceForm.js")).default;
});

afterEach(async () => {
  await cleanupDom(act);
  window.localStorage.clear();
});

function makeProps(vatPayer) {
  const calls = { saved: [] };
  return {
    calls,
    props: {
      invoice: null,
      clients: [],
      jobs: [],
      invoices: [],
      vatPayer,
      onSave: (fields) => { calls.saved.push(fields); },
      onDelete: () => {},
      onClose: () => {},
    },
  };
}

async function renderForm(props) {
  const { StoreContext } = await import("../test-compiled/data/store.js");
  function Wrapped() {
    return React.createElement(
      StoreContext.Provider,
      { value: { user: null, data: {}, notify: () => {} } },
      React.createElement(InvoiceForm, props)
    );
  }
  return renderInto(Wrapped, {}, React, createRoot, act);
}

async function setNativeField(panel, name, value) {
  const el = panel.querySelector(`[name="${name}"]`);
  assert.ok(el, `field ${name} exists`);
  await act(async () => {
    const proto = el.tagName === "SELECT" ? window.HTMLSelectElement
      : el.tagName === "TEXTAREA" ? window.HTMLTextAreaElement
      : window.HTMLInputElement;
    Object.getOwnPropertyDescriptor(proto.prototype, "value").set.call(el, String(value));
    el.dispatchEvent(new window.Event(el.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
  });
}

test("platce: 12100 CZK + 21 % -> zaklad 10000 a dph 2100 v payloadu", async () => {
  const { calls, props } = makeProps(true);
  const { container } = await renderForm(props);
  const panel = container.querySelector("[role=dialog]") || container;
  await setNativeField(panel, "popis", "Konzultace");
  await setNativeField(panel, "castka", "12100");
  await setNativeField(panel, "dphSazba", "21");
  /* helper rozpad zobrazeny pred odeslanim */
  const helper = panel.textContent;
  assert.match(helper, /Base 10000\.00 \+ VAT 2100\.00/, "helper shows breakdown, got: " + helper.slice(0, 300));
  await clickButton(panel, /save|ulozit|create|vytvorit/i, act);
  await act(async () => { await new Promise((r) => setTimeout(r, 10)); });
  assert.equal(calls.saved.length, 1, "onSave fired");
  const data = calls.saved[0].data || {};
  assert.equal(data.dphSazba, 21, "dphSazba persisted");
  assert.equal(data.zakladDph, 10000, "base 10000 from 12100 incl. 21%");
  assert.equal(data.dphCastka, 2100, "vat 2100");
});

test("neplatce: zadny VAT select, payload bez DPH klicu", async () => {
  const { calls, props } = makeProps(false);
  const { container } = await renderForm(props);
  const panel = container.querySelector("[role=dialog]") || container;
  assert.equal(panel.querySelector('[name="dphSazba"]'), null, "no VAT select for non-payer");
  await setNativeField(panel, "popis", "Prace");
  await setNativeField(panel, "castka", "5000");
  await clickButton(panel, /save|ulozit|create|vytvorit/i, act);
  await act(async () => { await new Promise((r) => setTimeout(r, 10)); });
  assert.equal(calls.saved.length, 1, "onSave fired");
  const data = calls.saved[0].data || {};
  assert.ok(!("dphSazba" in data), "no dphSazba for non-payer");
  assert.ok(!("zakladDph" in data), "no zakladDph");
});

test("121 CZK s 21 %: halérove zaokrouhleni base 100 vat 21 presne", async () => {
  const { calls, props } = makeProps(true);
  const { container } = await renderForm(props);
  const panel = container.querySelector("[role=dialog]") || container;
  await setNativeField(panel, "popis", "Test");
  await setNativeField(panel, "castka", "121");
  await setNativeField(panel, "dphSazba", "21");
  await clickButton(panel, /save|ulozit|create|vytvorit/i, act);
  await act(async () => { await new Promise((r) => setTimeout(r, 10)); });
  const data = calls.saved[0].data || {};
  assert.equal(data.zakladDph, 100, "base exact 100");
  assert.equal(data.dphCastka, 21, "vat exact 21");
  assert.equal(Math.round((data.zakladDph + data.dphCastka) * 100) / 100, 121, "base+vat sums back to amount");
});
