/* Cash+TaxHub gaps smoke: kniha jizd CSV export, duplicity vydaju editace,
   toast copy u Mark paid a deductible report CSV.

 * PROC. GAP#5/#6/#7 + QA copy fix z prosince 2026. Data helpers maji unit
   testy, ale draty ve view (klik na duplicitu otevre editaci, export
   tlacitko skutecne stahne CSV, invoice copy prebije job toast) vyzaduji
   realny DOM - toast store ma jeden slot a poradi notify rozhoduje. */
import { test, before, afterEach } from "node:test";
import assert from "node:assert/strict";
import { installDom, renderInto, cleanupDom, dialogsInDoc } from "./testDomHarness.js";

let React, createRoot, act, Cash, TaxHub, StoreContext, window;

before(async () => {
  window = installDom();
  globalThis.localStorage = window.localStorage;
  React = (await import("react")).default;
  createRoot = (await import("react-dom/client")).createRoot;
  act = React.act;
  Cash = (await import("../test-compiled/views/Cash.js")).default;
  TaxHub = (await import("../test-compiled/views/TaxHub.js")).default;
  StoreContext = (await import("../test-compiled/data/store.js")).StoreContext;
});

afterEach(async () => {
  await cleanupDom(act);
  window.localStorage.clear();
});

/* Stejny mini store jako race smoke - realny React state, aby se zmeny
   propsaly pres render cyklus identicky s produkci. */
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

function baseData(over) {
  return {
    invoices: [],
    payments: [],
    jobs: [],
    clients: [],
    activities: [],
    subscriptions: [],
    contracts: [],
    expenses: [],
    mileage: [],
    notes: [],
    tasks: [],
    settings: {},
    ...over,
  };
}

async function renderCash(storeData) {
  const { Wrapper, calls } = makeStoreValue(storeData, React);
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
  return { container, calls };
}

/* Zachytni downloadText: createObjectURL spy udrzi blob, anchor zustane
   v DOM az do timeoutu - staci precist synchronne po kliknuti. */
function captureDownloads() {
  const captured = [];
  const original = globalThis.URL.createObjectURL;
  globalThis.URL.createObjectURL = (blob) => {
    captured.push({ blob });
    return "blob:fake-" + captured.length;
  };
  return {
    captured,
    restore() {
      globalThis.URL.createObjectURL = original;
    },
    async texts() {
      return Promise.all(captured.map((c) => c.blob.text()));
    },
  };
}

const DUP_P1 = {
  id: "pay-a",
  castka: -500,
  druh: "expense",
  zaplaceno: "2026-01-10",
  data: { typ: "expense", popis: "Office chairs" },
};
const DUP_P2 = {
  id: "pay-b",
  castka: -500,
  druh: "expense",
  zaplaceno: "2026-01-12",
  data: { typ: "expense", popis: "Office chairs" },
};

