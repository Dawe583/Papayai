/* D96 - odolne mistni uloziste v IndexedDB, slouceni s localStorage cache,
   trvala kvota (StorageManager) a odznak ikony aplikace (App Badging API).
   Vsechny funkce bezpecne degraduji v Node testech i v soukromem rezimu
   prohlizece a nikdy nevyhazuji vyjimku. Komentare cesky bez diakritiky. */

import { localDate, mergeCollection } from "./records.js";
import { accountStorageKey } from "./storageScope.js";

export const IDB_NAME = "papayai-db-v1";
export const IDB_VERSION = 1;
export const IDB_STORE = "kv";
export const WORKSPACE_KEY = "workspace";

export const WORKSPACE_COLLECTIONS = [
  "jobs",
  "invoices",
  "clients",
  "notes",
  "promises",
  "deadlines",
  "payments",
  "subscriptions",
  "activities",
  "proposals",
  "contracts",
  "leads",
  "contacts",
];

function prazdnyProstor() {
  return {
    jobs: [],
    invoices: [],
    clients: [],
    notes: [],
    promises: [],
    deadlines: [],
    payments: [],
    subscriptions: [],
    activities: [],
    proposals: [],
    contracts: [],
    leads: [],
    contacts: [],
  };
}

function jeDatumText(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/* Otevre databazi papayai-db-v1. Pri chybe nebo nepritomnosti IndexedDB vrati null. */
function otevritDb(idbFactory) {
  if (!idbFactory || typeof idbFactory.open !== "function") {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = idbFactory.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        try {
          const db = req.result;
          if (db && db.objectStoreNames && !db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE);
          }
        } catch {
          /* upgrade selhal, onerror vyresi fallback */
        }
      };
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function zavritDb(db) {
  try {
    if (db && typeof db.close === "function") db.close();
  } catch {
    /* zavreni spojeni nesmi shodit volajiciho */
  }
}

/* Precte ulozeny zaznam pracovniho prostoru pod klicem "workspace" nebo vrati null. */
export async function readWorkspaceIDB(idbFactory = globalThis.indexedDB, workspaceKey = WORKSPACE_KEY) {
  const db = await otevritDb(idbFactory);
  if (!db) return null;
  return new Promise((resolve) => {
    let hotovo = false;
    const dokoncit = (val) => {
      if (hotovo) return;
      hotovo = true;
      zavritDb(db);
      resolve(val);
    };
    try {
      const tx = db.transaction(IDB_STORE, "readonly");
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(workspaceKey);
      req.onsuccess = () => {
        const res = req.result;
        dokoncit(res && typeof res === "object" ? res : null);
      };
      req.onerror = () => dokoncit(null);
      tx.onabort = () => dokoncit(null);
      tx.onerror = () => dokoncit(null);
    } catch {
      dokoncit(null);
    }
  });
}

/* Zapise { data, updatedAt } pod klic "workspace". Vraci true/false bez vyjimky. */
export async function writeWorkspaceIDB(data, idbFactory = globalThis.indexedDB, workspaceKey = WORKSPACE_KEY) {
  if (!data || typeof data !== "object") return false;
  const db = await otevritDb(idbFactory);
  if (!db) return false;
  const payload = {
    data,
    updatedAt: new Date().toISOString(),
  };
  return new Promise((resolve) => {
    let hotovo = false;
    const dokoncit = (ok) => {
      if (hotovo) return;
      hotovo = true;
      zavritDb(db);
      resolve(ok);
    };
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      const store = tx.objectStore(IDB_STORE);
      const req = store.put(payload, workspaceKey);
      if ("oncomplete" in tx) {
        tx.oncomplete = () => dokoncit(true);
      } else {
        req.onsuccess = () => dokoncit(true);
      }
      req.onerror = () => dokoncit(false);
      tx.onabort = () => dokoncit(false);
      tx.onerror = () => dokoncit(false);
    } catch {
      dokoncit(false);
    }
  });
}

/* Odstrani zaznam pod klicem "workspace". Vraci true/false bez vyjimky. */
export async function clearWorkspaceIDB(idbFactory = globalThis.indexedDB, workspaceKey = WORKSPACE_KEY) {
  const db = await otevritDb(idbFactory);
  if (!db) return false;
  return new Promise((resolve) => {
    let hotovo = false;
    const dokoncit = (ok) => {
      if (hotovo) return;
      hotovo = true;
      zavritDb(db);
      resolve(ok);
    };
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      const store = tx.objectStore(IDB_STORE);
      const req = store.delete(workspaceKey);
      if ("oncomplete" in tx) {
        tx.oncomplete = () => dokoncit(true);
      } else {
        req.onsuccess = () => dokoncit(true);
      }
      req.onerror = () => dokoncit(false);
      tx.onabort = () => dokoncit(false);
      tx.onerror = () => dokoncit(false);
    } catch {
      dokoncit(false);
    }
  });
}

/* Ciste slouceni teple localStorage cache a zaznamu z IndexedDB po kolekcich.
   Zajisti beze-ztratovou migraci z papayai-cache-v2 pri prvnim startu i zachovani
   novejsich uprav podle sloupce zmeneno na obou stranach. */
