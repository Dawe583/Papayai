"use strict";

const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");

test("runtime releases source listeners when its last subscriber leaves", async () => {
  const { vytvorRuntime } = await import("./ui/runtime.mjs");
  const dataListeners = new Set();
  const accountListeners = new Set();
  const syncStatus = { vazany: false, fronta: 0, kdy: "", bezi: false };
  let dataConnects = 0;
  const Etalon = {
    data: {
      db: {},
      usazeno: () => true,
      pripoj: callback => { dataConnects++; callback(); },
      pri: callback => { dataListeners.add(callback); return () => dataListeners.delete(callback); }
    },
    ucet: {
      mam: () => false,
      kdo: () => ({ mail: "", uid: "", kdy: "" }),
      priRelaci: callback => { accountListeners.add(callback); return () => accountListeners.delete(callback); }
    },
    sklad: { stav: () => ({ ...syncStatus }) }
  };
  const runtime = vytvorRuntime(Etalon);
  let events = 0;
  const stop = runtime.odber(() => { events++; });
  assert.equal(dataListeners.size, 1);
  assert.equal(accountListeners.size, 1);
  syncStatus.fronta = 1;
  await new Promise(resolve => setTimeout(resolve, 2200));
  assert.equal(runtime.cti().synchronizace.fronta, 1, "sync status changes must reach React");
  assert.equal(events, 1);
  stop();
  stop();
  assert.equal(dataListeners.size, 0);
  assert.equal(accountListeners.size, 0);
  await runtime.spust();
  await runtime.spust();
  assert.equal(dataConnects, 1, "startup must connect the data layer once");
  assert.equal(events, 1);
});

test("Vision UI connects to Papayai data, account, and sync APIs safely", async t => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "papayai-vision-runtime-"));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const output = path.join(temp, "out");
  const build = spawnSync("python3", ["preview/build.py"], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, PAPAYAI_OUT: output, PAPAYAI_UI: "vision" }
  });
  assert.equal(build.status, 0, `${build.stdout}\n${build.stderr}`);
  const html = fs.readFileSync(path.join(output, "index.html"), "utf8");
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const context = await browser.newContext();
  const page = await context.newPage();
  const supabaseRequests = [];
  page.on("request", request => {
    if (/\.supabase\.co\//i.test(request.url())) supabaseRequests.push(request.url());
  });
  await page.setContent(html);
  await page.locator('[data-ui="vision-ready"]').waitFor();

  const runtimePresent = await page.evaluate(() => Boolean(
    window.Etalon?.data && window.Etalon?.ucet && window.Etalon?.sklad &&
    window.PapayaiRuntime
  ));
  assert.equal(runtimePresent, true, "Vision UI must load the existing Papayai runtime");

  const result = await page.evaluate(async () => {
    const E = window.Etalon;
    const runtime = window.PapayaiRuntime;
    await runtime.spust();
    const initial = runtime.cti();
    let runtimeEvents = 0;
    const stopRuntime = runtime.odber(() => { runtimeEvents++; });

    let dataEvents = 0;
    const stopData = E.data.pri(() => { dataEvents++; });
    const dataUnsubscribeAvailable = typeof stopData === "function";
    const priorIntro = Boolean(E.data.db.nastaveni.uvidel);
    E.data.zmen(db => { db.nastaveni.uvidel = !priorIntro; });
    const dataEventsBeforeStop = dataEvents;
    if (dataUnsubscribeAvailable) stopData();
    E.data.zmen(db => { db.nastaveni.uvidel = priorIntro; });
    const dataEventsAfterStop = dataEvents;

    let accountEvents = 0;
    const stopAccount = E.ucet.priRelaci(() => { accountEvents++; });
    const accountUnsubscribeAvailable = typeof stopAccount === "function";
    E.ucet.smaz();
    const accountEventsBeforeStop = accountEvents;
    if (accountUnsubscribeAvailable) stopAccount();
    E.ucet.smaz();
    const accountEventsAfterStop = accountEvents;

    const current = runtime.cti();
    const runtimeEventsBeforeStop = runtimeEvents;
    stopRuntime();
    return {
      ready: initial.pripraveno,
      signedIn: initial.ucet.prihlasen,
      noTokenInSnapshot: !Object.hasOwn(initial.ucet.uzivatel, "token"),
      hasSyncStatus: typeof initial.synchronizace?.fronta === "number",
      snapshotRefreshesAfterDataChange: current !== initial && runtimeEventsBeforeStop > 0,
      dataUnsubscribeAvailable,
      dataEventsBeforeStop,
      dataEventsAfterStop,
      accountUnsubscribeAvailable,
      accountEventsBeforeStop,
      accountEventsAfterStop
    };
  });
  await page.waitForTimeout(700);
  assert.equal(result.ready, true);
  assert.equal(result.signedIn, false, "tests must start without a demo account");
  assert.equal(result.noTokenInSnapshot, true, "React snapshot must never expose auth tokens");
  assert.equal(result.hasSyncStatus, true);
  assert.equal(result.snapshotRefreshesAfterDataChange, true);
  assert.equal(result.dataUnsubscribeAvailable, true);
  assert.equal(result.dataEventsBeforeStop, 1);
  assert.equal(result.dataEventsAfterStop, 1, "data listener must stop after unsubscribe");
  assert.equal(result.accountUnsubscribeAvailable, true);
  assert.equal(result.accountEventsBeforeStop, 1);
  assert.equal(result.accountEventsAfterStop, 1, "session listener must stop after unsubscribe");
  assert.equal(await page.getByText("No account is signed in.").isVisible(), true);
  assert.equal(await page.getByText("Papayai data APIs are ready.").isVisible(), true);
  assert.equal(await page.getByText("Sync is not connected.").isVisible(), true,
    "signed-out users must not see an unconnected sync status as a clean queue");
  assert.deepEqual(supabaseRequests, [], "signed-out startup must not contact Supabase");
});