test("klik na duplicitu vydaju otevre PaymentForm s pozdeji datovanou platbou", async () => {
  const { container } = await renderCash(baseData({ payments: [DUP_P1, DUP_P2] }));
  const warning = container.querySelector("[data-testid=expense-duplicates-warning]");
  assert.ok(warning, "varovani o duplicitach se renderuje");
  const dupBtn = warning.querySelector("button.record-row");
  assert.ok(dupBtn, "radek duplicity existuje");
  await act(async () => {
    dupBtn.click();
  });
  const dialogs = dialogsInDoc();
  assert.equal(dialogs.length, 1, "otevrel se dialog");
  const title = dialogs[0].querySelector("#payment-form-title");
  assert.ok(title, "jde o PaymentForm");
  assert.equal(title.textContent, "Edit payment", "editacni mod, ne nova platba");
  const dateInput = dialogs[0].querySelector('[name="zaplaceno"]');
  assert.ok(dateInput, "datum input existuje");
  assert.equal(
    dateInput.value,
    "2026-01-12",
    "otevrena je pozdeji datovana platba z paru (pravdepodobny duplicitni zapis)"
  );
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

test("Mark paid toast mluvi o fakture, ne o zakazce - i kdyz job auto-advance bezi", async () => {
  const { container, calls } = await renderCash(
    baseData({
      invoices: [INVOICE],
      jobs: [{ id: "job-1", nazev: "Web", faze: 4 }],
      clients: [{ id: "cli-1", nazev: "Klient A", jmeno: "Klient A" }],
    })
  );
  const btn = [...container.querySelectorAll("button")].find((b) =>
    /mark invoice paid/i.test(b.getAttribute("aria-label") || "")
  );
  assert.ok(btn, "Mark paid button existuje");
  await act(async () => {
    btn.click();
  });
  const last = calls.notifications.at(-1);
  assert.ok(last, "nejaka notifikace probehla");
  assert.match(
    last.msg,
    /^Invoice .*marked paid\.$/,
    "viditelny (posledni) toast se tyka faktury - pred opravou tu byl jen 'Job moved to Paid.'"
  );
});

test("Export mileage CSV stahne knihu jizd s hlavickou a radky jizd", async () => {
  const mileagePayment = {
    id: "pay-m1",
    castka: -560,
    druh: "expense",
    zaplaceno: "2026-03-01",
    data: {
      typ: "expense",
      popis: "Mileage: Praha-Brno (100 km)",
      mileage: { km: 100, rate: 5.6, vehicleType: "car_personal", from: "Praha", to: "Brno", purpose: "klient A" },
    },
  };
  const { container, calls } = await renderCash(baseData({ payments: [mileagePayment] }));
  const btn = [...container.querySelectorAll("button")].find((b) =>
    /export mileage csv/i.test((b.textContent || "").trim())
  );
  assert.ok(btn, "export tlacitko u mileage summary existuje");
  const dl = captureDownloads();
  try {
    await act(async () => {
      btn.click();
    });
    assert.equal(dl.captured.length, 1, "jeden download");
    const [csv] = await dl.texts();
    const lines = csv.split("\r\n");
    assert.equal(
      lines[0],
      "Date;From;To;Purpose;Km;Vehicle;Rate CZK/km;Amount CZK",
      "hlavicka knihy jizd dle par. 24 ZDP"
    );
    assert.equal(lines[1], "2026-03-01;Praha;Brno;klient A;100;car_personal;5.6;560", "radek jizdy");
    assert.equal(lines[2], ";;;TOTAL;100;;;560", "souhrn pouzije ulozenou sazbu");
    assert.match(calls.notifications.at(-1).msg, /\b1 trip\./, "souhrn neni dalsi jizda");
    const anchor = document.querySelector("a[download]");
    assert.ok(anchor, "download anchor v DOM");
    assert.match(anchor.getAttribute("download"), /^papayai-mileage-log-\d{4}-\d{2}-\d{2}\.csv$/);
  } finally {
    dl.restore();
  }
});

test("TaxHub: Export CSV u rocni uznatelnosti stahne report strukturu", async () => {
  const year = String(new Date().getFullYear());
  const expense = {
    id: "pay-x1",
    castka: -1000,
    druh: "expense",
    zaplaceno: year + "-06-15",
    kategorie: "meals",
    data: { typ: "expense", popis: "Obed s klientem", kategorie: "meals" },
  };
  const { Wrapper } = makeStoreValue(baseData({ payments: [expense] }), React);
  const { container } = await renderInto(
    function Wrapped() {
      return React.createElement(Wrapper, null, React.createElement(TaxHub));
    },
    {},
    React,
    createRoot,
    act
  );
  const section = container.querySelector("[data-testid=annual-deductible-report]");
  assert.ok(section, "rocni deductible report se renderuje");
  const btn = [...section.querySelectorAll("button")].find((b) =>
    /export csv/i.test((b.textContent || "").trim())
  );
  assert.ok(btn, "Export CSV tlacitko v reportu existuje");
  const dl = captureDownloads();
  try {
    await act(async () => {
      btn.click();
    });
    assert.equal(dl.captured.length, 1, "jeden download");
    const [csv] = await dl.texts();
    const lines = csv.split("\r\n");
    assert.equal(
      lines[0],
      "Section,Category or month,Expenses,Gross CZK,Deductible CZK,Non-deductible CZK",
      "hlavicka deductible reportu"
    );
    assert.ok(
      lines.some((l) => l.startsWith("category,meals,1,1000,0,1000")),
      "kategorie meals je cela neuznatelna: " + lines.join(" | ")
    );
    assert.ok(lines.some((l) => l.startsWith("total,Total,,1000,0,1000")), "souctovy radek");
    assert.ok(lines.some((l) => l.startsWith("month," + year + "-06,,1000,0,1000")), "mesicni rozpad");
  } finally {
    dl.restore();
  }
});