export function reconcileWorkspace(localCacheData, idbRecord) {
  const localSrc =
    localCacheData && typeof localCacheData === "object" ? localCacheData : prazdnyProstor();
  const idbData =
    idbRecord && typeof idbRecord === "object"
      ? Object.prototype.hasOwnProperty.call(idbRecord, "data")
        ? idbRecord.data
        : idbRecord
      : null;

  const merged = prazdnyProstor();
  for (const key of WORKSPACE_COLLECTIONS) {
    const localRows = Array.isArray(localSrc[key]) ? localSrc[key] : [];
    const idbRows =
      idbData && typeof idbData === "object" && Array.isArray(idbData[key]) ? idbData[key] : null;
    merged[key] = mergeCollection(localRows, idbRows);
  }
  return merged;
}

/* Ciste porovnani dvou stavu pracovniho prostoru po kolekcich. */
export function workspacesEqual(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  for (const key of WORKSPACE_COLLECTIONS) {
    const listA = Array.isArray(a[key]) ? a[key] : [];
    const listB = Array.isArray(b[key]) ? b[key] : [];
    if (listA.length !== listB.length) return false;
    for (let i = 0; i < listA.length; i += 1) {
      if (listA[i] !== listB[i] && JSON.stringify(listA[i]) !== JSON.stringify(listB[i])) {
        return false;
      }
    }
  }
  return true;
}

/* Pozada prohlizec o trvale uloziste bez automatickeho promazani pri nedostatku mista. */
export async function requestPersistentStorage(nav = globalThis.navigator) {
  try {
    if (!nav || !nav.storage || typeof nav.storage.persist !== "function") {
      return false;
    }
    const granted = await nav.storage.persist();
    return Boolean(granted);
  } catch {
    return false;
  }
}

/* Zjisti stav IndexedDB, trvalosti uloziste a vyuzite kvoty zarizeni. */
export async function readStorageStatus(
  nav = globalThis.navigator,
  idbFactory = globalThis.indexedDB
) {
  const indexedDBAvailable = Boolean(idbFactory && typeof idbFactory.open === "function");
  let persisted = null;
  let usageBytes = null;
  let quotaBytes = null;

  if (nav && nav.storage) {
    if (typeof nav.storage.persisted === "function") {
      try {
        const res = await nav.storage.persisted();
        persisted = typeof res === "boolean" ? res : Boolean(res);
      } catch {
        persisted = null;
      }
    }
    if (typeof nav.storage.estimate === "function") {
      try {
        const est = await nav.storage.estimate();
        if (est && typeof est === "object") {
          if (Number.isFinite(est.usage) && est.usage >= 0) usageBytes = est.usage;
          if (Number.isFinite(est.quota) && est.quota >= 0) quotaBytes = est.quota;
        }
      } catch {
        usageBytes = null;
        quotaBytes = null;
      }
    }
  }

  return {
    indexedDBAvailable,
    persisted,
    usageBytes,
    quotaBytes,
  };
}

/* Cisty vypocet poctu polozek po splatnosti pro odznak na ikone aplikace:
   aktivni nesplnene terminy po datu + aktivni nezaplacene faktury po splatnosti. */
export function computeAttentionCount(data, todayStr = localDate()) {
  if (!data || typeof data !== "object") return 0;
  const today = String(todayStr || "").slice(0, 10);
  if (!jeDatumText(today)) return 0;

  let count = 0;

  const deadlines = Array.isArray(data.deadlines) ? data.deadlines : [];
  for (const d of deadlines) {
    if (!d || d.smazano || d.hotovo || !d.deadline) continue;
    const due = String(d.deadline).slice(0, 10);
    if (jeDatumText(due) && due < today) {
      count += 1;
    }
  }

  const invoices = Array.isArray(data.invoices) ? data.invoices : [];
  for (const inv of invoices) {
    if (!inv || inv.smazano) continue;
    const stav = String(inv.stav || inv.status || "").toLowerCase();
    const isUnpaid = stav === "unpaid" || stav === "nezaplaceno";
    if (!isUnpaid) continue;
    const rawDue = inv.splatnost || inv.dueDate;
    if (!rawDue) continue;
    const due = String(rawDue).slice(0, 10);
    if (jeDatumText(due) && due < today) {
      count += 1;
    }
  }

  return count;
}

/* Synchronizuje cislo na ikone nainstalovane PWA. Vraci true, pokud Badging API existuje. */
export function syncAppBadge(count, nav = globalThis.navigator) {
  if (!nav || typeof nav !== "object") return false;
  const numeric = Number(count);
  const safeCount = Number.isFinite(numeric) ? Math.max(0, Math.floor(numeric)) : 0;

  if (safeCount > 0) {
    if (typeof nav.setAppBadge !== "function") return false;
    try {
      const res = nav.setAppBadge(safeCount);
      if (res && typeof res.catch === "function") res.catch(() => {});
      return true;
    } catch {
      return false;
    }
  }

  if (typeof nav.clearAppBadge === "function") {
    try {
      const res = nav.clearAppBadge();
      if (res && typeof res.catch === "function") res.catch(() => {});
      return true;
    } catch {
      return false;
    }
  }

  return false;
}
