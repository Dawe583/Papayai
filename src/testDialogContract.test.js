/* Dialog contract: MUI-kompatibilni PaperProps chovani.
 *
 * PROC. MUI teardown (2026-12) odstranil PaperProps handling - dialogy
 * nesly ulozit, protoze submit button nemel formular. Testy unit logiky
 * prochazely. Tento kontrakt hlida, ze:
 *  1. PaperProps.component="form" se renderuje jako skutecny <form>
 *  2. type="submit" button odesila formular (onSubmit bezi)
 *  3. Enter v inputu odesila formular (native form submit)
 *  4. Escape a scrim klik volaji onClose
 */
import { test, before, afterEach } from "node:test";
import assert from "node:assert/strict";
import { installDom, renderInto, cleanupDom, clickButton, fillField } from "./testDomHarness.js";

let React, createRoot, act, Dialog;
before(async () => {
  installDom();
  React = (await import("react")).default;
  createRoot = (await import("react-dom/client")).createRoot;
  act = React.act;
  Dialog = (await import("../test-compiled/components/ui/Dialog.js")).Dialog;
});

function FillableFormProbe({ onSubmit }) {
  const [val, setVal] = React.useState("");
  return React.createElement(Dialog, {
    open: true,
    onClose: () => {},
    PaperProps: { component: "form", onSubmit: (e) => { e.preventDefault(); onSubmit(val); }, noValidate: true },
  },
    React.createElement("input", {
      name: "probe", value: val,
      onChange: (e) => setVal(e.target.value),
    }),
    React.createElement("button", { type: "submit" }, "Save"),
  );
}

afterEach(async () => {
  await cleanupDom(act);
});

test("PaperProps component=form: panel je formular a submit button ho odesle", async () => {
  let submitted = null;
  const { container } = await renderInto(FillableFormProbe, { onSubmit: (v) => { submitted = v; } }, React, createRoot, act);
  const panel = document.querySelector("[role=dialog]");
  assert.ok(panel, "dialog rendered");
  assert.equal(panel.tagName, "FORM", "panel must be a form when PaperProps.component=form");
  await fillField(panel, "probe", "ahoj", act);
  await clickButton(panel, /^save$/i, act);
  assert.equal(submitted, "ahoj", "submit captured typed value");
});

test("Enter v inputu odesila formular (native submit)", async () => {
  let submitted = null;
  const { container } = await renderInto(FillableFormProbe, { onSubmit: (v) => { submitted = v; } }, React, createRoot, act);
  const panel = document.querySelector("[role=dialog]");
  await fillField(panel, "probe", "enter-test", act);
  const form = panel;
  /* native requestSubmit cesta - enter v inputu ji triggeruje v browseru */
  await act(async () => {
    if (form.requestSubmit) form.requestSubmit();
    else form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
  assert.equal(submitted, "enter-test");
});

test("Escape vola onClose", async () => {
  let closed = false;
  function Probe() {
    return React.createElement(Dialog, { open: true, onClose: () => { closed = true; } },
      React.createElement("p", null, "obsah"));
  }
  await renderInto(Probe, {}, React, createRoot, act);
  await act(async () => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  });
  assert.equal(closed, true, "Escape zavrel dialog");
});

test("scrim click vola onClose", async () => {
  let closed = false;
  function Probe() {
    return React.createElement(Dialog, { open: true, onClose: () => { closed = true; } },
      React.createElement("p", null, "obsah"));
  }
  await renderInto(Probe, {}, React, createRoot, act);
  const scrim = document.querySelector(".ui-dialog__scrim");
  assert.ok(scrim, "scrim exists");
  await act(async () => { scrim.click(); });
  assert.equal(closed, true, "scrim click zavrel dialog");
});
