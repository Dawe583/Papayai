/* SyncStatus v Sidebaru: uzivatel musi videt, kdyz data zustavaji jen
 lokalne. Bez indikatoru hrozilo tiche poskozeni dat (offline/500 z serveru
 a uzivatel netusi, ze zmeny nejsou zalohovane). */
import { test, before, afterEach } from "node:test";
import assert from "node:assert/strict";
import { installDom, renderInto, cleanupDom } from "./testDomHarness.js";

let React, createRoot, act, Sidebar, window;

before(async () => {
  window = installDom();
  globalThis.localStorage = window.localStorage;
  React = (await import("react")).default;
  createRoot = (await import("react-dom/client")).createRoot;
  act = React.act;
  Sidebar = (await import("../test-compiled/components/Sidebar.js")).default;
});

afterEach(async () => {
  await cleanupDom(act);
  window.localStorage.clear();
});

async function renderSidebar(sync) {
  const props = { route: "dashboard", onGo: () => {}, sections: [], counts: {} };
  if (sync !== undefined) props.sync = sync;
  return renderInto(Sidebar, props, React, createRoot, act);
}

test("offline stav -> error tone + local only label", async () => {
  const { container } = await renderSidebar({ syncing: false, pendingCount: 0, syncError: "", online: false, lastSyncedAt: null });
  const el = container.querySelector(".sync-status");
  assert.ok(el, "indikator renderovan");
  assert.equal(el.getAttribute("data-tone"), "error");
  assert.ok(el.textContent.includes("Offline"), el.textContent);
});

test("pending polozky -> pending tone s poctem", async () => {
  const { container } = await renderSidebar({ syncing: false, pendingCount: 4, syncError: "", online: true, lastSyncedAt: null });
  const el = container.querySelector(".sync-status");
  assert.equal(el.getAttribute("data-tone"), "pending");
  assert.ok(el.textContent.includes("4 pending"), el.textContent);
});

test("sync error -> error tone i kdyz online", async () => {
  const { container } = await renderSidebar({ syncing: false, pendingCount: 0, syncError: "server 500", online: true, lastSyncedAt: null });
  assert.equal(container.querySelector(".sync-status").getAttribute("data-tone"), "error");
});

test("synced bez problemu -> ok tone + Synced label", async () => {
  const { container } = await renderSidebar({ syncing: false, pendingCount: 0, syncError: "", online: true, lastSyncedAt: Date.now() });
  const el = container.querySelector(".sync-status");
  assert.equal(el.getAttribute("data-tone"), "ok");
  assert.ok(el.textContent.includes("Synced"), el.textContent);
});

test("bez sync prop zadny indikator - zpetna kompatibilita", async () => {
  const { container } = await renderSidebar(undefined);
  assert.equal(container.querySelector(".sync-status"), null);
});

test("role=status pro screen reader + detail v aria-label", async () => {
  const { container } = await renderSidebar({ syncing: false, pendingCount: 2, syncError: "", online: true, lastSyncedAt: null });
  const el = container.querySelector(".sync-status");
  assert.equal(el.getAttribute("role"), "status");
  assert.ok((el.getAttribute("aria-label") || "").includes("waiting to sync"));
});

test("MenuSheet renderuje sync status v footeru kdyz dostane sync prop", async () => {
  const MenuSheet = (await import("../test-compiled/components/MenuSheet.js")).default;
  const { container } = await renderInto(MenuSheet, {
    open: true,
    onClose: () => {},
    route: "dashboard",
    activeTitle: "Dashboard",
    onGo: () => {},
    sections: [],
    counts: {},
    themeChoice: "dark",
    palette: "cupertino",
    onThemeChange: () => {},
    onPaletteChange: () => {},
    sync: { syncing: false, pendingCount: 3, syncError: "", online: true, lastSyncedAt: null },
  }, React, createRoot, act);
  const el = container.querySelector(".sync-status");
  assert.ok(el, "sync indikator v menu sheetu");
  assert.ok(el.textContent.includes("3 pending"), el.textContent);
  assert.equal(el.getAttribute("data-tone"), "pending");
});

test("MenuSheet bez sync prop zadny indikator - zpetna kompatibilita", async () => {
  const MenuSheet = (await import("../test-compiled/components/MenuSheet.js")).default;
  const { container } = await renderInto(MenuSheet, {
    open: true,
    onClose: () => {},
    route: "dashboard",
    activeTitle: "Dashboard",
    onGo: () => {},
    sections: [],
    counts: {},
    themeChoice: "dark",
    palette: "cupertino",
    onThemeChange: () => {},
    onPaletteChange: () => {},
  }, React, createRoot, act);
  assert.equal(container.querySelector(".sync-status"), null);
});
