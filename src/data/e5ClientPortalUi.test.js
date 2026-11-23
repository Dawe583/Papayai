import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const model = require("../../prototypes/e5-client-portal/portal-model.js");
const uiSource = readFileSync(
  fileURLToPath(new URL("../../prototypes/e5-client-portal/portal-demo.js", import.meta.url)),
  "utf8"
);
const htmlSource = readFileSync(
  fileURLToPath(new URL("../../prototypes/e5-client-portal/index.html", import.meta.url)),
  "utf8"
);

test("E5 HTML exposes only allowlisted local controls with no preselected fields", () => {
  const fieldIds = Array.from(
    htmlSource.matchAll(/<input type="checkbox" value="([^"]+)" data-share-field \/>/g),
    (match) => match[1]
  );
  assert.deepEqual(fieldIds, model.ALLOWED_FIELDS.map((field) => field.id));
  assert.doesNotMatch(htmlSource, /<input\b[^>]*\bchecked\b/i);
  assert.match(htmlSource, /Demo: synthetic data only\. Nothing is shared\. Not user-validated\./);
  assert.doesNotMatch(htmlSource, /(?:src|href)="https?:\/\//i);
  assert.doesNotMatch(uiSource, /\b(?:fetch|XMLHttpRequest|localStorage|indexedDB|queueMutation|addRecords?)\b/);
});

class FakeElement {
  constructor(value = "") {
    this.value = value;
    this.checked = false;
    this.children = [];
    this.listeners = {};
    this._text = undefined;
  }

  addEventListener(type, listener) {
    this.listeners[type] = listener;
  }

  append(child) {
    this.children.push(child);
  }

  replaceChildren(...children) {
    this.children = children;
    this._text = undefined;
  }

  set textContent(value) {
    this._text = String(value);
    this.children = [];
  }

  get textContent() {
    return this._text ?? this.children.map((child) => child.textContent).join("");
  }
}

test("E5 page preview starts empty, shows chosen fields only, and clears locally", () => {
  const projectPicker = new FakeElement(model.DEMO_PROJECT.id);
  const fields = [
    new FakeElement("projectName"),
    new FakeElement("timeline"),
    new FakeElement("milestones"),
  ];
  const clearButton = new FakeElement();
  const preview = new FakeElement();
  const elements = {
    "demo-project": projectPicker,
    "clear-selection": clearButton,
    "client-preview": preview,
  };
  const document = {
    getElementById: (id) => elements[id] || null,
    querySelectorAll: () => fields,
    createElement: () => new FakeElement(),
  };

  vm.runInNewContext(uiSource, { window: { document, PapayaiPortalModel: model } });
  assert.match(preview.textContent, /Choose one or more fields/);

  fields[0].checked = true;
  fields[0].listeners.change();
  assert.equal(preview.textContent, `Project name${model.DEMO_PROJECT.name}`);
  for (const value of [
    model.DEMO_PROJECT.contactEmail,
    model.DEMO_PROJECT.internalNotes,
    String(model.DEMO_PROJECT.priceCzk),
    model.DEMO_PROJECT.invoices[0].number,
    String(model.DEMO_PROJECT.payments[0].amount),
    model.DEMO_PROJECT.checklist[0],
    model.DEMO_PROJECT.workLog[0],
    model.DEMO_PROJECT.files[0],
  ]) {
    assert.equal(preview.textContent.includes(value), false);
  }

  fields[2].checked = true;
  fields[2].listeners.change();
  assert.match(preview.textContent, /Kickoff/);
  assert.match(preview.textContent, /Launch/);
  clearButton.listeners.click();
  assert.equal(fields.some((field) => field.checked), false);
  assert.match(preview.textContent, /Choose one or more fields/);
});
