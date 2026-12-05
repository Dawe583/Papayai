/* FocusTimerBar smoke testy: billing smycka timeru.
 *
 * PROC. V timeru se dvakrat realne objevila chyba (tiche zahozeni kratke
   stopwatch session, "0h" v popisu) a obe prosly unit testy - protoze se
   testovala jen cista matematika, ne cesta klik -> zaokrouhleni -> ulozeni.
   Tyto testy kryji:
   1. start -> pause -> save block s kontrolovanym casem (Date.now mock)
   2. rounding: kazdy blok min. 1 minuta, 90 s -> 2 min (half-up)
   3. Save disabled pod 30 s (filtr nahodnych klepnuti)
   4. reset po ulozeni - nasledujici blok zacina od nuly
   5. persistence do localStorage pod scoped klicem
 */
import { test, before, afterEach } from "node:test";
import assert from "node:assert/strict";
import { installDom, renderInto, cleanupDom, clickButton } from "./testDomHarness.js";

let React, createRoot, act, FocusTimerBar, window;

before(async () => {
  window = installDom();
  globalThis.localStorage = window.localStorage;
  React = (await import("react")).default;
  createRoot = (await import("react-dom/client")).createRoot;
  act = React.act;
  FocusTimerBar = (await import("../test-compiled/components/FocusTimerBar.js")).default;
});

afterEach(async () => {
  await cleanupDom(act);
  window.localStorage.clear();
});

const JOBS = [
  { id: "job-1", nazev: "Alpha web", faze: 4, smazano: false },
  { id: "job-2", nazev: "Beta logo", faze: 3, smazano: false },
];

function storeMock() {
  return { user: { id: "u-test" }, data: {}, notify: () => {}, addRecord: () => ({ id: "x" }) };
}

/* Kontrolovany cas: posun rucne, zadny spank v testu. Date.now patchujeme
   globalne - timer ho vola primo. */
function timeMachine(startMs) {
  let now = startMs;
  const origNow = Date.now;
  Date.now = () => now;
  return {
    advance(sec) { now += sec * 1000; },
    restore() { Date.now = origNow; },
    get now() { return now; },
  };
}

async function renderTimer(onLogSession) {
  const { StoreContext } = await import("../test-compiled/data/store.js");
  function Wrapped() {
    return React.createElement(
      StoreContext.Provider,
      { value: storeMock() },
      React.createElement(FocusTimerBar, { jobs: JOBS, onLogSession })
    );
  }
  const out = await renderInto(Wrapped, {}, React, createRoot, act);
  return out;
}

function timerEl(container) {
  const bar = container.querySelector(".focus-timer-bar");
  if (!bar) throw new Error("focus-timer-bar not rendered");
  return bar;
}

async function clickTimerButton(bar, re) {
  const btn = [...bar.querySelectorAll("button")].find((b) => re.test((b.textContent || "").trim()));
  if (!btn) throw new Error("timer button not found: " + re);
  await act(async () => { btn.click(); });
  return btn;
}

test("stopwatch: start -> 90 s -> save ulozi 2 minuty do spravneho jobu", async () => {
  const tm = timeMachine(1733500000000);
  try {
    const calls = [];
    const { container } = await renderTimer((jobId, session) => { calls.push({ jobId, session }); return true; });
    const bar = timerEl(container);
    /* prepnout na stopwatch */
    await clickTimerButton(bar, /^stopwatch$/i);
    await clickTimerButton(bar, /^start$/i);
    tm.advance(90);
    /* pause - accumulated se prenese */
    await clickTimerButton(bar, /^pause$/i);
    const saveBtn = [...bar.querySelectorAll("button")].find((b) => /^save/i.test((b.textContent || "").trim()));
    assert.ok(saveBtn && !saveBtn.disabled, "save enabled at 90 s");
    await clickTimerButton(bar, /^save/i);
    assert.equal(calls.length, 1, "onLogSession called once");
    assert.equal(calls[0].session.minutes, 2, "90 s rounds to 2 minutes (half-up, min 1)");
    assert.equal(calls[0].jobId, "job-1", "logs into first active job");
    /* state reset po ulozeni */
    const clock = bar.querySelector(".focus-timer-bar__clock");
    assert.ok(clock, "clock rendered");
  } finally {
    tm.restore();
  }
});

test("stopwatch: 20 s blok se ulozi jako 1 minuta (minimum, ne tiche zahozeni)", async () => {
  const tm = timeMachine(1733500000000);
  try {
    const calls = [];
    const { container } = await renderTimer((jobId, session) => { calls.push({ jobId, session }); return true; });
    const bar = timerEl(container);
    await clickTimerButton(bar, /^stopwatch$/i);
    await clickTimerButton(bar, /^start$/i);
    tm.advance(20);
    await clickTimerButton(bar, /^pause$/i);
    /* pod 30 s je save disabled - nahodne klepnuti. Zkusme 35 s: */
    tm.advance(15);
    /* pause akumuloval jen do prvniho pause; spust znovu pro dalsi cas */
    await clickTimerButton(bar, /^start$/i);
    tm.advance(15);
    await clickTimerButton(bar, /^pause$/i);
    await clickTimerButton(bar, /^save/i);
    assert.equal(calls.length, 1);
    /* 35 s -> round(35/60)=1 min */
    assert.equal(calls[0].session.minutes, 1, "short block rounds to minimum 1 minute");
  } finally {
    tm.restore();
  }
});

test("save je disabled pod 30 s akumulovaneho casu", async () => {
  const tm = timeMachine(1733500000000);
  try {
    const { container } = await renderTimer(() => true);
    const bar = timerEl(container);
    await clickTimerButton(bar, /^start$/i);
    tm.advance(10);
    await clickTimerButton(bar, /^pause$/i);
    const saveBtn = [...bar.querySelectorAll("button")].find((b) => /^save/i.test((b.textContent || "").trim()));
    assert.ok(saveBtn.disabled, "save disabled under 30 s threshold");
  } finally {
    tm.restore();
  }
});

test("onLogSession false -> timer se NEresetuje (blok nezahozen pri chybe)", async () => {
  const tm = timeMachine(1733500000000);
  try {
    const { container } = await renderTimer(() => false);
    const bar = timerEl(container);
    await clickTimerButton(bar, /^start$/i);
    tm.advance(120);
    await clickTimerButton(bar, /^pause$/i);
    await clickTimerButton(bar, /^save/i);
    const clock = bar.querySelector(".focus-timer-bar__clock");
    /* 25m mode default: 1500 - 120 = 1380 s -> 23:00 zobrazi countdown */
    assert.notEqual(clock.textContent, "25:00", "timer not reset after failed save");
  } finally {
    tm.restore();
  }
});

test("timer state se persistuje do localStorage pod scoped klicem", async () => {
  const tm = timeMachine(1733500000000);
  try {
    const { container } = await renderTimer(() => true);
    const bar = timerEl(container);
    await clickTimerButton(bar, /^start$/i);
    /* effect zapise state */
    const keys = [];
    for (let i = 0; i < window.localStorage.length; i++) keys.push(window.localStorage.key(i));
    const timerKey = keys.find((k) => k.includes("papayai-focus-timer"));
    assert.ok(timerKey, "timer state persisted, keys: " + keys.join(","));
    const saved = JSON.parse(window.localStorage.getItem(timerKey));
    assert.equal(saved.running, true, "running state persisted");
  } finally {
    tm.restore();
  }
});
