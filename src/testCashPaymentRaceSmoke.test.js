/* Cash: oznaceni faktury jako zaplacene - race dvojkliku.
 *
 * PROC. Dvojklik behem jednoho render cyklu driv vytvoril DUPLICITNI platbu
   k jedne fakture (review views medium - opravovano ve vetvi sync-portal-next).
   paidInFlight guard blokuje druhy klik az do renderu, kdy store zna prvni
   zapis. Regression target: odebrat guard -> test musi selhat. */
import { test, before, afterEach } from "node:test";
import assert from "node:assert/strict";
import { installDom, renderInto, cleanupDom } from "./testDomHarness.js";

let React, createRoot, act, Cash, StoreContext, window;

before(async () => {
  window = installDom();
  globalThis.localStorage = window.localStorage;
  React = (await import("react")).default;
  createRoot = (await import("react-dom/client")).createRoot;
  act = React.act;
  Cash = (await import("../test-compiled/views/Cash.js")).default;
  StoreContext = (await import("../test-compiled/data/store.js")).StoreContext;
});

afterEach(async () => {
  await cleanupDom(act);
  window.localStorage.clear();
});

const INVOICE = {
  id: "inv-1",
  cislo: "2026-001",
  stav: "sent",
  mena: "CZK",
  castka: 50000,
  vystaveno: "2026-01-10",
  splatnost: "2026-02-10",
  klient: "cli-1",
  zakazka: "job-1",
  data: { popis: "Implementace webu" },
};

/* Mini store s REAL React state - klicove pro vernost race: updateRecord
   meni state, React batchuje, re-render az po cyklu. Presne tak se chova
   produkcni store. */
function makeStoreValue(initialData, ReactRef) {
  const calls = { payments: [], invoiceUpdates: [], notifications: [] };
  function Wrapper({ children }) {
    const [data, setData] = ReactRef.useState(initialData);
    const value = {
      data,
      scopeLoaded: true,
      user: null,
      online: true,
      addRecord: (collection, fields) => {
        const rec = { id: "new-" + Math.random().toString(36).slice(2, 8), ...fields };
        if (collection === "payments") calls.payments.push(rec);
        setData((prev) => ({
          ...prev,
          [collection]: [rec, ...(prev[collection] || [])],
        }));
        return rec;
      },
      addRecords: () => [],
      updateRecord: (collection, id, patch) => {
        if (collection === "invoices") calls.invoiceUpdates.push({ id, patch });
        setData((prev) => ({
          ...prev,
          [collection]: (prev[collection] || []).map((r) => (r && r.id === id ? { ...r, ...patch } : r)),
        }));
      },
      removeRecord: () => {},
      removePaymentRecords: () => {},
      createSubscription: () => {},
      updateSubscription: () => {},
      deleteSubscription: () => {},
      notify: (msg, tone) => calls.notifications.push({ msg, tone }),
      syncNow: async () => ({ ok: true }),
    };
    return ReactRef.createElement(StoreContext.Provider, { value }, children);
  }
  return { Wrapper, calls };
}

function initialData() {
  return {
    invoices: [INVOICE],
    payments: [],
    jobs: [],
    clients: [{ id: "cli-1", nazev: "Klient A", jmeno: "Klient A" }],
    activities: [],
    subscriptions: [],
    contracts: [],
    expenses: [],
    mileage: [],
    notes: [],
    tasks: [],
    settings: {},
  };
}

test("dvojklik na Mark paid v jednom cyklu vytvori PRAVE JEDNU platbu", async () => {
  const { Wrapper, calls } = makeStoreValue(initialData(), React);
  const { container } = await renderInto(
    function Wrapped() {
      return React.createElement(
        Wrapper,
        null,
        React.createElement(Cash, { intent: null, onConsumeIntent: () => {} })
      );
    },
    {},
    React,
    createRoot,
    act
  );
  const btn = [...container.querySelectorAll("button")].find((b) =>
    /mark invoice paid/i.test(b.getAttribute("aria-label") || "")
  );
  assert.ok(btn, "Mark paid button existuje pro nezaplacenou fakturu");
  // RACE: dva synchronni kliky v jednom act = jeden render cyklus, store
  // snapshot jeste nevi o prvnim zapisu. Bez guardu vzniknou 2 platby.
  await act(async () => {
    btn.click();
    btn.click();
  });
  assert.equal(
    calls.payments.length,
    1,
    `dvojklik musi vytvorit prave 1 platbu, ne ${calls.payments.length}`
  );
  assert.equal(calls.invoiceUpdates.length, 1, "jedna invoice update");
  assert.equal(calls.invoiceUpdates[0].patch.stav, "paid");
});

test("po dokonceni prvniho oznaceni je faktura zaplacena - akce zmizi z UI", async () => {
  const { Wrapper, calls } = makeStoreValue(initialData(), React);
  const { container } = await renderInto(
    function Wrapped() {
      return React.createElement(
        Wrapper,
        null,
        React.createElement(Cash, { intent: null, onConsumeIntent: () => {} })
      );
    },
    {},
    React,
    createRoot,
    act
  );
  const findBtn = () =>
    [...container.querySelectorAll("button")].find((b) =>
      /mark invoice paid/i.test(b.getAttribute("aria-label") || "")
    );
  const btn = findBtn();
  assert.ok(btn, "tlacitko na zacatku existuje");
  await act(async () => {
    btn.click();
  });
  // po propagaci store (dalsi render) uz je faktura zaplacena
  await act(async () => {});
  assert.equal(findBtn(), undefined, "po zaplaceni akce z UI zmizi");
  assert.equal(calls.payments.length, 1, "stale jen jedna platba");
});
