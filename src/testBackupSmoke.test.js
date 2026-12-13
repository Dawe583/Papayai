import { test, before, afterEach } from "node:test";
import assert from "node:assert/strict";
import { installDom, renderInto, cleanupDom, clickButton } from "./testDomHarness.js";

let React, act, createRoot, StoreContext, Settings, vault;
before(async () => {
  const win = installDom();
  globalThis.localStorage = win.localStorage;
  React = (await import("react")).default;
  act = React.act;
  ({ createRoot } = await import("react-dom/client"));
  ({ StoreContext } = await import("../test-compiled/data/store.js"));
  Settings = (await import("../test-compiled/views/Settings.js")).default;
  vault = await import("../test-compiled/data/vault.js");
});
afterEach(async () => {
  await act(() => cleanupDom(act));
  localStorage.clear();
  await vault.clearVaultAttachments();
});

const attachment = { id: "doc", entityType: "job", entityId: "j", dataBase64: "QUJD" };
const snapshot = { storeData: { jobs: [{ id: "j", nazev: "Restored" }] }, vaultAttachments: [attachment] };
async function mount(overrides = {}) {
  const calls = [];
  const store = { data: { jobs: [{ id: "old" }] }, scopeLoaded: true, online: false, user: null,
    listOutboxDeadLetters: () => [],
    notify: (message, tone) => calls.push({ message, tone }), ...overrides };
  const view = (value) => React.createElement(StoreContext.Provider, { value }, React.createElement(Settings));
  const { root, container } = await renderInto(view, store, React, createRoot, act);
  const input = container.querySelector('input[type="file"][accept*="json"]');
  const select = async (backup) => {
    const file = new window.File([JSON.stringify(backup)], "backup.json", { type: "application/json" });
    Object.defineProperty(input, "files", { configurable: true, value: [file] });
    await act(async () => { input.dispatchEvent(new Event("change", { bubbles: true })); });
  };
  return { container, calls, select, input, unloadWorkspace: () => act(async () => {
    root.render(React.createElement(view, { ...store, scopeLoaded: false }));
  }) };
}

test("Settings: vyber souboru otevre dialog, az potvrzeni obnovi zaznam i prilohu", async () => {
  let restored;
  const { container, calls, select, input } = await mount({ replaceAllData: (data) => { restored = data; } });
  let opened = 0;
  input.addEventListener("click", () => { opened += 1; });
  await clickButton(container, /import backup/i, act);
  assert.equal(opened, 1);
  await select(snapshot);
  assert.equal(restored, undefined);
  await clickButton(document, /replace data/i, act);
  assert.equal(restored.jobs[0].nazev, "Restored");
  assert.equal(await (await vault.getAttachment("doc")).blob.text(), "ABC");
  assert.match(calls.at(-1).message, /attachment/i);
  assert.equal(calls.at(-1).tone, "warning", "bez IndexedDB zije priloha jen v pameti");
});

test("Settings: chyba zaznamu nezapise prilohy ani neoznami uspech", async () => {
  const { calls, select } = await mount({ replaceAllData: () => { throw new Error("quota"); } });
  await select(snapshot);
  await clickButton(document, /replace data/i, act);
  assert.equal(await vault.getAttachment("doc"), null);
  assert.equal(calls.at(-1).tone, "error");
  assert.ok(!calls.some((item) => item.tone === "success"));
});

test("Settings: prepnuti prostoru zrusi rozpracovane potvrzeni", async () => {
  const { select, unloadWorkspace } = await mount();
  await select(snapshot);
  assert.ok(document.getElementById("restore-backup-title"));
  await unloadWorkspace();
  assert.equal(document.getElementById("restore-backup-title"), null);
});

test("Settings: chyba zahajeni stahovani nesmaze varovani o zalohovani", async (t) => {
  const { container, calls } = await mount();
  t.mock.method(URL, "createObjectURL", () => { throw new Error("unsupported"); });
  await clickButton(container, /export backup/i, act);
  assert.equal(calls.at(-1).tone, "error");
  assert.match(container.querySelector(".backup-staleness").textContent, /no backup/i);
});
