/* Smoke test pro sync InvoiceQrModal -> companyProfile -> ISDOC a Cash overdue badge.
 *
 * PROC. Ulozeni dodavatelskych udaju v InvoiceQrModal drive zapisovalo jen
 * legacy klice a readCompanyProfile v ISDOC exportu hlasilo chybejici jmeno.
 * Zaroven se ve sloupci .record-row__due orizla castka uroku uprostred cifry.
 */
import { test, before, afterEach } from "node:test";
import assert from "node:assert/strict";
import { installDom, renderInto, cleanupDom, clickButton } from "./testDomHarness.js";

let React, createRoot, act, InvoiceQrModal, Cash, window;

before(async () => {
  window = installDom();
  globalThis.localStorage = window.localStorage;
  React = (await import("react")).default;
  createRoot = (await import("react-dom/client")).createRoot;
  act = React.act;
  InvoiceQrModal = (await import("../test-compiled/components/InvoiceQrModal.js")).default;
  Cash = (await import("../test-compiled/views/Cash.js")).default;
});

afterEach(async () => {
  await cleanupDom(act);
  window.localStorage.clear();
});

async function fillByLabel(panel, labelMatcher, value) {
  const label = [...panel.querySelectorAll("label")].find((el) => labelMatcher.test((el.textContent || "").trim()));
  assert.ok(label, `label matching ${labelMatcher} exists`);
  const input = document.getElementById(label.getAttribute("for"));
  assert.ok(input, `input for ${label.textContent} exists`);
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
  await act(async () => {
    setter.call(input, value);
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
    input.dispatchEvent(new window.Event("change", { bubbles: true }));
  });
}

test("InvoiceQrModal: Save bank details synchronizuje companyProfile a zachova ostatni pole pro ISDOC", async () => {
  const { StoreContext } = await import("../test-compiled/data/store.js");
  const { readCompanyProfile, writeCompanyProfile } = await import("../test-compiled/data/companyProfile.js");
  const { isdocBatchRows } = await import("../test-compiled/data/isdocBatch.js");

  const userId = "user-qr-sync-1";
  writeCompanyProfile(
    {
      ownerName: "Jan Novak",
      dic: "CZ12345678",
      vatPayer: true,
    },
    undefined,
    undefined,
    userId
  );

  const notifications = [];
  const invoice = {
    id: "inv-qr-1",
    cislo: "2026/001",
    castka: 12000,
    vystaveno: "2026-12-01",
    splatnost: "2026-12-15",
    klient: "cli-1",
    data: { popis: "Audit", mena: "CZK" },
  };
  const client = {
    id: "cli-1",
    jmeno: "Klient s.r.o.",
    ico: "87654321",
    data: { ico: "87654321" },
  };

  function Wrapped() {
    return React.createElement(
      StoreContext.Provider,
      { value: { user: { id: userId }, data: {}, notify: () => {} } },
      React.createElement(InvoiceQrModal, {
        invoice,
        client,
        onClose: () => {},
        onNotify: (msg, tone) => notifications.push({ msg, tone }),
      })
    );
  }

  const { container } = await renderInto(Wrapped, {}, React, createRoot, act);
  const panel = document.querySelector("[role=dialog]") || container;

  await fillByLabel(panel, /bank iban/i, "CZ65 0800 0000 1920 0014 5399");
  await fillByLabel(panel, /supplier name/i, "QA Studio s.r.o.");
  await fillByLabel(panel, /supplier ico/i, "12345678");
  await fillByLabel(panel, /supplier address/i, "Praha 1");

  await clickButton(panel, /save bank details/i, act);

  const profile = readCompanyProfile(undefined, userId);
  assert.equal(profile.companyName, "QA Studio s.r.o.");
  assert.equal(profile.ico, "12345678");
  assert.equal(profile.iban, "CZ6508000000192000145399");
  assert.equal(profile.address, "Praha 1");
  assert.equal(profile.dic, "CZ12345678");
  assert.equal(profile.vatPayer, true);
  assert.equal(profile.ownerName, "Jan Novak");

  const batch = isdocBatchRows([invoice], "2026", {
    profile,
    clientById: () => ({ name: client.jmeno, ico: "87654321", address: "Brno" }),
  });
  assert.equal(batch.errors.length, 0, "ISDOC batch nema chyby: " + JSON.stringify(batch.errors));
  assert.equal(batch.entries.length, 1, "ISDOC batch vygeneroval 1 XML zaznam");
  assert.ok(notifications.some((n) => n.tone === "success"), "notifikace o ulozeni");
});

test("Cash: overdue badge drzi jen datum splatnosti a urok ma samostatny span .record-badge-interest", async () => {
  const { StoreContext } = await import("../test-compiled/data/store.js");
  const today = new Date();
  const dueDate = new Date(today.getTime() - 10 * 86400000).toISOString().slice(0, 10);
  const issuedDate = new Date(today.getTime() - 24 * 86400000).toISOString().slice(0, 10);

  const store = {
    user: null,
    data: {
      invoices: [
        {
          id: "inv-ovd-1",
          cislo: "2026/011",
          castka: 15000,
          vystaveno: issuedDate,
          splatnost: dueDate,
          klient: "cli-1",
          zaplaceno: null,
          smazano: false,
          data: { popis: "Late invoice", mena: "CZK" },
        },
      ],
      clients: [{ id: "cli-1", jmeno: "Acme s.r.o.", smazano: false, data: {} }],
      jobs: [],
      payments: [],
      deadlines: [],
      contracts: [],
    },
    addRecord: () => ({}),
    updateRecord: () => {},
    removeRecord: () => {},
    notify: () => {},
  };

  function Wrapped() {
    return React.createElement(
      StoreContext.Provider,
      { value: store },
      React.createElement(Cash, { intent: null })
    );
  }

  const { container } = await renderInto(Wrapped, {}, React, createRoot, act);
  const dueCell = container.querySelector(".record-row__due");
  assert.ok(dueCell, ".record-row__due rendered");
  const badge = dueCell.querySelector(".record-badge--overdue");
  assert.ok(badge, ".record-badge--overdue rendered");
  assert.equal(badge.textContent.trim(), "Overdue " + dueDate);

  const interestSpan = dueCell.querySelector(".record-badge-interest");
  assert.ok(interestSpan, ".record-badge-interest rendered next to overdue badge");
  assert.match(interestSpan.textContent, /^\+CZK\s+\d+.*interest$/);
  assert.match(interestSpan.getAttribute("title") || "", /Late interest accrued/);
});
